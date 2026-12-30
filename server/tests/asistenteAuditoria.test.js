// Lo que encontró la auditoría de Chiki (dic. 2026): fechas que se leían con
// otro año o más días, pedidos de accesos y órdenes que contestaban otra cosa,
// y un "sí" que no aclaraba que nada quedó guardado.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-auditoria';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-auditoria-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { CuentaPadre, TablaCliente, Planificador } = require('../models');
const { responder } = require('../bot');
const { bloqueo } = require('../bot/limites');
const { conAnio, diasDichos, periodoDe, rangoVence } = require('../bot/entidades');
const { daysFromNow: D } = require('../utils/dateUtils');

const lunes = new Date(2026, 11, 28), sabado = new Date(2027, 0, 2), domingo = new Date(2027, 0, 3);
const pedir = (t, id = 1) => responder(t, { id, email: 'a@test.com' });

before(async () => {
  await sequelize.sync();
  await CuentaPadre.create({ cuentaId: 'M001', nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: D(40), credito: 14 });
  await TablaCliente.create({ customerId: '1', nombre: 'Ana', apellido: 'Rojas', movil: '300' });
  await Planificador.create({ idPantalla: 'M001-1', cuentaId: 'M001', customerId: '1', nombre: 'Ana', apellido: 'Rojas', nickname: 'ana1', pantallas: 1, duracionPlan: 1, duracionReal: D(3) });
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('"del año pasado" cambia el año del mes que lo acompaña', async () => {
  assert.equal(conAnio('ventas de diciembre del año pasado', lunes), 'ventas de diciembre de 2025');
  assert.equal(conAnio('compara diciembre con diciembre del año anterior', lunes), 'compara diciembre con diciembre de 2025');
  assert.equal(conAnio('este mes del año pasado', lunes), 'diciembre de 2025');
  assert.equal(conAnio('ventas del año pasado', lunes), 'ventas del ano pasado');
  assert.match((await pedir('¿cuánto vendí en diciembre del año pasado?')).texto, new RegExp(`diciembre de ${new Date().getFullYear() - 1}`));
});
test('fin de semana es sábado y domingo', () => {
  const r = (h) => { const { min, max } = rangoVence('quien vence el fin de semana', h); return [min, max]; };
  assert.deepEqual([r(lunes), r(sabado), r(domingo)], [[5, 6], [0, 1], [0, 0]]);
  const p = (h) => { const { desde, hasta } = periodoDe('cuanto entro el fin de semana', h); return [desde, hasta]; };
  assert.deepEqual([p(lunes), p(sabado), p(domingo)], [['2026-12-26', '2026-12-27'], ['2027-01-02', '2027-01-02'], ['2027-01-02', '2027-01-03']]);
});
test('"el 31" sin mes: el próximo al vencer, el último al cobrar', () => {
  assert.deepEqual([rangoVence('¿quién vence el 31?', lunes).min, rangoVence('quien vence el 5', lunes).min], [3, 8]);
  assert.equal(periodoDe('¿cuánto entró el 31?', lunes).desde, '2026-10-31'); // noviembre no tiene 31
});
test('pedir accesos se niega; hablar de ellos no', () => {
  for (const q of ['cuál es el usuario de M001', 'con qué correo entra la cuenta M1', 'pásame los accesos de M002', 'qué clave tiene M001', 'el login de la M1']) assert.match(bloqueo(q)?.texto || '', /usuarios ni contraseñas/, q);
  for (const q of ['cuántos usuarios tiene la cuenta M1', 'el usuario de M001 no sirve', 'quién vio las claves', 'registra falla clave o acceso en M001', 'cómo cambio la clave de M001']) assert.equal(bloqueo(q), null, q);
});
test('las órdenes que no hace se niegan, no se confunden con una búsqueda', () => {
  for (const q of ['bórralo', 'elimíname a Ana', 'quita a Ana de la cuenta', 'cancélale el plan a Ana']) assert.match(bloqueo(q)?.texto || '', /No borro/, q);
  for (const q of ['pásale el plan anual a Ana', 'súbele el precio al plan mensual', 'ponle 20 mil de deuda a Ana']) assert.match(bloqueo(q)?.texto || '', /No edito/, q);
  for (const q of ['Ana ya me pagó, márcalo', 'no le cobres a Ana']) assert.match(bloqueo(q)?.texto || '', /No muevo dinero/, q);
  for (const q of ['quién canceló este mes', 'cuántos cancelaron', 'marca a Ana como contactada', 'pásame las ventas de enero']) assert.equal(bloqueo(q), null, q);
});
test('un "sí" no guarda: aclara que falta tocar Confirmar', async () => {
  assert.equal((await pedir('sí', 7)).intencion, 'entendido');
  const { accion } = await pedir('registra falla sin señal en M001-1', 7);
  assert.ok(accion?.id);
  assert.match((await pedir('sí, guárdalo', 7)).texto, /no he guardado nada/);
  assert.equal((await pedir('sí', 8)).intencion, 'entendido'); // la propuesta es de otra persona
});
test('lo que no sabe lo dice, y la charla corta no busca clientes', async () => {
  assert.match((await pedir('¿cuánto vale el dólar hoy?')).texto, /Todavía no consulto el precio del dólar/);
  assert.notEqual((await pedir('¿a cómo compré el dólar?')).intencion, 'por_aprender');
  assert.match((await pedir('Buenas noches')).texto, /^Buenas noches\./);
  assert.equal((await pedir('ok')).intencion, 'entendido');
  assert.equal((await pedir('Chiki, baila')).intencion, 'baila');
});

// Caso real (30 dic. 2026): pidió 90 días, contestó con 60 sin decirlo y no entendió "te dije 90 días"
test('responde con el plazo que se pidió, sin topes callados', async () => {
  assert.deepEqual(['90 días', 'tres meses', 'dos semanas', 'un año', 'medio año', 'noventa días', 'este mes', 'plan de 6 meses'].map(diasDichos), [90, 90, 14, 365, 180, 90, null, null]);
  await CuentaPadre.bulkCreate([['M075', 75], ['M200', 200], ['M900', -4]].map(([cuentaId, d]) => ({ cuentaId, nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: D(d), credito: 14 })));
  const cuentas = async (t) => { const r = await pedir(t); assert.equal(r.intencion, 'cuentas_padre', t); return r.filas.map(f => f.titulo.replace('Cuenta ', '')); };
  assert.deepEqual(await cuentas('En los próximos 90 días que cuentas padre vencen'), ['M001', 'M075', 'M900']);
  assert.deepEqual(await cuentas('qué cuentas padre vencen en 3 meses'), ['M001', 'M075', 'M900']);
  assert.deepEqual(await cuentas('qué cuentas padre vencen en un año'), ['M001', 'M075', 'M200', 'M900']);
  assert.deepEqual(await cuentas('cuentas padre vencidas'), ['M900']);
  // Si en ese plazo no hay ninguna, dice cuál sigue
  assert.match((await pedir('qué cuentas padre vencen esta semana')).texto, /ninguna vence en los próximos 7 días\. La próxima es la M001, que vence en 40 días/);
  assert.equal((await pedir('quién vence en los próximos 90 días')).intencion, 'por_vencer');
  assert.match((await pedir('cómo está la caja en 30 días')).texto, /Pediste 30 días, pero esta cuenta siempre mira los próximos 90/);
});
test('"te dije 90 días" corrige la pregunta anterior', async () => {
  const seguido = async (primera, segunda) => responder(segunda, { id: 1, email: 'a@test.com' }, (await pedir(primera)).contexto);
  for (const t of ['Te dije 90 dias', 'no, 90 días', 'te pregunté por 90 días', 'eran 90 días', 'no, te estoy diciendo 90 días']) {
    const r = await seguido('qué cuentas padre vencen esta semana', t);
    assert.equal(r.intencion, 'cuentas_padre', t); assert.match(r.texto, /^Tienes razón\. .*en los próximos 90 días/, t);
  }
  assert.match((await seguido('cuánto vendí este mes', 'te dije noviembre')).texto, /^Tienes razón\. .*noviembre/);
  assert.match((await seguido('quién vence esta semana', 'y en 90 días')).texto, /en los próximos 90 días/);
  // Sin nada que corregir no inventa otro tema
  assert.equal((await pedir('te dije 90 días')).intencion, 'correccion');
});
