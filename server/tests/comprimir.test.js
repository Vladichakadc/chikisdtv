// Respuestas y archivos comprimidos: llegan iguales, y solo a quien los entiende.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const express = require('express');
const { archivosComprimidos, comprimirRespuestas } = require('../middleware/comprimir');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-comprimir-'));
const DATOS = { clientes: Array.from({ length: 200 }, (_, i) => ({ id: i, nombre: 'Ñandú Pérez' })) }, CODIGO = 'console.log("hola");'.repeat(200);
let server;
// http y no fetch: fetch descomprime solo y no deja ver qué viajó
const pedir = (ruta, encabezados = {}, method = 'GET') => new Promise((ok, no) => {
  http.request({ port: server.address().port, path: ruta, method, headers: encabezados }, (r) => { const l = []; r.on('data', d => l.push(d)); r.on('end', () => ok({ status: r.statusCode, h: r.headers, cuerpo: Buffer.concat(l) })); }).on('error', no).end();
});
const abrir = (r) => (r.h['content-encoding'] === 'br' ? zlib.brotliDecompressSync(r.cuerpo) : r.h['content-encoding'] === 'gzip' ? zlib.gunzipSync(r.cuerpo) : r.cuerpo).toString();

before(async () => {
  fs.writeFileSync(path.join(dir, 'a.js'), CODIGO);
  fs.writeFileSync(path.join(dir, 'a.js.br'), zlib.brotliCompressSync(CODIGO));
  fs.writeFileSync(path.join(dir, 'solo.js'), CODIGO);
  const app = express();
  app.use(comprimirRespuestas);
  app.get('/datos', (_q, r) => r.json(DATOS));
  app.get('/corto', (_q, r) => r.json({ ok: true }));
  app.get('/error', (_q, r) => r.status(400).json({ error: 'x' }));
  app.get('/audio', (_q, r) => r.set('Content-Type', 'audio/wav').send(Buffer.alloc(5000)));
  app.use('/assets', archivosComprimidos(dir), express.static(dir), (_q, r) => r.status(404).end());
  await new Promise(ok => { server = app.listen(0, ok); });
});
after(() => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('comprime los datos y llegan iguales', async () => {
  for (const como of ['br', 'gzip']) {
    const r = await pedir('/datos', { 'accept-encoding': como });
    assert.equal(r.h['content-encoding'], como);
    assert.match(r.h['content-type'], /application\/json; charset=utf-8/);
    assert.match(r.h.vary, /Accept-Encoding/i);
    assert.deepEqual(JSON.parse(abrir(r)), DATOS);
    assert.ok(r.cuerpo.length * 5 < JSON.stringify(DATOS).length);
    // Sin cambios no se vuelve a enviar
    assert.equal((await pedir('/datos', { 'accept-encoding': como, 'if-none-match': r.h.etag })).status, 304);
  }
});

test('no comprime lo corto, el audio, ni a quien no lo entiende', async () => {
  for (const [ruta, e] of [['/corto', 'br'], ['/error', 'br'], ['/audio', 'br'], ['/datos', undefined], ['/datos', 'br;q=0']]) assert.equal((await pedir(ruta, e && { 'accept-encoding': e })).h['content-encoding'], undefined, ruta);
  assert.deepEqual(JSON.parse((await pedir('/datos')).cuerpo), DATOS);
});

test('sirve el archivo comprimido del build, y el normal si no lo hay', async () => {
  const r = await pedir('/assets/a.js', { 'accept-encoding': 'gzip, br' });
  assert.equal(r.h['content-encoding'], 'br');
  assert.match(r.h['content-type'], /javascript/);
  assert.equal(abrir(r), CODIGO);
  for (const [f, e] of [['a.js', 'gzip'], ['solo.js', 'br'], ['a.js', undefined]]) { const x = await pedir(`/assets/${f}`, e && { 'accept-encoding': e }); assert.equal(x.h['content-encoding'], undefined); assert.equal(x.cuerpo.toString(), CODIGO); }
  assert.equal((await pedir('/assets/vieja.js', { 'accept-encoding': 'br' })).status, 404);
});
