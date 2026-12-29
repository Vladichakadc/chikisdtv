// El centro de operaciones contado por Chiki: las cifras tienen que ser las de la
// página, así que se comparan con sus propios archivos (client/.../fallas).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-noc';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-noc-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const M = require('../models');
const { responder } = require('../bot');
const { temaNoc } = require('../bot/consultasNoc');
const { centro } = require('../services/noc');
const { fallasCuenta } = require('../services/fallasCuenta');
const { daysFromNow: D } = require('../utils/dateUtils');

const pedir = (t) => responder(t, { id: 1, email: 'a@test.com' });
const pct = (v) => `${v.toLocaleString('es-CO', { maximumFractionDigits: 2 })}%`;
let pagina;

before(async () => {
  const de = path.join(__dirname, '../../client/src/pages/admin/fallas');
  fs.writeFileSync(path.join(dir, 'resumen.mjs'), fs.readFileSync(path.join(de, 'resumen.js')));
  fs.writeFileSync(path.join(dir, 'noc.mjs'), fs.readFileSync(path.join(de, 'noc.js'), 'utf8').replace("'./resumen'", "'./resumen.mjs'"));
  pagina = await import(pathToFileURL(path.join(dir, 'noc.mjs')).href);
  await sequelize.sync();
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('sin fallas ni cuentas no inventa nada', async () => {
  for (const [q, dice] of [['disponibilidad del servicio', /no se puede medir/], ['mapa de calor de fallas', /No hubo reportes/], ['fallas que entran y se arreglan', /No hubo fallas/], ['mapa de cuentas', /No hay cuentas/], ['centro de operaciones', /Operación normal/]]) {
    const r = await pedir(q);
    assert.match(r.texto, dice, q);
    assert.ok(!r.grafico && !r.grave, q);
  }
});

test('las cifras son las de la página', async () => {
  const N = ['Ana Rojas', 'Bruno Diaz', 'Celia Paz', 'Dario Cano', 'Elsa Vega', 'Fabio Luna'].map(x => x.split(' '));
  await M.CuentaPadre.bulkCreate(['M001', 'M002', 'M003', 'M004'].map(cuentaId => ({ cuentaId, nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: D(40), credito: 14 })));
  await M.Planificador.bulkCreate(N.map(([nombre, apellido], i) => ({ idPantalla: `M00${(i % 3) + 1}-${i < 3 ? 1 : 2}`, cuentaId: `M00${(i % 3) + 1}`, customerId: String(i + 1), nombre, apellido, nickname: `nk${i}`, pantallas: i === 0 ? 3 : 1, duracionPlan: 1, duracionReal: D(20) })));
  const f = (cuentaId, k, desde, hasta, x) => ({ cuentaId, idPantalla: k ? `${cuentaId}-${k}` : null, customerId: k ? '1' : null, cliente: k ? 'Ana Rojas' : null, clientes: '[]', fecha: D(-desde), solucionada: hasta == null ? null : D(-hasta), tipo: 'Sin señal', pantallas: k ? 1 : 4, ...x });
  await M.FallaCuenta.bulkCreate([f('M001', 0, 1), f('M001', 1, 0), f('M002', 1, 3, null, { tipo: 'Se congela' }), f('M002', 2, 20, 18), f('M003', 1, 40, 40), f('M003', 2, 50, 47), f('M003', 1, 60, 60), f('M002', 1, 100, 90)]);
  const datos = await fallasCuenta(), d = pagina.centro(datos);
  assert.deepEqual(centro(datos), d);
  assert.deepEqual([d.estado, d.caidas, d.abiertas.length], ['incidente', 1, 3]);

  const general = await pedir('muéstrame el centro de operaciones');
  assert.match(general.texto, /Incidente en curso: está caída la cuenta M001/);
  assert.ok(general.texto.includes(`Hay 3 fallas abiertas y ${d.afectadas} de ${d.servicio.total} pantallas`) && general.texto.includes(pct(d.servicio.pct)), general.texto);
  assert.equal(general.grave, true);
  assert.deepEqual(general.grafico.cuentas.map(c => c.estado), d.cuentas.map(c => c.estado));
  assert.match(general.filas[0].detalle, /^Crítica/);

  const servicio = await pedir('¿cuál es la disponibilidad del servicio?');
  assert.ok(servicio.texto.includes(pct(d.servicio.pct)));
  assert.equal(servicio.grafico.puntos.length, 30);
  assert.ok(servicio.grafico.puntos.every(v => v >= 0 && v <= 1));

  const flujo = await pedir('gráfica de fallas arregladas');
  assert.deepEqual(flujo.grafico.datos.map(x => [x.texto, x.otro.texto]), d.flujo.slice(-6).map(x => [String(x.entran), String(x.arregladas)]));
  const calor = await pedir('mapa de calor de fallas');
  assert.equal(calor.grafico.semanas.length, 16);
  assert.match((await pedir('gráfica del estado de las cuentas')).texto, /De 4 cuentas padre: 1 caída, 1 con reportes, 1 en vigilancia y 1 normal\./);
  assert.match((await pedir('gráfica de disponibilidad del mes pasado')).texto, /no la fecha que dijiste/);
  for (const r of [general, servicio, flujo, calor]) { assert.equal(r.intencion, 'noc'); assert.ok(r.enlaces.length); assert.ok(!/secret/.test(JSON.stringify(r))); }
});

test('fallas por tipo se reparte por tipo, no por mes', async () => {
  for (const q of ['gráfica de fallas por tipo', 'gráfica de tipos de falla']) {
    const r = await pedir(q);
    assert.ok(r.filas.some(x => x.titulo === 'Se congela') && r.filas.every(x => x.barra > 0), q);
  }
  assert.equal((await pedir('gráfica de fallas')).grafico.datos.at(-1).nombre.length, 3);
});

test('no se mete en otras preguntas', () => {
  for (const q of ['¿qué disponibilidad hay?', '¿hay disponibilidad de pantallas?', 'estado de cuenta de Ana', '¿dónde veo la disponibilidad del servicio?', 'fallas sin arreglar', '¿cuál es el estado de las cuentas padre?', 'gráfica de fallas']) assert.equal(temaNoc(q), null, q);
  assert.equal(temaNoc('¿para qué sirve el centro de operaciones?'), 'explica');
  assert.equal(temaNoc('fallas sin arreglar', true), null);
});
