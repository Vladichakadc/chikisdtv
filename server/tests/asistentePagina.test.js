// Lo que Chiki ofrece según la página abierta: cada una del menú tiene sus
// preguntas, todas se saben contestar y el comentario nunca nombra a un cliente.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.ASISTENTE_CLIMA = 'no';
process.env.CREDENCIALES_KEY = 'clave-pruebas-pagina';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-pagina-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const M = require('../models');
const { responder } = require('../bot');
const { POR_PAGINA, preguntasDe } = require('../bot/porPagina');
const { comentarios, nombra } = require('../bot/comentarios');
const { daysFromNow: D } = require('../utils/dateUtils');

before(async () => {
  await sequelize.sync();
  await M.CuentaPadre.create({ cuentaId: 'M001', nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: D(2), credito: 14 });
  await M.Planificador.bulkCreate([['Abel', 'Ramírez'], ['Berta', 'Solano']].map(([nombre, apellido], i) => ({ idPantalla: `M001-${i + 1}`, cuentaId: 'M001', customerId: String(i + 1), nombre, apellido, nickname: `nick${nombre}`, pantallas: 1, duracionPlan: 1, duracionReal: D(3) })));
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('cada página del menú tiene sus preguntas y todas se entienden', async () => {
  const nav = fs.readFileSync(path.join(__dirname, '../../client/src/layouts/navegacion.js'), 'utf8');
  const paginas = [...nav.matchAll(/to: '(\/admin[^']*)'/g)].map(m => m[1]).filter(r => r !== '/admin/change-password');
  assert.ok(paginas.length > 15);
  assert.deepEqual(paginas.filter(r => !preguntasDe(r).length), []);
  for (const q of new Set(Object.values(POR_PAGINA).flat())) assert.ok((await responder(q, { id: 1 })).intencion, q);
  for (const r of ['constructor', '__proto__', '/otra', undefined]) assert.deepEqual(preguntasDe(r), []);
});

test('comenta de la página abierta, primero y sin nombres', async () => {
  for (const ruta of Object.keys(POR_PAGINA)) {
    const [c] = await comentarios({ ruta });
    assert.equal(c.tipo, 'pagina', ruta);
    assert.ok(POR_PAGINA[ruta].includes(c.pregunta), ruta);
    assert.ok(c.texto.length <= 200, c.texto);
    assert.doesNotMatch(c.texto, /Abel|Ram[ií]rez|Berta|Solano|nick|secret/i, ruta);
  }
  assert.match((await comentarios({ ruta: '/admin/planificador' }))[0].texto, /Vencen 2 clientes/);
  assert.ok(!(await comentarios({ ruta: '/otra' })).some(c => c.tipo === 'pagina'));
});

test('reconoce cuándo una frase nombra a alguien', () => {
  const n = new Set(['abel', 'ramirez', 'plan', 'nickabel']);
  for (const t of ['Quien más debe es Abel.', 'Vence Ramírez mañana.', 'Le toca a nickabel.']) assert.ok(nombra(t, n), t);
  for (const t of ['Vencen 2 clientes esta semana.', 'El plan que más vendes es el mensual.']) assert.ok(!nombra(t, n), t);
});

test('cuenta cómo está sin fingir que es una persona, y no se confunde con el negocio', async () => {
  for (const q of ['¿cómo estás?', '¿tienes hambre?', 'Chiki estás cansado', '¿te dio sueño?', '¿tienes sentimientos?']) {
    const r = await responder(q, { id: 1 });
    assert.equal(r.intencion, 'animo', q);
    assert.match(r.texto, /Soy un programa/);
  }
  for (const q of ['¿cómo está el negocio?', '¿cómo estamos este mes?', '¿cómo va Abel?']) assert.notEqual((await responder(q, { id: 1 })).intencion, 'animo', q);
});
