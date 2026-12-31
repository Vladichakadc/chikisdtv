// Nicknames que están en Bajas y a la vez en una pantalla del Planificador.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-bajas-activas';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-bajas-activas-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { Baja, CuentaPadre, Planificador, TablaCliente, Venta } = require('../models');
const { responder } = require('../bot');
const { cruzar } = require('../bot/bajasActivas');
const { invalidarCache } = require('../utils/cacheDashboard');
const { daysFromNow } = require('../utils/dateUtils');

const pedir = (t) => responder(t, { id: 1, email: 'admin@test.com' });

before(async () => {
  await sequelize.sync({ force: true });
  await CuentaPadre.create({ cuentaId: 'M1', nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: daysFromNow(90) });
  const G = [['1', 'Ana', 'Rojas'], ['2', 'Bruno', 'Díaz'], ['3', 'Celia', 'Paz'], ['4', 'Dario', 'Cano']];
  await TablaCliente.bulkCreate(G.map(([customerId, nombre, apellido]) => ({ customerId, nombre, apellido })));
  const p = (n, i, nickname) => ({ idPantalla: `M1-${n}`, cuentaId: 'M1', customerId: G[i][0], nombre: G[i][1], apellido: G[i][2], nickname, pantallas: 1, duracionReal: daysFromNow(30) });
  await Planificador.bulkCreate([p(1, 0, 'Ana casa'), p(2, 1, 'Brúno  Díaz'), p(3, 2, 'Celia 2'), { idPantalla: 'M1-4', cuentaId: 'M1', nickname: 'Libre' }]);
  const b = (idBaja, customerId, nickname, d) => ({ idBaja, customerId, nickname, fechaBaja: daysFromNow(-d), motivo: 'Precio alto' });
  // Ana volvió (y su baja vieja no cuenta), Bruno nunca pagó después, Celia se fue con otro nickname
  await Baja.bulkCreate([b('B1', '1', 'Ana casa', 200), b('B2', '1', 'ana casa', 60), b('B3', '7', 'bruno diaz', 50), b('B4', '3', 'Celia 1', 40), b('B5', '4', 'Dario', 30), b('B6', null, 'Libre', 20)]);
  const v = (idVM, nickname, d) => ({ idVM, customerId: '1', nickname, fecha: daysFromNow(-d), tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', precioVenta: 20000 });
  await Venta.bulkCreate([v('V1', 'Ana Casa', 100), v('V2', 'Ana Casa', 10), v('V3', 'Bruno Diaz', 50), v('V4', 'Bruno Diaz', 70)]);
  invalidarCache();
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('separa a quien volvió de quien hay que revisar, sin importar tildes ni mayúsculas', async () => {
  const r = await pedir('Revísame si hay alguna nickname de bajas que se encuentra en el planificador');
  assert.equal(r.intencion, 'bajas_activas');
  assert.match(r.texto, /Hay 2 nicknames de Bajas en el Planificador\. 1 volvió: pagó después de la baja\. Revisa 1: sigue con pantalla/);
  assert.deepEqual(r.filas.map(f => f.titulo), ['Brúno  Díaz', 'Ana casa']);
  assert.match(r.filas[0].detalle, /M1-2.*revisar.*otro ID: 7/);
  assert.match(r.filas[1].detalle, /volvió, pagó el/);
  assert.doesNotMatch(JSON.stringify(r), /secret/);
});

test('se pide de varias formas, y no se confunde con dar de baja', async () => {
  for (const t of ['¿qué bajas siguen activas?', '¿hay bajas en el planificador?', '¿qué clientes de bajas están activos?', 'nicknames de bajas que aparecen en el planificador']) assert.equal((await pedir(t)).intencion, 'bajas_activas', t);
  for (const t of ['¿cómo doy de baja a un cliente en el planificador?', '¿cuántas bajas hubo este mes?', '¿por qué se van los clientes?']) assert.notEqual((await pedir(t)).intencion, 'bajas_activas', t);
});

test('sin coincidencias o sin fechas no se rompe', () => {
  assert.deepEqual(cruzar([], [{ nickname: 'x', idPantalla: 'M1-1' }], []), []);
  assert.deepEqual(cruzar([{ nickname: null }], [{ nickname: null, idPantalla: 'M1-1' }], []), []);
  const [x] = cruzar([{ nickname: 'Ana', fechaBaja: null }], [{ nickname: 'ana', idPantalla: 'M1-1' }], [{ nickname: 'ana', fecha: '2026-01-01', tipoPago: 'Renovacion', precioVenta: 1 }]);
  assert.equal(x.regreso, null);
});
