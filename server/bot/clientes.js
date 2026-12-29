// Busca clientes por nombre, nickname o ID en la Tabla de Clientes y el Planificador.
const { TablaCliente, Planificador } = require('../models');
const { esLibre } = require('../services/servicioClientes');
const { nombreCompleto } = require('../services/fallasCuenta');
const { unidades } = require('../services/filasPlanificador');
const { palabras, ruta } = require('./texto');

const txt = (v) => String(v ?? '').trim();

function coincidencias(tokens, { tabla, pantallas }, { completas = false } = {}) {
  const clientes = new Map();
  const de = (id, base) => {
    if (!clientes.has(id)) clientes.set(id, { customerId: id, nombre: [base.nombre, base.apellido].map(txt).filter(Boolean).join(' '), nicknames: [] });
    return clientes.get(id);
  };
  for (const c of tabla) if (txt(c.customerId)) de(txt(c.customerId), c);
  for (const p of pantallas) {
    if (!txt(p.customerId) || esLibre(p.nickname)) continue;
    const c = de(txt(p.customerId), p);
    c.nombre ||= [p.nombre, p.apellido].map(txt).filter(Boolean).join(' ');
    c.nicknames.push(txt(p.nickname));
  }
  if (!tokens) return [...clientes.values()]; // todos, para buscar nombres parecidos
  if (!tokens.length) return [];
  if (tokens.length === 1) {
    const exacto = [...clientes.values()].find(c => c.customerId.toLowerCase() === tokens[0]);
    if (exacto) return [exacto];
  }
  // "Luis Gómez 1002": el ID deja claro cuál de los dos es
  const conId = tokens.length > 1 && [...clientes.values()].find(c => tokens.includes(c.customerId.toLowerCase()) && tokens.every(t => t === c.customerId.toLowerCase() || palabras([c.nombre, ...c.nicknames].join(' ')).includes(t)));
  if (conId) return [conId];
  const puntos = (c) => {
    const suyas = palabras([c.nombre, ...c.nicknames].join(' '));
    // Todas las palabras pedidas deben estar; completa vale más que empezada
    let total = 0;
    for (const t of tokens) {
      if (suyas.includes(t)) total += 2;
      else if (!completas && t.length >= 3 && suyas.some(s => s.startsWith(t))) total += 1;
      else return 0;
    }
    return total;
  };
  const hallados = [...clientes.values()].map(c => ({ c, n: puntos(c) })).filter(x => x.n);
  const mejor = Math.max(0, ...hallados.map(x => x.n));
  return hallados.filter(x => x.n === mejor).map(x => x.c).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

// `completas`: solo palabras enteras, para no confundir una palabra común con un nombre
async function buscarClientes(tokens, opciones) {
  const [tabla, pantallas] = await Promise.all([
    TablaCliente.findAll({ attributes: ['customerId', 'nombre', 'apellido'], raw: true }),
    Planificador.findAll({ attributes: ['customerId', 'nombre', 'apellido', 'nickname'], raw: true }),
  ]);
  return coincidencias(tokens, { tabla, pantallas }, opciones);
}

const nPantallas = (n) => `${n} pantalla${n === 1 ? '' : 's'}`;
const nClientes = (n) => `${n} cliente${n === 1 ? '' : 's'}`;
// Una fila por cliente aunque tenga varias pantallas
function porCliente(pantallas, detalle, cumple = () => true) {
  const m = new Map();
  for (const p of pantallas) {
    const clave = String(p.customerId || '').trim() || `p:${p.idPantalla}`;
    if (!m.has(clave)) m.set(clave, []);
    m.get(clave).push(p);
  }
  return [...m.values()].filter(cumple).map(ps => ({ titulo: nombreCompleto(ps[0]) || ps[0].idPantalla, detalle: detalle(ps), a: ruta(ps[0].customerId) }));
}
const cuantasPantallas = (ps) => ps.reduce((s, p) => s + unidades(p), 0);
const conPantallas = (texto, ps) => (cuantasPantallas(ps) > 1 ? `${texto} · ${nPantallas(cuantasPantallas(ps))}` : texto);

module.exports = { buscarClientes, coincidencias, porCliente, conPantallas, cuantasPantallas, nPantallas, nClientes };
