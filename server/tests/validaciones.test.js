// Reglas de los formularios (utils/validaciones.js). Módulo sin base de datos.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const {
  fechaValida, sumarMeses, anioMesVenta, errorEdicionPlanificador,
  errorVenta, errorTablaCliente, errorBaja, errorPlan,
} = require('../utils/validaciones');

describe('fechaValida', () => {
  test('acepta fechas reales y rechaza las que no existen', () => {
    assert.equal(fechaValida('2026-12-17'), true);
    assert.equal(fechaValida('2028-02-29'), true);
    assert.equal(fechaValida('2027-02-29'), false);
    assert.equal(fechaValida('2026-13-45'), false);
    assert.equal(fechaValida('2026-04-31'), false);
    assert.equal(fechaValida('17/12/2026'), false);
    assert.equal(fechaValida(''), false);
  });
});

describe('sumarMeses (como EDATE de Excel)', () => {
  test('mismo día del mes cuando existe', () => {
    assert.equal(sumarMeses('2026-01-15', 1), '2026-02-15');
    assert.equal(sumarMeses('2026-06-01', 7), '2027-01-01');
    assert.equal(sumarMeses('2026-11-18', 14), '2028-01-18');
  });
  test('fin de mes: se queda en el último día del mes de llegada', () => {
    assert.equal(sumarMeses('2027-01-31', 1), '2027-02-28');
    assert.equal(sumarMeses('2028-01-31', 1), '2028-02-29');
    assert.equal(sumarMeses('2026-08-31', 1), '2026-09-30');
    assert.equal(sumarMeses('2026-12-31', 6), '2027-06-30');
    assert.equal(sumarMeses('2026-03-31', -1), '2026-02-28');
  });
  test('entradas inválidas', () => {
    assert.equal(sumarMeses('basura', 1), null);
    assert.equal(sumarMeses('2026-01-15', 'x'), null);
  });
});

describe('anioMesVenta', () => {
  test('sin año ni mes del formulario salen de la fecha', () => {
    assert.deepEqual(anioMesVenta('2026-12-28', '', ''), { anio: '2026', mes: 'Diciembre' });
  });
  test('respeta año y mes elegidos (pago del 28-dic por Enero del año siguiente)', () => {
    assert.deepEqual(anioMesVenta('2026-12-28', '2027', 'Enero'), { anio: '2027', mes: 'Enero' });
  });
  test('un año mal escrito se ignora y se deduce del mes facturado', () => {
    assert.deepEqual(anioMesVenta('2026-12-28', '27', 'Enero'), { anio: '2027', mes: 'Enero' });
    assert.deepEqual(anioMesVenta('2026-07-10', '27', 'Agosto'), { anio: '2026', mes: 'Agosto' });
  });
  test('renovación: llega el mes sin año y se toma el del mes más cercano al pago', () => {
    assert.deepEqual(anioMesVenta('2026-12-28', undefined, 'Enero'), { anio: '2027', mes: 'Enero' });
    assert.deepEqual(anioMesVenta('2027-01-03', undefined, 'Diciembre'), { anio: '2026', mes: 'Diciembre' });
    assert.deepEqual(anioMesVenta('2026-12-28', undefined, 'Diciembre'), { anio: '2026', mes: 'Diciembre' });
    assert.deepEqual(anioMesVenta('2026-11-20', undefined, 'Febrero'), { anio: '2027', mes: 'Febrero' });
    assert.deepEqual(anioMesVenta('2026-05-15', undefined, 'Marzo'), { anio: '2026', mes: 'Marzo' });
  });
});

