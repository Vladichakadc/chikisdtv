// Todo lo que se sabe de cada cliente en una sola fila, para cruzar datos de
// módulos distintos. Solo lee, y no toca usuario ni contraseña de las cuentas.
const { TablaCliente, Client, Venta, VentaEquipo, Baja, FallaCuenta } = require('../models');
const { familiaPlan, medioNormal } = require('../services/analisisPagos');
const { nombreCompleto } = require('../services/fallasCuenta');
const { claveMes } = require('../services/finanzas');
const { mesesDePlan } = require('../services/retencion');
const { esPago } = require('../utils/ingresos');
const { categoriaMotivo } = require('../utils/motivosBaja');
const { filasPlanificador } = require('../services/filasPlanificador');
const { calcDias, varianteDe } = require('../utils/planificadorAlerta');
const { enCache } = require('../utils/cacheDashboard');
const { plano } = require('./texto');

const num = (v) => Number(v) || 0;
const txt = (v) => String(v ?? '').trim();
const dia = (v) => txt(v).slice(0, 10);
const hoyISO = () => new Date().toLocaleDateString('en-CA');
// Sin ID se usa el nickname: es la misma persona en Pagos y en el Planificador
const claveDe = (r) => txt(r.customerId) || (txt(r.nickname) ? `n:${plano(r.nickname)}` : null);
const masRepetido = (l) => { const m = new Map(); for (const x of l) if (x) m.set(x, (m.get(x) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1])[0]?.[0] || null; };

