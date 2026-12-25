// Los tres Excel que descarga la app: mismo formato, números y fechas de verdad.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-excel';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-excel-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const express = require('express');
const ExcelJS = require('exceljs');
const sequelize = require('../config/database');
const { CuentaPadre, Planificador, Venta } = require('../models');
const { fechaISO, redondear, MARCA } = require('../utils/excelCorporativo');
const { daysFromNow } = require('../utils/dateUtils');

let server, base;
before(async () => {
  await sequelize.sync();
  await CuentaPadre.create({ cuentaId: 'M1', nombreUsuario: 'uno', contrasena: '00123', credito: 12, fechaInicio: '2026-01-05', fechaFin: daysFromNow(10), smartTv: 'SI', estado: 'Válido' });
  await CuentaPadre.create({ cuentaId: 'M2', nombreUsuario: 'dos', contrasena: 'abc', credito: 3, fechaInicio: '2026-02-01', fechaFin: daysFromNow(0), estado: 'Vencido' });
  await Planificador.create({ idPantalla: 'M1-1', cuentaId: 'M1', customerId: '7', pantallas: 1, duracionPlan: 7, inicioReal: '2026-01-31', duracionReal: daysFromNow(3), debe: true, montoDebe: 45000.6, montoDebeUSD: 10.005 });
  await Venta.bulkCreate([['a', '7', 'Ana', 30000.4], ['b', '7', 'Ana', 25000], ['c', '8', 'Beto', 45000]]
    .map(([idVM, customerId, nombre, precioVenta]) => ({ idVM, customerId, nombre, precioVenta, fecha: '2026-01-31' })));
  const app = express();
  app.use(express.json());
  for (const r of ['cuentasPadre', 'planificador', 'dashboard']) app.use('/', require(`../routes/admin/${r}`));
  app.use((e, _q, res, _n) => res.status(500).json({ error: e.message })); // eslint-disable-line no-unused-vars
  await new Promise(ok => { server = app.listen(0, ok); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

async function bajar(ruta) {
  const r = await fetch(base + ruta);
  assert.equal(r.status, 200);
  const datos = Buffer.from(await r.arrayBuffer());
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(datos);
  const ws = libro.worksheets[0];
  const enc = ws.views[0].ySplit;
  const col = {};
  ws.getRow(enc).eachCell((c, i) => { col[c.value] = i; });
  return { datos, ws, enc, celda: (fila, titulo) => ws.getCell(enc + fila, col[titulo]) };
}

test('fechas de Excel en cualquiera de sus formas', () => {
  assert.deepEqual(['2026-12-31 00:00', '31-12-2026', '31/12/2026', '12/31/2026', 46387, '', 'nada', '31-02-2026'].map(fechaISO),
    ['2026-12-31', '2026-12-31', '2026-12-31', '2026-12-31', '2026-12-31', null, null, null]);
});

test('redondeo: pesos enteros, dólares a dos decimales', () => {
  assert.deepEqual([redondear(45000.5), redondear(1.005, 2), redondear(-0.2), redondear(null), redondear('x')], [45001, 1.01, 0, null, null]);
});

test('todos comparten los colores de la marca', async () => {
  for (const ruta of ['/cuentas-padre/export', '/planificador/export', '/dashboard-bi/ingresos-por-cliente/export']) {
    const { ws, enc } = await bajar(ruta);
    assert.deepEqual([1, 2, enc].map(f => ws.getCell(f, 1).fill.fgColor.argb), [MARCA.acento, MARCA.claro, MARCA.oscuro], ruta);
    assert.ok(ws.autoFilter, ruta);
  }
});

test('Planificador: deuda en columnas separadas, días y fechas numéricos', async () => {
  const { celda } = await bajar('/planificador/export');
  assert.deepEqual([celda(1, 'Debe COP').value, celda(1, 'Debe USD').value, celda(1, 'Días Real').value, celda(1, 'Tipo Plan').value], [45001, 10.01, 3, 'Plan Semestral']);
  assert.equal(celda(1, 'Inicio Real').value.toISOString().slice(0, 10), '2026-01-31');
  assert.equal(celda(1, 'Inicio Real').numFmt, 'dd-mm-yyyy');
  assert.equal(celda(2, 'Debe COP').value.result, 45001);
});

test('Ingreso por cliente: la búsqueda y los totales corresponden a lo filtrado', async () => {
  const todo = await bajar('/dashboard-bi/ingresos-por-cliente/export');
  assert.equal(todo.celda(3, 'Ingreso total').value.result, 100000);
  const { celda } = await bajar('/dashboard-bi/ingresos-por-cliente/export?q=ANA');
  assert.deepEqual([celda(1, 'Ingreso total').value, celda(1, '% del total').value, celda(2, 'Ventas').value.result, celda(2, '% del total').value.result], [55000, 0.55, 2, 0.55]);
});

test('Cuentas Padre: el archivo descargado se puede volver a cargar sin cambiar nada', async () => {
  const { datos, celda } = await bajar('/cuentas-padre/export');
  assert.deepEqual([celda(1, 'Días').value, celda(2, 'Días').value, celda(1, 'Contraseña').value], [10, 0, '00123']);
  const f = new FormData();
  f.append('file', new Blob([datos]), 'c.xlsx');
  const r = await (await fetch(`${base}/cuentas-padre/upload`, { method: 'POST', body: f })).json();
  assert.deepEqual([r.newCount, r.updatedCount, r.unchangedCount], [0, 0, 2], JSON.stringify(r.diff));
  assert.equal((await CuentaPadre.findByPk('M1')).fechaInicio, '2026-01-05');
});
