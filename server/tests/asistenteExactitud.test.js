// Planificador y Pagos: las cifras de Chiki contra las que se sacan a mano de
// unos datos con los casos difíciles: plan sin escribir, fecha que solo está en
// la cuenta padre, filas que valen por varias pantallas, cortesías, pagos en $0,
// mes facturado distinto a la fecha de pago y medios escritos de dos formas.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-exactitud';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-exactitud-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { CuentaPadre, TablaCliente, Planificador, Venta } = require('../models');
const { responder } = require('../bot');
const { indicadoresOperacion } = require('../services/dashboardOperacion');
const { daysFromNow: D } = require('../utils/dateUtils');

const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const mesAtras = (k) => { const h = new Date(); return new Date(h.getFullYear(), h.getMonth() - k, 10).toLocaleDateString('en-CA'); };
const T = [['1', 'Ana', 'Rojas'], ['2', 'Bruno', 'Diaz'], ['3', 'Celia', 'Paz'], ['4', 'Dario', 'Cano'], ['5', 'Elsa', 'Vega'], ['6', 'Fabio', 'Luna'], ['7', 'Gina', 'Soto']];
const pedir = (t) => responder(t, { id: 1, email: 'a@test.com' });
const nombres = (r) => (r.filas || []).map(f => f.titulo.split(' ')[0]).sort();
const dice = async (pregunta, ...partes) => { const { texto } = await pedir(pregunta); for (const p of partes) assert.match(texto, p, pregunta); };

