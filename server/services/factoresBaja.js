// ¿Quiénes se van más? y ¿en qué renovación se pierden?
//
// Parte de los mismos clientes, filtros y definición de «se fue» que Análisis
// Retención (services/retencion.js), para que las dos partes digan lo mismo.
//
// Reglas de los factores:
//   · Base       → clientes con servicio en los últimos 12 meses. Cuántos se
//                  fueron es el mismo número de «se van» de 12 meses.
//   · Cada grupo → % que se fue, contra el promedio de todos.
//   · Dato de antes, no de después: la antigüedad es la que tenía al empezar los
//     12 meses, y la compra del equipo, la del comienzo.
//   · Mismo tiempo para todos: quien se queda más alcanza a tener más fallas. Por
//     eso se miran solo los últimos 90 días de cada uno (antes de irse, o hasta hoy).
//   · Diferencia clara → la del grupo contra los demás sería rara por azar (menos
//     del 5 %). Lo demás «puede ser casualidad». Nunca es una causa.
const { Op } = require('sequelize');
const { Venta, VentaEquipo, TablaCliente, FallaCuenta } = require('../models');
const { analisisRetencion, mesesDePlan, sumarMeses, sumarMesesDia, mesesEntre } = require('./retencion');
const { familiaPlan } = require('./analisisPagos');
const { enCache } = require('../utils/cacheDashboard');
const { todayStr } = require('../utils/dateUtils');

