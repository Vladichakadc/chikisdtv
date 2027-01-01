// Árbol de descomposición de bajas y de fallas: se abren por el dato que se elija
// (país, equipo, plan, motivo…) y cada grupo se vuelve a partir por otro. Los grupos
// siempre suman el total de donde salen, y al final están los casos uno por uno.
// Bajas: las de Análisis de Bajas, sin los cambios de cuenta. Fallas: todos los
// registros de Fallas y Soporte. El operador de internet no se guarda en ninguna.
const { Baja, TablaCliente } = require('../models');
const { bajasConVentas } = require('./analisisBajas');
const { familiaPlan } = require('./analisisPagos');
const { fallasCuenta } = require('./fallasCuenta');
const { equiposPorCliente } = require('./equipoCliente');
const { equipoDe } = require('./factoresBaja');
const { enCache } = require('../utils/cacheDashboard');
const { todayStr } = require('../utils/dateUtils');
const { nombrador } = require('../utils/lugares');

const txt = (v) => String(v ?? '').trim();
const mayus = (t) => (t ? t[0].toUpperCase() + t.slice(1).toLowerCase() : t);
const MAX_GRUPOS = 8, MAX_CASOS = 60;
const DIMENSIONES = {
  bajas: [['motivo', 'Motivo'], ['plan', 'Plan'], ['equipo', 'Equipo'], ['pais', 'País'], ['ciudad', 'Ciudad'], ['tiempo', 'Tiempo que duró'], ['canal', 'Cómo llegó'], ['cliente', 'Tipo de cliente'], ['regreso', '¿Volvió?']],
  fallas: [['tipo', 'Qué pasó'], ['lugar', 'Dónde estuvo el problema'], ['causa', 'Causa'], ['equipo', 'Equipo'], ['cuenta', 'Cuenta padre'], ['pais', 'País'], ['ciudad', 'Ciudad'], ['estado', 'Estado']],
};
// Meses hasta hoy; 0 = todo el historial
const PERIODOS = { tres: 3, doce: 12, todo: 0 };
const tiempoDe = (m) => (m == null ? 'Sin dato' : m < 3 ? 'Menos de 3 meses' : m < 6 ? '3 a 6 meses' : m < 12 ? '6 a 12 meses' : 'Un año o más');

async function fichas() {
  const l = await TablaCliente.findAll({ attributes: ['customerId', 'pais', 'ciudad', 'canal', 'referido', 'tipoCliente'], raw: true });
  const pais = nombrador(l.map(f => f.pais)), ciudad = nombrador(l.map(f => f.ciudad)), m = new Map(l.map(f => [txt(f.customerId), f]));
  return (id) => { const f = m.get(txt(id)) || {}; return { pais: pais(f.pais) || 'Sin país', ciudad: ciudad(f.ciudad) || 'Sin ciudad', canal: mayus(txt(f.canal)) || (txt(f.referido) ? 'Referido' : 'Sin dato'), cliente: mayus(txt(f.tipoCliente)) || 'Sin tipo' }; };
}
const filasBajas = () => enCache('arbol-bajas', async () => {
  const [filas, crudas, ficha, equipos] = await Promise.all([bajasConVentas(), Baja.findAll({ attributes: ['id', 'tipoFire'], raw: true }), fichas(), equiposPorCliente()]), fire = new Map(crudas.map(b => [b.id, equipoDe(b.tipoFire)]));
  return filas.filter(f => f.fechaBaja && f.categoria !== 'cambio_cuenta').map(f => ({
    fecha: f.fechaBaja, id: f.customerId, nombre: f.nombre || f.nickname || 'Sin nombre', nota: f.motivoTexto || 'Sin motivo registrado', ...ficha(f.customerId),
    motivo: f.categoriaNombre, plan: f.tipoPlan === 'Sin plan' ? 'Sin plan' : familiaPlan(f.tipoPlan), equipo: fire.get(f.id) || equipos.get(txt(f.customerId)) || 'Sin anotar', tiempo: tiempoDe(f.vidaMeses), regreso: f.recuperado ? 'Volvió' : 'No ha vuelto',
  }));
});
const filasFallas = () => enCache('arbol-fallas', async () => {
  const [{ fallas }, ficha] = await Promise.all([fallasCuenta(), fichas()]);
  // Si cayó toda la cuenta, no es de un equipo ni de una ciudad
  const toda = { equipo: 'Toda la cuenta', pais: 'Toda la cuenta', ciudad: 'Toda la cuenta' };
  return fallas.map(f => ({
    fecha: f.fecha, id: f.customerId || null, nombre: f.cliente || `Cuenta ${f.cuentaId}`, nota: f.tipo, tipo: f.tipo, lugar: f.lugar, causa: f.causa || 'Sin causa anotada', cuenta: f.cuentaId, estado: f.solucionada ? 'Arreglada' : 'Sin arreglar',
    ...(f.idPantalla ? { ...(({ pais, ciudad }) => ({ pais, ciudad }))(ficha(f.customerId)), equipo: f.equipo || 'Sin anotar' } : toda),
  }));
});

