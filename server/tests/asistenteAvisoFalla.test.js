// "Envíale la solución a Abel": prepara el mensaje de la falla, nunca lo envía.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-aviso';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-aviso-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { Planificador, CuentaPadre, TablaCliente, FallaCuenta, AvisoFalla } = require('../models');
const { responder } = require('../bot');
const { pideAviso } = require('../bot/avisoFalla');
const { daysFromNow, todayStr } = require('../utils/dateUtils');

let n = 0;
const pedir = (t, contexto) => responder(t, { id: 2000 + n, email: 'admin@test.com' }, contexto);

before(async () => {
  await sequelize.sync();
  await CuentaPadre.bulkCreate(['M1', 'M2', 'M3'].map(cuentaId => ({ cuentaId, nombreUsuario: 'usuario-secreto', contrasena: 'clave-secreta', fechaFin: daysFromNow(40) })));
  const g = [['1', 'Abel', 'Ramírez'], ['2', 'Luis', 'Gómez'], ['3', 'Luis', 'Mora'], ['4', 'Marta', 'Díaz'], ['5', 'Pedro', 'Cano'], ['6', 'Rosa', 'Vega']];
  await TablaCliente.bulkCreate(g.map(([customerId, nombre, apellido]) => ({ customerId, nombre, apellido, movil: customerId === '5' ? null : `300000000${customerId}`, pais: 'Colombia' })));
  const p = (idPantalla, i) => ({ idPantalla, cuentaId: idPantalla.split('-')[0], customerId: g[i - 1][0], nombre: g[i - 1][1], apellido: g[i - 1][2], nickname: `nick${i}`, pantallas: 1, duracionReal: daysFromNow(20) });
  await Planificador.bulkCreate([p('M1-1', 1), p('M1-2', 2), p('M2-1', 3), p('M2-2', 4), p('M2-3', 5), p('M3-1', 6)]);
  const f = (cuentaId, customerId, idPantalla, tipo, x) => ({ cuentaId, customerId, idPantalla, tipo, fecha: todayStr(), clientes: null, ...x });
  await FallaCuenta.bulkCreate([
    f('M1', '1', 'M1-1', 'Se congela', { cliente: 'Abel Ramírez' }),
    f('M2', null, null, 'Sin señal'),
    f('M1', '2', 'M1-2', 'Sin sonido', { cliente: 'Luis Gómez', solucionada: todayStr() }),
  ]);
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });
beforeEach(() => { n += 1; });

test('reconoce el pedido y no se mete en otros', () => {
  for (const [t, que] of [['envíale la solución a Abel', 'pasos'], ['mándale los pasos a Abel Ramírez', 'pasos'], ['envíale el reporte de la falla a Abel', 'recibido'], ['avísale a Abel que ya quedó', 'arreglada'], ['dile a Abel que ya está solucionado', 'arreglada'], ['avísales a los clientes de la cuenta M2 de la falla', 'recibido'], ['redacta la solución para Abel', 'pasos']]) assert.equal(pideAviso(t), que, t);
  for (const t of ['envíale un mensaje a Ana', '¿a quién le avisé de la falla?', '¿cómo envío la solución?', 'me pueden mandar los pasos', 'redacta el mensaje de la deuda de Ana', 'mándale el reporte de ventas', 'registra una falla de Abel', '¿qué fallas hay abiertas?', 'mándale la clave a Abel', 'pasa lo mismo con la falla']) assert.equal(pideAviso(t), null, t);
});

test('la solución de una falla registrada sale para ese cliente, sin enviar ni guardar', async () => {
  const r = await pedir('envíale la solución a Abel');
  assert.equal(r.intencion, 'aviso_falla');
  assert.deepEqual([r.envioFalla.mensaje, r.envioFalla.tipo, r.envioFalla.abierta], ['pasos', 'Se congela', true]);
  assert.deepEqual(r.envioFalla.clientes.map(c => [c.customerId, c.telefono, c.reporto]), [['1', '3000000001', true]]);
  assert.match(r.texto, /Revísalo y envíalo tú/);
  assert.equal(await AvisoFalla.count(), 0);
  assert.doesNotMatch(JSON.stringify(r), /secret/);
});

