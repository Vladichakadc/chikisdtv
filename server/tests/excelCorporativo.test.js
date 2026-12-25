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
const { CuentaPadre, Planificador, Venta, AccesoCredencial } = require('../models');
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
  app.use((req, _res, next) => { req.user = { id: 1, email: 'admin@prueba.co' }; next(); });
  for (const r of ['cuentasPadre', 'planificador', 'dashboard', 'excel']) app.use('/', require(`../routes/admin/${r}`));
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

const pedir = (modulo, cuerpo) => fetch(`${base}/excel/${modulo}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
async function armar(modulo, cuerpo) {
  const r = await pedir(modulo, cuerpo);
  assert.equal(r.status, 200, modulo);
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(Buffer.from(await r.arrayBuffer()));
  return libro.worksheets.map(ws => {
    const enc = ws.views[0].ySplit, col = {};
    ws.getRow(enc).eachCell((c, i) => { col[c.value] = i; });
    return { ws, v: (fila, titulo) => { assert.ok(col[titulo], titulo); const x = ws.getCell(enc + fila, col[titulo]).value; return x?.result ?? x; } };
  });
}

test('Excel de cada página: las filas enviadas, con su formato', async () => {
  const [pagos] = await armar('pagos', { hojas: [[{ idVM: 'V1', fecha: '2026-03-01', precioVenta: 30000.4 }, { idVM: 'V2', precioVenta: 15000 }]], total: 9 });
  assert.deepEqual([pagos.v(1, 'ID Venta'), pagos.v(1, 'Precio'), pagos.v(3, 'Precio')], ['V1', 30000, 45000]);
  assert.match(pagos.ws.getCell('A2').value, /2 de 9 registros \(con filtros\)/);

  const [inv] = await armar('inventario', { hojas: [[{ idInventario: 'in1', estado: 'Vendido', utilidadPct: 18.2, trm: 4123.456, venta: { idVM: 'E1', fecha: '2026-04-02', precioVenta: 200000 } }, { idInventario: 'in2' }]] });
  assert.deepEqual([inv.v(1, 'Utilidad'), inv.v(1, 'TRM'), inv.v(1, 'ID Venta'), inv.v(1, 'Vendido en'), inv.v(2, 'Vendido en')], [0.182, 4123.46, 'E1', 200000, null]);

  const [eq] = await armar('ventas-dispositivos', { hojas: [[{ precioVenta: 100, costo: 120, debe: 'SI', saldoDebe: 40 }, { precioVenta: 100, costo: null, debe: 'NO', saldoDebe: 40 }]] });
  assert.deepEqual([eq.v(1, 'Ganancia'), eq.v(2, 'Ganancia'), eq.v(1, 'Debe'), eq.v(2, 'Debe')], [-20, null, 40, null]);

  const [gastos, meses] = await armar('gastos', { hojas: [[{ nombre: 'Internet', monto: 90000, cadaMeses: 1, dia: 5, desde: '2026-02', hasta: null }], [{ mes: '2026-03', ingresos: 10, costos: 4, gastos: 7, real: -1, parcial: true }]] });
  assert.deepEqual([gastos.v(1, 'Se paga'), gastos.v(1, 'Desde'), gastos.v(1, 'Hasta'), meses.v(1, 'Mes'), meses.v(1, 'Te queda')], ['Cada mes', 'febrero 2026', '', 'marzo 2026 (en curso)', -1]);

  for (const m of ['clientes', 'bajas', 'costo-pantalla']) await armar(m, { hojas: [[{}]] });
});

test('Excel de cada página: rechaza módulos y datos que no corresponden', async () => {
  assert.equal((await pedir('constructor', { hojas: [[]] })).status, 404);
  for (const c of [{}, { hojas: [] }, { hojas: [[null]] }, { hojas: ['x'] }]) assert.equal((await pedir('pagos', c)).status, 400);
});

test('el reporte de Inventario no se confunde con el Excel de compra', async () => {
  const r = await pedir('inventario', { hojas: [[{ idInventario: 'in1' }]] });
  const { leerFilas } = require('../services/importarInventario');
  const datos = Buffer.from(await r.arrayBuffer());
  assert.throws(() => leerFilas(datos), /reporte que descarga la app/);
});

test('descargar Cuentas Padre deja constancia de quién vio las contraseñas', async () => {
  const motivo = 'exportar_cuentas_padre';
  const antes = await AccesoCredencial.count({ where: { motivo } });
  await bajar('/cuentas-padre/export');
  assert.equal(await AccesoCredencial.count({ where: { motivo } }), antes + 1);
  const a = await AccesoCredencial.findOne({ where: { motivo }, order: [['id', 'DESC']] });
  assert.deepEqual([a.usuarioEmail, a.cantidad, JSON.parse(a.idPantallas)], ['admin@prueba.co', 2, ['M1', 'M2']]);
});
