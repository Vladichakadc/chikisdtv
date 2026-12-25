// Carga del inventario desde Excel: vista previa, guardado y errores (BD temporal).
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-excel-inventario-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const express = require('express');
const XLSX = require('xlsx');
const sequelize = require('../config/database');
const { InventarioEquipo } = require('../models');

let base; let server;
const ENCABEZADOS = Array.from({ length: 18 }, (_, i) => `Columna ${i + 1}`);
// 46000 en Excel = 2025-12-09
const fila = (id, ref, { fecha = 46000, serie = '', cantidad = 1, costo = 100000, precio = 130000, estado = 'En Bodega' } = {}) =>
  [id, fecha, ref, 'Amazon', serie, '', '', '', '', cantidad, '', '', costo, 999, 0.5, precio, 999, estado];
const excel = (filas) => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([ENCABEZADOS, ...filas]), 'Hoja1');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
};
const subir = async (contenido, campos = {}) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(campos)) fd.append(k, v);
  if (contenido) fd.append('file', new Blob([contenido]), 'inventario.xlsx');
  const r = await fetch(`${base}/inventario-equipos/excel`, { method: 'POST', body: fd });
  return { status: r.status, body: await r.json() };
};

before(async () => {
  await sequelize.sync();
  const app = express();
  app.use(require('../routes/admin/inventarioEquipos'));
  await new Promise(r => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  await InventarioEquipo.destroy({ where: {} });
  await InventarioEquipo.bulkCreate([
    { idInventario: 'in001', descripcion: 'Fire TV HD', fechaCompra: '2025-12-09', proveedor: 'Amazon', serie: 'S1', cantidad: 1, costoUniCOP: 100000, precioSugerido: 130000, estado: 'En Bodega' },
    { idInventario: 'in002', descripcion: 'Agregado en la app', serie: 'S2', cantidad: 1, costoUniCOP: 50000, estado: 'Vendido' },
  ]);
});

after(async () => {
  await new Promise(r => server.close(r));
  await sequelize.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('la vista previa clasifica y no escribe nada', async () => {
  const { status, body } = await subir(excel([fila('in001', 'Fire TV HD', { serie: 'S1', precio: 150000 }), fila('in003', 'Fire TV 4K', { serie: 'S3' })]));
  assert.equal(status, 200);
  assert.deepEqual(body.nuevos.map(n => n.idInventario), ['in003']);
  assert.deepEqual(body.cambios[0].campos.map(c => [c.campo, c.antes, c.despues]), [['precioSugerido', 130000, 150000]]);
  assert.equal(body.fueraDelArchivo, 1);
  assert.equal(body.errores.length, 0);
  assert.equal(await InventarioEquipo.count(), 2);
});

test('guardar agrega y actualiza, recalcula la ganancia y conserva lo que no está en el archivo', async () => {
  const archivo = excel([fila('IN001', 'Fire TV HD', { serie: 'S1', precio: 150000 }), fila('in003', 'Fire TV 4K', { serie: 'S3', cantidad: 2 })]);
  const { status, body } = await subir(archivo, { aplicar: '1', actualizar: '1' });
  assert.equal(status, 200, body.error);
  const uno = await InventarioEquipo.findByPk('in001');
  assert.equal(uno.precioSugerido, 150000);
  assert.equal(uno.ganancia, 50000);
  const tres = await InventarioEquipo.findByPk('in003');
  assert.equal(tres.fechaCompra, '2025-12-09');
  assert.equal(tres.costoTotalCOP, 200000);
  assert.equal(tres.ganancia, 60000);
  assert.equal((await InventarioEquipo.findByPk('in002')).estado, 'Vendido');
  assert.equal(await InventarioEquipo.count(), 3);

  const repetida = await subir(archivo);
  assert.equal(repetida.body.nuevos.length + repetida.body.cambios.length, 0);
  assert.equal(repetida.body.sinCambio, 2);
});

test('sin "actualizar" solo agrega los nuevos', async () => {
  await subir(excel([fila('in001', 'Otra', { serie: 'S1' }), fila('in003', 'Fire TV 4K')]), { aplicar: '1', actualizar: '0' });
  assert.equal((await InventarioEquipo.findByPk('in001')).descripcion, 'Fire TV HD');
  assert.ok(await InventarioEquipo.findByPk('in003'));
});

test('una celda vacía no borra el dato existente', async () => {
  const { body } = await subir(excel([fila('in001', '', { serie: '', fecha: '', cantidad: '', costo: '', precio: '', estado: '' })]));
  assert.equal(body.sinCambio, 1);
});

test('informa los errores por fila y no guarda nada si los hay', async () => {
  const archivo = excel([
    fila('in003', 'Bueno', { serie: 'S3' }),
    [],
    fila('in004', '', { cantidad: 80 }),
    fila('in003', 'Repetido', { costo: 'cien' }),
    fila('in005', 'Serie ajena', { serie: 's2', fecha: '31/12/2025' }),
    fila('', 'Sin ID'),
  ]);
  const { body } = await subir(archivo);
  assert.deepEqual(body.errores.map(e => e.fila), [4, 5, 6, 7]);
  assert.match(body.errores[0].mensajes.join(), /referencia.*entre 1 y 50/);
  assert.match(body.errores[1].mensajes.join(), /número válido.*repetido/);
  assert.match(body.errores[2].mensajes.join(), /fecha válida.*pertenece al equipo in002/);
  assert.equal((await subir(archivo, { aplicar: '1', actualizar: '1' })).status, 400);
  assert.equal(await InventarioEquipo.count(), 2);
});

test('rechaza archivos que no son Excel, vacíos, muy grandes o ausentes', async () => {
  assert.match((await subir('hola,mundo')).body.error, /no es un Excel/);
  assert.match((await subir(Buffer.concat([Buffer.from('PK'), Buffer.alloc(50)]))).body.error, /No se pudo leer/);
  assert.match((await subir(excel([]))).body.error, /vacía/);
  assert.match((await subir(Buffer.alloc(6 * 1024 * 1024))).body.error, /5 MB/);
  assert.equal((await subir(null)).status, 400);
});
