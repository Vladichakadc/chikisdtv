// Cascada de clientes, árbol de casos, cambios de plan y calendario: cálculos puros
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { calcularMovimiento } = require('../services/movimientoClientes');
const { abrir, leerCasos } = require('../services/arbolCasos');
const { armarMes } = require('../services/calendario');
const { calcularRenovacion } = require('../services/indicadoresSuscripcion');

const hoy = '2026-12-20';
const v = (customerId, fecha, tipoPago = 'Renovacion', tipoPlan = 'Plan Mensual') => ({ customerId, nickname: `n${customerId}`, fecha, tipoPago, tipoPlan, precioVenta: 20000 });
const act = (c, f, plan) => v(c, f, 'Activacion Pantalla', plan);

test('cascada: cada mes empieza donde terminó el anterior y suma exacto', () => {
  const ventas = [act('1', '2026-01-10'), v('1', '2026-02-10'), v('1', '2026-08-05', 'Renovacion', 'Plan Semestral'), act('2', '2026-02-01', 'Plan Anual'), act('3', '2026-03-31'), v('3', '2026-05-02')];
  const m = calcularMovimiento(ventas, ['1', '2', '3'], hoy);
  m.forEach((x, i) => { assert.equal(x.final, x.inicial + x.llegan + x.vuelven - x.seVan); assert.equal(x.inicial, i ? m[i - 1].final : 0); });
  const de = (mes) => m.find(x => x.mes === mes);
  assert.deepEqual([de('2026-03').seVan, de('2026-08').vuelven, de('2026-08').llegan], [1, 1, 0]);
  // Pagó 2 días tarde: no se fue ni volvió
  assert.deepEqual([de('2026-04').seVan, de('2026-05').vuelven], [0, 0]);
  assert.equal(m.at(-1).final, 2);
  assert.deepEqual(calcularMovimiento([], [], hoy), []);
});
test('cascada, mes en curso: a quien aún no le toca renovar no se fue', () => {
  const m = calcularMovimiento([act('1', '2026-11-25'), act('2', '2026-11-10')], ['1', '2'], hoy).at(-1);
  assert.deepEqual([m.inicial, m.seVan, m.porRenovar, m.final, m.parcial], [2, 1, 1, 1, true]);
});
test('árbol: los grupos suman el total de donde salen y al final quedan los casos', () => {
  const f = (fecha, pais, equipo) => ({ fecha, pais, equipo, id: '1', nombre: 'x', nota: 'y' });
  const filas = [f('2026-12-01', 'Colombia', 'Fire TV'), f('2026-11-01', 'Colombia', 'ONN'), f('2026-10-01', 'Honduras', 'ONN'), f('2025-01-01', 'Honduras', 'ONN')];
  const d = abrir(filas, { de: 'bajas', periodo: 'doce', camino: [{ dim: 'pais', valor: 'Colombia' }] }, hoy);
  assert.deepEqual(d.niveles.map(n => n.casos), [3, 2]);
  for (const x of d.dimensiones) assert.equal([...x.grupos, x.resto].filter(Boolean).reduce((s, g) => s + g.casos, 0), 2, x.clave);
  assert.ok(!d.dimensiones.some(x => x.clave === 'pais'));
  assert.equal(d.casos.length, 2);
  assert.equal(abrir(filas, { de: 'bajas', periodo: 'todo' }, hoy).total, 4);
});
test('árbol: lo que llega en la URL se valida', () => {
  assert.equal(leerCasos({ de: 'claves' }), null);
  assert.equal(leerCasos({ de: 'constructor' }), null);
  assert.equal(leerCasos({ de: 'bajas', periodo: 'x' }), null);
  assert.equal(leerCasos({ de: 'bajas', camino: '{' }), null);
  assert.equal(leerCasos({ de: 'bajas', camino: JSON.stringify([{ dim: 'contrasena', valor: 'x' }]) }), null);
  assert.deepEqual(leerCasos({ de: 'fallas', camino: JSON.stringify([{ dim: 'equipo', valor: 'ONN', otro: 1 }]) }), { de: 'fallas', periodo: 'doce', camino: [{ dim: 'equipo', valor: 'ONN' }] });
});
test('cambios de plan: sube quien toma uno más largo, y nadie se pierde en la cuenta', () => {
  const { cambios: c, meses } = calcularRenovacion([v('1', '2026-06-01'), v('1', '2026-07-01', 'Renovacion', 'Plan Anual'), v('2', '2026-01-10', 'Renovacion', 'Plan Semestral'), v('2', '2026-08-10'), v('3', '2026-06-05'), v('3', '2026-07-05')], new Map(), hoy);
  assert.equal(c.total, c.sube + c.igual + c.baja + c.perdido);
  assert.deepEqual([c.sube, c.igual, c.baja, c.perdido], [1, 1, 1, 2]);
  assert.deepEqual(c.pasos, [{ de: 'Mensual', a: 'Anual', tipo: 'sube', veces: 1, clientes: 1 }, { de: 'Semestral', a: 'Mensual', tipo: 'baja', veces: 1, clientes: 1 }]);
  assert.equal(meses.find(m => m.mes === '2026-07').ingresos, 40000);
});
test('calendario: todos los días del mes; lo pasado sale de los pagos y lo que viene del Planificador', () => {
  const d = armarMes('2026-12', hoy, {
    vencidos: [{ vence: '2026-12-05', cliente: '1', plan: 'Mensual', resultado: 'perdido' }, { vence: '2026-12-06', cliente: '2', plan: 'Mensual', resultado: 'tarde' }],
    // La vencida hace 15 días ya está en los pagos: no se cuenta dos veces
    pantallas: [['1', '2026-12-05'], ['3', '2026-12-28'], ['4', '2026-12-18'], ['5', '2026-12-28', true]].map(([customerId, duracionReal, cortesia]) => ({ customerId, nombre: `C${customerId}`, nickname: 'n', duracionReal, cortesia, tipoPlan: 'Plan Anual' })).concat({ nickname: 'LIBRE', duracionReal: '2026-12-28' }),
    pagos: [v('1', '2026-12-02'), v('1', '2026-12-25')], fallas: [{ fecha: '2026-12-02', cuentaId: 'M1', tipo: 'Sin señal' }], nombres: new Map([['1', 'Ana Rojas']]),
  });
  const de = (n) => d.dias[n - 1];
  assert.equal(d.dias.length, 31);
  assert.deepEqual(de(5).vencen, [{ id: '1', nombre: 'Ana Rojas', plan: 'Mensual', renovo: false }]);
  assert.equal(de(6).vencen[0].renovo, true);
  assert.deepEqual([de(18).vencen.length, de(28).vencen.length, de(28).vencen[0].renovo], [1, 1, null]);
  assert.deepEqual([de(2).ingresos, de(25).ingresos, de(2).fallas[0].nombre], [20000, 0, 'Cuenta M1']);
  assert.equal(armarMes('2028-02', hoy, {}).dias.length, 29);
});