const MIN_GRUPO = 5;     // con menos clientes un porcentaje engaña
const DIAS_TARDE = 5;    // igual que bot/riesgo.js
const MIN_RENOVACIONES = 3;
const DIAS_FALLA = 90;
const PASOS = 3;
const txt = (v) => String(v ?? '').trim();
const dia = (v) => txt(v).slice(0, 10);
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const diaMas = (f, n) => new Date(Date.parse(`${f}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const palabras = (t) => txt(t).toLowerCase().replace(/(^|\s)\S/g, x => x.toUpperCase());
const sinTildes = (t) => txt(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const mayus = (t) => (t ? t[0].toUpperCase() + t.slice(1).toLowerCase() : t);
const mediana = (l) => { const o = [...l].sort((a, b) => a - b); return o[Math.floor((o.length - 1) / 2)]; };

function equipoDe(t) {
  const s = txt(t).toLowerCase();
  if (!s) return null;
  if (/fire/.test(s)) return 'Fire TV';
  if (/onn/.test(s)) return 'ONN';
  if (/xiaomi|\bmi (tv|box)/.test(s)) return 'Xiaomi';
  if (/smart|samsung|\blg\b|\btv\b(?!.*box)/.test(s)) return 'Smart TV';
  if (/box|android/.test(s)) return 'TV Box';
  return mayus(txt(t));
}

// Días de demora de cada renovación, por cuenta del cliente: con varias
// pantallas los pagos se cruzan. Lo que pasa de 60 días es que se fue y volvió.
function demoras(ventas) {
  const porCuenta = new Map();
  for (const v of ventas) {
    const k = txt(v.nickname).toLowerCase();
    if (!porCuenta.has(k)) porCuenta.set(k, []);
    porCuenta.get(k).push(v);
  }
  const out = [];
  for (const l of porCuenta.values()) {
    for (let i = 1; i < l.length; i++) {
      const d = dias(sumarMesesDia(l[i - 1].fecha, mesesDePlan(l[i - 1].tipoPlan)), l[i].fecha);
      if (d > -20 && d < 60) out.push(d);
    }
  }
  return out;
}

// ¿La diferencia del grupo contra los demás sería rara por azar? Prueba exacta de
// Fisher: también vale con pocos clientes. Suma la probabilidad de todos los
// repartos posibles que serían igual de raros o más que el observado.
function esClara(si, n, totalSi, total) {
  const m = total - n;
  if (m < MIN_GRUPO || n < MIN_GRUPO) return false;
  const logF = [0];
  for (let i = 1; i <= total; i++) logF.push(logF[i - 1] + Math.log(i));
  const comb = (a, b) => logF[a] - logF[b] - logF[a - b];
  const prob = (k) => Math.exp(comb(n, k) + comb(m, totalSi - k) - comb(total, totalSi));
  const visto = prob(si);
  let p = 0;
  for (let k = Math.max(0, totalSi - m); k <= Math.min(n, totalSi); k++) { const x = prob(k); if (x <= visto * (1 + 1e-7)) p += x; }
  return p < 0.05;
}

function compararGrupos(clientes, de) {
  const grupos = new Map();
  let sinDato = 0;
  for (const c of clientes) {
    const nombre = de(c);
    if (!nombre) { sinDato += 1; continue; }
    const g = grupos.get(nombre) || { nombre, clientes: 0, seFueron: 0 };
    g.clientes += 1;
    if (!c.sigue) g.seFueron += 1;
    grupos.set(nombre, g);
  }
  const todos = [...grupos.values()], total = todos.reduce((s, g) => s + g.clientes, 0), fueron = todos.reduce((s, g) => s + g.seFueron, 0);
  const visibles = todos.filter(g => g.clientes >= MIN_GRUPO);
  const promedio = pct(fueron, total);
  return {
    clientes: total, seFueron: fueron, promedio, sinDato, pequenos: todos.length - visibles.length,
    grupos: visibles.map(g => ({ ...g, pct: pct(g.seFueron, g.clientes), dif: Math.round((pct(g.seFueron, g.clientes) - promedio) * 10) / 10, clara: esClara(g.seFueron, g.clientes, fueron, total) }))
      .sort((a, b) => b.pct - a.pct || b.clientes - a.clientes),
  };
}

// Renovaciones seguidas de un cliente. Con varias pantallas manda la primera:
// un pago muy anterior al vencimiento es de otra pantalla, no una renovación.
function renovacionesDe(ventas) {
  let vence = null, n = 0;
  for (const v of ventas) {
    const meses = mesesDePlan(v.tipoPlan);
    if (!vence) { vence = { fecha: sumarMesesDia(v.fecha, meses), meses }; continue; }
    if (v.fecha < diaMas(vence.fecha, vence.meses > 1 ? -30 : -12)) continue;
    n += 1;
    vence = { fecha: sumarMesesDia(v.fecha, meses), meses };
  }
  return n;
}

function calcularEmbudo(clientes) {
  const pasos = Array.from({ length: PASOS }, (_, i) => {
    const k = i + 1, llegaron = clientes.filter(c => c.renovaciones >= i);
    const renovaron = llegaron.filter(c => c.renovaciones >= k).length, noVolvieron = llegaron.filter(c => c.renovaciones === i && !c.sigue).length;
    // Quien aún tiene servicio pagado no ha fallado: todavía no le toca
    return { renovacion: k, llegaron: llegaron.length, renovaron, noVolvieron, pendientes: llegaron.length - renovaron - noVolvieron, pct: pct(renovaron, renovaron + noVolvieron) };
  });
  return { activaron: clientes.length, pasos };
}

// Cálculo puro. `base`: respuesta de calcularRetencion
function calcularFactores(base, { ventas = [], fichas = [], equipos = [], fallas = [], hoy }) {
  const tope = base.hasta, inicio = sumarMeses(tope, -11);
  const ficha = new Map(fichas.map(f => [txt(f.customerId), f]));
  const deCliente = new Map(base.clientes.map(c => [c.id, []]));
  for (const v of [...ventas].filter(v => v.fecha && v.tipoPago !== 'Cortesia' && dia(v.fecha) <= hoy).sort((a, b) => dia(a.fecha).localeCompare(dia(b.fecha)))) deCliente.get(txt(v.customerId))?.push({ ...v, fecha: dia(v.fecha) });
  const conEquipo = new Map();
  for (const e of equipos) { const id = txt(e.customerId); if (id && (!conEquipo.has(id) || dia(e.fecha) < conEquipo.get(id))) conEquipo.set(id, dia(e.fecha)); }
  const conFalla = new Map();
  let primera = null;
  for (const f of fallas) {
    const fecha = dia(f.fecha);
    if (!fecha || fecha > hoy) continue;
    let ids = [];
    try { ids = JSON.parse(f.clientes || '[]').map(txt); } catch { /* registro antiguo sin la lista de afectados */ }
    if (!primera || fecha < primera) primera = fecha;
    for (const id of new Set([txt(f.customerId), ...ids].filter(Boolean))) { if (!conFalla.has(id)) conFalla.set(id, []); conFalla.get(id).push(fecha); }
  }
  // Solo clientes cuyos 90 días finales caben completos en el tiempo en que ya se
  // anotaban fallas: de los demás no se sabe
  const desdeFallas = primera && diaMas(primera, DIAS_FALLA);
  const nombrePais = new Map();
  for (const c of base.clientes) { const k = sinTildes(c.pais), m = nombrePais.get(k) || new Map(), n = palabras(c.pais); nombrePais.set(k, m.set(n, (m.get(n) || 0) + 1)); }
  const pais = (c) => [...nombrePais.get(sinTildes(c.pais))].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0], 'es'))[0][0];

  const todos = base.clientes.map((c) => {
    const l = deCliente.get(c.id), ultima = l.at(-1), fin = c.sigue ? hoy : c.vence, d = demoras(l), f = ficha.get(c.id);
    return {
      ...c, ultima, fin, renovaciones: renovacionesDe(l),
      demora: d.length >= MIN_RENOVACIONES ? mediana(d) : null,
      canal: txt(f?.canal) || (txt(f?.referido) ? 'Referido' : null),
      compro: conEquipo.has(c.id) && conEquipo.get(c.id).slice(0, 7) <= sumarMeses(c.activo, 1),
      fallo: (conFalla.get(c.id) || []).some(x => x > diaMas(fin, -DIAS_FALLA) && x <= fin),
    };
  });
  const enBase = todos.filter(c => c.sigue || sumarMeses(c.hasta, 1) >= inicio);
  const antiguedad = (c) => {
    const m = mesesEntre(c.activo, inicio);
    return m < 12 ? 'Llevaba menos de 1 año' : m < 24 ? 'Llevaba 1 a 2 años' : 'Llevaba más de 2 años';
  };
  const pantallas = (c) => { const n = Number(c.ultima?.pantallas) || 1; return n === 1 ? '1 pantalla' : n === 2 ? '2 pantallas' : '3 o más pantallas'; };
  const defs = [
    ['plan', 'Plan que tenía', (c) => c.ultima && familiaPlan(c.ultima.tipoPlan)],
    ['antiguedad', 'Antigüedad', antiguedad, 'Solo quienes ya estaban hace 12 meses: los que llegaron después han tenido menos tiempo para irse.', (c) => c.activo < inicio],
    ['pago', 'Cómo paga', (c) => (c.demora == null ? null : c.demora >= DIAS_TARDE ? 'Suele pagar tarde' : 'Paga a tiempo'), `Tarde: ${DIAS_TARDE} días o más en la mitad de sus renovaciones. Solo quienes han renovado ${MIN_RENOVACIONES} veces.`],
    ['fallas', 'Fallas del servicio', (c) => (c.fallo ? 'Tuvo fallas al final' : 'Sin fallas al final'), `En sus últimos ${DIAS_FALLA} días con servicio, antes de irse o hasta hoy.`, desdeFallas && ((c) => c.fin >= desdeFallas)],
    ['equipo', 'Equipo donde lo ve', (c) => equipoDe([...(deCliente.get(c.id) || [])].reverse().find(v => txt(v.tipoFire))?.tipoFire)],
    ['compro', 'Compra de equipo', (c) => (c.compro ? 'Te compró el equipo al empezar' : 'No te lo compró al empezar')],
    ['canal', 'Cómo llegó', (c) => c.canal && mayus(c.canal)],
    ['tipo', 'Tipo de cliente', (c) => (c.tipo === 'Sin tipo' ? null : mayus(c.tipo))],
    ['pantallas', 'Pantallas', pantallas],
    ['pais', 'País', (c) => (c.pais === 'Sin país' ? null : pais(c))],
  ];
  const factores = defs.filter(([clave]) => clave !== 'fallas' || desdeFallas).map(([clave, titulo, de, nota, entra]) => ({
    clave, titulo, nota: nota || null, ...compararGrupos(entra ? enBase.filter(entra) : enBase, de),
  }));
  // Con un solo grupo no hay nada que comparar
  const utiles = factores.filter(f => f.grupos.length > 1);
  const peso = (f) => Math.max(...f.grupos.map(g => (g.clara ? 1000 : 0) + Math.abs(g.dif)));
  return {
    desde: inicio, hasta: tope, clientes: enBase.length, seFueron: enBase.filter(c => !c.sigue).length,
    promedio: pct(enBase.filter(c => !c.sigue).length, enBase.length), minGrupo: MIN_GRUPO,
    factores: utiles.sort((a, b) => peso(b) - peso(a)),
    sinComparar: factores.filter(f => f.grupos.length < 2).map(f => f.titulo),
    embudo: calcularEmbudo(todos),
  };
}

async function factoresBaja({ filtros = {} } = {}) {
  const [base, tablas] = await Promise.all([analisisRetencion({ filtros }), enCache('factores-baja', async () => {
    const [ventas, fichas, equipos, fallas] = await Promise.all([
      Venta.findAll({ attributes: ['customerId', 'nickname', 'fecha', 'tipoPago', 'tipoPlan', 'tipoFire', 'pantallas'], where: { fecha: { [Op.not]: null } }, raw: true }),
      TablaCliente.findAll({ attributes: ['customerId', 'canal', 'referido'], raw: true }),
      VentaEquipo.findAll({ attributes: ['customerId', 'fecha'], raw: true }),
      FallaCuenta.findAll({ attributes: ['customerId', 'clientes', 'fecha'], raw: true }),
    ]);
    return { ventas, fichas, equipos, fallas };
  })]);
  return calcularFactores(base, { ...tablas, hoy: todayStr() });
}

module.exports = { factoresBaja, calcularFactores, calcularEmbudo, renovacionesDe, compararGrupos, equipoDe };
