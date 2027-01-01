// Tasa de renovación y de recuperación: qué cuenta como a tiempo, tarde o perdido, y
// los casos que engañan (otra pantalla, cambio de nickname, cortesías, aún a tiempo).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { vencimientos, resumir, calcularRenovacion, abandonoMensual } = require('../services/indicadoresSuscripcion');

const hoy = '2026-12-20';
const pago = (fecha, mas) => ({ customerId: '1', nickname: 'ana', fecha, tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', precioVenta: 20000, ...mas });
const r = (l, vigentes, h = hoy) => vencimientos(l, vigentes, h).map(v => [v.vence, v.resultado]);

test('a tiempo hasta 3 días, después hasta 60, y luego ya no renovó', () => {
  assert.deepEqual(r([pago('2026-01-10'), pago('2026-02-13'), pago('2026-03-17'), pago('2026-07-01'), pago('2026-08-01')]), [['2026-02-10', 'tiempo'], ['2026-03-13', 'tarde'], ['2026-04-17', 'perdido'], ['2026-08-01', 'tiempo'], ['2026-09-01', 'perdido']]);
});
test('pagar antes no adelanta el vencimiento, y un pago muy anterior es de otra pantalla', () => {
  assert.deepEqual(r([pago('2026-09-10'), pago('2026-10-05'), pago('2026-11-10')]), [['2026-10-10', 'tiempo'], ['2026-11-10', 'tiempo'], ['2026-12-10', 'perdido']]);
  assert.deepEqual(r([pago('2026-10-10'), pago('2026-10-12'), pago('2026-11-10')]), [['2026-11-10', 'tiempo'], ['2026-12-10', 'perdido']]);
});
test('quien venció hace 3 días o menos no cuenta todavía, ni el plan que no ha vencido', () => {
  assert.deepEqual(r([pago('2026-11-17')]), []);
  assert.deepEqual(r([pago('2026-11-16')]), [['2026-12-16', 'perdido']]);
  assert.deepEqual(r([pago('2026-06-01', { tipoPlan: 'Plan Anual' })]), []);
  // Ya pagó, pero su plan vence la otra semana
  assert.deepEqual(r([pago('2026-11-25'), pago('2026-12-19')]), []);
});
test('vigente en el Planificador sin pago que lo explique: no se sabe, no se cuenta', () => {
  assert.deepEqual(r([pago('2026-10-01')], new Map([['1|ana', '2027-01-15']])), []);
  assert.deepEqual(r([pago('2026-10-01')], new Map([['1|ana', '2026-11-01']])), [['2026-11-01', 'perdido']]);
});
test('siguió con otro nickname: renovó; las cortesías no son pago', () => {
  assert.deepEqual(r([pago('2026-10-01'), pago('2026-11-20', { nickname: 'ana2', tipoPlan: 'Plan Anual' })]), [['2026-11-01', 'tarde']]);
  assert.deepEqual(r([pago('2026-10-01'), pago('2026-11-01', { tipoPago: 'Cortesia', precioVenta: 0 })]), [['2026-11-01', 'perdido']]);
});
test('las tasas: sin vencimientos no hay porcentaje, y los meses suman el año', () => {
  assert.deepEqual(resumir([]), { vencian: 0, tiempo: 0, tarde: 0, perdidos: 0, renovacion: null, recuperacion: null });
  const ventas = ['1', '2', '3', '4'].flatMap((customerId, i) => [pago('2026-06-05', { customerId }), ...(i ? [pago(['', '2026-07-05', '2026-07-20', '2026-07-06'][i], { customerId, tipoPlan: 'Plan Anual' })] : [])]);
  const d = calcularRenovacion(ventas, new Map(), hoy);
  assert.deepEqual([d.doce.renovacion, d.doce.recuperacion, d.doce.vencian], [75, 50, 4]);
  assert.equal(d.meses.length, 12);
  assert.equal(d.meses.reduce((s, m) => s + m.vencian, 0), 4);
  assert.equal(d.meses.at(-1).parcial, true);
  assert.deepEqual(d.planes.map(p => [p.nombre, p.vencian]), [['Mensual', 4]]);
});
test('abandono: promedio de los meses terminados; sin un mes anterior no se mide', () => {
  const m = (mes, conServicio, seVan, parcial) => ({ mes, conServicio, seVan, llegan: 0, parcial });
  assert.equal(abandonoMensual([m('2026-10', 50, 9), m('2026-11', 50, 5), m('2026-12', 10, 40, true)]).pct, 10);
  assert.equal(abandonoMensual([m('2026-12', 10, 0, true)]).pct, null);
});
