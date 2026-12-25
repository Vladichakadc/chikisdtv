// Análisis de Bajas: motivos por categoría, ingreso perdido, vida antes de la
// baja, clientes recuperados y bajas sin motivo para clasificar.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { calcularAnalisisBajas, leerFiltros } = require('../services/analisisBajas');

const venta = (customerId, fecha, tipoPago, tipoPlan, precioVenta) => ({ customerId, fecha, tipoPago, tipoPlan, precioVenta });
const baja = (id, customerId, fechaBaja, motivo, extra = {}) => ({ id, idBaja: `BAJA${id}`, customerId, fechaBaja, motivo, nickname: `nick${id}`, pantallas: 1, tipoPlan: 'Plan Mensual', ...extra });

const ventas = [
  venta('A', '2025-01-10', 'Activacion Pantalla', 'Plan Mensual', 30000),
  venta('A', '2026-05-10', 'Renovacion', 'Plan Mensual', 30000),
  venta('B', '2026-01-05', 'Activacion Pantalla', 'Plan Semestral', 140000), // 7 meses → 20.000/mes
  venta('B', '2026-09-01', 'Renovacion', 'Plan Mensual', 30000),             // vuelve después de la baja
  venta('C', '2026-08-01', 'Activacion Pantalla', 'Plan Mensual', 30000),
];
const bajas = [
  baja(1, 'A', '2026-06-01', 'Precio elevado'),
  baja(2, 'B', '2026-08-01', 'No usa el servicio', { tipoPlan: 'Plan Semestral', devolucion: 'SI' }),
  baja(3, 'C', '2026-08-20', null, { observaciones: 'no contesta' }),
  baja(4, 'C', '2026-08-21', 'Cambio de cuenta o de pantalla'), // movimiento interno
  baja(5, 'X', '2023-01-01', 'Cliente moroso'),                // fuera de los 12 meses
];

describe('calcularAnalisisBajas', () => {
  const r = calcularAnalisisBajas(bajas, ventas, { hoy: '2026-11-19' });
  const u12 = r.porPeriodo.ultimos12;

  test('resumen de los últimos 12 meses sin contar movimientos internos', () => {
    assert.equal(u12.resumen.bajas, 3);
    assert.equal(r.movimientosInternos, 1);
    assert.equal(r.totalSinFiltro, 4);
    assert.equal(u12.resumen.devoluciones, 1);
  });

  test('ingreso mensual perdido: última venta ÷ meses del plan', () => {
    // A: 30.000 (mensual) · B: 140.000 / 7 = 20.000 · C: 30.000
    assert.equal(u12.resumen.ingresoPerdido, 80000);
  });

  test('vida antes de la baja y recuperados', () => {
    assert.equal(u12.resumen.recuperados, 1); // B volvió en septiembre
    const nu = r.motivos.ultimos12.categorias.find(c => c.clave === 'no_usa');
    assert.equal(nu.pctRecuperados, 100);
    assert.equal(nu.vidaPromedio, 6.9); // 5 ene → 1 ago
  });

  test('motivos: % sobre las bajas con motivo; las sin motivo van aparte y al final', () => {
    const m = r.motivos.ultimos12;
    assert.equal(m.total, 3);
    assert.equal(m.conMotivo, 2);
    assert.deepEqual(m.categorias.map(c => c.clave), ['economico', 'no_usa', 'sin_motivo']);
    assert.equal(m.categorias[0].pctConMotivo, 50);
    assert.equal(m.categorias.at(-1).pctConMotivo, null);
    assert.equal(m.pctConMotivo, 66.7);
  });

  test('bajas por mes con motivo apilado', () => {
    assert.equal(r.porMes.length, 24);
    const ago = r.porMes.find(m => m.mes === '2026-08');
    assert.equal(ago.bajas, 2);
    assert.equal(ago.no_usa, 1);
    assert.equal(ago.sin_motivo, 1);
  });

  test('lista para clasificar: solo las sin motivo, recientes primero', () => {
    assert.deepEqual(r.sinMotivo.map(b => b.idBaja), ['BAJA3']);
    assert.equal(r.sinMotivo[0].observaciones, 'no contesta');
  });

  test('tramos de vida', () => {
    const total = r.porPeriodo.historico.vida.reduce((s, t) => s + t.bajas, 0);
    assert.equal(total, 3);
    assert.equal(r.porPeriodo.historico.vida.find(t => t.tramo === '1 a 2 años').bajas, 1); // A: 16,7 meses
  });
});

describe('filtros', () => {
  const con = (filtros) => calcularAnalisisBajas(bajas, ventas, { hoy: '2026-11-19', filtros });

  test('combinan varias opciones y mueven resumen, motivos y meses a la vez', () => {
    const r = con({ motivos: ['economico', 'no_usa'], planes: ['Plan Semestral'] });
    assert.equal(r.porPeriodo.ultimos12.resumen.bajas, 1);
    assert.equal(r.porPeriodo.ultimos12.resumen.ingresoPerdido, 20000);
    assert.deepEqual(r.motivos.ultimos12.categorias.map(c => c.clave), ['no_usa']);
    assert.equal(r.porMes.reduce((s, m) => s + m.bajas, 0), 1);
    assert.equal(con({ regreso: ['Volvió'] }).porPeriodo.historico.resumen.bajas, 1);
  });

  test('las opciones, el total y la lista por clasificar no dependen del filtro', () => {
    const r = con({ motivos: ['economico'] });
    assert.equal(r.totalSinFiltro, 4);
    assert.deepEqual(r.opciones.anios, ['2026', '2023']);
    assert.deepEqual(r.opciones.meses, ['Enero', 'Junio', 'Agosto']);
    assert.equal(r.opciones.motivos.some(m => m.value === 'cambio_cuenta'), false);
    assert.equal(r.sinMotivo.length, 1);
  });

  test('con un año elegido, los meses terminan en la última baja de ese año', () => {
    const r = con({ anios: ['2023'] });
    assert.equal(r.porMes.at(-1).mes, '2023-01');
    assert.equal(r.porMes.at(-1).bajas, 1);
    assert.deepEqual(r.porAnio.map(a => [a.nombre, a.bajas]), [['2023', 1]]);
  });

  test('sin coincidencias no falla', () => {
    const r = con({ planes: ['No existe'] });
    assert.equal(r.porPeriodo.historico.resumen.bajas, 0);
    assert.equal(r.porPeriodo.historico.resumen.vidaPromedio, null);
    assert.equal(r.porMes.length, 24);
  });

  test('leerFiltros acepta solo listas de texto conocidas', () => {
    assert.deepEqual(leerFiltros(undefined), {});
    assert.deepEqual(leerFiltros('{"planes":["Plan Anual"],"otro":["x"]}'), { planes: ['Plan Anual'] });
    for (const malo of ['x', '[]', 'null', '{"planes":"Plan Anual"}', '{"planes":[1]}']) assert.equal(leerFiltros(malo), null, malo);
  });
});
