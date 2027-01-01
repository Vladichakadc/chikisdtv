// Fallas por equipo: la página y Chiki deben decir lo mismo, y comparar equipos por
// la parte de sus clientes que falló, no por cuántos reportes hubo.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { porEquipo } = require('../services/fallasEquipo');
const { elegirEquipos } = require('../services/equipoCliente');
const { lugarFalla, CAUSAS_FALLA } = require('../utils/catalogoFallas');

const uso = (equipo, desde, k) => Array.from({ length: k }, (_, i) => ({ customerId: String(desde + i), equipo }));
const pantallas = [...uso('Fire TV', 1, 20), ...uso('TV Box', 101, 5), ...uso('ONN', 201, 1), { customerId: '300', equipo: null }];
const falla = (id, equipo, mas) => ({ customerId: String(id), equipo, idPantalla: `M1-${id}`, tipo: 'Sin señal', ...mas });
const fallas = [falla(1, 'Fire TV'), falla(1, 'Fire TV'), falla(2, 'Fire TV'), falla(3, 'Fire TV', { solucionada: '2026-01-02' }), falla(101, 'TV Box'), falla(102, 'TV Box'), falla(201, 'ONN'), falla(300, null),
  { customerId: null, equipo: null, idPantalla: null, tipo: 'Sin señal' }, falla(999, 'TV Box')];

test('el equipo con más reportes no es el que más falla: cuenta la parte de sus clientes', () => {
  const g = porEquipo(fallas, pantallas);
  assert.deepEqual(g.map(x => [x.nombre, x.reportes, x.conFalla, x.clientes, x.pct]), [['TV Box', 3, 2, 5, 40], ['Fire TV', 4, 3, 20, 15], ['ONN', 1, 1, 1, 100], ['Equipo sin anotar', 1, 1, 1, 100]]);
  assert.equal(g[1].abiertas, 3);
});
test('la página calcula lo mismo', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'equipo-'));
  fs.copyFileSync(path.join(__dirname, '../../client/src/pages/admin/fallas/resumen.js'), path.join(dir, 'resumen.mjs'));
  const pagina = await import(pathToFileURL(path.join(dir, 'resumen.mjs')).href);
  assert.deepEqual(pagina.porEquipo(fallas, pantallas), porEquipo(fallas, pantallas));
  fs.rmSync(dir, { recursive: true, force: true });
});
test('el equipo es el del último pago que lo dice; si no, el que compró', () => {
  const m = elegirEquipos({ ventas: [{ customerId: '1', fecha: '2026-01-01', tipoFire: 'TV Box' }, { customerId: '1', fecha: '2026-05-01', tipoFire: 'Fire Stick 4K' }, { customerId: '1', fecha: '2026-06-01', tipoFire: '' }], compras: [{ customerId: '1', fecha: '2026-07-01', tipoFire: 'ONN' }, { customerId: '2', fecha: '2026-07-01', tipoFire: 'ONN 4K' }] });
  assert.deepEqual([...m], [['1', 'Fire TV'], ['2', 'ONN']]);
});
test('toda causa tiene su lugar, y sin causa no se adivina', () => {
  assert.equal(lugarFalla({ tipo: 'La aplicación no abre' }), 'Sin causa anotada');
  assert.equal(lugarFalla({ causa: 'Servidor del proveedor caído' }), 'Proveedor o servidor');
  assert.equal(lugarFalla({ causa: 'Versión de la aplicación con errores' }), 'La aplicación');
  assert.equal(lugarFalla({ causa: 'Cliente borró la aplicación' }), 'Uso del cliente');
  assert.ok(CAUSAS_FALLA.every(c => lugarFalla({ causa: c }) !== 'Sin causa anotada'));
});
