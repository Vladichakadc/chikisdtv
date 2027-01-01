// Quiénes se van más y embudo de renovaciones: cuadra con Retención, compara
// solo con casos suficientes y no usa datos de después de irse.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { calcularRetencion } = require('../services/retencion');
const { calcularFactores, renovacionesDe, compararGrupos, equipoDe } = require('../services/factoresBaja');

const HOY = '2026-12-15';
const v = (customerId, fecha, tipoPago = 'Renovacion', x = {}) => ({ customerId, nickname: customerId, fecha, tipoPago, tipoPlan: 'Plan Mensual', ...x });
const meses = (id, desde, n, x) => Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(2026, desde - 1 + i, 5)); return v(id, d.toISOString().slice(0, 10), i ? 'Renovacion' : 'Activacion Pantalla', x); });
const calcular = (ventas, x = {}) => { const base = calcularRetencion(ventas, { hoy: HOY, fichas: x.fichas || [] }); return { base, f: calcularFactores(base, { ventas, hoy: HOY, ...x }) }; };
const de = (f, clave) => f.factores.find(x => x.clave === clave);

describe('factores de las bajas', () => {
  // 20 con Fire TV: se van 15. 20 con ONN: se van 3
  const ventas = Array.from({ length: 40 }, (_, i) => (i < 20 ? meses(`a${i}`, 1, i < 15 ? 3 : 12, { tipoFire: 'Fire TV Stick HD' }) : meses(`b${i}`, 1, i < 23 ? 3 : 12, { tipoFire: 'ONN 4K' }))).flat();

  test('los que se fueron son los mismos de Retención en 12 meses', () => {
    const { base, f } = calcular(ventas);
    assert.equal(f.clientes, 40);
    assert.equal(f.seFueron, 18);
    assert.equal(f.seFueron, base.ultimos12.seVan.valor);
  });
  test('compara cada grupo con el promedio y marca la diferencia clara', () => {
    const e = de(calcular(ventas).f, 'equipo');
    assert.deepEqual(e.grupos.map(g => [g.nombre, g.seFueron, g.pct, g.clara]), [['Fire TV', 15, 75, true], ['ONN', 3, 15, true]]);
    assert.equal(e.promedio, 45);
    assert.equal(e.grupos[0].dif, 30);
  });
  test('pocos casos: no se muestra el grupo, y con casos justos no se afirma', () => {
    const c = (sigue, g) => ({ sigue, g });
    const x = compararGrupos([...Array(4).fill(c(false, 'chico')), ...Array(6).fill(c(false, 'a')), ...Array(4).fill(c(true, 'a')), ...Array(10).fill(c(true, 'b')), c(true, null)], k => k.g);
    assert.deepEqual(x.grupos.map(g => g.nombre), ['a', 'b']);
    assert.equal(x.pequenos, 1);
    assert.equal(x.sinDato, 1);
    assert.equal(compararGrupos([...Array(3).fill(c(false, 'a')), ...Array(3).fill(c(true, 'a')), ...Array(6).fill(c(true, 'b'))], k => k.g).grupos.some(g => g.clara), false);
  });
  test('fallas: los mismos 90 días finales para todos, y solo si ya se anotaban', () => {
    // Los que siguen tuvieron fallas hace meses; los que se fueron en abril, justo antes de irse
    const fallas = [{ customerId: null, clientes: 'roto', fecha: '2025-12-01' }, ...Array.from({ length: 15 }, (_, i) => ({ customerId: `a${i}`, fecha: '2026-03-20' })), ...Array.from({ length: 17 }, (_, i) => ({ customerId: null, clientes: JSON.stringify([`b${23 + i}`]), fecha: '2026-02-01' })), { customerId: 'a0', fecha: '2026-10-01' }];
    const x = de(calcular(ventas, { fallas }).f, 'fallas');
    assert.deepEqual(x.grupos.map(g => [g.nombre, g.clientes, g.seFueron, g.clara]), [['Tuvo fallas al final', 15, 15, true], ['Sin fallas al final', 25, 3, true]]);
    // Si se empezó a anotar en febrero, de quien se fue en abril no se conocen sus 90 días
    assert.equal(calcular(ventas, { fallas: fallas.slice(1) }).f.factores.some(k => k.clave === 'fallas'), false);
    assert.equal(de(calcular(ventas).f, 'fallas'), undefined);
  });
  test('equipo comprado: cuenta el del comienzo, no el que compró por quedarse', () => {
    const equipos = [...Array.from({ length: 8 }, (_, i) => ({ customerId: `a${i}`, fecha: '2026-01-06' })), { customerId: 'b39', fecha: '2026-11-01' }];
    assert.equal(de(calcular(ventas, { equipos }).f, 'compro').grupos.find(g => g.nombre.startsWith('Te compró')).clientes, 8);
  });
  test('un país escrito de varias maneras es uno solo', () => {
    const fichas = Array.from({ length: 40 }, (_, i) => ({ customerId: i < 20 ? `a${i}` : `b${i}`, pais: i < 20 ? 'Honduras' : i % 2 ? 'colombia' : 'Colombia' }));
    assert.deepEqual(de(calcular(ventas, { fichas }).f, 'pais').grupos.map(g => [g.nombre, g.clientes]), [['Honduras', 20], ['Colombia', 20]]);
  });
  test('antigüedad: la de hace 12 meses, y solo de quienes ya estaban', () => {
    const anual = (id, ...fechas) => fechas.map((f, i) => v(id, f, i ? 'Renovacion' : 'Activacion Pantalla', { tipoPlan: 'Plan Anual' }));
    const viejos = Array.from({ length: 6 }, (_, i) => anual(`z${i}`, '2024-06-05', '2025-08-05', '2026-10-05')).flat(), idos = Array.from({ length: 6 }, (_, i) => anual(`y${i}`, '2025-03-05')).flat();
    const a = de(calcular([...ventas, ...viejos, ...idos]).f, 'antiguedad');
    assert.equal(a.clientes, 12); // los 40 que llegaron este año no entran
    assert.deepEqual(a.grupos.map(g => [g.nombre, g.clientes, g.pct]), [['Llevaba menos de 1 año', 6, 100], ['Llevaba 1 a 2 años', 6, 0]]);
  });
  test('sin clientes no falla', () => {
    const { f } = calcular([]);
    assert.deepEqual([f.clientes, f.promedio, f.factores.length, f.embudo.activaron], [0, null, 0, 0]);
  });
  test('nombres de equipos', () => {
    assert.deepEqual(['Fire TV 4K MAX', 'TV Box Onn 4K', 'Smart TV Samsung', 'TV Box', '', null].map(equipoDe), ['Fire TV', 'ONN', 'Smart TV', 'TV Box', null, null]);
  });
});

