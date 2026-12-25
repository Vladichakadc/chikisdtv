const { test } = require('node:test');
const assert = require('node:assert/strict');
const { esPago } = require('../utils/ingresos');

test('todo registro con valor es ingreso; solo quedan fuera cortesías y cambios de plan en $0', () => {
  assert.equal(esPago({ tipoPago: 'Cambio de Plan', precioVenta: 50000 }), true);
  assert.equal(esPago({ tipoPago: 'Cortesia', precioVenta: '20000' }), true);
  assert.equal(esPago({ tipoPago: 'Renovacion', precioVenta: 0 }), true);
  assert.equal(esPago({ tipoPago: 'Cambio de Plan', precioVenta: 0 }), false);
  assert.equal(esPago({ tipoPago: 'Cortesia', precioVenta: null }), false);
});