function desdeDe(periodo, hoy) {
  const n = PERIODOS[periodo];
  if (!n) return null;
  const d = new Date(`${hoy}T12:00:00`); d.setMonth(d.getMonth() - n);
  return d.toLocaleDateString('en-CA');
}
function abrir(filas, { de, periodo = 'doce', camino = [] }, hoy) {
  const desde = desdeDe(periodo, hoy);
  let quedan = filas.filter(f => f.fecha <= hoy && (!desde || f.fecha > desde));
  const total = quedan.length, niveles = [{ dim: null, valor: de === 'bajas' ? 'Todas las bajas' : 'Todas las fallas', casos: total }];
  for (const { dim, valor } of camino) { quedan = quedan.filter(f => f[dim] === valor); niveles.push({ dim, valor, casos: quedan.length }); }
  const usadas = new Set(camino.map(c => c.dim)), parte = (n) => (quedan.length ? Math.round((n / quedan.length) * 1000) / 10 : 0);
  const dimensiones = DIMENSIONES[de].filter(([k]) => !usadas.has(k)).map(([clave, nombre]) => {
    const m = new Map();
    for (const f of quedan) m.set(f[clave], (m.get(f[clave]) || 0) + 1);
    const todos = [...m].map(([valor, casos]) => ({ valor, casos, pct: parte(casos) })).sort((a, b) => b.casos - a.casos || String(a.valor).localeCompare(String(b.valor), 'es'));
    const corte = todos.length > MAX_GRUPOS + 1 ? MAX_GRUPOS : todos.length, resto = todos.slice(corte), n = resto.reduce((s, g) => s + g.casos, 0);
    return { clave, nombre, grupos: todos.slice(0, corte), resto: resto.length ? { grupos: resto.length, casos: n, pct: parte(n) } : null };
  });
  return { desde, total, niveles, dimensiones, casos: [...quedan].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, MAX_CASOS).map(({ fecha, id, nombre, nota }) => ({ fecha, id, nombre, nota })) };
}

// Lo que llega en la URL; null si no tiene la forma esperada
function leerCasos({ de, periodo = 'doce', camino }) {
  if (!Object.hasOwn(DIMENSIONES, String(de)) || !Object.hasOwn(PERIODOS, String(periodo))) return null;
  let pasos = [];
  if (camino) { try { pasos = JSON.parse(camino); } catch { return null; } }
  const claves = DIMENSIONES[de].map(([k]) => k);
  if (!Array.isArray(pasos) || pasos.length > claves.length || pasos.some(p => !p || !claves.includes(p.dim) || typeof p.valor !== 'string') || new Set(pasos.map(p => p.dim)).size !== pasos.length) return null;
  return { de, periodo, camino: pasos.map(({ dim, valor }) => ({ dim, valor })) };
}
const arbolCasos = async (o) => abrir(await (o.de === 'bajas' ? filasBajas() : filasFallas()), o, todayStr());

module.exports = { arbolCasos, abrir, leerCasos, DIMENSIONES };
