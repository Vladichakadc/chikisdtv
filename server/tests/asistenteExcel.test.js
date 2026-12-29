// "Pásame los vencidos en Excel": contesta, ofrece la lista completa y el archivo
// se arma con una consulta nueva, no con lo que mande el navegador.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-excel-chiki';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-excel-chat-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { Planificador, TablaCliente, CuentaPadre, Venta } = require('../models');
const { filasParaExcel, responder } = require('../bot');
const { pideExcel } = require('../bot/aExcel');
const { daysFromNow } = require('../utils/dateUtils');

const pedir = (t, c) => responder(t, { id: 1, email: 'a@test.com' }, c);
const NOMBRES = ['Ana', 'Luis', 'Rita', 'Saul', 'Eva', 'Hugo', 'Ines', 'Juan', 'Kike', 'Lola'];

before(async () => {
  await sequelize.sync();
  await CuentaPadre.create({ cuentaId: 'M1', nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: daysFromNow(90) });
  await TablaCliente.bulkCreate(NOMBRES.map((nombre, i) => ({ customerId: String(i + 1), nombre, apellido: 'Paz', movil: `30012345${10 + i}`, ciudad: 'Cali', pais: 'Colombia' })));
  await Planificador.bulkCreate(NOMBRES.map((nombre, i) => ({ idPantalla: `M1-${i + 1}`, cuentaId: 'M1', customerId: String(i + 1), nombre, apellido: 'Paz', nickname: `n${i}`, pantallas: 1, tipoPlan: 'Plan Mensual', duracionReal: daysFromNow(i < 8 ? -i - 2 : 40), debe: i < 3, montoDebe: i < 3 ? 20000 : 0, password: 'secreta' })));
  await Venta.bulkCreate([0, 1, 2, 3].map(i => ({ idVM: `V${i}`, customerId: i < 3 ? '1' : '2', nombre: i < 3 ? 'Ana' : 'Luis', apellido: 'Paz', fecha: daysFromNow(0), precioVenta: 20000, tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', medioPago: 'Nequi' })));
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('reconoce cuándo piden un Excel y de qué', () => {
  for (const [t, resto] of [['pásame los vencidos en Excel', 'los vencidos'], ['el excel de los clientes de Cali', 'los clientes de cali'], ['descárgame la lista de deudores', 'deudores'], ['pásalo a excel', ''], ['envíame eso en un excel', ''], ['baja los vencidos a excel', 'los vencidos'], ['bajas de este mes en excel', 'bajas de este mes']]) assert.equal(pideExcel(t)?.resto, resto, t);
  for (const t of ['¿cómo descargo en excel?', 'manda los vencidos por whatsapp', '¿quiénes están vencidos?', '¿cuántas bajas hubo?', 'los vencidos en pdf']) assert.equal(pideExcel(t), null, t);
});

test('muestra unas filas y ofrece todas; el archivo lleva teléfono, plan y vencimiento', async () => {
  const r = await pedir('pásame los vencidos en Excel');
  assert.equal(r.intencion, 'vencidas');
  assert.equal(r.filas.length, 6);
  assert.deepEqual(r.descarga, { filas: 8 });
  const x = await filasParaExcel(r.contexto);
  assert.equal(x.filas.length, 8);
  const ana = x.filas.find(f => f.titulo === 'Ana Paz');
  assert.deepEqual([ana.id, ana.telefono, ana.plan, ana.vence, ana.debe, ana.ciudad], ['1', '3001234510', 'Mensual', daysFromNow(-2), 20000, 'Cali']);
  assert.doesNotMatch(JSON.stringify(x), /secret/);
});

test('sigue la conversación y respeta los filtros', async () => {
  const v = await pedir('¿quiénes están vencidos?');
  assert.deepEqual(v.descarga, { filas: 8 }); // no cabe: se ofrece sin pedirla
  assert.equal((await filasParaExcel((await pedir('pásalo a excel', v.contexto)).contexto)).filas.length, 8);
  const d = await pedir('de esos, ¿cuáles deben?', v.contexto);
  assert.equal(d.descarga, undefined);
  const e = await pedir('envíame eso en un excel', d.contexto);
  assert.deepEqual((await filasParaExcel(e.contexto)).filas.map(f => f.id).sort(), ['1', '2', '3']);
});

test('los pagos salen uno por uno, no el ranking de quién pagó más', async () => {
  for (const t of ['pásame los pagos de este mes en Excel', 'renovaciones de hoy en excel', 'los pagos de esta semana a excel']) {
    const r = await pedir(t);
    assert.equal(r.intencion, 'pagos_lista', t);
    assert.equal((await filasParaExcel(r.contexto)).filas.length, 4, t);
  }
});

test('sin lista lo dice, y las claves no salen por aquí', async () => {
  assert.match((await pedir('pásalo a excel')).texto, /¿Qué lista quieres/);
  const todos = await pedir('todos los clientes en excel');
  assert.match(todos.texto, /se baja en Clientes/);
  assert.equal(todos.enlaces[0].a, '/admin/clients');
  assert.match((await pedir('fallas abiertas en excel')).texto, /no hay una lista para bajar/i);
  assert.equal((await pedir('el clima en excel')).descarga, undefined);
  const c = await pedir('las claves de todas las cuentas en excel');
  assert.equal(c.descarga, undefined);
  for (const m of [null, {}, { intencion: 'constructor', texto: 'x' }, { intencion: 'resumen', texto: 'hola' }, 'x']) assert.equal(await filasParaExcel(m), null);
});

test('el archivo se descarga por la API', async (t) => {
  let express, ExcelJS;
  try { express = require('express'); ExcelJS = require('exceljs'); } catch { return t.skip('sin express o exceljs'); }
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.user = { id: 1, email: 'a@test.com' }; next(); });
  app.use('/', require('../routes/admin/asistente'));
  const server = await new Promise(ok => { const s = app.listen(0, () => ok(s)); });
  try {
    const url = `http://127.0.0.1:${server.address().port}/asistente/excel`, enviar = (body) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const r = await enviar({ contexto: (await pedir('los vencidos en excel')).contexto });
    assert.equal(r.status, 200);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(Buffer.from(await r.arrayBuffer()));
    const celdas = JSON.stringify(libro.worksheets[0].getSheetValues());
    for (const x of ['8 pantallas con el plan vencido', 'Teléfono', 'Ana Paz', '3001234510', '8 filas']) assert.ok(celdas.includes(x), x);
    assert.equal((await enviar({ contexto: { intencion: 'x' } })).status, 400);
  } finally { server.close(); }
});
