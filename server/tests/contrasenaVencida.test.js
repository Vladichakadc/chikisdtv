// Contraseña vencida o temporal: bloquea el panel hasta cambiarla (BD temporal).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-contrasena-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');
process.env.JWT_SECRET = 'clave-pruebas-contrasena';

const express = require('express');
const bcrypt = require('bcryptjs');
const sequelize = require('../config/database');
const { Client } = require('../models');

const DIA = 86400000;
let base; let server;
const api = async (metodo, ruta, { token, body } = {}) => {
  const r = await fetch(base + ruta, {
    method: metodo,
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
};
const login = async (email, password) => (await api('POST', '/auth/login', { body: { email, password } })).body;

before(async () => {
  await sequelize.sync();
  const password = await bcrypt.hash('Anterior1!', 4);
  const admin = (email, extra) => ({ name: email, email, password, role: 'admin', ...extra });
  await Client.create(admin('vencida@test.com', { passwordLastChanged: new Date(Date.now() - 91 * DIA) }));
  await Client.create(admin('temporal@test.com', { mustChangePassword: true }));
  await Client.create(admin('vigente@test.com', { passwordLastChanged: new Date(Date.now() - 85 * DIA) }));
  const app = express();
  app.use(express.json());
  app.use('/auth', require('../routes/auth'));
  app.use('/admin', require('../routes/admin'));
  await new Promise(r => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise(r => server.close(r));
  await sequelize.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('contraseña vigente: entra al panel y /me informa la fecha del último cambio', async () => {
  const { token } = await login('vigente@test.com', 'Anterior1!');
  assert.equal((await api('GET', '/admin/plans', { token })).status, 200);
  const { status, body } = await api('GET', '/auth/me', { token });
  assert.equal(status, 200);
  assert.deepEqual(Object.keys(body).sort(), ['passwordLastChanged', 'role']);
  assert.equal(Math.floor((Date.now() - new Date(body.passwordLastChanged)) / DIA), 85);
});

for (const email of ['vencida@test.com', 'temporal@test.com']) {
  test(`${email}: bloqueada hasta cambiarla y luego entra con el token nuevo`, async () => {
    const { token } = await login(email, 'Anterior1!');
    const bloqueo = await api('GET', '/admin/plans', { token });
    assert.equal(bloqueo.status, 403);
    assert.equal(bloqueo.body.mustChangePassword, true);

    const cambio = await api('POST', '/auth/change-password', { token, body: { newPassword: 'NuevaClave1!' } });
    assert.equal(cambio.status, 200);
    assert.equal((await api('GET', '/admin/plans', { token: cambio.body.token })).status, 200);
    assert.equal((await api('GET', '/admin/plans', { token })).status, 403);
  });
}

test('sin token o con token inválido responde 401', async () => {
  assert.equal((await api('GET', '/auth/me')).status, 401);
  assert.equal((await api('POST', '/auth/change-password', { token: 'x', body: { newPassword: 'NuevaClave1!' } })).status, 401);
});

test('/me y /change-password tienen límite de solicitudes', async () => {
  let ultimo;
  for (let i = 0; i < 61; i++) ultimo = await api('GET', '/auth/me');
  assert.equal(ultimo.status, 429);
  assert.equal((await api('POST', '/auth/change-password', { token: 'x', body: {} })).status, 429);
});
