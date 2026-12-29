// Recordatorios propios con Chiki: entiende qué y para cuándo, propone, guarda
// solo al confirmar y cada quien ve los suyos.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-recordatorios';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-recordar-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { RecordatorioPersonal, TablaCliente, BotPregunta } = require('../models');
const { responder } = require('../bot');
const { resolver } = require('../bot/acciones');
const { ahoraEn, cuandoDice, entender, recordar } = require('../bot/recordar');
const { cambiarRecordatorio, pendientes } = require('../services/recordatoriosPersonales');

const ANA = { id: 1, email: 'a@test.com' }, LUIS = { id: 2, email: 'l@test.com' };
// Martes 29 de diciembre de 2026, 3:04 de la tarde
const AHORA = new Date(Date.UTC(2026, 11, 29, 15, 4));
const pedir = (t, u = ANA) => responder(t, u, undefined, { zona: 'America/Tegucigalpa' });

before(async () => {
  await sequelize.sync();
  await TablaCliente.bulkCreate([['1', 'Abel', 'Ramírez'], ['2', 'Rosa', 'Mora'], ['3', 'Rosa', 'Díaz']].map(([customerId, nombre, apellido]) => ({ customerId, nombre, apellido })));
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('entiende qué, qué día y a qué hora', () => {
  const casos = [
    ['llamar a Abel el viernes', 'Llamar a Abel', '2027-01-01', null],
    ['llamar a Abel el viernes a las 3', 'Llamar a Abel', '2027-01-01', '15:00'],
    ['llamar a Abel mañana a las 8 de la mañana', 'Llamar a Abel', '2026-12-30', '08:00'],
    ['mañana por la mañana revisar la cuenta M1', 'Revisar la cuenta M1', '2026-12-30', '09:00'],
    ['pagar la recarga pasado mañana', 'Pagar la recarga', '2026-12-31', null],
    ['para mañana: comprar 3 Fire TV', 'Comprar 3 Fire TV', '2026-12-30', null],
    ['que tengo que cobrarle 20 mil a Rosa el 5 de enero', 'Cobrarle 20 mil a Rosa', '2027-01-05', null],
    ['cobrarle a Rosa el 5', 'Cobrarle a Rosa', '2027-01-05', null],
    ['cobrarle a Rosa el viernes 8 de enero a las 10:30 am', 'Cobrarle a Rosa', '2027-01-08', '10:30'],
    ['cobrarle a Rosa el viernes 8', 'Cobrarle a Rosa', '2027-01-08', null],
    ['en 2 horas llamar al proveedor', 'Llamar al proveedor', '2026-12-29', '17:04'],
    ['en media hora llamar al proveedor', 'Llamar al proveedor', '2026-12-29', '15:34'],
    ['llamar al proveedor en una hora y media', 'Llamar al proveedor', '2026-12-29', '16:34'],
    ['llamar al proveedor en 3 días', 'Llamar al proveedor', '2027-01-01', null],
    ['llamar al proveedor en un mes', 'Llamar al proveedor', '2027-01-29', null],
    ['llamar al proveedor a las 8', 'Llamar al proveedor', '2026-12-29', '20:00'],
    ['llamar al proveedor a las 2', 'Llamar al proveedor', '2026-12-30', '14:00'],
    ['llamar al proveedor a la una y media', 'Llamar al proveedor', '2026-12-30', '13:30'],
    ['llamar al proveedor a las 5 y 30', 'Llamar al proveedor', '2026-12-29', '17:30'],
    ['llamar al proveedor esta noche', 'Llamar al proveedor', '2026-12-29', '19:00'],
    ['llamar al proveedor mañana al mediodía', 'Llamar al proveedor', '2026-12-30', '12:00'],
    ['llamar al proveedor mañana 4 pm', 'Llamar al proveedor', '2026-12-30', '16:00'],
    ['llamar a Domingo mañana', 'Llamar a Domingo', '2026-12-30', null],
    ['llamar al proveedor el martes', 'Llamar al proveedor', '2027-01-05', null],
    ['hacer cuentas a fin de mes', 'Hacer cuentas', '2026-12-31', null],
    ['revisar bajas la próxima semana', 'Revisar bajas', '2027-01-04', null],
    ['pagar el 15/01', 'Pagar', '2027-01-15', null],
  ];
  for (const [t, texto, fecha, hora] of casos) assert.deepEqual(entender(t, AHORA), { texto, fecha, hora }, t);
});

test('pregunta lo que falta y rechaza lo imposible', () => {
  assert.equal(entender('llamar a Abel', AHORA).falta, 'cuando');
  assert.equal(entender('mañana a las 3', AHORA).falta, 'que');
  assert.match(entender('llamar hoy a las 9 de la mañana', AHORA).error, /ya pasó/);
  assert.match(entender('llamar el 31 de febrero', AHORA).error, /no existe/);
  assert.match(entender('llamar mañana a las 27', AHORA).error, /no existe/);
});

test('usa la hora de quien pregunta, no la del servidor', () => {
  const noche = new Date('2026-12-30T05:30:00Z'); // 11:30 pm del 29 en Honduras, 12:30 am del 30 en Colombia
  assert.equal(ahoraEn('America/Tegucigalpa', noche).toISOString().slice(0, 16), '2026-12-29T23:30');
  assert.equal(ahoraEn('America/Bogota', noche).toISOString().slice(0, 16), '2026-12-30T00:30');
  assert.equal(+ahoraEn('No/Existe', noche), +ahoraEn('America/Bogota', noche));
  assert.equal(cuandoDice({ fecha: '2027-01-01', hora: '13:05' }, AHORA), 'el viernes 1 de enero de 2027 a la 1:05 pm');
});

test('propone, guarda solo al confirmar y lleva a la ficha', async () => {
  const r = await pedir('Chiki, recuérdame llamar a Abel mañana a las 3');
  assert.equal(r.intencion, 'recordar');
  assert.match(r.accion.detalle, /^Llamar a Abel · mañana a las 3:00 pm$/);
  assert.equal(await RecordatorioPersonal.count(), 0);
  assert.equal((await resolver(r.accion.id, LUIS, true)).status, 404);
  assert.match((await resolver(r.accion.id, ANA, true)).texto, /te lo recuerdo mañana a las 3:00 pm.*si está cerrada/);
  const l = await pedir('¿qué recordatorios tengo?');
  assert.equal(l.intencion, 'recordatorios');
  assert.deepEqual(l.recordatorios.map(x => [x.texto, x.hora, x.a]), [['Llamar a Abel', '15:00', '/admin/clients/1']]);
  assert.equal(l.recordatorios[0].customerId, undefined);
  assert.match((await pedir('mis recordatorios', LUIS)).texto, /No tienes/);
  // Dos Rosas: no adivina cuál
  const dos = await pedir('recuérdame cobrarle a Rosa mañana');
  await resolver(dos.accion.id, ANA, true);
  assert.equal((await pendientes(1)).find(x => /Rosa/.test(x.texto)).customerId, null);
});

test('cada quien cambia solo los suyos', async () => {
  const [a, b] = await pendientes(1);
  assert.equal((await cambiarRecordatorio(a.id, 2, { hacer: 'borrar' })).status, 404);
  assert.equal((await cambiarRecordatorio(a.id, 1, { hacer: 'aplazar', fecha: '2027-02-30', hora: null })).status, 400);
  assert.equal((await cambiarRecordatorio(a.id, 1, { hacer: 'aplazar', fecha: '2027-02-10', hora: '25:00' })).status, 400);
  assert.equal((await cambiarRecordatorio(a.id, 1, { hacer: 'otra' })).status, 400);
  assert.ok((await cambiarRecordatorio(a.id, 1, { hacer: 'aplazar', fecha: '2027-02-10', hora: '08:00' })).ok);
  assert.ok((await cambiarRecordatorio(b.id, 1, { hacer: 'hecho' })).ok);
  assert.equal((await cambiarRecordatorio(b.id, 1, { hacer: 'hecho' })).status, 404);
  assert.deepEqual((await pendientes(1)).map(x => [x.id, x.fecha]), [[a.id, '2027-02-10']]);
});

test('no confunde preguntas ni guarda claves', async () => {
  for (const t of ['recuérdame cuánto debe Abel', 'recuérdame quién vence mañana', 'recuérdame qué plan tiene Abel', 'recuérdame qué tengo que hacer hoy', 'recuérdame el teléfono de Abel', '¿a quiénes les mandamos recordatorio esta semana?', '¿cómo pongo un recordatorio?', 'cobrarle a Abel mañana']) assert.equal(await recordar(t, ANA), null, t);
  assert.equal((await pedir('¿cómo pongo un recordatorio?')).intencion, 'como_se_hace');
  for (const t of ['recuérdame mañana que la clave de M1 es Abc123', 'recuérdame que la contraseña: Abc123 mañana']) { const r = await pedir(t); assert.match(r.texto, /No guardo claves/); assert.equal(r.accion, undefined); }
  // Cambiarla sí se puede recordar, y no se confunde con pedirla ni con renovar
  for (const t of ['recuérdame cambiar la clave de M1 mañana', 'recuérdame renovar a Abel el lunes', 'recuérdame borrar la falla de M1 mañana']) assert.ok((await pedir(t)).accion, t);
  assert.match((await pedir('recuérdame cobrar todos los lunes')).texto, /se repiten/);
  const falta = await pedir('recuérdame llamar a Abel');
  assert.match(falta.texto, /Para cuándo/);
  assert.ok((await pedir(falta.sugerencias[1])).accion);
  assert.equal(await BotPregunta.count(), 0);
});

test('en modo de solo consulta no propone', async () => {
  process.env.ASISTENTE_ACCIONES = 'no';
  try { assert.match((await pedir('recuérdame llamar a Abel mañana')).texto, /solo consulta/); } finally { delete process.env.ASISTENTE_ACCIONES; }
});
