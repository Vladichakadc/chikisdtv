// La voz de Chiki: cómo lee los números y qué pasa cuando no está. La lectura
// de verdad se prueba en .github/workflows/voz.yml, que descarga el modelo.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { enPalabras, pronunciar } = require('../voz/pronunciar');
const { aWav } = require('../voz/wav');
const voz = require('../voz');

const REAL = process.env.VOZ_REAL === 'si';
after(() => voz.cerrar());

test('números en palabras', () => {
  for (const [n, t] of [[0, 'cero'], [16, 'dieciséis'], [31, 'treinta y uno'], [100, 'cien'], [101, 'ciento uno'], [508, 'quinientos ocho'], [1000, 'mil'], [21000, 'veintiún mil'], [1250000, 'un millón doscientos cincuenta mil'], [2000000, 'dos millones']]) assert.equal(enPalabras(n), t);
});

test('plata, códigos, horas y teléfonos como se dicen', () => {
  for (const [a, b] of [
    ['Vendiste 1.250.000 pesos, el 12,5% más.', 'Vendiste un millón doscientos cincuenta mil pesos, el doce coma cinco por ciento más.'],
    ['Debe 1.000.000 pesos', 'Debe un millón de pesos'], ['La cuenta M001, pantalla 2', 'La cuenta M uno, pantalla dos'],
    ['1 cliente, 21 pantallas y 200 ventas', 'un cliente, veintiuna pantallas y doscientas ventas'], ['15 de enero de 2027', 'quince de enero de dos mil veintisiete'],
    ['a las 9:18 p. m. y a las 8:00 a. m.', 'a las nueve y dieciocho de la noche y a las ocho en punto de la mañana'], ['+57 300 111 2233', 'cinco siete tres cero cero uno uno uno dos dos tres tres'],
  ]) assert.equal(pronunciar(a), b);
  assert.equal(pronunciar('9'.repeat(400)).includes('undefined'), false);
});

test('WAV válido', () => {
  const b = aWav(Float32Array.from([0, 1, -1, 2]), 22050);
  assert.deepEqual([b.toString('latin1', 0, 4), b.readUInt32LE(24), b.readUInt32LE(40), b.readInt16LE(46), b.readInt16LE(50)], ['RIFF', 22050, 8, 32767, 32767]);
});

test('sin el modelo, o apagada, dice que no hay voz', { skip: REAL }, async () => {
  process.env.ASISTENTE_VOZ = 'no';
  assert.equal(voz.hayVoz(), false);
  await assert.rejects(voz.hablar('Hola'), /sin voz/);
  delete process.env.ASISTENTE_VOZ;
});

test('habla de verdad, a tiempo y varias frases seguidas', { skip: !REAL }, async (t) => {
  assert.equal(voz.hayVoz(), true, 'falta el modelo');
  const frases = ['Buenos días, Vladimir. Soy Chiki.', 'Hoy vencen 3 clientes.', 'Ana Rojas debe 20.000 pesos y la cuenta M001 vence el 15 de enero.'];
  const inicio = Date.now(), l = await Promise.all(frases.map(voz.hablar));
  const seg = l.map(b => (b.length - 44) / 44100);
  t.diagnostic(`audio ${seg.map(s => s.toFixed(1)).join(', ')} s en ${Date.now() - inicio} ms`);
  for (const b of l) {
    assert.equal(b.toString('latin1', 0, 4), 'RIFF');
    let pico = 0;
    for (let i = 44; i < b.length; i += 2) pico = Math.max(pico, Math.abs(b.readInt16LE(i)));
    assert.ok(pico > 3000, `casi en silencio: ${pico}`);
  }
  assert.ok(seg.every(s => s > 0.8 && s < 12));
  assert.ok(Date.now() - inicio < 15000);
  voz.cerrar();
  assert.ok((await voz.hablar('Otra vez.')).length > 10000); // vuelve a abrir
});
