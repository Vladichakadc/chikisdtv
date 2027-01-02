// Calendario de un mes: qué vence, qué se pagó y qué falló cada día.
//
// Vencimientos: los que vienen (y los de los últimos 3 días sin renovar) salen del
// Planificador. Los que ya pasaron, de los pagos (services/indicadoresSuscripcion.js),
// porque al renovar el Planificador cambia la fecha y el día anterior se pierde.
const { FallaCuenta, TablaCliente, Venta } = require('../models');
const { filasPlanificador } = require('./filasPlanificador');
const { renovacion, GRACIA } = require('./indicadoresSuscripcion');
const { enCache } = require('../utils/cacheDashboard');
const { todayStr } = require('../utils/dateUtils');
const { esPago } = require('../utils/ingresos');
const { equiposVendidos } = require('./lineas');

const txt = (v) => String(v ?? '').trim();
const dia = (v) => txt(v).slice(0, 10);
const nombreDe = (x) => [x.nombre, x.apellido].map(txt).filter(Boolean).join(' ') || txt(x.nickname) || 'Sin nombre';
const diaMas = (f, n) => new Date(Date.parse(`${f}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

function armarMes(mes, hoy, { vencidos = [], pantallas = [], pagos = [], equipos = [], fallas = [], nombres = new Map() }) {
  const [a, m] = mes.split('-').map(Number), ultimo = new Date(a, m, 0).getDate();
  const dias = new Map(Array.from({ length: ultimo }, (_, i) => { const fecha = `${mes}-${String(i + 1).padStart(2, '0')}`; return [fecha, { fecha, vencen: [], pagos: [], ingresos: 0, fallas: [] }]; }));
  for (const v of vencidos) dias.get(v.vence)?.vencen.push({ id: nombres.has(v.cliente) ? v.cliente : null, nombre: nombres.get(v.cliente) || v.cliente.split('|').at(-1) || 'Sin nombre', plan: v.plan, renovo: v.resultado !== 'perdido' });
  const desde = diaMas(hoy, -GRACIA);
  for (const p of pantallas) {
    const fecha = dia(p.duracionReal);
    if (fecha >= desde && !p.cortesia && txt(p.nickname) && !/^libre$/i.test(txt(p.nickname))) dias.get(fecha)?.vencen.push({ id: txt(p.customerId) || null, nombre: nombreDe(p), plan: txt(p.tipoPlan).replace(/^Plan\s+/i, '') || 'Sin plan', renovo: null });
  }
  // Cada pago dice su línea; `ingresos` suma las dos
  const anotar = (v, linea) => { const d = dias.get(dia(v.fecha)), monto = Number(v.precioVenta) || 0; if (d && d.fecha <= hoy) { d.pagos.push({ id: txt(v.customerId) || null, nombre: nombreDe(v), monto, linea, ...(linea === 'equipos' && { equipo: txt(v.tipoFire) || null }) }); d.ingresos += monto; } };
  for (const v of pagos) if (esPago(v)) anotar(v, 'licencias');
  for (const e of equipos) anotar(e, 'equipos');
  for (const f of fallas) dias.get(dia(f.fecha))?.fallas.push({ id: txt(f.customerId) || null, nombre: f.cliente || `Cuenta ${f.cuentaId}`, tipo: f.tipo });
  for (const d of dias.values()) { d.ingresos = Math.round(d.ingresos); for (const k of ['vencen', 'pagos', 'fallas']) d[k].sort((x, y) => (y.monto || 0) - (x.monto || 0) || x.nombre.localeCompare(y.nombre, 'es')); }
  return { mes, hoy, dias: [...dias.values()] };
}

async function calendario(mes) {
  const [r, equipos, datos] = await Promise.all([renovacion(), equiposVendidos(), enCache('calendario', async () => {
    const [pantallas, pagos, fallas, fichas] = await Promise.all([
      filasPlanificador(['customerId', 'nombre', 'apellido', 'nickname', 'duracionReal', 'cortesia']),
      Venta.findAll({ attributes: ['customerId', 'nombre', 'apellido', 'nickname', 'fecha', 'precioVenta', 'tipoPago'], raw: true }),
      FallaCuenta.findAll({ attributes: ['customerId', 'cliente', 'cuentaId', 'fecha', 'tipo'], raw: true }),
      TablaCliente.findAll({ attributes: ['customerId', 'nombre', 'apellido'], raw: true }),
    ]);
    return { pantallas, pagos, fallas, nombres: new Map(fichas.map(f => [txt(f.customerId), nombreDe(f)])) };
  })]);
  return armarMes(mes, todayStr(), { vencidos: r.lista, equipos, ...datos });
}

module.exports = { calendario, armarMes };
