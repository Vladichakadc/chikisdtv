// Mensajes pegados tal como los escribe un cliente: con saludo, sin signos y
// con errores. Chiki debe entender qué quiere sin confundirlo con una orden.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-mensajes';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-mensajes-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { Planificador, CuentaPadre, TablaCliente } = require('../models');
const { responder } = require('../bot');
const { COMO, jerga, sinSaludo } = require('../bot/mensajeCliente');
const { daysFromNow } = require('../utils/dateUtils');

const pedir = (t, contexto) => responder(t, { id: 1, email: 'admin@test.com' }, contexto);

before(async () => {
  await sequelize.sync({ force: true });
  await CuentaPadre.create({ cuentaId: 'M001', nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: daysFromNow(40), credito: 14 });
  await TablaCliente.create({ customerId: '1', nombre: 'Ana', apellido: 'Rojas', movil: '3000000001', pais: 'Colombia' });
  await Planificador.create({ idPantalla: 'M001-1', cuentaId: 'M001', customerId: '1', nombre: 'Ana', apellido: 'Rojas', nickname: 'ana1', pantallas: 1, duracionReal: daysFromNow(3), duracionPlan: 1 });
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const AUTOMATICAS = 'Quitar o activar las actualizaciones automáticas';

test('"updates" como suena, sin tocar otras palabras', () => {
  for (const w of ['yodates', 'updates', 'update', 'apdeit', 'opdates', 'updeits', 'yupdate', 'uptade', 'odates']) assert.equal(jerga(w), 'actualizaciones', w);
  for (const w of ['audio', 'dato', 'datos', 'edad', 'update1', 'adan', 'yolanda', 'quedate', 'usted']) assert.equal(jerga(w), null, w);
});

test('quita el saludo, pero no se queda sin pregunta', () => {
  assert.equal(sinSaludo('hola vecino buenos dias, que pena molestarlo, no tengo senal'), 'molestarlo, no tengo senal');
  for (const t of ['hola', 'buenas noches', 'hola chiki como estas']) assert.equal(sinSaludo(t), t);
});

test('cómo hacer algo en el equipo: entiende y trae los pasos', async () => {
  for (const [t, tipo, equipo] of [
    ['Y los yodates no corren, donde era que se le quitaban los updates o se le activan a fire', AUTOMATICAS, 'fire'],
    ['buenas tardes disculpe como le quito las actualizaciones al fire', AUTOMATICAS, 'fire'],
    ['vecino como desactivo los updates del firestick', AUTOMATICAS, 'fire'], ['como hago para que no se actualice el fire', AUTOMATICAS, 'fire'],
    ['quitar los updates del fire', AUTOMATICAS, 'fire'], ['como busco actualizaciones en el fire tv', 'Buscar actualizaciones', 'fire'],
    ['como borro la cache del fire', 'Borrar la caché de la aplicación', 'fire'], ['como desinstalo una aplicacion en el tv box', 'Desinstalar una aplicación', 'box'],
    ['como le cambio la clave del wifi al fire', 'Conectar el equipo al wifi', 'fire'], ['como cambio la hora del tv box', 'Poner la hora correcta', 'box'], ['como reinicio el fire', 'Reiniciar el equipo', 'fire'],
  ]) {
    const r = await pedir(t);
    assert.deepEqual([r.intencion, r.soporte?.tipo, r.soporte?.equipo, r.soporte?.como], ['como_equipo', tipo, equipo, true], t);
    assert.match(r.texto, /^Entendí esto: /, t);
  }
  const r = await pedir('Y los yodates no corren, donde era que se le quitaban los updates o se le activan a fire');
  assert.match(r.texto, /Amazon no da un botón para apagarlas/);
  assert.match(r.texto, /Si no le corren/);
  assert.equal(new Set(COMO.map(([t]) => t)).size, COMO.length);
});

test('una falla contada con las palabras del cliente', async () => {
  for (const [t, tipo] of [
    ['el fire me pide actualisar y no se si darle', 'La aplicación pide actualizar'], ['hola buenas no me quiere cojer la aplicasion', 'La aplicación no abre'],
    ['no me da la app dice algo de actualizar', 'La aplicación pide actualizar'], ['oiga eso se queda dando vueltas y no carga', 'Se congela'], ['se ve cortado cada rato', 'Se congela'],
    ['no me entran los partidos', 'Faltan canales'], ['cambie de internet y ahora el fire no coge', 'El equipo no conecta al wifi'], ['la tele quedo en negro pero se oye', 'Pantalla negra'],
    ['la hora del tv box esta mala', 'TV Box: fecha y hora mal'], ['me sale que la cuenta ya caduco pero yo pague', 'Aparece vencida estando al día'],
    ['Hola vecino buenos dias, que pena molestarlo, es que el aparatico se puso como lento y no abre el flujo', 'La aplicación no abre'],
  ]) {
    const r = await pedir(t);
    assert.deepEqual([r.intencion, r.soporte?.tipo], ['guia_falla', tipo], t);
  }
});

test('algo de su servicio: dice qué pide y no guarda ni cobra nada', async () => {
  for (const [t, dice] of [['ya le hice la consignacion', /ya pagó.*yo no muevo pagos/], ['buenas cuanto es que le debo', /cuánto debe.*su nombre/], ['cuando se me vence el servicio', /cuándo vence/],
    ['quiero cancelar el servicio', /retirarse.*motivo/], ['se puede en dos televisores a la vez', /cuántas pantallas paga/]]) {
    const r = await pedir(t);
    assert.equal(r.intencion, 'mensaje_cliente', t);
    assert.match(r.texto, dice, t);
    assert.equal(r.propuesta, undefined, t);
  }
  assert.match((await pedir('soy Ana Rojas cuanto le debo')).texto, /Ana Rojas no debe nada/);
  // Si ya se hablaba de Ana, es ella
  const ana = await pedir('¿cuándo vence Ana Rojas?');
  assert.match((await pedir('cuanto es que le debo', ana.contexto)).texto, /Ana Rojas no debe nada/);
});

test('sin estar seguro ofrece los temas parecidos y no inventa', async () => {
  const r = await pedir('como instalo eso en la tele');
  assert.equal(r.intencion, null);
  assert.match(r.texto, /No me quedó claro/);
  assert.ok(r.sugerencias.length > 1 && r.sugerencias.length <= 4);
  for (const s of r.sugerencias) assert.ok(['guia_falla', 'como_equipo'].includes((await pedir(s)).intencion), s);
});

test('instalar con Downloader: envía la guía y no inventa el código', async () => {
  for (const t of ['¿cómo instalo una aplicación con Downloader?', 'Buenas tardes, como hago para instalar la app en mi fire stick', '¿cómo instalar flujo tv en el tv box?']) {
    const r = await pedir(t);
    assert.equal(r.soporte?.tipo, 'Instalar una aplicación con Downloader', t);
    assert.match(r.texto, /código: yo no lo tengo/);
    assert.ok(!/\d{5,}/.test(r.texto), r.texto);
  }
  assert.equal((await pedir('¿cómo desinstalo una aplicación?')).soporte.tipo, 'Desinstalar una aplicación');
});

test('las órdenes sobre el CRM siguen igual', async () => {
  for (const t of ['borra a Ana Rojas', 'cancela el servicio de Ana Rojas', 'quita la deuda de Ana Rojas', 'actualiza el teléfono de Ana Rojas']) assert.equal((await pedir(t)).intencion, 'limite', t);
  for (const t of ['¿cómo cambio el precio de un plan?', '¿cómo actualizo la clave de una cuenta padre?']) assert.equal((await pedir(t)).intencion, 'como_se_hace', t);
  assert.notEqual((await pedir('¿cuánto tengo que pagar de costos este mes?')).intencion, 'mensaje_cliente');
  assert.equal((await pedir('hola, ¿quién me debe?')).intencion, 'deudas');
});

test('importar los contactos del celular: explica cómo, no lista a quién contactar', () => {
  const { guia } = require('../bot/guia');
  for (const q of ['¿Cómo importo los contactos del celular?', 'cómo traigo mis contactos', 'importa mis contactos de WhatsApp', 'como integro la agenda con whatsapp']) assert.match(guia(q)?.texto || '', /teléfonos de tu celular/, q);
  for (const q of ['¿Qué contactos se hicieron hoy?', '¿A quién contacto hoy?']) assert.equal(guia(q), null, q);
});
