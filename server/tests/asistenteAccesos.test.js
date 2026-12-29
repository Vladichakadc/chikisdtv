// Pedirle a Chiki el usuario y la contraseña de una cuenta: dice de cuál es, no
// los trae en la respuesta, y no los confunde con cambiar, borrar o una falla.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-accesos';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-accesos-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { CuentaPadre, TablaCliente, Planificador } = require('../models');
const { responder } = require('../bot');
const { daysFromNow: D } = require('../utils/dateUtils');

const pedir = async (t, contexto) => { const r = await responder(t, { id: 1, email: 'a@test.com' }, contexto); assert.doesNotMatch(JSON.stringify(r), /secret[oa]/, t); return r; };
const cuentas = (r) => (r.accesos || []).map(a => [a.cuentaId, a.customerId]);

before(async () => {
  await sequelize.sync();
  await CuentaPadre.bulkCreate(['M001', 'M002'].map(cuentaId => ({ cuentaId, nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: D(40), credito: 14 })));
  const T = [['1', 'Ana', 'Rojas'], ['2', 'Luis', 'Mora'], ['3', 'Luis', 'Vega'], ['4', 'Eva', 'Paz']];
  await TablaCliente.bulkCreate(T.map(([customerId, nombre, apellido]) => ({ customerId, nombre, apellido, movil: '300' })));
  await Planificador.bulkCreate([['M001-1', 0], ['M002-1', 0], ['M001-2', 1], ['M002-2', 2]].map(([idPantalla, i]) => ({ idPantalla, cuentaId: idPantalla.slice(0, 4), customerId: T[i][0], nombre: T[i][1], apellido: T[i][2], nickname: `nk${idPantalla}`, pantallas: 1, duracionReal: D(9) })));
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('por cuenta, pantalla o cliente', async () => {
  for (const q of ['dame el usuario y la contraseña de la cuenta M1', 'cuál es el usuario de M001', '¿cómo veo la clave de M1?', 'pásame los accesos de M001 por WhatsApp']) assert.deepEqual(cuentas(await pedir(q)), [['M001', null]], q);
  assert.deepEqual(cuentas(await pedir('la clave de la pantalla M001-2')), [['M001', '2']]);
  for (const q of ['dame la contraseña de Ana Rojas', 'mándale la clave a Ana por WhatsApp', 'usuario y contraseña de Ana Rojas para copiar', 'envíame los accesos de Ana porfa', '¿qué usuario tiene Ana?']) assert.deepEqual(cuentas(await pedir(q)).sort(), [['M001', '1'], ['M002', '1']], q);
});
test('sigue la conversación y pregunta si hay duda', async () => {
  const ficha = await pedir('¿cuándo vence Luis Mora?');
  assert.deepEqual(cuentas(await pedir('dame la clave', ficha.contexto)), [['M001', '2']]);
  assert.deepEqual(cuentas(await pedir('dame la contraseña', (await pedir('cuenta M002')).contexto)), [['M002', null]]);
  assert.equal((await pedir('dame la clave de Luis')).sugerencias.length, 2);
  assert.match((await pedir('dame la contraseña')).texto, /De qué cuenta/);
  for (const q of ['dame la clave de An', 'dame la clave de M009', 'dame la clave de Eva Paz', 'dame todas las contraseñas', '¿cuál es mi contraseña?']) assert.equal((await pedir(q)).accesos, undefined, q);
});
test('no es pedirla: cambiarla, borrarla, una falla o el registro', async () => {
  for (const q of ['cambia la clave de M001 a 1234', 'borra la contraseña de M001']) assert.equal((await pedir(q)).intencion, 'limite', q);
  assert.equal((await pedir('¿cómo cambio la clave de M001?')).intencion, 'como_se_hace');
  assert.equal((await pedir('¿quién vio las claves?')).intencion, 'accesos_claves');
  for (const q of ['la contraseña no le funciona a Ana Rojas', 'registra falla clave o acceso en M001']) assert.equal((await pedir(q)).accesos, undefined, q);
});
test('se puede apagar', async () => {
  process.env.ASISTENTE_CLAVES = 'no';
  const r = await pedir('dame la contraseña de M001');
  delete process.env.ASISTENTE_CLAVES;
  assert.deepEqual([r.intencion, r.accesos], ['limite', undefined]);
});