describe('embudo de renovaciones', () => {
  const f = (fecha, tipoPlan = 'Plan Mensual') => ({ fecha, tipoPlan });
  test('cuenta ciclos, no pagos: otra pantalla a mitad de mes no es una renovación', () => {
    assert.equal(renovacionesDe([f('2026-01-05'), f('2026-01-20'), f('2026-02-05'), f('2026-02-20'), f('2026-03-04')]), 2);
    assert.equal(renovacionesDe([f('2026-01-05'), f('2026-03-20')]), 1); // pagó tarde, pero volvió
    assert.equal(renovacionesDe([f('2025-01-05', 'Plan Anual'), f('2025-06-05', 'Plan Anual'), f('2026-02-20', 'Plan Anual')]), 1);
    assert.equal(renovacionesDe([]), 0);
  });
  test('cada paso suma: renovaron + no volvieron + aún no les toca', () => {
    const ventas = [...meses('a', 1, 1), ...meses('b', 1, 2), ...meses('c', 1, 12), ...meses('d', 12, 1), ...meses('e', 1, 4)];
    const { base, f: x } = calcular(ventas), e = x.embudo;
    assert.equal(e.activaron, 5);
    assert.deepEqual(e.pasos.map(p => [p.llegaron, p.renovaron, p.noVolvieron, p.pendientes, p.pct]), [[5, 3, 1, 1, 75], [3, 2, 1, 0, 66.7], [2, 2, 0, 0, 100]]);
    for (const p of e.pasos) assert.equal(p.llegaron, p.renovaron + p.noVolvieron + p.pendientes);
    assert.equal(base.siguenHoy, 2);
  });
});
