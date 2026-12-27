// Red de seguridad del Planificador: subir el Excel de Cuentas Padre y
// sincronizar nunca cambia clientes, fechas de sus planes, deudas ni cortesías.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.CREDENCIALES_KEY = 'clave-pruebas-cp';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-cp-clientes-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const express = require('express');
const XLSX = require('xlsx');
const sequelize = require('../config/database');
const { CuentaPadre, Planificador, Venta } = require('../models');
const { todayStr } = require('../utils/dateUtils');

const DE_LA_CUENTA = ['cuenta', 'password', 'credito', 'inicio', 'finalizacion', 'createdAt', 'updatedAt'];
let server, base;
const post = async (ruta, body) => { const r = await fetch(base + ruta, { method: 'POST', body }); return { status: r.status, body: await r.json() }; };
const cargar = (filas, decisiones) => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['ID Cuenta', 'Usuario', 'Contraseña', 'Crédito', 'Inicio', 'Fin'], ...filas]), 'x');
  const f = new FormData();
  f.append('file', new Blob([XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })]), 'c.xlsx');
  if (decisiones) f.append('decisiones', JSON.stringify(decisiones));
  return post('/cuentas-padre/upload', f);
};
const clientes = async () => Object.fromEntries((await Planificador.findAll({ raw: true, order: ['idPantalla'] }))
  .map(p => [p.idPantalla, Object.fromEntries(Object.entries(p).filter(([k]) => !DE_LA_CUENTA.includes(k)))]));
const cuentas = async () => Object.fromEntries((await CuentaPadre.findAll()).map(c => [c.cuentaId, c.nombreUsuario]));

before(async () => {
  await sequelize.sync();
  await CuentaPadre.bulkCreate([
    { cuentaId: 'M1', nombreUsuario: 'uno', contrasena: 'a', fechaFin: '2027-01-01' },
    { cuentaId: 'M2', nombreUsuario: 'dos', contrasena: 'b', fechaFin: '2027-01-01' },
  ]);
  const plan = { duracionPlan: 6, inicioReal: '2026-10-11', duracionReal: '2027-05-11', tipoPlan: 'Retención' };
  await Planificador.bulkCreate([
    { idPantalla: 'M1-1', cuentaId: 'M1', customerId: '1', nombre: 'Ana', apellido: 'Páez', nickname: 'ana', pantallas: 2, ...plan, debe: true, montoDebe: 45000, montoDebeUSD: 5, debeDesde: '2026-12-01' },
    { idPantalla: 'M1-2', cuentaId: 'M1', customerId: '2', nombre: 'Beto', nickname: 'beto', pantallas: 1, ...plan, cortesia: true },
    { idPantalla: 'M1-3', cuentaId: 'M1', nickname: 'Libre', pantallas: 1 },
    { idPantalla: 'M2-1', cuentaId: 'M2', customerId: '1', nombre: 'Ana', nickname: 'ana2', pantallas: 1, ...plan, duracionReal: todayStr() },
  ]);
  await Venta.create({ idVM: 'V1', customerId: '1', idPantalla: 'M1-1', fecha: '2026-10-11', precioVenta: 90000 });
  const app = express();
  app.use((req, _res, next) => { req.user = { id: 1, email: 'admin@prueba.co' }; next(); });
  for (const r of ['cuentasPadre', 'planificador']) app.use('/', require(`../routes/admin/${r}`));
  await new Promise(ok => { server = app.listen(0, ok); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('usuario distinto en un ID existente: pregunta y no guarda nada', async () => {
  const [p, c] = [await clientes(), await cuentas()];
  const r = await cargar([['M1', 'uno-nuevo', 'z', 9, '2026-12-01', '2027-12-01'], ['M2', 'dos', '', 7, '', '2027-08-08']]);
  assert.equal(r.status, 409);
  assert.deepEqual(r.body.porConfirmar, [{ clave: 'uno-nuevo', cuentaId: 'M1', usuarioActual: 'uno', usuarioNuevo: 'uno-nuevo', pantallas: 3 }]);
  assert.deepEqual([await clientes(), await cuentas()], [p, c]);
  assert.equal((await CuentaPadre.findByPk('M2')).fechaFin, '2027-01-01');
});

test('cambio de usuario, cuenta nueva y fechas de la cuenta: los clientes quedan intactos', async () => {
  const antes = await clientes();
  const r = await cargar([['M1', 'uno-nuevo', 'z', 9, '2026-12-01', '2027-12-01'], ['M2', 'dos', '', 7, '', '2027-08-08'], ['', 'tres', 'c', 1, '', '']], { 'uno-nuevo': 'cambio' });
  assert.equal(r.status, 200);
  assert.deepEqual(await cuentas(), { M1: 'uno-nuevo', M2: 'dos', M3: 'tres' });
  assert.equal((await post('/planificador/sync-cuentas-padre')).status, 200);

  const despues = await clientes();
  for (const id of Object.keys(antes)) assert.deepEqual(despues[id], antes[id], id);
  assert.deepEqual(Object.keys(despues).filter(id => !antes[id]), ['M3-1', 'M3-2', 'M3-3']);
  const m1 = await Planificador.findByPk('M1-1', { raw: true });
  assert.deepEqual([m1.cuenta, m1.finalizacion], ['uno-nuevo', '2027-12-01']); // lo de la cuenta sí se actualiza
  assert.equal(await Venta.count(), 1);
});

test('si se responde que es nueva, la anterior sigue igual', async () => {
  const antes = await clientes();
  assert.equal((await cargar([['M2', 'otra', 'x', 1, '', '']], { otra: 'nueva' })).status, 200);
  assert.deepEqual(await cuentas(), { M1: 'uno-nuevo', M2: 'dos', M3: 'tres', M4: 'otra' });
  const despues = await clientes();
  for (const id of Object.keys(antes)) assert.deepEqual(despues[id], antes[id], id);
});

test('no pregunta si el usuario anterior también viene; una cuenta no cambia a dos usuarios', async () => {
  assert.equal((await cargar([['M1', 'dos', '', '', '', ''], ['M2', 'cinco', '', '', '', '']])).status, 200);
  const c = await cuentas();
  const r = await cargar([['M1', 'a1', '', '', '', ''], ['M1', 'a2', '', '', '', '']], { a1: 'cambio', a2: 'cambio' });
  assert.equal(r.status, 400);
  assert.deepEqual(await cuentas(), c);
});
