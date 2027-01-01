// Los 8 indicadores de un negocio por suscripción, juntos. Cinco ya se medían y
// aquí solo se traen del mismo servicio que su página (MRR, abandono, ARPU, valor de
// un cliente e ingreso perdido). Los otros tres salen de aquí:
//   · Tasa de renovación   → de los planes que vencieron, cuántos se volvieron a pagar.
//   · Recuperación         → de los que se pasaron de la fecha, cuántos pagaron después.
//   · Equipos              → en qué equipo ve el servicio cada cliente de hoy.
//
// Reglas de los vencimientos:
//   · Se cuentan por cuenta del cliente (ID + nickname): cada pago cubre los meses de
//     su plan. Un pago muy anterior al vencimiento es de otra pantalla.
//   · A tiempo: hasta 3 días después. Después de vencer: de 4 a 60 días. Más tarde, o
//     nunca: no renovó (quien vuelve meses después es un cliente recuperado, de Bajas).
//   · Quien venció hace 3 días o menos aún está a tiempo: no se cuenta todavía.
//   · Si el Planificador dice que esa cuenta está vigente sin un pago que lo explique
//     (una cortesía, una fecha puesta a mano), no se sabe: no se cuenta.
const { Venta, Planificador } = require('../models');
const { analisisBajas } = require('./analisisBajas');
const { familiaPlan } = require('./analisisPagos');
const { calcularDashboardBi } = require('./dashboardBi');
const { equiposPorCliente } = require('./equipoCliente');
const { analisisRetencion, mesesDePlan, sumarMeses, sumarMesesDia } = require('./retencion');
const { enCache } = require('../utils/cacheDashboard');
const { todayStr } = require('../utils/dateUtils');
const { esPago } = require('../utils/ingresos');

const GRACIA = 3, TOPE = 60;
const txt = (v) => String(v ?? '').trim();
const dia = (v) => txt(v).slice(0, 10);
const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
const esLibre = (n) => !txt(n) || /^libre$/i.test(txt(n));
const claveDe = (v) => `${txt(v.customerId)}|${txt(v.nickname).toLowerCase()}`;
const resultadoDe = (d) => (d <= GRACIA ? 'tiempo' : d <= TOPE ? 'tarde' : 'perdido');

// Un renglón por cada plan que venció: { vence, plan, meses, cliente, resultado,
// siguiente }, con `siguiente` = { plan, meses } del que pagó después (null si no renovó)
function vencimientos(ventas, vigentes = new Map(), hoy = todayStr()) {
  const cuentas = new Map();
  for (const v of ventas) {
    const fecha = dia(v.fecha), cliente = txt(v.customerId), nick = txt(v.nickname);
    if (!fecha || fecha > hoy || !esPago(v) || (!cliente && !nick)) continue;
    const k = claveDe(v), l = cuentas.get(k) || { cliente, pagos: new Map() }, meses = mesesDePlan(v.tipoPlan), ya = l.pagos.get(fecha);
    if (!ya || meses > ya.meses) l.pagos.set(fecha, { fecha, meses, plan: familiaPlan(v.tipoPlan) });
    cuentas.set(k, l);
  }
  const lista = [...cuentas].map(([k, c]) => ({ k, cliente: c.cliente, pagos: [...c.pagos.values()].sort((a, b) => a.fecha.localeCompare(b.fecha)) }));
  const deCliente = new Map();
  for (const c of lista) if (c.cliente) deCliente.set(c.cliente, [...(deCliente.get(c.cliente) || []), c]);

  const out = [];
  for (const c of lista) {
    let actual = null;
    const cerrar = (resultado, p) => out.push({ vence: actual.vence, plan: actual.plan, meses: actual.meses, cliente: c.cliente || c.k, resultado, siguiente: p && resultado !== 'perdido' ? { plan: p.plan, meses: p.meses } : null });
    for (const p of c.pagos) {
      if (!actual) { actual = { vence: sumarMesesDia(p.fecha, p.meses), meses: p.meses, plan: p.plan }; continue; }
      const d = dias(actual.vence, p.fecha);
      if (d < (actual.meses > 1 ? -30 : -12)) continue;
      cerrar(resultadoDe(d), p);
      actual = { vence: sumarMesesDia(d > 0 ? p.fecha : actual.vence, p.meses), meses: p.meses, plan: p.plan };
    }
    if (dias(actual.vence, hoy) <= GRACIA) continue;
    if ((vigentes.get(c.k) || '') > actual.vence) continue;
    // Siguió con otro nickname: la cuenta nueva empieza donde terminó esta
    const sigue = c.cliente && deCliente.get(c.cliente).filter(o => o !== c).map(o => ({ p: o.pagos[0], d: dias(actual.vence, o.pagos[0].fecha) })).filter(x => x.d >= -12 && x.d <= TOPE).sort((a, b) => a.d - b.d)[0];
    if (sigue) cerrar(resultadoDe(sigue.d), sigue.p); else cerrar('perdido');
  }
  return out.filter(v => v.vence <= hoy);
}

