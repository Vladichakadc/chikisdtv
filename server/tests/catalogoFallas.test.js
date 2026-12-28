const { test } = require('node:test');
const assert = require('node:assert/strict');
const { TIPOS_FALLA, CAUSAS_FALLA, CAUSAS_PROBABLES, GRUPOS_SOLUCION, SOLUCIONES_PROBABLES, GUIA_FALLA, origenDe } = require('../utils/catalogoFallas');

test('opciones de fallas: sin repetidas y las de antes siguen', () => {
  for (const l of [TIPOS_FALLA, CAUSAS_FALLA]) assert.equal(new Set(l).size, l.length);
  for (const t of ['Sin señal', 'Se congela', 'Faltan canales', 'Clave o acceso', 'Cuenta bloqueada', 'Otra']) assert.ok(TIPOS_FALLA.includes(t), t);
  for (const c of ['Proveedor o cuenta padre', 'Clave o aplicación', 'Internet del cliente', 'Equipo del cliente', 'Otra']) assert.ok(CAUSAS_FALLA.includes(c), c);
});

test('cada falla ofrece causas probables que existen', () => {
  assert.deepEqual(TIPOS_FALLA.filter(t => !CAUSAS_PROBABLES[t]), ['Otra']);
  for (const [tipo, l] of Object.entries(CAUSAS_PROBABLES)) {
    assert.ok(TIPOS_FALLA.includes(tipo), tipo);
    assert.deepEqual(l.filter(c => !CAUSAS_FALLA.includes(c)), [], tipo);
  }
});

test('origen: manda la causa y, sin ella, lo que pasó', () => {
  const casos = [['Sin señal', null, 'cuenta'], ['Fire TV: lento o sin espacio', null, 'cliente'], ['Sin señal', 'Internet del cliente', 'cliente'],
    ['Internet lento o inestable', 'Proveedor o cuenta padre', 'cuenta'], ['Clave o acceso', 'Clave enviada con error', 'nuestra'],
    ['Fire TV: bloquea la aplicación', 'Amazon bloqueó la aplicación', 'tercero'], ['Sin señal', 'Clave o aplicación', 'cuenta'],
    ['Fire TV: pide cuenta de Amazon', 'Cliente deshabilitó la cuenta de Amazon', 'cliente'], ['Cuenta bloqueada', 'Cliente deshabilitó la cuenta de FlujoTV', 'cliente'], ['Otra', 'Otra', 'cuenta']];
  for (const [tipo, causa, origen] of casos) assert.equal(origenDe({ tipo, causa }), origen, `${tipo} / ${causa}`);
});

test('cada falla tiene la guía de quien atiende', () => {
  assert.deepEqual(Object.keys(GUIA_FALLA).sort(), TIPOS_FALLA.filter(t => t !== 'Otra').sort());
  for (const [tipo, l] of Object.entries(GUIA_FALLA)) assert.ok(l.length > 1 && l.every(t => t.endsWith('.')), tipo);
});

test('errores de FlujoTV: en toda la cuenta cuentan como de la cuenta', () => {
  assert.equal(origenDe({ tipo: 'FlujoTV: error 508', causa: null, idPantalla: 'M1-1' }), 'cliente');
  assert.equal(origenDe({ tipo: 'FlujoTV: error 508', causa: null, idPantalla: null }), 'cuenta');
});

test('cada causa ofrece soluciones que existen', () => {
  const soluciones = GRUPOS_SOLUCION.flatMap(g => g.soluciones);
  assert.equal(new Set(soluciones).size, soluciones.length);
  assert.deepEqual(CAUSAS_FALLA.filter(c => !SOLUCIONES_PROBABLES[c]), ['Otra']);
  for (const [causa, l] of Object.entries(SOLUCIONES_PROBABLES)) {
    assert.ok(CAUSAS_FALLA.includes(causa), causa);
    assert.deepEqual(l.filter(s => !soluciones.includes(s)), [], causa);
  }
  const usadas = new Set(Object.values(SOLUCIONES_PROBABLES).flat());
  assert.deepEqual(soluciones.filter(s => !usadas.has(s)), []);
});
