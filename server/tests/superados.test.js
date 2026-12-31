// Lo que Chiki celebra: solo si de verdad supera el año pasado.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-superados';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-superados-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { Baja, TablaCliente, Venta } = require('../models');
const { responder } = require('../bot');
const { comentarios } = require('../bot/comentarios');
const { festejoDe, mesesComunes, resumir, superados } = require('../bot/superados');
const { invalidarCache } = require('../utils/cacheDashboard');

const pedir = (t) => responder(t, { id: 1, email: 'admin@test.com' });
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const hoy = new Date(), Y = hoy.getFullYear(), M = hoy.getMonth(), cerrados = M;
// En enero se mide el año que terminó
const anio = cerrados ? Y : Y - 1, tope = cerrados || 12;
let k = 0;
const pago = (a, m, precioVenta, x = {}) => ({ idVM: `V${++k}`, customerId: '1', nombre: 'Ana', apellido: 'Rojas', nickname: 'nk1', fecha: `${a}-${String(m + 1).padStart(2, '0')}-01`, anio: String(a), mes: MESES[m], tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', precioVenta, ...x });
const baja = (a, m, i) => ({ idBaja: `B${a}-${m}-${i}`, customerId: '9', anio: String(a), mes: MESES[m], fechaBaja: `${a}-${String(m + 1).padStart(2, '0')}-05`, motivo: 'Precio' });

const borrar = async (Modelo, where = {}) => { for (const f of await Modelo.findAll({ where })) await f.destroy(); };
async function sembrar(ahora, antes, esteMes, mesPasado) {
  await borrar(Venta);
  const l = Array.from({ length: tope }, (_, m) => [pago(anio, m, ahora), pago(anio - 1, m, antes)]).flat();
  if (esteMes) l.push(pago(Y, M, esteMes));
  if (cerrados) l.push(pago(Y - 1, M, mesPasado));
  await Venta.bulkCreate(l);
  invalidarCache();
}

before(async () => {
  await sequelize.sync({ force: true });
  await TablaCliente.create({ customerId: '1', nombre: 'Ana', apellido: 'Rojas', movil: '300' });
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('el festejo exige superar de verdad', () => {
  assert.equal(festejoDe('x', 'ingresos', 112, 100, 'en 2025').texto, 'Ingresos: 12% más que en 2025.');
  for (const [a, b] of [[100, 100], [90, 100], [100, 0], [100, -50]]) assert.equal(festejoDe('x', 'ingresos', a, b, 'en 2025'), undefined);
});

test('solo compara meses que existen en los dos años', () => {
  const serie = ['2025-02', '2025-03', '2025-04', '2026-01', '2026-02', '2026-03', '2026-04'].map(mes => ({ mes }));
  assert.deepEqual(mesesComunes(serie, 2026, { anioActual: 2026, mesActual: 4, mesesCerrados: 3 }), ['02', '03', '04']);
  assert.deepEqual(mesesComunes(serie, 2026, { anioActual: 2027, mesActual: 1, mesesCerrados: 0 }), ['02', '03', '04']);
});

test('si superamos: lo dice con el porcentaje y lo celebra', async () => {
  await sembrar(60000, 50000, 90000, 40000);
  const r = await pedir('¿En qué superamos el año pasado?');
  assert.equal(r.intencion, 'anio_pasado');
  assert.match(r.texto, /superamos/);
  assert.ok(r.festejo?.texto);
  assert.doesNotMatch(r.texto, /Ojo/);
  assert.match(r.filas.find(f => /^Ingresos/.test(f.titulo)).detalle, cerrados ? /% más/ : /20% más/);
  const c = (await comentarios({})).find(x => x.claves);
  assert.ok(c.buena && c.claves.includes(`ingresos_${anio}`));
  assert.match(c.texto, cerrados ? /ingresos, .*% más/ : /ingresos, 20% más/);
  const y = await pedir('compara este año con el año pasado');
  if (cerrados) assert.equal(y.festejo.clave, `ingresos_${Y}`);
  if (cerrados) {
    const m = await pedir('¿cuánto vendí este mes?');
    assert.match(m.festejo.texto, /125% más/);
    assert.match(m.texto, /los ingresos subieron 125%/);
  }
});

test('si vamos peor, ni fiesta ni la insinúa', async () => {
  await sembrar(40000, 50000, 10000, 40000);
  const r = await pedir('¿Superamos el año pasado?');
  assert.equal(r.intencion, 'anio_pasado');
  assert.match(r.texto, /no superamos ninguno/);
  assert.equal(r.festejo, undefined);
  assert.equal((await comentarios({})).some(x => x.claves), false);
  assert.equal((await pedir('compara este año con el año pasado')).festejo, undefined);
  const m = await pedir('¿cuánto vendí este mes?');
  assert.equal(m.festejo, undefined);
  // El mes abierto va por debajo porque no ha terminado: no se presenta como caída
  assert.doesNotMatch(m.texto, /bajaron/);
});

test('menos bajas es mejor; pocos casos no cuentan', async () => {
  await sembrar(50000, 50000, 0, 40000);
  await Baja.bulkCreate([...Array.from({ length: 10 }, (_, i) => baja(anio - 1, 0, i)), ...Array.from({ length: 6 }, (_, i) => baja(anio, 0, i))]);
  invalidarCache();
  const b = (await superados()).lista.find(x => x.clave === 'bajas');
  assert.ok(b.supera);
  assert.match(resumir(await superados()).texto, /bajas, 40% menos/);
  await borrar(Baja, { anio: String(anio - 1) });
  await Baja.bulkCreate(Array.from({ length: 3 }, (_, i) => baja(anio - 1, 0, i)));
  invalidarCache();
  assert.equal((await superados()).lista.some(x => x.clave === 'bajas'), false);
});

test('"¿cómo vamos con respecto del año pasado?", dicho de varias formas', async () => {
  await sembrar(60000, 50000, 90000, 40000);
  for (const t of ['Como vamos con respecto del año pasado', '¿cómo vamos respecto al año pasado?', '¿cómo voy en comparación con el año anterior?', '¿cómo vamos frente al año pasado?', '¿qué tal vamos con relación al año pasado?', 'como vamos comparado con el año pasado', 'como vamos con el año pasado', `¿cómo vamos contra el ${Y - 1}?`, '¿vamos igual que el año pasado?', 'cómo van las bajas con respecto al año pasado']) {
    const r = await pedir(t);
    assert.equal(r.intencion, 'anio_pasado', t);
    assert.match(r.texto, /superamos/, t);
  }
  // Con las ventas o un mes de por medio, es otra comparación
  for (const t of ['¿cómo van las ventas con respecto al año pasado?', 'compara este año con el año pasado', '¿cómo vamos con respecto al mes pasado?', '¿cómo va este mes respecto al mismo mes del año pasado?', '¿vamos mejor que el año pasado?']) assert.equal((await pedir(t)).intencion, 'comparar', t);
  assert.equal((await pedir('¿cómo vamos con respecto a la semana pasada?')).intencion, 'comparar_fechas');
  // Preguntar cómo fue el año no es compararlo
  assert.notEqual((await pedir('¿cuánto vendí el año pasado?')).intencion, 'anio_pasado');
});
