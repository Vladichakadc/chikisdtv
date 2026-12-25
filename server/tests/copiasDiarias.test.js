// Copia diaria: consistente, verificada, con rotación, y restauración por variable de entorno.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chikis-copia's-"));
const DB = path.join(dir, 'test.sqlite');
process.env.DATABASE_PATH = DB;
const express = require('express');
const sequelize = require('../config/database');
const { Client } = require('../models');
const { copiaDelDia, estadoCopias, rutaDeCopia, fechasAConservar, restaurarSiSePidio, DIR } = require('../services/copiasDiarias');
const { todayStr } = require('../utils/dateUtils');

const hoy = todayStr();
const archivo = (f) => path.join(DIR, `chikisdtv-${f}.sqlite`);
const cliente = (n) => ({ name: n, email: `${n}@x.co`, password: 'x', customerId: n });
let server; let base;

before(async () => {
  await sequelize.query('PRAGMA journal_mode = WAL');
  await sequelize.sync();
  await Client.create(cliente('uno'));
  const app = express().use(require('../routes/admin/backup'));
  await new Promise(r => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('conserva las últimas 14 y la primera de cada uno de los últimos 6 meses', () => {
  const fechas = Array.from({ length: 300 }, (_, i) => new Date(Date.UTC(2026, 0, 5 + i)).toISOString().slice(0, 10));
  const c = [...fechasAConservar(fechas)].sort(); // termina el 2026-10-31
  assert.equal(c.length, 14 + 6);
  assert.deepEqual(c.slice(0, 6), ['2026-05-01', '2026-06-01', '2026-07-01', '2026-08-01', '2026-09-01', '2026-10-01']);
  assert.equal(c.at(-1), fechas.at(-1));
  assert.deepEqual([...fechasAConservar(['2026-12-25'])], ['2026-12-25']);
});

test('hace una sola copia por día, borra las que sobran y no toca otros archivos', async () => {
  fs.mkdirSync(DIR, { recursive: true });
  for (let i = 1; i <= 28; i++) fs.writeFileSync(archivo(`2020-02-${String(i).padStart(2, '0')}`), 'x');
  fs.writeFileSync(path.join(DIR, 'otro.txt'), 'x');
  await Promise.all([copiaDelDia(), copiaDelDia()]);
  const e = estadoCopias();
  assert.equal(e.error, null);
  assert.equal(e.copias[0].fecha, hoy);
  assert.equal(e.copias.length, 15); // 14 últimas + la primera de febrero
  assert.ok(fs.existsSync(path.join(DIR, 'otro.txt')));
  const antes = fs.statSync(archivo(hoy)).mtimeMs;
  await copiaDelDia();
  assert.equal(fs.statSync(archivo(hoy)).mtimeMs, antes);
});

test('lista y descarga copias; rechaza nombres que no son de una copia', async () => {
  const lista = await (await fetch(`${base}/backup/copias`)).json();
  assert.equal(lista.copias[0].fecha, hoy);
  const r = await fetch(`${base}/backup/copias/${lista.copias[0].nombre}`);
  assert.equal(Buffer.from(await r.arrayBuffer()).subarray(0, 15).toString(), 'SQLite format 3');
  for (const n of ['otro.txt', '..%2F..%2Ftest.sqlite', 'chikisdtv-2019-01-01.sqlite']) assert.equal((await fetch(`${base}/backup/copias/${n}`)).status, 404);
  assert.equal(rutaDeCopia('../../test.sqlite'), null);
});

test('si la copia falla lo informa, no deja restos y conserva las anteriores', async () => {
  const guardada = `${archivo(hoy)}.ok`;
  fs.renameSync(archivo(hoy), guardada);
  const n = estadoCopias().copias.length;
  const original = sequelize.query;
  sequelize.query = async (sql) => { fs.writeFileSync(sql.match(/'(.*)'/)[1].replace(/''/g, "'"), 'archivo dañado'); };
  await copiaDelDia();
  sequelize.query = original;
  assert.ok(estadoCopias().error);
  assert.equal(estadoCopias().copias.length, n);
  assert.ok(!fs.readdirSync(DIR).some(f => f.endsWith('.tmp')));
  fs.renameSync(guardada, archivo(hoy));
});

test('restaura una vez, aparta la base actual y descarta copias dañadas o inexistentes', async () => {
  await Client.create(cliente('dos')); // posterior a la copia
  await sequelize.connectionManager.connections.default.close();
  await new Promise(r => setTimeout(r, 50));
  delete sequelize.connectionManager.connections.default;
  const nombres = async () => { const l = (await Client.findAll({ order: ['name'] })).map(c => c.name); await new Promise(r => sequelize.connectionManager.connections.default.close(r)); delete sequelize.connectionManager.connections.default; return l; };

  for (const mala of ['2020-02-28', '1999-01-01', '../test']) { process.env.RESTAURAR_COPIA = mala; await restaurarSiSePidio(); }
  assert.deepEqual(await nombres(), ['dos', 'uno']);

  process.env.RESTAURAR_COPIA = hoy;
  await restaurarSiSePidio();
  assert.deepEqual(await nombres(), ['uno']);
  assert.equal(fs.readdirSync(DIR).filter(f => /^antes-de-restaurar-\d+\.sqlite$/.test(f)).length, 1);

  await Client.create(cliente('tres'));
  await nombres();
  await restaurarSiSePidio(); // reinicio con la variable todavía puesta
  assert.deepEqual(await nombres(), ['tres', 'uno']);
  delete process.env.RESTAURAR_COPIA;
});
