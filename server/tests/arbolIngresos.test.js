// Árbol del ingreso: los grupos suman el cambio, el mes a medias se compara al
// mismo día y los 12 meses dan lo mismo que Análisis Financiero.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { calcularFinanzas } = require('../services/finanzas');
const { descomponer, prepararFilas, leerOpciones, rangos } = require('../services/arbolIngresos');

const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const v = (customerId, fecha, precioVenta, x = {}) => ({ customerId, fecha, anio: fecha.slice(0, 4), mes: MES[Number(fecha.slice(5, 7)) - 1], precioVenta, tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', medioPago: 'Nequi', ...x });
const HOY = { mes: '2026-12', dia: 15 };
const fichas = [{ customerId: '1', nombre: 'Ana', apellido: 'Rojas', pais: 'Colombia', ciudad: 'Bogota' }, { customerId: '2', nombre: 'Luis', pais: 'colombia', ciudad: 'BOGOTÁ', canal: 'Facebook' }, { customerId: '3', pais: 'Honduras', ciudad: 'Bogotá' }];
const ventas = [v('1', '2026-12-05', 20000), v('1', '2026-12-20', 5000), v('1', '2026-11-05', 30000), v('1', '2026-11-20', 99000), v('2', '2026-12-10', 60000, { tipoPlan: 'Plan Semestral', tipoPago: 'Activacion Pantalla' }), v('3', '2026-11-10', 40000, { tipoPlan: 'Plan Anual' }), v('3', '2025-12-10', 10000), v('1', '2026-12-01', 0, { tipoPago: 'Cortesia' })];
const equipos = [v('2', '2026-12-02', 150000, { tipoPago: undefined, tipoPlan: undefined })];
const filas = prepararFilas({ ventas, equipos, fichas });
const abrir = (o) => descomponer(filas, { periodo: 'mes', contra: 'anterior', camino: [], ...o }, HOY);
const suma = (d, k = 'cambio') => d.grupos.reduce((s, g) => s + g[k], 0) + (d.resto?.[k] || 0);

test('mes en curso contra el anterior, los dos hasta el mismo día', () => {
  const n = abrir({}).niveles[0];
  assert.deepEqual([n.ahora, n.antes, n.cambio], [230000, 70000, 160000]);
});
test('todo dato suma exactamente el cambio, también al abrir un grupo', () => {
  for (const camino of [[], [{ dim: 'plan', valor: 'Mensual' }], [{ dim: 'pais', valor: 'Colombia' }, { dim: 'plan', valor: 'Equipos' }]]) {
    const a = abrir({ camino }), nodo = a.niveles.at(-1);
    assert.equal(a.niveles.length, camino.length + 1);
    for (const d of a.dimensiones) for (const k of ['cambio', 'ahora', 'antes', 'pagosAhora']) assert.equal(suma(d, k), nodo[k], `${d.clave} ${k}`);
    assert.ok(!a.dimensiones.some(d => camino.some(c => c.dim === d.clave)));
  }
});
test('el mismo lugar escrito distinto es un solo grupo', () => {
  const a = abrir({}), g = (k) => a.dimensiones.find(d => d.clave === k).grupos.map(x => x.valor);
  assert.deepEqual(g('pais').sort(), ['Colombia', 'Honduras']);
  assert.equal(g('ciudad').length, 1);
});
test('por qué: más pagos o pagos más grandes, y las dos partes suman', () => {
  const a = abrir({}), n = a.niveles[0];
  assert.equal(a.causa.porPagos + a.causa.porValor, n.cambio);
  assert.equal(abrir({ camino: [{ dim: 'plan', valor: 'Semestral' }] }).causa, null); // antes no había: no hay con qué repartir
});
test('períodos', () => {
  assert.deepEqual(rangos({ periodo: 'cerrado', contra: 'anterior' }, HOY), { ahora: { desde: '2026-11', hasta: '2026-11', corte: 31 }, antes: { desde: '2026-10', hasta: '2026-10', corte: 31 } });
  assert.deepEqual(rangos({ periodo: 'tres', contra: 'anio' }, HOY).antes, { desde: '2025-10', hasta: '2025-12', corte: 15 });
  assert.equal(rangos({ periodo: 'doce', contra: 'anterior' }, HOY).antes.hasta, '2025-12');
  assert.equal(abrir({ contra: 'anio' }).niveles[0].antes, 10000);
});
test('12 meses: el mismo ingreso de Análisis Financiero', () => {
  const sin = ventas.filter(x => x.fecha <= '2026-12-15'), periodo = { anioActual: 2026, mesActual: 12, mesesCerrados: 11, dia: 15 };
  const f = calcularFinanzas({ ventas: sin, equipos, costos: [] }, { anios: ['2026'] }, periodo);
  assert.equal(descomponer(prepararFilas({ ventas: sin, equipos, fichas }), { periodo: 'doce', contra: 'anterior', linea: 'todas', camino: [] }, HOY).niveles[0].ahora, f.totales.ingresos);
});
test('muchos grupos: ocho y los demás juntos', () => {
  const l = Array.from({ length: 12 }, (_, i) => v(`p${i}`, '2026-12-03', 1000 * (i + 1), { nickname: `p${i}` }));
  const d = descomponer(prepararFilas({ ventas: l, equipos: [], fichas: [] }), { periodo: 'mes', contra: 'anterior', camino: [] }, HOY).dimensiones.find(x => x.clave === 'persona');
  assert.equal(d.grupos.length, 8);
  assert.equal(d.resto.grupos, 4);
  assert.equal(suma(d), 78000);
});
test('opciones de la URL: solo lo conocido', () => {
  assert.deepEqual(leerOpciones({}), { periodo: 'doce', contra: 'anterior', linea: 'todas', camino: [] });
  for (const x of [{ periodo: 'x' }, { contra: 'x' }, { camino: '{' }, { camino: '{}' }, { camino: '[{"dim":"clave","valor":"a"}]' }, { camino: '[{"dim":"plan","valor":1}]' }, { camino: '[null]' }, { camino: '[{"dim":"plan","valor":"a"},{"dim":"plan","valor":"b"}]' }]) assert.equal(leerOpciones(x), null, JSON.stringify(x));
});