async function leer() {
  const de = (M, attributes) => M.findAll({ attributes, raw: true });
  const [tabla, cuentas, pantallas, ventas, equipos, bajas, fallas] = await Promise.all([
    de(TablaCliente, ['customerId', 'nombre', 'apellido', 'ciudad', 'pais', 'canal', 'tipoCliente', 'referido', 'movil']), de(Client, ['customerId', 'phone']),
    filasPlanificador(['idPantalla', 'cuentaId', 'customerId', 'nombre', 'apellido', 'nickname', 'pantallas', 'tipoPlan', 'duracionReal', 'finalizacion', 'cortesia', 'alertaReal', 'debe', 'montoDebe', 'montoDebeUSD', 'debeDesde']),
    de(Venta, ['customerId', 'nickname', 'nombre', 'apellido', 'fecha', 'anio', 'mes', 'precioVenta', 'tipoPago', 'tipoPlan', 'medioPago', 'cuentaId']),
    de(VentaEquipo, ['customerId', 'nickname', 'fecha', 'anio', 'mes', 'precioVenta', 'medioPago']), de(Baja, ['customerId', 'nickname', 'nombre', 'apellido', 'fechaBaja', 'motivo', 'tipoPlan']),
    de(FallaCuenta, ['cuentaId', 'customerId', 'idPantalla', 'clientes', 'fecha', 'tipo', 'solucionada']),
  ]);
  const hoy = hoyISO(), hace12 = (() => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); return d.toLocaleDateString('en-CA'); })(), hace90 = (() => { const d = new Date(); d.setDate(d.getDate() - 90); return d.toLocaleDateString('en-CA'); })();
  const m = new Map();
  const cliente = (r) => {
    const clave = claveDe(r);
    if (!clave) return null;
    if (!m.has(clave)) m.set(clave, { clave, id: txt(r.customerId) || null, nombre: '', ciudad: null, pais: null, canal: null, tipo: null, telefono: false, referidoPor: null, refirio: 0, pantallas: [], pagos: [], equipos: 0, bajas: [], fallas: 0, fallas90: 0, debe: false, montoDebe: 0, montoDebeUSD: 0, debeDesde: null });
    const c = m.get(clave);
    c.nombre ||= nombreCompleto(r) || '';
    return c;
  };
  for (const r of tabla) {
    const c = cliente(r);
    if (c) Object.assign(c, { ciudad: txt(r.ciudad) || null, pais: txt(r.pais) || null, canal: txt(r.canal) || (txt(r.referido) ? 'Referido' : null), tipo: txt(r.tipoCliente) || null, telefono: !!txt(r.movil), referidoPor: txt(r.referido) || null, enTabla: true });
  }
  for (const r of cuentas) if (txt(r.phone) && m.has(txt(r.customerId))) m.get(txt(r.customerId)).telefono = true;
  for (const p of pantallas) {
    if (varianteDe(p) === 'libre') continue;
    const c = cliente(p);
    if (!c) continue;
    c.nombre ||= txt(p.nickname);
    c.pantallas.push({ id: p.idPantalla, cuenta: p.cuentaId, plan: familiaPlan(p.tipoPlan), dias: calcDias(p.duracionReal || p.finalizacion), cortesia: !!p.cortesia || varianteDe(p) === 'cortesia', n: num(p.pantallas) || 1 });
    if (p.debe) { c.debe = true; c.montoDebe += num(p.montoDebe); c.montoDebeUSD += num(p.montoDebeUSD); if (p.debeDesde && (!c.debeDesde || p.debeDesde < c.debeDesde)) c.debeDesde = p.debeDesde; }
  }
  const pagos = ventas.filter(v => esPago(v) && num(v.precioVenta) > 0 && (!dia(v.fecha) || dia(v.fecha) <= hoy)).map((v) => {
    const c = cliente(v), x = { cliente: c, fecha: dia(v.fecha) || null, // el mes en que pagó, como en Pagos
      mes: dia(v.fecha).slice(0, 7) || claveMes(v), monto: num(v.precioVenta), plan: familiaPlan(v.tipoPlan), meses: mesesDePlan(v.tipoPlan) || null, medio: txt(v.medioPago) ? medioNormal(v.medioPago) : null, cuenta: v.cuentaId || null, tipo: /^renov/i.test(v.tipoPago || '') ? 'renovacion' : /^activ/i.test(v.tipoPago || '') ? 'activacion' : 'otro' };
    c?.pagos.push(x);
    return x;
  });
  // Las ventas de equipos van aparte: pagar un equipo no es pagar el servicio
  const compras = [];
  for (const v of equipos) {
    const c = cliente(v);
    if (c) c.equipos += 1;
    if (num(v.precioVenta) > 0 && (!dia(v.fecha) || dia(v.fecha) <= hoy)) compras.push({ cliente: c, fecha: dia(v.fecha) || null, mes: dia(v.fecha).slice(0, 7) || claveMes(v), monto: num(v.precioVenta), plan: null, meses: null, medio: txt(v.medioPago) ? medioNormal(v.medioPago) : null, cuenta: null, tipo: 'equipo' });
  }
  const salidas = bajas.map((b) => {
    const c = cliente(b), x = { cliente: c, fecha: dia(b.fechaBaja) || null, motivo: categoriaMotivo(b.motivo), detalle: txt(b.motivo), plan: familiaPlan(b.tipoPlan) };
    c?.bajas.push(x);
    return x;
  }).filter(b => b.motivo.clave !== 'cambio_cuenta');
  for (const f of fallas) {
    if (dia(f.fecha) < hace12) continue;
    let ids = [];
    try { ids = JSON.parse(f.clientes || '[]').map(txt); } catch { /* registro antiguo sin afectados */ }
    for (const id of new Set([txt(f.customerId), ...ids].filter(Boolean))) if (m.has(id)) { m.get(id).fallas += 1; if (dia(f.fecha) >= hace90) m.get(id).fallas90 += 1; }
  }
  for (const c of m.values()) {
    c.pagos.sort((a, b) => ((a.fecha || '') < (b.fecha || '') ? -1 : 1));
    const fechas = c.pagos.map(p => p.fecha).filter(Boolean), dd = c.pantallas.map(p => p.dias).filter(d => d != null);
    Object.assign(c, {
      nombre: c.nombre || (c.id ? `Cliente ${c.id}` : 'Sin nombre'), activo: c.pantallas.length > 0, nPantallas: c.pantallas.reduce((s, p) => s + p.n, 0), cortesia: c.pantallas.length > 0 && c.pantallas.every(p => p.cortesia),
      planes: [...new Set(c.pantallas.map(p => p.plan).filter(p => p !== 'Sin plan'))], vence: dd.length ? Math.min(...dd) : null, cuentas: [...new Set(c.pantallas.map(p => p.cuenta))],
      desde: fechas[0] || null, ultimoPago: fechas.at(-1) || null, total: c.pagos.reduce((s, p) => s + p.monto, 0), medio: masRepetido(c.pagos.map(p => p.medio)),
    });
    // El Planificador a veces no tiene el plan escrito: vale el del último pago
    if (!c.planes.length && c.pagos.length) c.planes = [c.pagos.at(-1).plan].filter(p => p !== 'Sin plan');
    if (c.referidoPor && m.has(c.referidoPor)) m.get(c.referidoPor).refirio += 1;
  }
  return { hoy, clientes: [...m.values()], pagos, compras, bajas: salidas };
}

const datos = () => enCache('asistente-perfiles', leer);

module.exports = { datos };