function resumir(l) {
  const de = (r) => l.filter(v => v.resultado === r).length, tiempo = de('tiempo'), tarde = de('tarde'), perdidos = de('perdido');
  return { vencian: l.length, tiempo, tarde, perdidos, renovacion: pct(tiempo + tarde, l.length), recuperacion: pct(tarde, tarde + perdidos) };
}

// ¿A qué plan se pasan al renovar? Sube quien toma uno más largo. Un mismo cliente
// puede aparecer varias veces: cuenta renovaciones, no personas.
function cambiosDePlan(l) {
  const tipo = (v) => (!v.siguiente ? 'perdido' : v.siguiente.meses > v.meses ? 'sube' : v.siguiente.meses < v.meses ? 'baja' : 'igual');
  const contarTipos = (x) => x.reduce((s, v) => { s[tipo(v)] += 1; return s; }, { total: x.length, sube: 0, igual: 0, baja: 0, perdido: 0 });
  const pasos = new Map();
  for (const v of l) {
    if (['perdido', 'igual'].includes(tipo(v)) || v.siguiente.plan === v.plan) continue;
    const k = `${v.plan}|${v.siguiente.plan}`, p = pasos.get(k) || { de: v.plan, a: v.siguiente.plan, tipo: tipo(v), veces: 0, ids: new Set() };
    p.veces += 1; p.ids.add(v.cliente); pasos.set(k, p);
  }
  return {
    ...contarTipos(l),
    planes: [...new Set(l.map(v => v.plan))].map(nombre => ({ nombre, ...contarTipos(l.filter(v => v.plan === nombre)) })).sort((a, b) => b.total - a.total),
    pasos: [...pasos.values()].map(({ ids, ...p }) => ({ ...p, clientes: ids.size })).sort((a, b) => b.veces - a.veces),
  };
}

function calcularRenovacion(ventas, vigentes, hoy) {
  const l = vencimientos(ventas, vigentes, hoy), mesHoy = hoy.slice(0, 7), atras = (n) => sumarMesesDia(hoy, -n);
  const entre = (a, b) => l.filter(v => v.vence > a && v.vence <= b), doce = entre(atras(12), hoy);
  return {
    hoy, lista: l, cambios: cambiosDePlan(doce), doce: resumir(doce), antes: resumir(entre(atras(24), atras(12))),
    meses: Array.from({ length: 12 }, (_, i) => { const mes = sumarMeses(mesHoy, i - 11); return { mes, parcial: mes === mesHoy, ingresos: Math.round(ventas.filter(v => dia(v.fecha).startsWith(mes) && dia(v.fecha) <= hoy && esPago(v)).reduce((s, v) => s + (Number(v.precioVenta) || 0), 0)), ...resumir(l.filter(v => v.vence.startsWith(mes))) }; }),
    planes: [...new Set(doce.map(v => v.plan))].map(plan => ({ nombre: plan, ...resumir(doce.filter(v => v.plan === plan)) })).sort((a, b) => b.vencian - a.vencian),
  };
}

