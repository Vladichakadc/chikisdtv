// El clima (MET Norway) y lo que Chiki comenta solo. Nunca sale a internet.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-clima';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-clima-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');
const sequelize = require('../config/database');
const { Planificador, CuentaPadre, TablaCliente, FallaCuenta } = require('../models');
const { LUGARES, clima, fraseClima, leerPronostico, lugarDeZona, lugarEn, olvidar } = require('../services/clima');
const { comentarios, primera } = require('../bot/comentarios');
const { responder } = require('../bot');
const { daysFromNow, todayStr } = require('../utils/dateUtils');

const pronostico = (temp, simbolo, lluvia = 0) => ({ properties: { timeseries: [{ data: { instant: { details: { air_temperature: temp } }, next_1_hours: { summary: { symbol_code: simbolo } }, next_6_hours: { summary: { symbol_code: 'cloudy' }, details: { precipitation_amount: lluvia } } } }] } });
let pedidos = [], respuesta;
const real = global.fetch;
const falso = async (url, o) => { pedidos.push([url, o]); if (respuesta instanceof Error) throw respuesta; return { ok: respuesta.ok !== false, status: respuesta.status || 200, headers: { get: () => null }, json: async () => respuesta.datos }; };
before(async () => {
  global.fetch = falso;
  await sequelize.sync();
  await CuentaPadre.create({ cuentaId: 'M1', nombreUsuario: 'usuario-secreto', contrasena: 'clave-secreta', fechaFin: daysFromNow(1) });
  await TablaCliente.create({ customerId: '1', nombre: 'Abel', apellido: 'Ramírez' });
  await Planificador.create({ idPantalla: 'M1-1', cuentaId: 'M1', customerId: '1', nombre: 'Abel', apellido: 'Ramírez', nickname: 'nickabel', pantallas: 1, duracionReal: daysFromNow(-2) });
  await FallaCuenta.create({ cuentaId: 'M1', customerId: '1', idPantalla: 'M1-1', cliente: 'Abel Ramírez', tipo: 'Se congela', fecha: todayStr() });
});
after(async () => { global.fetch = real; await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });
beforeEach(() => { olvidar(); pedidos = []; respuesta = { datos: pronostico(24.4, 'clearsky_day') }; });

test('lee el pronóstico y lo dice como se habla', () => {
  assert.equal(fraseClima({ lugar: 'Cali', ...leerPronostico(pronostico(24.4, 'clearsky_day')) }), 'En Cali hay 24 grados y está soleado.');
  assert.match(fraseClima({ lugar: 'Cali', ...leerPronostico(pronostico(18, 'partlycloudy_night', 3)) }), /18 grados y está con algunas nubes\. Puede llover/);
  assert.equal(leerPronostico(pronostico(18, 'heavyrainshowersandthunder_day')).tipo, 'tormenta');
  assert.equal(leerPronostico(pronostico(18, 'clearsky_night')).tipo, 'noche');
  for (const malo of [null, {}, { properties: { timeseries: [] } }]) assert.equal(leerPronostico(malo), null);
});

test('se identifica, manda solo el lugar y no repite la consulta', async () => {
  const [a, b] = await Promise.all([clima('Tegucigalpa'), clima('Tegucigalpa')]);
  assert.deepEqual([a.temp, b.temp], [24, 24]);
  await clima('Tegucigalpa');
  assert.equal(pedidos.length, 1);
  assert.match(pedidos[0][0], /^https:\/\/api\.met\.no\/.*lat=14\.0723&lon=-87\.1921$/);
  assert.match(pedidos[0][1].headers['User-Agent'], /ChikidsTV/);
  for (const [lat, lon] of Object.values(LUGARES)) for (const x of [lat, lon]) assert.ok(String(x).split('.')[1].length <= 4);
});

test('si falla o está apagado no inventa', async () => {
  respuesta = new Error('sin red');
  assert.equal(await clima('Bogotá'), null);
  assert.match((await responder('¿cómo está el clima en Bogotá?', { id: 1 })).texto, /no pude consultar/);
  olvidar(); respuesta = { ok: false, status: 403 };
  assert.equal(await clima('Bogotá'), null);
  olvidar(); process.env.ASISTENTE_CLIMA = 'no'; pedidos = [];
  assert.equal(await clima('Bogotá'), null);
  assert.equal(pedidos.length, 0);
  delete process.env.ASISTENTE_CLIMA;
});

test('el lugar sale de la pregunta o de la hora del equipo', async () => {
  assert.equal(lugarDeZona('America/Tegucigalpa'), 'Tegucigalpa');
  for (const z of ['Otra/Zona', 'constructor', undefined, 5]) assert.equal(lugarDeZona(z), 'Bogotá');
  assert.equal(lugarEn('clima en ciudad de mexico'), 'Ciudad de México');
  const pedir = (t) => responder(t, { id: 1 }, undefined, { zona: 'America/Tegucigalpa' });
  assert.match((await pedir('¿cómo está el clima?')).texto, /En Tegucigalpa hay 24/);
  assert.match((await pedir('¿qué clima hace en Medellín?')).texto, /En Medellín/);
  assert.match((await pedir('¿va a llover?')).texto, /En Tegucigalpa/);
  assert.match((await pedir('¿cómo está el clima en Tokio?')).texto, /No tengo el clima de "tokio"/);
  assert.match((await pedir('¿qué temperatura hace mañana?')).texto, /no el de mañana/);
  assert.notEqual((await pedir('¿cuánto tiempo lleva Abel?')).intencion, 'clima');
});

test('los comentarios traen clima, datos y consejos, sin nombres ni claves', async () => {
  const l = await comentarios({ zona: 'America/Tegucigalpa' });
  assert.deepEqual([...new Set(l.map(c => c.tipo))].sort(), ['clima', 'dato', 'tip']);
  assert.equal(new Set(l.map(c => c.clave)).size, l.length);
  assert.doesNotMatch(JSON.stringify(l), /Abel|Ram[ií]rez|nickabel|secret/i);
  assert.ok(l.every(c => c.texto.length <= 200));
  respuesta = new Error('sin red'); olvidar();
  assert.ok(!(await comentarios({})).some(c => c.tipo === 'clima'));
  assert.equal(primera('Hay 3 libres en M1. Puedes vender.'), 'Hay 3 libres en M1.');
});

test('cada pregunta que sugiere un comentario se sabe contestar', async () => {
  for (const c of (await comentarios({})).filter(x => x.pregunta)) assert.ok((await responder(c.pregunta, { id: 1 })).intencion, c.pregunta);
});
