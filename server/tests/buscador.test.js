// El índice del buscador rápido: a quién encuentra y qué datos lleva.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-buscador';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-buscador-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { CuentaPadre, TablaCliente, Planificador } = require('../models');
const { indiceBuscador } = require('../services/buscador');
const { daysFromNow: D } = require('../utils/dateUtils');

before(async () => {
  await sequelize.sync();
  await CuentaPadre.bulkCreate([['M001', 40], ['M002', -2]].map(([cuentaId, d]) => ({ cuentaId, nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: D(d), credito: 14 })));
  await TablaCliente.bulkCreate([{ customerId: '1', nombre: 'Ana', apellido: 'Rojas', movil: '+57 300 000 0001' }, { customerId: '2', nombre: 'Bruno', apellido: 'Diaz' }]);
  const p = (idPantalla, customerId, nickname, d, x) => ({ idPantalla, cuentaId: idPantalla.split('-')[0], customerId, nickname, pantallas: 1, duracionReal: d == null ? null : D(d), finalizacion: D(-300), ...x });
  await Planificador.bulkCreate([p('M001-1', '1', 'ana1', 9, { nombre: 'Anita', apellido: 'Rojas' }), p('M001-2', '1', 'ana2', -3, { pantallas: 2 }), p('M001-3', null, 'Libre', null), p('M002-1', '7', 'celia', 5, { nombre: 'Celia', apellido: 'Paz' }), p('M002-2', null, 'sinid', 6, { nombre: 'Dora' })]);
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('clientes con o sin pantalla, y la que vence primero', async () => {
  const { clientes } = await indiceBuscador();
  assert.deepEqual(clientes.map(c => [c.id, c.nombre, c.dias, c.pantallas.length]), [['1', 'Ana Rojas', -3, 2], ['2', 'Bruno Diaz', null, 0], ['7', 'Celia Paz', 5, 1], ['pantalla:M002-2', 'Dora', 6, 1]]);
  assert.deepEqual(clientes.map(c => !!c.sinFicha), [false, false, false, true]);
  assert.deepEqual(clientes[0].nicks, ['ana1', 'Anita Rojas', 'ana2']);
  assert.equal(clientes[0].telefono, '573000000001');
});
test('cuentas con su fecha de Cuentas Padre y sus cupos', async () => {
  assert.deepEqual((await indiceBuscador()).cuentas, [{ id: 'M001', dias: 40, ocupadas: 3, libres: 1 }, { id: 'M002', dias: -2, ocupadas: 2, libres: 0 }]);
});
test('nunca lleva usuarios ni contraseñas', async () => {
  const todo = JSON.stringify(await indiceBuscador());
  assert.doesNotMatch(todo, /secret|usuario|contrasena/i);
});
