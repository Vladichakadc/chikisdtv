const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { claveEquipo, unificarNombres, estadoEquipo } = require('../utils/nombreEquipo');

test('un equipo escrito de varias formas es uno solo y el estado no se repite', () => {
  const nombre = unificarNombres(['Fire TV 4K MAX', 'Fire TV 4K MAX', 'FireTV Stick 4K Max'], 'Sin referencia');
  assert.equal(nombre('fire tv 4kmax'), 'Fire TV 4K MAX');
  assert.equal(nombre(null), 'Sin referencia');
  assert.deepEqual(['vendido', 'EN GARANTIA', ' en bodega ', '', 'Prestado'].map(estadoEquipo), ['Vendido', 'En Garantía', 'En Bodega', 'Vendido', 'Prestado']);
});

test('el servidor y el navegador usan los mismos nombres históricos', () => {
  const codigo = fs.readFileSync(path.join(__dirname, '../../client/src/utils/equipos.js'), 'utf8');
  const pares = [...codigo.match(/ALIAS = \{([\s\S]*?)\}/)[1].matchAll(/(\w+): '(\w+)'/g)];
  assert.ok(pares.length >= 5);
  for (const [, de, a] of pares) assert.equal(claveEquipo(de), a);
  const servidor = fs.readFileSync(path.join(__dirname, '../utils/nombreEquipo.js'), 'utf8').match(/ALIAS = \{([\s\S]*?)\}/)[1];
  assert.equal([...servidor.matchAll(/(\w+): '/g)].length, pares.length);
});
