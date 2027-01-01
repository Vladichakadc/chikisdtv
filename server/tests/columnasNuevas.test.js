// Una base que ya existía debe recibir las columnas nuevas al arrancar. Las demás
// pruebas crean la base desde cero y no lo verían: aquí se parte de tablas viejas.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-columnas-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');
const sequelize = require('../config/database');
const { MetaMes } = require('../models');
const { ensureModelColumns } = require('../utils/ensureModelColumns');
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('metas: la tabla antigua gana renovaciones y recuperados sin perder lo guardado', async () => {
  await sequelize.query('CREATE TABLE metas_mes (mes VARCHAR(255) PRIMARY KEY, ingresos FLOAT, activaciones INTEGER, createdAt DATETIME NOT NULL, updatedAt DATETIME NOT NULL)');
  await sequelize.query("INSERT INTO metas_mes VALUES ('2026-12', 900000, 4, '2026-12-01', '2026-12-01')");
  await sequelize.sync();
  await assert.rejects(MetaMes.findAll({ raw: true })); // sin la migración, la consulta falla
  assert.deepEqual(await ensureModelColumns(MetaMes), ['renovaciones', 'recuperados']);
  assert.deepEqual(await ensureModelColumns(MetaMes), []);
  const [m] = await MetaMes.findAll({ raw: true });
  assert.deepEqual([m.ingresos, m.activaciones, m.renovaciones], [900000, 4, null]);
});

test('el servidor la migra al arrancar', () => {
  assert.match(fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8'), /await ensureModelColumns\(MetaMes\)/);
});