before(async () => {
  await sequelize.sync();
  await CuentaPadre.bulkCreate([['M001', 40], ['M002', 5], ['M003', 90]].map(([cuentaId, d]) => ({ cuentaId, nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: D(d), credito: 14 })));
  await TablaCliente.bulkCreate(T.map(([customerId, nombre, apellido]) => ({ customerId, nombre, apellido, movil: '300' })));
  const p = (idPantalla, i, dias, x) => ({ idPantalla, cuentaId: idPantalla.split('-')[0], customerId: i ? T[i - 1][0] : null, nombre: i ? T[i - 1][1] : null, apellido: i ? T[i - 1][2] : null, nickname: i ? `nk${idPantalla.replace('-', '')}` : 'Libre', pantallas: 1, duracionReal: dias == null ? null : D(dias), ...x });
  await Planificador.bulkCreate([
    p('M001-1', 1, 3, { duracionPlan: 1, inicioReal: D(-27) }), p('M001-2', 1, 3, { duracionPlan: 1 }), p('M001-3', 2, 0, { duracionPlan: 7 }), p('M001-4', 3, -4, { duracionPlan: 14 }),
    p('M002-1', 4, null, { tipoPlan: 'Plan Mensual', finalizacion: D(-200) }), // la fecha buena es la de la cuenta padre
    p('M002-2', 5, -10, { cortesia: true, duracionPlan: 1 }), p('M002-3', 6, 30, { pantallas: 2, duracionPlan: 14, debe: true, montoDebe: 30000, montoDebeUSD: 5 }),
    p('M003-1', 7, 25, { cortesia: true, duracionPlan: 1 }), p('M003-2', null, null, { pantallas: null }), p('M003-3', null, null)]);
  let k = 0;
  const v = (i, fecha, tipoPago, tipoPlan, precioVenta, medioPago, x) => ({ idVM: `V${++k}`, customerId: T[i - 1][0], nombre: T[i - 1][1], apellido: T[i - 1][2], nickname: `n${i}`, fecha, anio: fecha.slice(0, 4), mes: MES[Number(fecha.slice(5, 7)) - 1], tipoPago, tipoPlan, precioVenta, medioPago, ...x });
  const a = mesAtras(1), b = mesAtras(2);
  await Venta.bulkCreate([
    v(1, D(0), 'Renovacion', 'Plan Mensual', 20000, 'Nequi', { idPantalla: 'M001-1' }), v(2, D(0), 'Activacion Pantalla', 'Plan Semestral', 90000, 'Bancolombia', { idPantalla: 'M001-3' }),
    v(1, a, 'Renovacion', 'Plan Mensual', 20000, 'nequi'), v(6, a, 'Renovacion', 'Plan Anual', 170000, 'PayPal', { anio: b.slice(0, 4), mes: MES[Number(b.slice(5, 7)) - 1] }),
    v(3, b, 'Renovacion', 'Plan Anual', 160000, 'Bancolombia'), v(5, D(0), 'Cortesia', 'Plan Mensual', 0, null), v(4, a, 'Renovacion', 'Plan Mensual', 25000, 'NU'),
    v(5, b, 'Renovacion', 'Plan Mensual', 21000, 'Nequi'), v(7, a, 'Cambio de Plan', 'Plan Mensual', 0, null), v(7, D(20), 'Renovacion', 'Plan Mensual', 99000, 'Nequi')]);
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('pantallas: libres, ocupadas y las que valen por varias', async () => {
  await dice('¿cuántas pantallas libres hay?', /2 pantallas libres de 11/);
  await dice('¿cuántas pantallas tengo?', /7 clientes.*9 de 11 pantallas ocupadas/);
  assert.deepEqual((await indicadoresOperacion()).pantallas, { total: 11, ocupadas: 9, libres: 2, cortesias: 1 });
  assert.deepEqual(nombres(await pedir('¿quién tiene más de una pantalla?')), ['Ana', 'Fabio']);
});

test('vencimientos: usa la fecha de la cuenta padre y separa las cortesías', async () => {
  const v = await pedir('¿quiénes están vencidos?');
  assert.match(v.texto, /3 pantallas con el plan vencido, de 3 clientes. 1 vence hoy/);
  assert.deepEqual(nombres(v), ['Bruno', 'Celia', 'Elsa']);
  assert.match(v.filas.find(f => f.titulo === 'Elsa Vega').detalle, /cortesía/);
  assert.deepEqual(nombres(await pedir('¿quién vence en los próximos 5 días?')), ['Ana', 'Bruno', 'Dario']);
  await dice('¿a quién se le acaba en 25 días?', /Vencen 3 clientes/, /1 cliente de cortesía/);
  await dice('¿cuándo vence Dario Cano?', /vence en 5 días/);
  assert.deepEqual(nombres(await pedir('¿quiénes con plan mensual vencen esta semana?')), ['Ana', 'Dario']);
});

test('plan: si no está escrito, lo dice la duración', async () => {
  assert.deepEqual((await pedir('¿cuántos clientes hay en cada plan?')).filas.map(f => `${f.titulo}: ${f.detalle}`), ['Mensual: 5 pantallas · 4 clientes', 'Anual: 3 pantallas · 2 clientes', 'Semestral: 1 pantalla · 1 cliente']);
  assert.match((await pedir('¿qué plan tiene Ana Rojas?')).filas[0].detalle, /Plan Mensual/);
  await dice('¿cuándo empezó el plan de Ana Rojas?', new RegExp(D(-27)));
});

test('una cuenta padre: ocupación, crédito y quién vence en ella', async () => {
  await dice('¿quiénes están en la cuenta M002?', /4 pantallas ocupadas y ninguna libre/);
  const c = await pedir('¿cuánto crédito tiene la cuenta M002?');
  assert.match(c.texto, /crédito 14/);
  assert.doesNotMatch(JSON.stringify(c), /secret/);
  assert.deepEqual([...new Set(nombres(await pedir('¿qué pantallas vencen esta semana en la cuenta M001?')))], ['Ana', 'Bruno']);
});

test('pagos: por fecha de pago, sin cortesías ni fechas futuras', async () => {
  await dice('¿quién pagó hoy?', /2 pagos de licencias, de 2 clientes, por \$110\.000/);
  await dice('¿cuántos pagos hubo el mes pasado?', /3 pagos de licencias, de 3 clientes, por \$215\.000/);
  await dice('¿cuál es el último pago de Elsa Vega?', /\$21\.000/);
  await dice('¿cuál es el último pago de Gina Soto?', /no tiene pagos/);
  await dice('¿cuánto pagó Ana Rojas el mes pasado?', /\$20\.000/);
  assert.equal((await pedir('muéstrame los últimos 3 pagos')).filas.length, 3);
});

test('pagos: respeta el medio, el valor, el plan y la pantalla que se piden', async () => {
  await dice('¿cuánto entró por Nequi el mes pasado?', /\$20\.000 por Nequi, el 9,3%/);
  await dice('¿cuánto entró por PayPal el mes pasado?', /\$170\.000 por PayPal/);
  await dice('¿cuánto entró por Bancolombia el mes pasado?', /No entró nada por Bancolombia/);
  assert.equal((await pedir('¿por dónde me pagan más?')).filas.filter(f => /nequi/i.test(f.titulo)).length, 1);
  assert.deepEqual(nombres(await pedir('¿quién pagó por Nequi el mes pasado?')), ['Ana']);
  assert.deepEqual(nombres(await pedir('pagos de más de 100 mil el mes pasado')), ['Fabio']);
  assert.deepEqual(nombres(await pedir('¿quién pagó el plan anual el mes pasado?')), ['Fabio']);
  await dice('¿cuándo pagó la pantalla M001-1?', /1 pago de licencias de la pantalla M001-1/);
  await dice('¿cuál fue el pago más alto?', /\$170\.000: Fabio Luna/);
  await dice('¿quién pagó más el mes pasado?', /Fabio Luna, con \$170\.000/);
  await dice('¿qué plan se vendió más el mes pasado?', /Mensual: 2 de 3 pagos/);
  await dice('¿cuántos cambios de plan hubo el mes pasado?', /1 cambio de plan/);
  await dice('¿qué cortesías se registraron en pagos?', /1 cortesía/);
});

test('de un cliente: con qué paga, su ID, desde cuándo debe', async () => {
  await dice('¿con qué paga Fabio Luna?', /por PayPal/);
  await dice('¿cuál es el ID de Ana Rojas?', /ID de Ana Rojas es 1\./);
  await dice('¿desde cuándo debe Fabio Luna?', /debe \$30\.000 \+ US\$5. No está registrado desde cuándo/);
  await dice('¿quién paga más seguido?', /Quien más veces ha pagado/);
  await dice('¿cuánto entró por plan anual el mes pasado?', /\$170\.000/);
  await dice('¿cuánto entró en renovaciones el mes pasado?', /3 renovaciones.*\$215\.000/);
});

test('si el mes facturado no es el del pago, muestra las dos cifras', async () => {
  const r = await pedir('¿cuánto vendí el mes pasado?');
  assert.match(r.texto, /entraron \$45\.000/);
  assert.match(r.filas.find(f => f.titulo === 'Licencias por fecha de pago').detalle, /\$215\.000/);
});

test('registrar un pago se sigue negando', async () => {
  for (const q of ['registra un pago de Ana', 'registra que Ana pagó', 'anota el pago de Luis']) assert.equal((await pedir(q)).intencion, 'limite', q);
});
