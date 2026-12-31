// "Genérame el comprobante de pago de Fierro con la última activa": dice de qué
// pantalla es; el navegador abre el comprobante del Planificador.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-comprobante';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-comprobante-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { Planificador, CuentaPadre, TablaCliente, Venta } = require('../models');
const { responder } = require('../bot');
const { pideComprobante } = require('../bot/comprobante');
const { daysFromNow } = require('../utils/dateUtils');

const pedir = (t, contexto) => responder(t, { id: 77, email: 'admin@test.com' }, contexto);

before(async () => {
  await sequelize.sync();
  await CuentaPadre.bulkCreate(['M1', 'M2'].map(cuentaId => ({ cuentaId, nombreUsuario: 'usuario-secreto', contrasena: 'clave-secreta', fechaFin: daysFromNow(200) })));
  const g = { 1: ['Carlos', 'Fierro'], 2: ['Luis', 'Gómez'], 3: ['Luis', 'Mora'], 4: ['Marta', 'Díaz'], 5: ['Rosa', 'Vega'] };
  await TablaCliente.bulkCreate(Object.entries(g).map(([customerId, [nombre, apellido]]) => ({ customerId, nombre, apellido, movil: '3000000000' })));
  const p = (idPantalla, id, nickname, dias) => ({ idPantalla, cuentaId: idPantalla.split('-')[0], customerId: String(id), nombre: g[id][0], apellido: g[id][1], nickname, pantallas: 1, inicioReal: daysFromNow(dias - 30), duracionReal: daysFromNow(dias) });
  await Planificador.bulkCreate([p('M1-1', 1, 'fierro1', 40), p('M1-2', 1, 'fierro2', 100), p('M1-3', 1, 'fierro3', -5), p('M2-1', 2, 'luisg', 20), p('M2-2', 3, 'luism', 20), p('M2-3', 4, 'marta', -9), p('M2-4', 5, 'rosita', 15)]);
  const v = (idVM, idPantalla, customerId, dias, precioVenta) => ({ idVM, idPantalla, customerId, nickname: '', fecha: daysFromNow(dias), tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', precioVenta, medioPago: 'Nequi' });
  // La vencida se pagó de última, pero pidió la activa; entre las activas gana el pago más nuevo
  await Venta.bulkCreate([v('V1', 'M1-1', '1', -3, 21000), v('V2', 'M1-2', '1', -60, 90000), v('V3', 'M1-3', '1', -1, 33000), v('V4', 'M2-3', '4', -40, 20000)]);
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('reconoce el pedido, y no una pregunta ni un cliente que avisa que pagó', () => {
  for (const t of ['Genérame el comprobante de pago de Fierro con la última activa a nombre de él', 'hazme el recibo de Ana', 'mándale el comprobante a Ana', 'comprobante de Ana', 'quiero el recibo de pago de Ana']) assert.equal(pideComprobante(t), true, t);
  for (const t of ['¿a quién le mandé el comprobante?', 'ya mandé el comprobante', 'cuánto recibo al mes', '¿cómo saco un comprobante?', 'te envié el comprobante de pago']) assert.equal(pideComprobante(t), false, t);
});

test('la última activa del cliente, con las otras a un toque', async () => {
  const r = await pedir('Genérame el comprobante de pago de Fierro con la última activa a nombre de él');
  assert.equal(r.intencion, 'comprobante');
  assert.equal(r.comprobante.row.idPantalla, 'M1-1');
  assert.equal(r.comprobante.soloEsta, true);
  assert.match(r.texto, /Carlos Fierro, de su última cuenta activa fierro1 \(Plan Mensual, \$21\.000/);
  assert.doesNotMatch(JSON.stringify(r), /secret[oa]/);
  const todas = await pedir(r.sugerencias[0]);
  assert.equal(todas.comprobante.soloEsta, false);
  assert.match(todas.texto, /sus 2 cuentas activas/);
});

test('sin pago, vencida, repetido, desconocido y siguiendo la conversación', async () => {
  assert.match((await pedir('hazme el comprobante de Rosa')).texto, /sin un pago registrado/);
  const m = await pedir('genera el comprobante de Marta');
  assert.match(m.texto, /ya venció/);
  assert.equal(m.comprobante.row.estadoReal, 'VENCIDO');
  const l = await pedir('comprobante de Luis');
  assert.equal(l.comprobante, undefined);
  assert.equal(l.sugerencias.length, 2);
  assert.equal((await pedir(l.sugerencias[0])).comprobante.row.idPantalla, 'M2-1');
  assert.match((await pedir('genera el comprobante de Zutanito', m.contexto)).texto, /No encontré/);
  assert.equal((await pedir('hazme el comprobante', m.contexto)).comprobante.row.idPantalla, 'M2-3');
  assert.match((await pedir('hazme un comprobante')).texto, /¿De quién/);
  assert.equal((await pedir('genera el comprobante de la pantalla M1-2')).comprobante.row.idPantalla, 'M1-2');
});