test('sigue la conversación, pero un nombre desconocido nunca se cambia por el anterior', async () => {
  const a = await pedir('¿cuándo vence Abel Ramírez?');
  assert.equal((await pedir('envíale la solución', a.contexto)).envioFalla.clientes[0].customerId, '1');
  const otro = await pedir('envíale la solución a Xiomara', a.contexto);
  assert.equal(otro.envioFalla, undefined);
  assert.match(otro.texto, /No encontré un cliente con "xiomara"/i);
});

test('con dos Luis pregunta cuál', async () => {
  const r = await pedir('envíale la solución a Luis');
  assert.equal(r.sugerencias.length, 2);
  assert.equal(r.envioFalla, undefined);
});

test('ya quedó: usa la recién arreglada, y avisa si en la aplicación sigue abierta', async () => {
  const luis = await pedir('avísale a Luis Gómez que ya quedó');
  assert.deepEqual([luis.envioFalla.mensaje, luis.envioFalla.tipo, luis.envioFalla.abierta], ['arreglada', 'Sin sonido', false]);
  assert.doesNotMatch(luis.texto, /sigue abierta/);
  assert.match((await pedir('avísale a Abel que ya quedó')).texto, /sigue abierta/);
});

test('la falla de toda la cuenta llega a sus clientes y no manda pasos', async () => {
  const r = await pedir('avísales a los clientes de la cuenta M2 de la falla');
  assert.deepEqual(r.envioFalla.clientes.map(c => c.customerId).sort(), ['3', '4', '5']);
  assert.match(r.texto, /1 sin teléfono/);
  assert.equal((await pedir('avísales a todos los afectados de la falla')).envioFalla.clientes.length, 3);
  const marta = await pedir('envíale la solución a Marta Díaz');
  assert.equal(marta.envioFalla.mensaje, 'recibido');
  assert.match(marta.texto, /toda la cuenta/);
  assert.deepEqual(marta.envioFalla.clientes.map(c => c.customerId), ['4']);
});

test('sin falla registrada: pregunta qué le pasa o da los pasos de la que dijo', async () => {
  const r = await pedir('envíale la solución a Rosa Vega');
  assert.match(r.texto, /¿Qué le pasa\?/);
  const pasos = await pedir(r.sugerencias[0], r.contexto);
  assert.equal(pasos.soporte.cliente.nombre, 'Rosa');
  const dicha = await pedir('envíale la solución del error 508 a Rosa Vega');
  assert.equal(dicha.soporte?.tipo, 'FlujoTV: error 508');
  assert.match(dicha.texto, /no tiene esta falla registrada/);
});

test('dice a quién ya se le escribió', async () => {
  assert.match((await pedir('¿a quién le avisé de las fallas?')).texto, /No hay avisos/);
  const [f] = await FallaCuenta.findAll({ where: { customerId: '1' } });
  await AvisoFalla.create({ fallaId: f.id, clave: 'c:1', etapa: 'aviso', canal: 'whatsapp' });
  const r = await pedir('¿a quién le avisé de las fallas?');
  assert.equal(r.intencion, 'avisados');
  assert.match(r.filas[0].titulo, /Abel/);
  assert.match(r.filas[0].detalle, /Se congela/);
  assert.equal((await pedir('envíale el reporte de la falla a Abel')).envioFalla.clientes[0].avisado, true);
});

test('la clave y los mensajes sueltos siguen igual', async () => {
  assert.equal((await pedir('mándale la clave a Abel')).intencion, 'accesos');
  assert.equal((await pedir('envíale un saludo a Abel')).intencion, 'limite');
});

test('preguntar si ya quedó: se reconoce y no se confunde con avisar que ya quedó', async () => {
  for (const [t, v] of [['pregúntale a Abel si ya quedó', 'confirmar'], ['pregúntales a los clientes de la cuenta M1 si ya funciona', 'confirmar'], ['avísale a Abel que ya quedó', 'arreglada'], ['pregúntale a Abel si va a renovar', null], ['¿cómo quedó la falla de Abel?', null]]) assert.equal(pideAviso(t), v, t);
  const r = await pedir('pregúntale a Abel si ya quedó');
  assert.equal(r.intencion, 'aviso_falla');
  assert.equal(r.envioFalla.mensaje, 'confirmar');
  assert.equal(r.envioFalla.clientes[0].preguntado, false);
});
