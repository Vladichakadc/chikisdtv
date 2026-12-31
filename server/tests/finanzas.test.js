// Análisis Financiero: ingresos, costos y ganancia con filtros de línea, año y mes.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { calcularFinanzas, leerFiltros, tir } = require('../services/finanzas');
const { mesesCorridos } = require('../utils/corridos');

const hoy = { anioActual: 2026, mesActual: 3, mesesCerrados: 2 };
const v = (anio, mes, precioVenta, extra = {}) => ({ anio, mes, precioVenta, tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', customerId: '1', ...extra });
const datos = {
  ventas: [
    v('2025', 'ENERO', 100), v('2025', 'FEBRERO', 200), v('2025', 'MARZO', 900),
    v('2026', 'ENERO', 300, { customerId: '2', tipoPlan: 'Plan Anual' }), v('2026', 'FEBRERO', 300), v('2026', 'MARZO', 50),
    v('2026', 'ENERO', 0, { tipoPago: 'Cambio de Plan' }), v('2026', 'ENERO', 0, { tipoPago: 'Cortesia' }), v('2026', '', 999),
  ],
  equipos: [
    { anio: '2026', mes: 'ENERO', precioVenta: 500, costo: 400, tipoFire: 'ONN 4K', itemQuantity: 1, customerId: '2' },
    { anio: '2026', mes: 'ENERO', precioVenta: 100, costo: 0, tipoFire: null, itemQuantity: 1, customerId: '3' },
  ],
  costos: [
    { anio: '2025', mes: 'ENERO', costoCOP: 150, impuesto4x100COP: 0, trm: 4000 },
    { anio: '2026', mes: 'ENERO', costoCOP: 95, impuesto4x100COP: 5, trm: 4200 },
    { anio: '2026', mes: 'ENERO', costoCOP: 0, impuesto4x100COP: 0, trm: 4400 },
  ],
};
const calc = (f) => calcularFinanzas(datos, f, hoy);

describe('Análisis Financiero', () => {
  test('el mes en curso siempre aparece, aunque aún no tenga movimientos', () => {
    const r = calcularFinanzas(datos, undefined, { anioActual: 2026, mesActual: 4, mesesCerrados: 3 });
    assert.deepEqual([r.serie.at(-1).mes, r.serie.at(-1).ingresos, r.serie.at(-1).parcial], ['2026-04', 0, true]);
    assert.deepEqual(calcularFinanzas({ ventas: [], equipos: [], costos: [] }, undefined, hoy).serie, []);
  });
  test('sin filtros suma las dos líneas', () => {
    const r = calc();
    assert.equal(r.totales.ingLicencias, 1850);
    assert.equal(r.totales.ingEquipos, 600);
    assert.equal(r.totales.costos, 650);
    assert.equal(r.totales.ganancia, 1800);
    assert.equal(r.serie.at(-1).acumulado, 1800);
    assert.equal(r.serie.find(m => m.mes === '2026-01').trm, 4300);
    assert.deepEqual(r.opciones.anios, ['2026', '2025']);
    assert.deepEqual(r.equiposSinCosto, { total: 2, sinCosto: 1 });
  });

  test('todo lo registrado con valor suma, sin importar el tipo; en $0 no cuenta como venta', () => {
    assert.equal(calc().serie.find(m => m.mes === '2026-01').ventas, 1);
    const extra = [v('2026', 'ENERO', 70, { tipoPago: 'Cambio de Plan' }), v('2026', 'ENERO', 30, { tipoPago: 'Cortesia' })];
    const r = calcularFinanzas({ ...datos, ventas: [...datos.ventas, ...extra] }, {}, hoy);
    assert.equal(r.totales.ingLicencias, 1950);
    assert.equal(r.serie.find(m => m.mes === '2026-01').ventas, 3);
  });

  test('reparte cada pago en los meses que cubre, con los de regalo, sin tocar el ingreso', () => {
    const ventas = [
      v('2026', 'ENERO', 7000, { tipoPlan: 'Plan Semestral' }), v('2026', 'FEBRERO', 14000, { tipoPlan: 'Plan Anual' }),
      v('2026', 'MARZO', 500), v('2025', 'DICIEMBRE', 400, { tipoPlan: '3+1 Mundial' }),
    ];
    const r = calcularFinanzas({ ventas, equipos: [], costos: [] }, {}, hoy);
    const de = (m) => r.distribuido.serie.find(x => x.mes === m);
    assert.deepEqual(de('2026-03'), { mes: '2026-03', cobrado: 500, mensual: 500, semestral: 1000, anual: 1000, otros: 100, repartido: 2600, parcial: true, futuro: false });
    assert.equal(de('2026-07').semestral, 1000); // mes 7: el de regalo
    assert.equal(de('2026-08').semestral, 0);
    assert.equal(de('2027-03').anual, 1000); // mes 14
    assert.equal(r.distribuido.hasta, '2027-03');
    assert.equal(r.distribuido.serie.reduce((s, m) => s + m.repartido, 0), 21900); // lo repartido suma lo cobrado
    assert.equal(r.distribuido.porServir, 4000 + 12000);
    assert.equal(r.totales.ingLicencias, 21900);
    assert.equal(r.serie.find(m => m.mes === '2026-02').ingLicencias, 14000); // el anual sigue completo en su mes
    const f = calcularFinanzas({ ventas, equipos: [], costos: [] }, { anios: ['2027'] }, hoy);
    assert.deepEqual(f.distribuido.serie.map(m => m.mes), ['2027-01', '2027-02', '2027-03']);
    assert.equal(calcularFinanzas({ ventas, equipos: [], costos: [] }, { lineas: ['Equipos'] }, hoy).distribuido.serie.length, 0);
  });

  test('cada línea lleva solo sus propios costos', () => {
    const lic = calc({ lineas: ['Licencias TV'] });
    assert.equal(lic.totales.costos, 250);
    assert.equal(lic.totales.ingEquipos, 0);
    assert.equal(lic.tiposEquipo.length, 0);
    const equ = calc({ lineas: ['Equipos'] });
    assert.equal(equ.totales.costos, 400);
    assert.equal(equ.totales.ganancia, 200);
    assert.equal(equ.planes.length, 0);
    // Los meses sin ventas de equipos salen en $0 hasta el último mes del negocio
    assert.deepEqual(equ.serie.map(m => [m.mes, m.ingresos]), [['2026-01', 600], ['2026-02', 0], ['2026-03', 0]]);
  });

  test('un año se compara con los mismos meses del anterior, también el que va en curso', () => {
    const c = calc({ anios: ['2026'], lineas: ['Licencias TV'] }).comparacion;
    assert.equal(c.anio, '2025');
    assert.deepEqual([c.meses, c.hastaHoy], [3, true]);
    assert.equal(c.actual.ingresos, 650); // con lo que va de marzo
    assert.equal(c.antes.ingresos, 1200); // marzo de 2025 sin fecha: no se puede cortar
    assert.equal(calc({ anios: ['2025', '2026'] }).comparacion, null);
    assert.equal(calc({ anios: ['2025'] }).comparacion, null);
  });

  test('el mes en curso se compara hasta el mismo día del año anterior', () => {
    const f = (anio, dia, precioVenta) => v(anio, 'MARZO', precioVenta, { fecha: `${anio}-03-${dia}` });
    const r = (dia) => calcularFinanzas({ ventas: [f('2025', '05', 100), f('2025', '20', 700), f('2026', '10', 150)], equipos: [], costos: [] }, { anios: ['2026'] }, { ...hoy, dia });
    assert.deepEqual([r(12).comparacion.actual.ingresos, r(12).comparacion.antes.ingresos], [150, 100]);
    assert.equal(r(31).comparacion.antes.ingresos, 800); // último día: el mes entero
    assert.equal(r(12).serie.at(-1).alDia.ingresos, 150);
  });

  test('los meses corridos terminan hoy y suman exactamente los últimos 12 meses', () => {
    const l = mesesCorridos([{ mes: '2026-01', a: 100, alDia: { a: 40 } }, { mes: '2026-03', a: 30, alDia: { a: 30 } }, { mes: '2026-02', a: 50, alDia: { a: 10 } }], ['a'], '2026-03');
    assert.deepEqual(l.map(m => [m.mes, m.a]), [['2026-01', 40], ['2026-02', 70], ['2026-03', 70]]);
    assert.deepEqual(mesesCorridos([], ['a'], '2026-03'), []);
  });

  test('el mes en curso no entra en el promedio ni en el mejor mes', () => {
    const r = calc({ anios: ['2026'] });
    assert.equal(r.serie.at(-1).parcial, true);
    assert.equal(r.mesesCerrados, 2);
    assert.equal(r.promedioMensual, 350); // (400 + 300) / 2
    assert.equal(r.mejorMes.mes, '2026-01');
  });

  test('filtro de meses en todos los años', () => {
    assert.deepEqual(calc({ meses: ['1'] }).serie.map(m => m.mes), ['2025-01', '2026-01']);
  });

  test('recuperación: el primer mes desde el que ya no hay pérdida acumulada', () => {
    const r = calc({ lineas: ['Licencias TV'] });
    assert.equal(r.serie[0].acumulado, -50);
    assert.equal(r.retorno.recuperacion, '2025-02');
    assert.equal(r.retorno.siempreEnVerde, false);
    assert.equal(calc({ anios: ['2026'] }).retorno.siempreEnVerde, true);
  });

  test('TIR: solo con pérdidas y ganancias', () => {
    assert.equal(tir([10, 20]), null);
    assert.equal(tir([-100, 110]).mensual, 10);
  });

  test('sin datos no falla y los filtros inválidos se rechazan', () => {
    const r = calcularFinanzas({ ventas: [], equipos: [], costos: [] }, {}, hoy);
    assert.equal(r.totales.margen, null);
    assert.equal(r.mejorMes, null);
    assert.deepEqual(leerFiltros('{"anios":["2026"],"otro":["x"]}'), { anios: ['2026'] });
    assert.equal(leerFiltros('{"anios":"2026"}'), null);
  });
});

test('un mes sin ventas este año también se compara con el del año anterior', () => {
  const v = (anio, mes, precioVenta) => ({ anio, mes, precioVenta, tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', customerId: 'c' });
  const r = calcularFinanzas({ ventas: [v('2025', 'Enero', 100), v('2025', 'Febrero', 100), v('2026', 'Enero', 100)], equipos: [], costos: [] },
    { anios: ['2026'] }, { anioActual: 2026, mesActual: 3, mesesCerrados: 2 });
  assert.equal(r.comparacion.antes.ingresos, 200);
  assert.equal(r.comparacion.actual.ingresos, 100);
  assert.equal(r.comparacion.meses, 3);
  assert.equal(r.anual[0].parcial, true); // marzo aún no tiene datos, pero 2026 no ha terminado
});

test('si el año anterior empezó tarde, solo compara los meses que existen en los dos', () => {
  const v = (anio, mes, precioVenta) => ({ anio, mes, precioVenta, tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', customerId: 'c' });
  const r = calcularFinanzas({ ventas: [v('2025', 'Febrero', 100), v('2026', 'Enero', 900), v('2026', 'Febrero', 150)], equipos: [], costos: [] },
    { anios: ['2026'] }, { anioActual: 2026, mesActual: 3, mesesCerrados: 2 });
  assert.deepEqual([r.comparacion.meses, r.comparacion.actual.ingresos, r.comparacion.antes.ingresos], [2, 150, 100]);
});