const renovacion = () => enCache('tasa-renovacion', async () => {
  const [ventas, filas] = await Promise.all([
    Venta.findAll({ attributes: ['customerId', 'nickname', 'fecha', 'tipoPago', 'tipoPlan', 'precioVenta'], raw: true }),
    Planificador.findAll({ attributes: ['customerId', 'nickname', 'duracionReal'], raw: true }),
  ]);
  const vigentes = new Map();
  for (const p of filas) if (!esLibre(p.nickname) && dia(p.duracionReal) > (vigentes.get(claveDe(p)) || '')) vigentes.set(claveDe(p), dia(p.duracionReal));
  return calcularRenovacion(ventas, vigentes, todayStr());
});

const SIN_EQUIPO = 'Sin anotar';
const equiposEnUso = () => enCache('equipos-en-uso', async () => {
  const [filas, equipos] = await Promise.all([Planificador.findAll({ attributes: ['customerId', 'nickname'], raw: true }), equiposPorCliente()]);
  const clientes = new Set(filas.filter(p => !esLibre(p.nickname) && txt(p.customerId)).map(p => txt(p.customerId))), m = new Map();
  for (const id of clientes) { const e = equipos.get(id) || SIN_EQUIPO; m.set(e, (m.get(e) || 0) + 1); }
  const sin = m.get(SIN_EQUIPO) || 0;
  return {
    clientes: clientes.size, sinAnotar: sin,
    equipos: [...m].map(([nombre, n]) => ({ nombre, clientes: n, pct: pct(n, clientes.size) })).sort((a, b) => (a.nombre === SIN_EQUIPO) - (b.nombre === SIN_EQUIPO) || b.clientes - a.clientes),
  };
});

// Abandono mensual promedio de los últimos 12 meses terminados. `base` es null si
// aún no hay un mes anterior contra el cual medir.
function abandonoMensual(movimientos) {
  const m = movimientos.filter(x => !x.parcial), l = m.slice(-12), suma = (x, c) => x.reduce((s, y) => s + y[c], 0);
  const base = suma(m.slice(-13, -1).slice(-l.length), 'conServicio'), van = suma(m.length > 12 ? l : m.slice(1), 'seVan');
  return { pct: base ? (van / base) * 100 : null, meses: l.length, llegan: suma(l, 'llegan'), seVan: suma(l, 'seVan') };
}

async function indicadoresSuscripcion() {
  const [r, equipos, bi, ret, bajas] = await Promise.all([renovacion(), equiposEnUso(), enCache('bi', calcularDashboardBi), analisisRetencion({}), analisisBajas()]);
  const a = abandonoMensual(ret.movimientos || []), b = bajas.porPeriodo.ultimos12.resumen, { lista: _lista, ...renov } = r;
  return {
    hoy: todayStr(),
    mrr: { valor: bi.kpis.mrrActual || 0, cambio: bi.kpis.crecimientoMrrMomPct ?? null },
    abandono: { ...a, pct: a.pct == null ? null : Math.round(a.pct * 10) / 10 },
    arpu: bi.ltv.arpuMensualLtv || 0,
    ltv: { valor: bi.ltv.ltvPromedio || 0, clientes: bi.ltv.numClientes || 0, meses: bi.ltv.vidaPromedioMeses || 0 },
    perdido: { alMes: b.ingresoPerdido || 0, bajas: b.bajas || 0 },
    renovacion: renov, equipos,
  };
}

module.exports = { indicadoresSuscripcion, renovacion, equiposEnUso, abandonoMensual, calcularRenovacion, cambiosDePlan, vencimientos, resumir, GRACIA, TOPE };
