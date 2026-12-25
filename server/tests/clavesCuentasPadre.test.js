// Cuentas Padre: las claves solo salen al pedirlas, queda registro y ningún
// guardado ni "Deshacer" las borra.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.CREDENCIALES_KEY = 'clave-pruebas-cp';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-claves-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const express = require('express');
const XLSX = require('xlsx');
const sequelize = require('../config/database');
const { CuentaPadre, Planificador, AccesoCredencial } = require('../models');

let server, base;
const api = async (method, ruta, body) => {
  const r = await fetch(base + ruta, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const texto = await r.text();
  return { status: r.status, texto, body: JSON.parse(texto) };
};
const claveDe = async (id) => (await CuentaPadre.findByPk(id)).contrasena;
const cargar = async (filas) => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Nombre de usuario', 'Contraseña', 'Crédito'], ...filas]), 'x');
  const f = new FormData();
  f.append('file', new Blob([XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })]), 'c.xlsx');
  const r = await fetch(`${base}/cuentas-padre/upload`, { method: 'POST', body: f });
  return { status: r.status, texto: await r.text() };
};

before(async () => {
  await sequelize.sync();
  await CuentaPadre.create({ cuentaId: 'M1', nombreUsuario: 'uno', contrasena: 'Secreta1', credito: 5 });
  await CuentaPadre.create({ cuentaId: 'M2', nombreUsuario: 'dos', contrasena: 'Secreta2', credito: 6 });
  await Planificador.create({ idPantalla: 'M1-1', cuentaId: 'M1', pantallas: 1 });
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.user = { id: 1, email: 'admin@prueba.co' }; next(); });
  for (const r of ['cuentasPadre', 'planificador']) app.use('/', require(`../routes/admin/${r}`));
  app.use((e, _q, res, _n) => res.status(500).json({ error: e.message })); // eslint-disable-line no-unused-vars
  await new Promise(ok => { server = app.listen(0, ok); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('ni la lista ni guardar devuelven claves', async () => {
  for (const [m, r, b] of [['GET', '/cuentas-padre'], ['PUT', '/cuentas-padre/M1', { credito: 9 }], ['POST', '/cuentas-padre', { cuentaId: 'M3', nombreUsuario: 'tres', contrasena: 'Secreta3' }]]) {
    const { texto, status } = await api(m, r, b);
    assert.ok(status < 300);
    assert.ok(!/Secreta|enc:v1|contrasena/.test(texto), `${m} ${r}`);
    assert.match(texto, /"tienePassword":true/);
  }
});

test('ver claves las entrega y deja constancia', async () => {
  const r = await api('POST', '/cuentas-padre/credenciales', { cuentaIds: ['M1', 'M2', 'nada'], motivo: 'cuentas_padre' });
  assert.deepEqual(r.body.credenciales, { M1: 'Secreta1', M2: 'Secreta2' });
  const { accesos } = (await api('GET', '/planificador/credenciales/accesos')).body;
  assert.deepEqual([accesos[0].usuarioEmail, accesos[0].motivo, accesos[0].cantidad, accesos[0].idPantallas], ['admin@prueba.co', 'cuentas_padre', 2, ['M1', 'M2']]);
  assert.ok(Math.abs(Date.now() - new Date(accesos[0].createdAt)) < 60000);
  const n = await AccesoCredencial.count();
  assert.equal((await api('POST', '/cuentas-padre/credenciales', { cuentaIds: ['M1'], motivo: 'x' })).status, 400);
  assert.equal((await api('POST', '/cuentas-padre/credenciales', { motivo: 'cuentas_padre' })).status, 400);
  assert.equal(await AccesoCredencial.count(), n);
});

test('un campo vacío no borra la clave; uno escrito la cambia', async () => {
  await api('PUT', '/cuentas-padre/M1', { contrasena: '', credito: 10 });
  await api('PUT', '/planificador/M1-1', { password: '', credito: 11 });
  assert.equal(await claveDe('M1'), 'Secreta1');
  assert.equal((await CuentaPadre.findByPk('M1')).credito, 11);
  await api('PUT', '/cuentas-padre/M1', { contrasena: 'Secreta1b' });
  assert.equal(await claveDe('M1'), 'Secreta1b');
});

test('deshacer una carga devuelve las claves sin que pasen por el navegador', async () => {
  const c = await cargar([['uno', 'SecretaNueva', 50], ['cuatro', 'SecretaCuatro', 1]]);
  assert.equal(c.status, 200);
  assert.ok(!/Secreta|enc:v1/.test(c.texto));
  assert.equal(await claveDe('M1'), 'SecretaNueva');
  // Una pestaña vieja mandaría sus filas sin clave: no se usan
  const d = await api('POST', '/cuentas-padre/restore', [{ cuentaId: 'M1', nombreUsuario: 'uno' }]);
  assert.equal(d.status, 200);
  assert.deepEqual([await claveDe('M1'), await claveDe('M2'), await claveDe('M3'), await CuentaPadre.count()], ['Secreta1b', 'Secreta2', 'Secreta3', 3]);
  const [[f]] = await sequelize.query("SELECT contrasena FROM cuentas_padre WHERE cuentaId='M1'");
  assert.match(f.contrasena, /^enc:v1:/);
  assert.equal((await api('POST', '/cuentas-padre/restore', [])).status, 409);
  assert.equal(await CuentaPadre.count(), 3);
});

test('la carga masiva solo cambia lo escrito en el Excel y distinto a lo guardado', async () => {
  await CuentaPadre.update({ credito: 6, fechaInicio: '2026-01-01', fechaFin: '2026-12-31', smartTv: 'SI', estado: 'Válido' }, { where: { cuentaId: 'M2' } });
  const foto = async (id) => { const { updatedAt, ...d } = (await CuentaPadre.findByPk(id)).toJSON(); return d; };
  const [m1, m2, m3] = [await foto('M1'), await foto('M2'), await foto('M3')];
  const sello = (await CuentaPadre.findByPk('M3')).updatedAt.getTime();
  const [[cifrada]] = await sequelize.query("SELECT contrasena FROM cuentas_padre WHERE cuentaId='M2'");

  // Sin columnas de fechas, SmartTV ni estado; clave vacía en "dos"; "tres" igual a lo guardado; "nuevo" repetido
  const r = JSON.parse((await cargar([['DOS', '', 20], ['tres', 'Secreta3', ''], ['nuevo', 'SecretaN', 1], ['nuevo', '', 2]])).texto);
  assert.deepEqual([r.newCount, r.updatedCount, r.unchangedCount], [1, 1, 1]);
  assert.deepEqual(r.diff.find(d => d.cuentaId === 'M2').cambios.map(c => c.campo), ['nombreUsuario', 'credito']);
  assert.deepEqual(await foto('M2'), { ...m2, nombreUsuario: 'DOS', credito: 20 });
  assert.deepEqual([await foto('M1'), await foto('M3')], [m1, m3]);
  assert.equal((await CuentaPadre.findByPk('M3')).updatedAt.getTime(), sello);
  const [[despues]] = await sequelize.query("SELECT contrasena FROM cuentas_padre WHERE cuentaId='M2'");
  assert.equal(despues.contrasena, cifrada.contrasena);
  const nuevas = await CuentaPadre.findAll({ where: { nombreUsuario: 'nuevo' } });
  assert.deepEqual(nuevas.map(n => [n.contrasena, n.credito]), [['SecretaN', 2]]);

  await api('POST', '/cuentas-padre/restore');
  assert.deepEqual([await foto('M2'), await CuentaPadre.count()], [m2, 3]);
});