describe('errorEdicionPlanificador', () => {
  test('valores correctos', () => {
    assert.equal(errorEdicionPlanificador({ pantallas: 2, duracionPlan: 6, montoDebe: 0, inicioReal: '2026-01-31', duracionReal: '2026-07-31' }), null);
  });
  test('rangos y fechas', () => {
    assert.match(errorEdicionPlanificador({ pantallas: 0 }), /pantallas/);
    assert.match(errorEdicionPlanificador({ pantallas: NaN }), /pantallas/);
    assert.match(errorEdicionPlanificador({ duracionPlan: -1 }), /duración/);
    assert.match(errorEdicionPlanificador({ montoDebe: -5000 }), /COP/);
    assert.match(errorEdicionPlanificador({ montoDebeUSD: NaN }), /USD/);
    assert.match(errorEdicionPlanificador({ inicioReal: '2026-02-30' }), /inicio/);
    assert.match(errorEdicionPlanificador({ inicioReal: '2026-05-01', duracionReal: '2026-04-01' }), /anterior/);
  });
});

describe('errorVenta', () => {
  test('alta: la fecha es obligatoria y debe existir', () => {
    assert.match(errorVenta({ idVM: 'VM1' }, { nueva: true }), /obligatoria/);
    assert.match(errorVenta({ fecha: '2026-02-31' }, { nueva: true }), /no es válida/);
    assert.equal(errorVenta({ fecha: '2026-12-01', precioVenta: 15000, pantallas: 1, anio: '2026', mes: 'Diciembre' }, { nueva: true }), null);
  });
  test('precio, pantallas, año y mes', () => {
    assert.match(errorVenta({ precioVenta: NaN }), /precio/);
    assert.match(errorVenta({ precioVenta: -1 }), /precio/);
    assert.match(errorVenta({ pantallas: 0 }), /Pantallas/);
    assert.match(errorVenta({ anio: '26' }), /año/);
    assert.match(errorVenta({ mes: 'Enerro' }), /mes/);
    assert.equal(errorVenta({ mes: 'enero' }), null);
  });
  test('edición sin cambios no exige fecha', () => {
    assert.equal(errorVenta({}), null);
  });
});

describe('errorTablaCliente', () => {
  test('alta: ID y nombre obligatorios', () => {
    assert.match(errorTablaCliente({ customerId: '', nombre: 'Ana' }, { nueva: true }), /ID/);
    assert.match(errorTablaCliente({ customerId: '120', nombre: '   ' }, { nueva: true }), /nombre/);
    assert.equal(errorTablaCliente({ customerId: '120', nombre: 'Ana' }, { nueva: true }), null);
  });
  test('no puede ser su propio referido', () => {
    assert.match(errorTablaCliente({ customerId: '120', nombre: 'Ana', referido: '120' }, { nueva: true }), /referido/);
    assert.match(errorTablaCliente({ referido: '120' }, { customerId: '120' }), /referido/);
    assert.equal(errorTablaCliente({ referido: '99' }, { customerId: '120' }), null);
  });
});

describe('errorBaja', () => {
  test('alta: motivo obligatorio; "Otro motivo" con observaciones', () => {
    assert.match(errorBaja({ fechaBaja: '2026-12-01' }, { nueva: true }), /motivo/);
    assert.match(errorBaja({ motivo: 'Otro motivo', observaciones: ' ' }, { nueva: true }), /observaciones/);
    assert.equal(errorBaja({ motivo: 'Precio', fechaBaja: '2026-12-01', pantallas: '2' }, { nueva: true }), null);
  });
  test('fechas y cantidades', () => {
    assert.match(errorBaja({ fechaBaja: '2026-13-45' }), /baja/);
    assert.match(errorBaja({ pantallas: 0 }), /Pantallas/);
  });
});

describe('errorPlan', () => {
  test('alta y edición', () => {
    assert.match(errorPlan({ nombre: '', precio: 15000 }, { nuevo: true }), /nombre/);
    assert.match(errorPlan({ nombre: 'Plan Mensual', precio: 'abc' }, { nuevo: true }), /precio/);
    assert.match(errorPlan({ nombre: 'Plan Mensual', precio: -1 }, { nuevo: true }), /precio/);
    assert.match(errorPlan({ duracionDias: 0 }), /duración/);
    assert.equal(errorPlan({ activo: false }), null);
    assert.equal(errorPlan({ nombre: 'Plan Mensual', precio: 15000, duracionDias: 30, numeroPantallas: 1 }, { nuevo: true }), null);
  });
});
