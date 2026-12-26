// Restaurar desde el Excel del servidor nunca deja la tabla vacía: sin archivo
// (o sin filas) no se toca nada, y con archivo se puede deshacer.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.CREDENCIALES_KEY = 'clave-pruebas-restaurar';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-restaurar-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

// El archivo del servidor se simula: null = no está
const origen = require('../utils/excelOrigen');
const XLSX = require('xlsx');
let filas = null;
origen.leerExcelOrigen = (ruta) => {
  if (!filas) throw new origen.ArchivoOrigenNoDisponible(ruta);
  return { SheetNames: ['x'], Sheets: { x: XLSX.utils.aoa_to_sheet(filas) } };
};

const express = require('express');
const sequelize = require('../config/database');
const { CuentaPadre, CostoPantalla } = require('../models');

let server, base;
const post = async (ruta) => {
  const r = await fetch(base + ruta, { method: 'POST' });
  return { status: r.status, body: await r.json() };
};
const ids = async () => (await CuentaPadre.findAll({ order: ['cuentaId'] })).map(c => c.cuentaId);

before(async () => {
  await sequelize.sync();
  await CuentaPadre.create({ cuentaId: 'M1', nombreUsuario: 'uno', contrasena: 'Secreta1' });
  await CuentaPadre.create({ cuentaId: 'M2', nombreUsuario: 'dos', contrasena: 'Secreta2' });
  await CostoPantalla.create({ idRec: 'R1', costoCOP: 100 });
  const app = express();
  for (const r of ['cuentasPadre', 'costoPantalla']) app.use('/', require(`../routes/admin/${r}`));
  await new Promise(ok => { server = app.listen(0, ok); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

for (const [caso, contenido] of [['sin archivo', null], ['archivo vacío', []], ['solo encabezados', [['ID', 'Usuario']]]]) {
  test(`${caso}: no se borra nada`, async () => {
    filas = contenido;
    for (const ruta of ['/cuentas-padre/import', '/payments/costo-pantalla/import']) {
      const r = await post(ruta);
      assert.equal(r.status, 500);
      assert.match(r.body.error, /No se cambió/);
    }
    assert.deepEqual(await ids(), ['M1', 'M2']);
    assert.equal(await CostoPantalla.count(), 1);
  });
}

test('cuentas padre: con archivo reemplaza la tabla y se puede deshacer', async () => {
  filas = [['ID', 'Usuario', 'Contraseña'], ['M9', 'nueve', 'Secreta9']];
  assert.equal((await post('/cuentas-padre/import')).status, 200);
  assert.deepEqual(await ids(), ['M9']);
  assert.equal((await post('/cuentas-padre/restore')).status, 200);
  assert.deepEqual(await ids(), ['M1', 'M2']);
  assert.equal((await CuentaPadre.findByPk('M1')).contrasena, 'Secreta1');
});

test('costo pantalla: con archivo reemplaza la tabla', async () => {
  filas = [['Id_rec', 'Costo COP'], ['R7', 700], ['R8', 800]];
  assert.equal((await post('/payments/costo-pantalla/import')).status, 200);
  assert.deepEqual((await CostoPantalla.findAll({ order: ['idRec'] })).map(c => c.idRec), ['R7', 'R8']);
});
