// Cascada de clientes: inicial + llegaron + volvieron − se fueron = final.
//
// Son los clientes, los filtros y el «sigue» de Análisis Retención, así que el final
// de hoy es el mismo «siguen hoy». La diferencia: allá quien se va y vuelve cuenta
// como que nunca se fue. Aquí, si pasó más de 60 días sin plan, se fue y volvió; por
// eso los meses pasados pueden dar un poco menos que la curva de esa página.
const { Venta } = require('../models');
const { analisisRetencion, mesesDePlan, sumarMeses, sumarMesesDia } = require('./retencion');
const { TOPE } = require('./indicadoresSuscripcion');
const { enCache } = require('../utils/cacheDashboard');
const { todayStr } = require('../utils/dateUtils');

const dia = (v) => String(v ?? '').slice(0, 10);
const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

// Temporadas de un cliente: { desde, hasta (último mes cubierto), vence }
function temporadas(ventas) {
  const out = [];
  for (const v of ventas) {
    const fecha = dia(v.fecha), meses = mesesDePlan(v.tipoPlan), vence = sumarMesesDia(fecha, meses), hasta = sumarMeses(fecha.slice(0, 7), meses - 1), t = out.at(-1);
    if (!t || dias(t.vence, fecha) > TOPE) { out.push({ desde: fecha.slice(0, 7), hasta, vence }); continue; }
    if (vence > t.vence) t.vence = vence;
    if (hasta > t.hasta) t.hasta = hasta;
  }
  return out;
}

// `ids`: los clientes de la página, ya filtrados
function calcularMovimiento(ventas, ids, hoy) {
  const mesHoy = hoy.slice(0, 7), corte = sumarMeses(mesHoy, -1), de = new Map(ids.map(id => [id, null]));
  for (const v of ventas.filter(v => v.fecha && dia(v.fecha) <= hoy).sort((a, b) => dia(a.fecha).localeCompare(dia(b.fecha)))) {
    const id = String(v.customerId ?? '').trim();
    if (!de.has(id)) continue;
    // Cuenta desde la primera activación, como Retención; una cortesía no cubre
    if (!de.get(id)) { if (v.tipoPago === 'Activacion Pantalla') de.set(id, [v]); } else if (v.tipoPago !== 'Cortesia') de.get(id).push(v);
  }
  const clientes = [...de.values()].filter(Boolean).map(temporadas), primero = clientes.map(t => t[0].desde).sort()[0];
  if (!primero) return [];
  const sigue = (t) => t.hasta >= mesHoy || (t.hasta === corte && t.vence >= hoy);
  const meses = [];
  let inicial = 0;
  for (let mes = primero; mes <= mesHoy; mes = sumarMeses(mes, 1)) {
    const m = { mes, inicial, llegan: 0, vuelven: 0, seVan: 0, porRenovar: 0, parcial: mes === mesHoy };
    for (const ts of clientes) ts.forEach((t, i) => {
      if (t.desde === mes) m[i ? 'vuelven' : 'llegan'] += 1;
      if (sumarMeses(t.hasta, 1) === mes) { if (mes === mesHoy && sigue(t)) m.porRenovar += 1; else m.seVan += 1; }
    });
    inicial = m.final = inicial + m.llegan + m.vuelven - m.seVan;
    meses.push(m);
  }
  return meses;
}

async function movimientoClientes({ filtros = {} } = {}) {
  const [base, ventas] = await Promise.all([analisisRetencion({ filtros }), enCache('movimiento-ventas', () => Venta.findAll({ attributes: ['customerId', 'fecha', 'tipoPago', 'tipoPlan'], raw: true }))]);
  return { meses: calcularMovimiento(ventas, base.clientes.map(c => c.id), todayStr()), siguenHoy: base.siguenHoy };
}

module.exports = { movimientoClientes, calcularMovimiento, temporadas };
