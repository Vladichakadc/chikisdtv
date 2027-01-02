// Un mismo equipo escrito de varias formas es uno solo. Copia de la regla del
// navegador (client/src/utils/equipos.js): si cambia una, cambia la otra.
const sinTildes = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const ALIAS = {
  watchonn4kchina: 'watchonnchina', firetvstickhd: 'firetvhd', firetvsticklite: 'firetvlite',
  firetvstick4k: 'firetv4k', firetvstick4kmax: 'firetv4kmax',
};
function claveEquipo(nombre) {
  const base = sinTildes(nombre).replace(/[^a-z0-9]/g, '');
  return ALIAS[base] || base;
}

// Devuelve una función que cambia cada nombre por la forma más usada de escribirlo
function unificarNombres(nombres, vacio) {
  const formas = new Map();
  for (const n of nombres) {
    const nombre = String(n ?? '').trim(), c = claveEquipo(nombre);
    if (!c) continue;
    if (!formas.has(c)) formas.set(c, new Map());
    formas.get(c).set(nombre, (formas.get(c).get(nombre) || 0) + 1);
  }
  const elegida = new Map([...formas].map(([c, m]) => [c, [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))[0][0]]));
  return (n) => elegida.get(claveEquipo(n)) || vacio;
}

// "vendido", "VENDIDO" y "Vendido" son el mismo estado
const ESTADOS = ['En Bodega', 'Vendido', 'Averiado', 'En Garantía'];
const estadoEquipo = (estado) => {
  const t = String(estado ?? '').trim();
  return ESTADOS.find((e) => sinTildes(e) === sinTildes(t)) || t || 'Vendido';
};

module.exports = { claveEquipo, unificarNombres, estadoEquipo };
