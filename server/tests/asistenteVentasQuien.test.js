// "¿a nombre de quién fue la venta de hoy?": la venta con su cliente, licencias y
// equipos, y nunca solo la plata (BD temporal).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-ventas';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-ventas-quien-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { Planificador, TablaCliente, Venta, VentaEquipo } = require('../models');
const { responder } = require('../bot');
const { daysFromNow: D } = require('../utils/dateUtils');

const pedir = (t, contexto) => responder(t, { id: 1, email: 'a@test.com' }, contexto);
const nombres = (r) => r.filas.map(f => f.titulo);

before(async () => {
  await sequelize.sync({ force: true });
  const N = [['1', 'Ana', 'Rojas'], ['2', 'Bruno', 'Diaz'], ['3', 'Celia', 'Paz']];
  await TablaCliente.bulkCreate(N.map(([customerId, nombre, apellido]) => ({ customerId, nombre, apellido, movil: '300' })));
  await Planificador.bulkCreate(N.map(([customerId, nombre, apellido], i) => ({ idPantalla: `M001-${i + 1}`, cuentaId: 'M001', customerId, nombre, apellido, nickname: `nk${i}`, pantallas: 1, duracionReal: D(20) })));
  const venta = ([customerId, nombre, apellido], k, fecha, precioVenta, extra) => ({ idVM: `VM${k}`, customerId, nombre, apellido, nickname: `nk${customerId}`, fecha, precioVenta, medioPago: 'Nequi', ...extra });
  const lic = { tipoPago: 'Renovación pantalla', tipoPlan: 'Plan Mensual' };
  await Venta.bulkCreate([venta(N[0], 1, D(0), 15000, lic), venta(N[1], 2, D(-1), 80000, { ...lic, tipoPlan: 'Plan Semestral' }), venta(N[2], 3, D(-1), 15000, lic), venta(N[2], 4, D(0), 0, { ...lic, tipoPago: 'Cortesia' })]);
  await VentaEquipo.create(venta(N[2], 5, D(-3), 190000, { tipoFire: 'Fire TV Stick HD' }));
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('dice a nombre de quién fue la venta de hoy, se pregunte como se pregunte', async () => {
  for (const t of ['a nombre de quien fue la venta de hoy', '¿A quién le vendí hoy?', 'hoy a quien le vendimos', 'quien compro hoy', 'que cliente compro hoy', 'de quien es la venta de hoy', 'la venta de hoy de quien es', 'quien hizo la compra de hoy', 'cual fue la venta de hoy', 'cuales fueron las ventas de hoy', 'a que cliente le vendi hoy']) {
    const r = await pedir(t);
    assert.equal(r.intencion, 'ventas_quien', t);
    assert.equal(r.texto, 'Hoy hubo una venta, a nombre de Ana Rojas: Plan Mensual · $15.000 · Nequi.', t); // la cortesía de Celia no es una venta
  }
});
test('varias ventas: cada una con su cliente, y se puede seguir con otra fecha', async () => {
  const hoy = await pedir('a nombre de quien fue la venta de hoy'), ayer = await pedir('¿y ayer?', hoy.contexto);
  assert.equal(ayer.intencion, 'ventas_quien');
  assert.match(ayer.texto, /^Ayer hubo 2 ventas por \$95\.000, a nombre de (Bruno Diaz y Celia Paz|Celia Paz y Bruno Diaz)\.$/);
  assert.deepEqual(nombres(ayer).sort(), ['Bruno Diaz', 'Celia Paz']);
});
test('sin ventas ese día lo dice y nombra la última; sin fecha, la última', async () => {
  const r = await pedir('a quien le vendi anteayer');
  assert.match(r.texto, /^No hay ventas registradas anteayer\. La última fue a nombre de Ana Rojas, el /);
  assert.match((await pedir('a nombre de quien fue la ultima venta')).texto, /^La última venta fue a nombre de Ana Rojas: Plan Mensual/);
});
test('incluye los equipos, y si solo se habla de ellos responde su lista', async () => {
  assert.match((await pedir('a quien le vendi hace 3 dias')).texto, /nombre de Celia Paz: Fire TV Stick HD · \$190\.000/);
  assert.equal((await pedir('a quien le vendi equipos este mes')).intencion, 'equipos_lista');
});
test('no se mete en otras preguntas', async () => {
  for (const [t, i] of [['cuanto vendi hoy', 'finanzas'], ['quien compra mas', 'mejores_clientes'], ['a quien le vendo mas', 'mejores_clientes'], ['quien me pago hoy', 'pagos_lista'], ['quien vendio mas', 'vendedor'], ['a nombre de quien esta la pantalla M001-1', 'cuenta'], ['ventas del mes pasado', 'finanzas']]) assert.equal((await pedir(t)).intencion, i, t);
});
