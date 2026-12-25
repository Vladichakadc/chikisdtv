// Cantidad del Inventario de Equipos: límites en alta y edición (BD temporal).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-inventario-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const express = require('express');
const sequelize = require('../config/database');
const { InventarioEquipo } = require('../models');

let base; let server;
const api = async (metodo, ruta, body) => {
  const r = await fetch(base + ruta, { method: metodo, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};

before(async () => {
  await sequelize.sync();
  await InventarioEquipo.create({ idInventario: 'in900', descripcion: 'Lote antiguo', cantidad: 60, costoUniCOP: 1000 });
  const app = express();
  app.use(express.json());
  app.use(require('../routes/admin/inventarioEquipos'));
  await new Promise(r => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise(r => server.close(r));
  await sequelize.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('alta: rechaza cantidades fuera de 1–50 o no enteras', async () => {
  for (const cantidad of [0, -5, 51, 1.5, 'abc']) {
    const { status } = await api('POST', '/inventario-equipos', { idInventario: 'in001', descripcion: 'Fire TV HD', cantidad });
    assert.equal(status, 400, `cantidad ${cantidad}`);
  }
  assert.equal(await InventarioEquipo.count({ where: { idInventario: 'in001' } }), 0);
});

test('alta: acepta los extremos y usa 1 por defecto', async () => {
  assert.equal((await api('POST', '/inventario-equipos', { idInventario: 'in001', descripcion: 'A', cantidad: '1' })).status, 201);
  assert.equal((await api('POST', '/inventario-equipos', { idInventario: 'in002', descripcion: 'B', cantidad: '50' })).status, 201);
  const { body } = await api('POST', '/inventario-equipos', { idInventario: 'in003', descripcion: 'C' });
  assert.equal(body.cantidad, 1);
});

test('edición: rechaza un cambio inválido y no altera el registro', async () => {
  assert.equal((await api('PUT', '/inventario-equipos/in001', { cantidad: '-2' })).status, 400);
  assert.equal((await InventarioEquipo.findByPk('in001')).cantidad, 1);
});

test('edición: un registro antiguo fuera de rango se puede editar sin tocar su cantidad', async () => {
  const { status, body } = await api('PUT', '/inventario-equipos/in900', { cantidad: '60', proveedor: 'Amazon' });
  assert.equal(status, 200);
  assert.equal(body.cantidad, 60);
  assert.equal(body.proveedor, 'Amazon');
});
