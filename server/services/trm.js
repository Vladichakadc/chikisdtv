// TRM oficial de un día: la certifica la Superintendencia Financiera y se publica en
// datos.gov.co. Cada tarde sale ya la del día siguiente y una sola cubre fines de semana
// y festivos: por eso se pide la que rige en la fecha, no la última publicada.
// Sin conexión se usa el dólar de la última recarga y se avisa (oficial: false).
const { Op } = require('sequelize');
const { CostoPantalla } = require('../models');
const { todayStr } = require('../utils/dateUtils');

const DATOS = 'https://www.datos.gov.co/resource/32sa-8pi3.json';
const ESPERA_MS = 5000, ATRASADA_MS = 15 * 60 * 1000, MAX_GUARDADAS = 200;
const guardadas = new Map(); // fecha → { valor, vence }

const esFecha = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f || '') && !Number.isNaN(Date.parse(f)) && new Date(f).toISOString().slice(0, 10) === f;

async function pedirOficial(fecha, pedir) {
  const q = new URLSearchParams({ $limit: '1', $order: 'vigenciadesde DESC', $where: `vigenciadesde <= '${fecha}T00:00:00'` });
  const r = await pedir(`${DATOS}?${q}`, { signal: AbortSignal.timeout(ESPERA_MS) });
  if (!r.ok) throw new Error(`datos.gov.co respondió ${r.status}`);
  const [fila] = await r.json(), trm = Number(fila?.valor), dia = (v) => String(v || '').slice(0, 10);
  if (!(trm > 0)) throw new Error('datos.gov.co no trajo un valor');
  return { trm, fuente: 'TRM oficial', oficial: true, desde: dia(fila.vigenciadesde), hasta: dia(fila.vigenciahasta) };
}

// La última recarga con dólar registrado hasta esa fecha
async function deLaUltimaRecarga(fecha) {
  const con = (extra) => CostoPantalla.findOne({ where: { trm: { [Op.gt]: 0 }, ...extra }, order: [['fecha', 'DESC'], ['id', 'DESC']], raw: true });
  const u = await con({ fecha: { [Op.lte]: fecha } }) || await con({});
  return u ? { trm: Number(u.trm), fuente: 'última recarga', oficial: false, desde: u.fecha || null, hasta: null } : { trm: null, fuente: null, oficial: false, desde: null, hasta: null };
}

// Una fecha que no se entiende o que aún no llega cuenta como hoy
async function trmDelDia(fecha, { pedir = fetch, hoy = todayStr() } = {}) {
  const dia = esFecha(fecha) && fecha <= hoy ? fecha : hoy;
  const g = guardadas.get(dia);
  if (g && Date.now() < g.vence) return { ...g.valor, fecha: dia };
  try {
    const valor = await pedirOficial(dia, pedir);
    if (guardadas.size >= MAX_GUARDADAS) guardadas.delete(guardadas.keys().next().value);
    // La de un día no cambia; si la que llegó ya venció, la fuente va atrasada y se vuelve a preguntar
    guardadas.set(dia, { valor, vence: valor.hasta >= dia ? Infinity : Date.now() + ATRASADA_MS });
    return { ...valor, fecha: dia };
  } catch (e) {
    console.warn('[TRM] Sin la oficial:', e.message);
    return { ...(g?.valor || await deLaUltimaRecarga(dia)), fecha: dia };
  }
}

module.exports = { trmDelDia, olvidar: () => guardadas.clear() };
