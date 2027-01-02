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
const { invalidarCache } = require('../utils/cacheDashboard');
const hoy = todayStr(), mes = hoy.slice(0, 7);
const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
let server, url;

before(async () => {
  await sequelize.sync();
  await M.CuentaPadre.bulkCreate([['M001', D(2)], ['M002', D(-1)], ['M003', D(40)]].map(([cuentaId, fechaFin]) => ({ cuentaId, nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin, credito: 14 })));
  const fila = (i, customerId, nombre, duracionReal) => ({ idPantalla: `M001-${i}`, cuentaId: 'M001', customerId, nombre, apellido: 'Prueba', nickname: `nick${i}`, pantallas: 1, duracionPlan: 1, duracionReal });
  await M.Planificador.bulkCreate([fila(1, '1', 'Abel', hoy), fila(2, '1', 'Abel', hoy), fila(3, '2', 'Berta', hoy), fila(4, '3', 'Carla', D(5))]);
  await M.Venta.bulkCreate([['Renovacion', 50000], ['Renovacion', 30000], ['Cortesia', 0]].map(([tipoPago, precioVenta], i) => ({ idVM: `V${i}`, customerId: '9', nombre: 'Abel', fecha: hoy, anio: Number(hoy.slice(0, 4)), mes: MESES[Number(hoy.slice(5, 7)) - 1], precioVenta, tipoPago, tipoPlan: 'Plan Mensual' })));
  await M.FallaCuenta.bulkCreate([{ cuentaId: 'M001', fecha: hoy, tipo: 'Otra' }, { cuentaId: 'M001', fecha: hoy, tipo: 'Otra', solucionada: hoy }]);
  await M.Baja.bulkCreate([{ idBaja: 'B1', fechaBaja: hoy, motivo: 'Precio' }, { idBaja: 'B2', fechaBaja: '2020-01-01', motivo: 'Precio' }]);
  const app = express();
  app.use('/api/widget', require('../routes/widget'));
  server = app.listen(0); url = `http://127.0.0.1:${server.address().port}/api/widget/cifras`;
});
after(async () => { server.close(); await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('da las cifras de hoy, sin meta cuando no hay una escrita', async () => {
  const r = await fetch(url);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { fecha: hoy, vencenHoy: 2, pagosHoy: 2, fallasAbiertas: 1, padresVencidas: 1, padresPorVencer: 1, metaPorcentaje: null, bajasMes: 1 });
});

test('la meta va en porcentaje, nunca en dinero', async () => {
  await M.MetaMes.create({ mes, ingresos: 160000 });
  invalidarCache();
  const c = await (await fetch(url)).json();
  assert.equal(c.metaPorcentaje, 50);
});

test('solo lleva cantidades: ni nombres, ni cuentas, ni claves', async () => {
  const { fecha, ...c } = await (await fetch(url)).json();
  assert.match(fecha, /^\d{4}-\d{2}-\d{2}$/);
  for (const [k, v] of Object.entries(c)) assert.ok(v === null || (Number.isInteger(v) && v < 1000), k);
  assert.doesNotMatch(JSON.stringify(c), /Abel|Berta|secret|M00|80000|160000/);
});

test('se apaga con WIDGET_CIFRAS=no', async () => {
  process.env.WIDGET_CIFRAS = 'no';
  assert.equal((await fetch(url)).status, 404);
  delete process.env.WIDGET_CIFRAS;
});
