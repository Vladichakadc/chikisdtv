// "Individual", "Familiar" y "Final" son el mismo tipo de cliente: se guarda "Final"
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const dbFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-tipo-')), 'test.sqlite');
process.env.DATABASE_PATH = dbFile;
const sequelize = require('../config/database');
const { Venta, VentaEquipo, Baja, TablaCliente } = require('../models');
const { unificarTipoCliente, unificarTiposGuardados } = require('../utils/tipoCliente');

before(async () => { await sequelize.sync(); });
after(async () => { await sequelize.close(); fs.rmSync(path.dirname(dbFile), { recursive: true, force: true }); });

test('la regla: individual = familiar = final; los demás no se mezclan y el vacío no se inventa', () => {
  for (const v of ['Individual', 'individual ', 'INDIVIDUALES', 'final', 'Cliente final', ' Cliente individual', 'Familiar', 'familiares ']) assert.equal(unificarTipoCliente(v), 'Final', v);
  assert.equal(unificarTipoCliente('revendedor '), 'Revendedor');
  assert.equal(unificarTipoCliente(' Empresa '), 'Empresa');
  assert.equal(unificarTipoCliente(null), null);
  assert.equal(unificarTipoCliente('  '), '');
});

test('al guardar, importar o editar queda "Final" en las cuatro tablas', async () => {
  assert.equal((await Venta.create({ idVM: 'T1', tipoPantalla: 'Individual' })).tipoPantalla, 'Final');
  assert.equal((await Baja.create({ idBaja: 'BT1', tipoPantalla: 'individual' })).tipoPantalla, 'Final');
  assert.equal(VentaEquipo.build({ tipoPantalla: 'Individual' }).tipoPantalla, 'Final');
  await TablaCliente.bulkCreate([{ customerId: '1', nombre: 'Ana', tipoCliente: 'Individual' }, { customerId: '2', nombre: 'Beto', tipoCliente: 'Revendedor' }]);
  const c = await TablaCliente.findByPk('2');
  await c.update({ tipoCliente: 'Individual' });
  assert.deepEqual((await TablaCliente.findAll({ raw: true, order: ['customerId'] })).map(f => f.tipoCliente), ['Final', 'Final']);
});

const sucias = () => sequelize.query("INSERT INTO ventas (idVM, tipoPantalla, createdAt, updatedAt) VALUES ('S1','Individual',datetime('now'),datetime('now')), ('S2','individual ',datetime('now'),datetime('now')), ('S5','Familiar',datetime('now'),datetime('now')), ('S3','Revendedor',datetime('now'),datetime('now')), ('S4',NULL,datetime('now'),datetime('now'))");
const tipos = async () => (await sequelize.query("SELECT tipoPantalla t FROM ventas WHERE idVM LIKE 'S%' ORDER BY idVM"))[0].map(f => f.t);

test('lo ya guardado: sin copia de seguridad no cambia nada; con copia se corrige una sola vez', async () => {
  await sucias();
  await assert.rejects(unificarTiposGuardados(sequelize, async () => { throw new Error('sin copia'); }), /sin copia/);
  assert.deepEqual(await tipos(), ['Individual', 'individual ', 'Revendedor', null, 'Familiar']);

  let copias = 0;
  const cambios = await unificarTiposGuardados(sequelize, async () => { copias += 1; });
  assert.equal(cambios.reduce((s, c) => s + c.n, 0), 3);
  assert.deepEqual(await tipos(), ['Final', 'Final', 'Revendedor', null, 'Final']);
  assert.deepEqual(await unificarTiposGuardados(sequelize, async () => { copias += 1; }), []);
  assert.equal(copias, 1); // sin cambios pendientes no pide copia
});
