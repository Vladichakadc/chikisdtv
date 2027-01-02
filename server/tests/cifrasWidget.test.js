// El widget del celular consulta sin sesión: las cifras deben ser las de las
// páginas y la respuesta no puede llevar nada más que cantidades.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-widget';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-widget-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const express = require('express');
const sequelize = require('../config/database');
const M = require('../models');
const { daysFromNow: D, todayStr } = require('../utils/dateUtils');
const hoy = todayStr();
let server, url;

before(async () => {
  await sequelize.sync();
  await M.CuentaPadre.bulkCreate([['M001', D(2)], ['M002', D(-1)], ['M003', D(40)]].map(([cuentaId, fechaFin]) => ({ cuentaId, nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin, credito: 14 })));
  const fila = (i, customerId, nombre, duracionReal) => ({ idPantalla: `M001-${i}`, cuentaId: 'M001', customerId, nombre, apellido: 'Prueba', nickname: `nick${i}`, pantallas: 1, duracionPlan: 1, duracionReal });
  await M.Planificador.bulkCreate([fila(1, '1', 'Abel', hoy), fila(2, '1', 'Abel', hoy), fila(3, '2', 'Berta', hoy), { ...fila(4, '3', 'Carla', D(2)), debe: true, montoDebe: 12345 }, { ...fila(5, '4', 'Dora', D(90)), pantallas: 2 }, { ...fila(6, '', '', null), nickname: 'Libre', apellido: '' }]);
  await M.TablaCliente.bulkCreate(['1', '2', '3', '4'].map(customerId => ({ customerId, nombre: 'N', apellido: 'A' })));
  await M.Venta.bulkCreate([['Renovacion', 50000], ['Renovacion', 30000], ['Cortesia', 0]].map(([tipoPago, precioVenta], i) => ({ idVM: `V${i}`, customerId: '9', nombre: 'Abel', fecha: hoy, anio: Number(hoy.slice(0, 4)), precioVenta, tipoPago, tipoPlan: 'Plan Mensual' })));
  await M.FallaCuenta.bulkCreate([{ cuentaId: 'M001', fecha: D(-4), tipo: 'Otra' }, { cuentaId: 'M001', fecha: hoy, tipo: 'Otra', solucionada: hoy }]);
  await M.Baja.bulkCreate([{ idBaja: 'B1', fechaBaja: hoy, motivo: 'Precio' }, { idBaja: 'B2', fechaBaja: '2020-01-01', motivo: 'Precio' }]);
  const app = express();
  app.use('/api/widget', require('../routes/widget'));
  server = app.listen(0); url = `http://127.0.0.1:${server.address().port}/api/widget/cifras`;
});
after(async () => { server.close(); await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('de cada módulo dice cuánto está bien y cuánto pendiente', async () => {
  const r = await fetch(url);
  assert.equal(r.status, 200);
  const { dice: _dice, ...c } = await r.json();
  assert.deepEqual(c, {
    fecha: hoy,
    planificador: { bien: 2, pendiente: 4 }, // Dora tiene una fila de dos pantallas
    clientes: { bien: 1, pendiente: 3 },
    pagos: { bien: 2, pendiente: 1 },
    fallas: { bien: 1, pendiente: 1 },
    bajas: { bien: 0, pendiente: 1 },
  });
});

test('solo lleva cantidades: ni nombres, ni cuentas, ni claves, ni dinero', async () => {
  const { fecha, dice, ...c } = await (await fetch(url)).json();
  assert.match(fecha, /^\d{4}-\d{2}-\d{2}$/);
  for (const [k, v] of Object.entries(c)) { assert.deepEqual(Object.keys(v), ['bien', 'pendiente'], k); for (const n of Object.values(v)) assert.ok(Number.isInteger(n) && n >= 0, k); }
  assert.doesNotMatch(JSON.stringify({ c, dice }), /Abel|Berta|Carla|Dora|nick|secret|M00|80000|50000|12345|\$/i);
});

test('dice lo de Chiki en frases cortas, lo urgente primero', async () => {
  const { dice } = await (await fetch(url)).json();
  assert.deepEqual(Object.keys(dice), ['dashboard', 'planificador', 'clientes', 'pagos', 'fallas', 'bajas']);
  assert.deepEqual(dice.dashboard.slice(0, 2), [['pendiente', '2 cuentas padre'], ['pendiente', '1 falla abierta']]);
  assert.deepEqual(dice.planificador, [['pendiente', '3 vencen hoy'], ['pendiente', '1 vence en 7 días'], ['bien', '2 al día'], ['bien', '1 libre']]);
  assert.deepEqual(dice.pagos, [['bien', '2 pagos hoy'], ['bien', '2 en el mes'], ['pendiente', '1 cliente debe']]);
  assert.deepEqual(dice.fallas, [['pendiente', '1 abierta'], ['pendiente', 'Una lleva 4 días'], ['bien', '1 arreglada']]);
  assert.deepEqual(dice.bajas, [['pendiente', '1 baja este mes'], ['pendiente', 'Más por precio']]);
  for (const [k, l] of Object.entries(dice)) { assert.ok(l.length, k); for (const [tipo, t] of l) { assert.match(tipo, /^(bien|pendiente)$/); assert.ok(t.length <= 20, t); } }
});

test('se apaga con WIDGET_CIFRAS=no', async () => {
  process.env.WIDGET_CIFRAS = 'no';
  assert.equal((await fetch(url)).status, 404);
  delete process.env.WIDGET_CIFRAS;
});
