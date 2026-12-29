// Lo que Chiki dice sin que le pregunten: lo de hoy, lo que se sale de lo
// normal y quién podría irse. Y lo que la persona opina de sus respuestas.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-avisa';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-avisa-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { Planificador, CuentaPadre, TablaCliente, Venta, Baja, FallaCuenta, BotOpinion, BotPregunta } = require('../models');
const { responder } = require('../bot');
const { opinar } = require('../bot/opiniones');
const { puntosDeHoy, rareza } = require('../bot/resumenDia');
const { demora, enRiesgo } = require('../bot/riesgo');
const { invalidarCache } = require('../utils/cacheDashboard');
const { daysFromNow } = require('../utils/dateUtils');

const pedir = (t) => responder(t, { id: 1, email: 'admin@test.com' });
const G = [['Ana', 'Rojas'], ['Bruno', 'Diaz'], ['Celia', 'Paz'], ['Dario', 'Cano'], ['Elsa', 'Vega']];
const pago = (i, d, x = {}) => ({ idVM: `V${i}-${d}`, customerId: String(i), nombre: G[i - 1][0], apellido: G[i - 1][1], nickname: `nk${i}`, fecha: daysFromNow(d), tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', precioVenta: 20000, medioPago: 'Nequi', ...x });

before(async () => {
  await sequelize.sync({ force: true });
  await CuentaPadre.bulkCreate([['M001', 2], ['M002', 60]].map(([cuentaId, d]) => ({ cuentaId, nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: daysFromNow(d), credito: 14 })));
  await TablaCliente.bulkCreate(G.map(([nombre, apellido], i) => ({ customerId: String(i + 1), nombre, apellido, movil: '300' })));
  const p = (i, cuentaId, dias, x = {}) => ({ idPantalla: `${cuentaId}-${i}`, cuentaId, customerId: String(i), nombre: G[i - 1][0], apellido: G[i - 1][1], nickname: `nk${i}`, pantallas: 1, duracionPlan: 1, duracionReal: daysFromNow(dias), ...x });
  await Planificador.bulkCreate([
    p(1, 'M002', -6, { debe: true, montoDebe: 20000, debeDesde: daysFromNow(-40) }), // vencida, debe hace mucho
    p(2, 'M002', 20), // al día y sin nada raro
    p(3, 'M002', 15, { debe: true, montoDebe: 5000, debeDesde: daysFromNow(-2) }), // deuda reciente y fallas
    p(4, 'M002', -50), // ya se fue hace rato: no es riesgo
    p(5, 'M002', -10, { cortesia: true }),
  ]);
  await Venta.bulkCreate([1, 2, 3].flatMap(i => [-400, -370, -340, -310, -280, -250, -220, -190].map(d => pago(i, d))));
  await FallaCuenta.bulkCreate([-20, -40].map(d => ({ cuentaId: 'M002', idPantalla: 'M002-3', customerId: '3', cliente: 'Celia Paz', fecha: daysFromNow(d), tipo: 'Se congela', solucionada: daysFromNow(d + 1), pantallas: 1 })));
});
beforeEach(() => invalidarCache());
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('demora: la costumbre de pago, solo si hay con qué saberla', () => {
  const c = (fechas, nPantallas = 1) => ({ nPantallas, pagos: fechas.map(fecha => ({ fecha, meses: 1, tipo: 'renovacion' })) });
  assert.equal(demora(c(['2026-01-01', '2026-02-09', '2026-03-17', '2026-04-25'])), 8);
  assert.equal(demora(c(['2026-01-31', '2026-02-28', '2026-03-28', '2026-04-28'])), 0);
  assert.equal(demora(c(['2026-01-01', '2026-02-09'])), null);
  assert.equal(demora(c(['2026-01-01', '2026-02-09', '2026-03-17', '2026-04-25'], 2)), null);
});

test('riesgo: dice el nivel y las razones, sin cortesías ni quien ya se fue', async () => {
  const l = await enRiesgo();
  assert.deepEqual(l.map(x => [x.c.nombre, x.nivel]), [['Ana Rojas', 'alto'], ['Celia Paz', 'medio']]);
  const r = await pedir('¿qué clientes podrían irse?');
  assert.equal(r.intencion, 'riesgo');
  assert.match(r.texto, /2 clientes podrían irse: 1 en riesgo alto y 1 en riesgo medio.*primero con Ana Rojas/);
  assert.match(r.filas[0].detalle, /^Alto: venció hace 6 días y no ha renovado, debe hace 40 días/);
  assert.match(r.filas[1].detalle, /2 fallas en 90 días/);
  assert.match(r.nota, /no una predicción/);
  assert.equal((await pedir(r.sugerencias[0])).intencion, 'mensaje');
  assert.equal((await pedir('clientes en riesgo alto')).filas.length, 1);
});

test('rareza: avisa lejos de lo normal y calla con poca historia', () => {
  const s = (ahora, antes) => rareza({ ahora, antes });
  assert.equal(s(6, [1, 0, 1, 2, 1, 1, 0, 1, 1, 2, 1, 1]).alto, true);
  assert.equal(s(2, [1, 0, 1, 2, 1, 1, 0, 1, 1, 2, 1, 1]).alto, false);
  assert.equal(s(10, [90, 100, 110, 95, 105, 100, 98, 102]).bajo, true);
  assert.equal(s(9, [1, 1, 1]), null);
});

test('lo de hoy: lo urgente primero, máximo cinco, y cada punto se puede preguntar', async () => {
  assert.deepEqual((await puntosDeHoy()).map(p => p.clave), ['padres', 'renovar', 'riesgo', 'deudas']);
  await Baja.bulkCreate([-1, -2, -3, -4, -5].map((d, i) => ({ idBaja: `B${i}`, customerId: String(90 + i), nombre: 'X', nickname: `x${i}`, fechaBaja: daysFromNow(d), pantallas: 1, motivo: 'Precio alto' })).concat([{ idBaja: 'B9', customerId: '99', nombre: 'Y', nickname: 'y', fechaBaja: daysFromNow(-100), pantallas: 1, motivo: 'Precio alto' }]));
  await FallaCuenta.create({ cuentaId: 'M002', fecha: daysFromNow(-1), tipo: 'Sin señal', pantallas: 2 });
  invalidarCache();
  const l = await puntosDeHoy();
  assert.deepEqual(l.map(p => p.clave), ['padres', 'fallas', 'bajas', 'renovar', 'riesgo']);
  assert.match(l[0].detalle, /1 vence en 3 días/);
  assert.match(l[2].detalle, /5 en 7 días; lo normal es casi ninguna/);
  for (const p of l) { const r = await pedir(p.pregunta); assert.ok(r.intencion && r.texto, p.pregunta); }
  const r = await pedir('ponme al día');
  assert.equal(r.intencion, 'al_dia');
  assert.match(r.texto, /Hoy hay 5 cosas por mirar.*recargar cuentas padre/);
  assert.doesNotMatch(JSON.stringify([l, r]), /secret/);
});

test('opiniones: suma por tema y guarda la pregunta mala sin datos', async () => {
  assert.match((await pedir('¿qué tal tus respuestas?')).texto, /Aún no has calificado/);
  await opinar({ intencion: 'deudas', util: true, pregunta: '¿quién debe?' });
  await opinar({ intencion: 'deudas', util: false, pregunta: '¿cuánto debe Ana Rojas 3001112233 por factura?' });
  const [f] = await BotOpinion.findAll({ raw: true });
  assert.deepEqual([f.buenas, f.malas], [1, 1]);
  assert.match((await pedir('¿qué tal tus respuestas?')).texto, /2 respuestas: 1 buena y 1 mala/);
  const guardadas = await BotPregunta.findAll({ raw: true });
  assert.deepEqual(guardadas.map(p => p.motivo), ['equivocada']);
  assert.doesNotMatch(JSON.stringify(guardadas), /rojas|300111/i);
  process.env.ASISTENTE_APRENDER = 'no';
  assert.equal(await opinar({ intencion: 'deudas', util: true }), false);
  delete process.env.ASISTENTE_APRENDER;
});
