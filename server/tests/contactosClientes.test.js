// Teléfonos de los contactos del celular → ficha del cliente.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const dbFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-contactos-')), 'test.sqlite');
process.env.DATABASE_PATH = dbFile;
const sequelize = require('../config/database');
const { TablaCliente, Client } = require('../models');
const { telefonosCuenta, guardarTelefonos } = require('../services/contactosClientes');

before(async () => {
  await sequelize.sync();
  await TablaCliente.bulkCreate([{ customerId: '1', nombre: 'Ana' }, { customerId: '2', nombre: 'Luis', movil: '3000000000' }, { customerId: '3', nombre: 'Eva', movil: '+57 ' }]);
  await Client.create({ customerId: '2', name: 'Luis', email: 'l@x.co', phone: '3000000000', password: 'x' });
});
after(async () => { await sequelize.close(); fs.rmSync(path.dirname(dbFile), { recursive: true, force: true }); });

const nuevo = '+57 311 111 1111';
const cambioLuis = { customerId: '2', antes: { movil: '3000000000', phone: '3000000000' }, ahora: { movil: nuevo, phone: nuevo } };

test('guarda el móvil y también el teléfono de la cuenta, que es el que usa WhatsApp', async () => {
  assert.deepEqual(await telefonosCuenta(), { 2: '3000000000' });
  const r = await guardarTelefonos({ cambios: [{ customerId: '1', antes: { movil: '' }, ahora: { movil: nuevo } }, { customerId: '3', antes: { movil: '+57 ' }, ahora: { movil: nuevo } }, cambioLuis] });
  assert.deepEqual(r, { hechos: ['1', '3', '2'], omitidos: [] });
  assert.equal((await TablaCliente.findByPk('1')).movil, nuevo);
  assert.equal((await Client.findOne({ where: { customerId: '2' } })).phone, nuevo);
});

test('no pisa un teléfono que cambió entre tanto ni crea clientes', async () => {
  const r = await guardarTelefonos({ cambios: [{ customerId: '1', antes: { movil: '' }, ahora: { movil: '+57 322 222 2222' } }, { customerId: '99', antes: {}, ahora: { movil: nuevo } }] });
  assert.deepEqual(r, { hechos: [], omitidos: ['1', '99'] });
  assert.equal(await TablaCliente.count(), 3);
});

test('deshacer deja los teléfonos como estaban', async () => {
  await guardarTelefonos({ deshacer: true, cambios: [{ customerId: '1', antes: { movil: nuevo }, ahora: { movil: '' } }, { customerId: '2', antes: cambioLuis.ahora, ahora: cambioLuis.antes }] });
  assert.equal((await TablaCliente.findByPk('1')).movil, null);
  assert.equal((await TablaCliente.findByPk('2')).movil, '3000000000');
  assert.equal((await Client.findOne({ where: { customerId: '2' } })).phone, '3000000000');
});

test('rechaza listas vacías, repetidos, números sin indicativo y datos raros', async () => {
  const c = (ahora) => ({ customerId: '1', antes: {}, ahora });
  for (const cambios of [undefined, [], [c({ movil: nuevo }), c({ movil: nuevo })], [c({ movil: '3001234567' })], [c({ movil: '' })], [c({ movil: { a: 1 } })], [{ customerId: '1', ahora: { movil: nuevo } }], [null]]) {
    await assert.rejects(guardarTelefonos({ cambios }), { status: 400 });
  }
});
