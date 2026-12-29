// Registro de ingresos: quién entró, los intentos fallidos y lo que Chiki responde.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-ingresos-sesion-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');
process.env.JWT_SECRET = 'clave-pruebas-ingresos';

const express = require('express');
const bcrypt = require('bcryptjs');
const sequelize = require('../config/database');
const { Client, IngresoSesion } = require('../models');
const { equipoDe, registrarIngreso } = require('../services/ingresosSesion');
const { responder } = require('../bot');

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/159.0.8154.57 Mobile/15E148 Safari/604.1';
let base; let server; let token;
const api = async (metodo, ruta, { body, ip = '10.0.0.1' } = {}) => {
  const r = await fetch(base + ruta, { method: metodo, headers: { 'content-type': 'application/json', 'user-agent': IPHONE, 'x-forwarded-for': ip, ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};
const entrar = (email, password, ip) => api('POST', '/auth/login', { body: { email, password }, ip });
const guardados = () => IngresoSesion.findAll({ order: [['id', 'ASC']], raw: true });

before(async () => {
  await sequelize.sync();
  const password = await bcrypt.hash('Correcta1!', 4);
  await Client.create({ name: 'Vladimir', email: 'jefe@test.com', password, role: 'admin', passwordLastChanged: new Date() });
  await Client.create({ name: 'Cliente', email: 'cliente@test.com', password, role: 'user' });
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.use('/auth', require('../routes/auth'));
  app.use('/admin', require('../routes/admin'));
  await new Promise(ok => { server = app.listen(0, ok); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('reconoce el equipo sin guardar la identificación completa', () => {
  assert.equal(equipoDe(IPHONE), 'iPhone, Chrome');
  assert.equal(equipoDe('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36'), 'Mac, Chrome');
  assert.equal(equipoDe('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/159.0 Safari/537.36 Edg/159.0'), 'Windows, Edge');
  assert.equal(equipoDe(undefined), 'Equipo sin identificar');
});

test('anota el ingreso y cada intento fallido, sin guardar lo que se escribió', async () => {
  assert.equal((await entrar('jefe@test.com', 'mala')).status, 401);
  assert.equal((await entrar('MiClaveSecreta1', 'x')).status, 401);
  assert.equal((await entrar('cliente@test.com', 'Correcta1!')).status, 403);
  const ok = await entrar('jefe@test.com', 'Correcta1!');
  assert.equal(ok.status, 200);
  token = ok.body.token;
  const l = await guardados();
  assert.deepEqual(l.map(x => [x.email, x.resultado]), [['jefe@test.com', 'clave'], [null, 'desconocida'], ['cliente@test.com', 'sin_permiso'], ['jefe@test.com', 'ok']]);
  assert.ok(l.every(x => x.equipo === 'iPhone, Chrome' && x.ip === '10.0.0.1'));
  assert.doesNotMatch(JSON.stringify(l), /mala|MiClaveSecreta1|Correcta1/);
});

test('el bloqueo se anota una sola vez', async () => {
  for (let i = 0; i < 9; i++) await entrar('jefe@test.com', 'mala', '10.0.0.9');
  assert.equal((await entrar('jefe@test.com', 'Correcta1!', '10.0.0.9')).status, 429);
  const l = (await guardados()).filter(x => x.ip === '10.0.0.9');
  assert.deepEqual(l.map(x => x.resultado), ['clave', 'clave', 'clave', 'clave', 'clave', 'bloqueado']);
});

test('la página Seguridad los ve, con alerta; sin sesión no', async () => {
  const r = await api('GET', '/admin/ingresos-sesion');
  assert.equal(r.status, 200);
  assert.equal(r.body.ingresos[0].resultado, 'bloqueado');
  assert.equal(r.body.fallidos, 9);
  assert.equal(r.body.alerta, true);
  const t = token; token = null;
  assert.equal((await api('GET', '/admin/ingresos-sesion')).status, 401);
  token = t;
});

test('los recordatorios se piden por su ruta y con sesión', async () => {
  assert.deepEqual((await api('GET', '/admin/asistente/recordatorios')).body, { recordatorios: [] });
  assert.equal((await api('POST', '/admin/asistente/recordatorios/99', { body: { hacer: 'hecho' } })).status, 404);
});

test('Chiki lo responde', async () => {
  const pedir = (t) => responder(t, { id: 1, email: 'jefe@test.com' });
  for (const t of ['¿quién inició sesión hoy?', '¿quién ha entrado a la aplicación?', '¿desde dónde se conectan?', 'ingresos a la aplicación']) {
    const r = await pedir(t);
    assert.equal(r.intencion, 'ingresos_sesion', t);
    assert.match(r.texto, /solo entró jefe, 1 vez.*iPhone, Chrome.*9 intentos fallidos/, t);
  }
  const f = await pedir('¿hubo intentos fallidos de entrar?');
  assert.match(f.texto, /9 intentos fallidos.*bloqueado/);
  assert.match((await pedir('¿quién inició sesión ayer?')).texto, /No hay ingresos registrados ayer/);
  // La plata que entró sigue siendo otra pregunta
  for (const t of ['¿cuánto entró hoy?', '¿cuántos clientes nuevos entraron este mes?', '¿cuáles son los ingresos de este mes?', 'a mi cliente le pide iniciar sesión', 'ingresos recientes']) assert.notEqual((await pedir(t)).intencion, 'ingresos_sesion', t);
});

test('borra lo de más de 180 días y nunca frena el ingreso', async () => {
  await IngresoSesion.create({ accion: 'entrar', resultado: 'ok', createdAt: new Date(Date.now() - 181 * 86400000) }, { silent: true });
  const antes = await IngresoSesion.count();
  await registrarIngreso({ headers: {}, ip: 'x' }, { resultado: 'ok' });
  assert.equal(await IngresoSesion.count(), antes);
  await registrarIngreso({}, { resultado: 'ok' }); // sin encabezados: avisa, no lanza
});
