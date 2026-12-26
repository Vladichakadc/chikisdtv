const test = require('node:test');
const assert = require('node:assert/strict');
const { cambioTrimestral } = require('../utils/ritmo');

test('el ritmo compara tres meses contra los tres anteriores', () => {
  assert.equal(cambioTrimestral([100, 200, 100, 200, 100, 100]), 0); // promediando porcentajes daría +20%
  assert.equal(cambioTrimestral([999, 100, 100, 100, 150, 150, 150]), 50);
  assert.equal(cambioTrimestral([100, 100, 100, 50, 50, 50]), -50);
});

test('sin seis meses, o sin base, no hay ritmo', () => {
  assert.equal(cambioTrimestral([1, 2, 3, 4, 5]), null);
  assert.equal(cambioTrimestral([0, 0, 0, 1, 1, 1]), null);
});
