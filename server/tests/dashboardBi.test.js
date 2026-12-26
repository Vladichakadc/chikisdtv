// /dashboard-bi: las cortesías no bajan el ticket, las ventas sin cliente no
// forman un cliente falso y los cambios de cuenta no son cancelaciones.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-bi-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'pruebas';

const express = require('express');
const sequelize = require('../config/database');
const { Venta, Baja, Planificador } = require('../models');

let server, k, bi;
before(async () => {
  await sequelize.sync();
  const anio = String(new Date().getFullYear());
  const v = (i, customerId, precioVenta, tipoPago) => ({ idVM: `V${i}`, customerId, precioVenta, tipoPago, tipoPlan: 'Plan Mensual', anio, mes: 'Enero', fecha: `${anio}-01-05` });
  await Venta.bulkCreate([
    v(1, 'c1', 20000, 'Renovacion'), v(2, 'c2', 20000, 'Renovacion'), v(3, 'c3', 60000, 'Activacion Pantalla'),
    v(4, 'c1', 0, 'Cortesia'), v(5, null, 300000, 'Renovacion'),
  ]);
  const b = (i, motivo) => ({ idBaja: `B${i}`, customerId: `x${i}`, motivo, pantallas: 1, anio, mes: 'Enero' });
  await Baja.bulkCreate([b(1, 'Cambio de cuenta o de pantalla'), b(2, 'Precio o problemas económicos')]);
  await Planificador.create({ idPantalla: 'M1-1', cuentaId: 'M1', nickname: 'uno', customerId: 'c1', pantallas: 3 });
  const app = express();
  app.use(require('../routes/admin/dashboard'));
  await new Promise(r => { server = app.listen(0, r); });
  bi = await (await fetch(`http://localhost:${server.address().port}/dashboard-bi`)).json();
  k = bi.kpis;
});
after(async () => { server.close(); await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('el ticket y las renovaciones se miden sobre pagos, sin cortesías', () => {
  assert.equal(k.numPagos, 4);
  assert.equal(k.ticketPromedio, 100000);
  assert.equal(k.tasaRenovacionPct, 75);
  assert.equal(k.ingresoRenovacionPct, 85);
});
test('las ventas sin cliente suman al ingreso, pero no son un cliente', () => {
  assert.equal(k.ingresosTotales, 400000);
  assert.equal(k.numClientesCompradores, 3);
  assert.equal(k.concentracionTop20Pct, 60);
});
test('un cambio de cuenta no cuenta como cancelación', () => {
  assert.equal(k.pantallasCanceladas, 1);
  assert.equal(k.churnPct, 25);
  assert.equal(bi.porAnio[0].numBajas, 1);
});
