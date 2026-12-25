// Lista diaria de tareas: una por cliente, orden de prioridad, valor en juego,
// cuándo sale de la lista y cuándo vuelve. Y la fecha "Debe desde".
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-tareas-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const express = require('express');
const sequelize = require('../config/database');
const { Planificador, PlanificadorCambio, Recordatorio, CuentaPadre, Venta } = require('../models');
const { armarTareas, tareasDiarias } = require('../services/tareasDiarias');
const { debeDesdeAlEditar, recuperarFechasDeuda } = require('../services/fechaDeuda');
const { daysFromNow, todayStr } = require('../utils/dateUtils');

const p = (idPantalla, customerId, dias, extra = {}) => ({
  idPantalla, cuentaId: idPantalla.split('-')[0], customerId, nombre: `C${customerId}`, nickname: `n${idPantalla}`,
  pantallas: 1, duracionReal: dias == null ? null : daysFromNow(dias), debe: false, cortesia: false, ...extra,
});
const hace = (n) => new Date(Date.now() - n * 86400000);
const rec = (fila, tipo, dias, extra = {}) => ({
  id: 1, idPantalla: fila.idPantalla, customerId: fila.customerId, nickname: fila.nickname, tipo, canal: 'whatsapp',
  finPlanAlEnviar: fila.duracionReal, createdAt: hace(dias), ...extra,
});
const claves = (l) => l.map(t => t.clave);

describe('armarTareas', () => {
  test('un cliente con varios motivos es una sola tarea y suma lo que hay en juego', () => {
    const filas = [
      p('A-1', '1', -2, { debe: true, montoDebe: 20000, montoDebeUSD: 5, debeDesde: daysFromNow(-10) }),
      p('A-2', '1', 3), p('A-3', '1', -2),
    ];
    // V1 cubrió dos pantallas: se suma una vez
    const pagos = new Map([['A-1', { idVM: 'V1', precioVenta: 30000 }], ['A-3', { idVM: 'V1', precioVenta: 30000 }], ['A-2', { idVM: 'V2', precioVenta: 15000 }]]);
    const r = armarTareas({ filas, pagos });
    assert.equal(r.pendientes.length, 1);
    const [t] = r.pendientes;
    assert.deepEqual(t.motivos.map(m => m.tipo), ['llamar', 'cobrar', 'recordar', 'llamar']);
    assert.equal(t.renovacion, 45000);
    assert.equal(t.deudaCOP, 20000);
    assert.equal(t.deudaUSD, 5);
    assert.equal(t.motivos[1].dias, 10);
    assert.deepEqual(r.totales, { clientes: 1, cobrar: 1, recordar: 1, llamar: 1, renovacion: 45000, deudaCOP: 20000, deudaUSD: 5 });
    assert.ok(!('orden' in t));
  });

  test('orden: prioridad y luego valor', () => {
    const filas = [p('A-1', '1', 7), p('A-2', '2', -60), p('A-3', '3', 0), p('A-4', '4', -3), p('A-5', '5', 2),
      p('A-6', '6', 50, { debe: true, montoDebe: 1000 }), p('A-7', '7', 50, { debe: true, montoDebe: 1000, debeDesde: daysFromNow(-30) })];
    const pagos = new Map([['A-4', { idVM: 'V4', precioVenta: 90000 }], ['A-3', { idVM: 'V3', precioVenta: 15000 }], ['A-5', { idVM: 'V5', precioVenta: 15000 }]]);
    const r = armarTareas({ filas, pagos });
    assert.deepEqual(claves(r.pendientes), ['c:4', 'c:3', 'c:7', 'c:5', 'c:6', 'c:1', 'c:2']);
    assert.deepEqual(r.pendientes.map(t => t.prioridad), [1, 1, 1, 2, 2, 3, 3]);
  });

  test('libres, vigentes al día y cortesías no generan tarea', () => {
    const r = armarTareas({ filas: [p('A-1', '1', 40), p('A-2', '2', -5, { cortesia: true }), p('A-3', null, -5, { nombre: null, nickname: 'Libre' }), p('A-4', '4', null)] });
    assert.equal(r.pendientes.length, 0);
  });

  test('sale al contactar y vuelve cuando toca el siguiente paso', () => {
    const estado = (fila, recs) => {
      const r = armarTareas({ filas: [fila], recordatorios: recs });
      return r.pendientes.length ? 'pendiente' : r.hechasHoy.length ? 'hoy' : 'espera';
    };
    const porVencer = p('A-1', '1', 4);
    assert.equal(estado(porVencer, [rec(porVencer, 'renovacion', 0, { etapa: 'antes' })]), 'hoy');
    assert.equal(estado(porVencer, [rec(porVencer, 'renovacion', 2, { etapa: 'antes' })]), 'espera');
    const hoy = p('A-1', '1', 0);
    assert.equal(estado(hoy, [rec(hoy, 'renovacion', 4, { etapa: 'antes' })]), 'pendiente');
    const vencido = p('A-1', '1', -10);
    assert.equal(estado(vencido, [rec(vencido, 'renovacion', 2, { etapa: 'despues' })]), 'espera');
    assert.equal(estado(vencido, [rec(vencido, 'renovacion', 3, { etapa: 'despues' })]), 'pendiente');
    // Aviso de un ciclo anterior o de quien tenía antes el cupo: no cuenta
    assert.equal(estado(vencido, [rec(vencido, 'renovacion', 0, { etapa: 'despues', finPlanAlEnviar: daysFromNow(-40) })]), 'pendiente');
    assert.equal(estado(vencido, [rec(vencido, 'renovacion', 0, { etapa: 'despues', customerId: '99' })]), 'pendiente');
    const debe = p('A-1', '1', 40, { debe: true, montoDebe: 1 });
    assert.equal(estado(debe, [rec(debe, 'cobro', 1)]), 'espera');
    assert.equal(estado(debe, [rec(debe, 'cobro', 3)]), 'pendiente');
    assert.equal(estado(debe, [rec(debe, 'renovacion', 0)]), 'pendiente');
  });
});

test('debeDesdeAlEditar', () => {
  const f = debeDesdeAlEditar;
  assert.equal(f({ debiaAntes: false, debe: true, enviada: undefined }), todayStr());
  assert.equal(f({ debiaAntes: false, debe: true, enviada: '2026-01-05' }), '2026-01-05');
  assert.equal(f({ debiaAntes: true, debe: true, enviada: undefined }), undefined);
  assert.equal(f({ debiaAntes: true, debe: true, enviada: '' }), null);
  assert.equal(f({ debiaAntes: true, debe: false, enviada: '2026-01-05' }), null);
  assert.equal(f({ debiaAntes: false, debe: undefined, enviada: '2026-01-05' }), undefined);
});

describe('con base de datos', () => {
  let base, server;
  const api = async (metodo, ruta, body) => {
    const r = await fetch(base + ruta, { method: metodo, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json() };
  };
  before(async () => {
    await sequelize.sync();
    await CuentaPadre.create({ cuentaId: 'M1', nombreUsuario: 'u', fechaFin: daysFromNow(30) });
    await Planificador.bulkCreate([p('M1-1', '1', -4), p('M1-2', '2', 40), p('M1-3', '3', 40, { debe: true, montoDebe: 9000 }), p('M1-4', '4', 40, { debe: true })]);
    await Venta.create({ idVM: 'V1', idPantalla: 'M1-1', customerId: '1', fecha: daysFromNow(-34), precioVenta: 15000 });
    const app = express();
    app.use(express.json());
    app.use('/a', require('../routes/admin/planificador'));
    await new Promise(r => { server = app.listen(0, r); });
    base = `http://127.0.0.1:${server.address().port}/a/planificador`;
  });
  after(async () => { server.close(); await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  test('recupera la fecha del historial y no inventa la que no está', async () => {
    const c = (idPantalla, antes, despues, createdAt, accion = 'editar') => ({ idPantalla, accion, antes: JSON.stringify({ idPantalla, ...antes }), despues: JSON.stringify({ idPantalla, ...despues }), campos: '["debe"]', createdAt });
    await PlanificadorCambio.bulkCreate([
      c('M1-3', { debe: false }, { debe: true }, '2026-08-01T15:00:00Z'),
      c('M1-3', { debe: true }, { debe: false }, '2026-08-10T15:00:00Z', 'renovar'),
      c('M1-3', { debe: false }, { debe: true }, '2026-11-06T02:00:00Z'), // 5 de noviembre en Bogotá
      c('M1-3', { debe: true }, { debe: true }, '2026-11-20T15:00:00Z'),
    ]);
    assert.deepEqual(await recuperarFechasDeuda(), { recuperadas: 1, sinFecha: 1 });
    assert.equal((await Planificador.findByPk('M1-3')).debeDesde, '2026-11-05');
    assert.equal((await Planificador.findByPk('M1-4')).debeDesde, null);
  });

  test('PUT: la deuda nueva queda con fecha, se corrige y se borra al saldarla', async () => {
    assert.equal((await api('PUT', '/M1-2', { debe: true, montoDebe: 5000 })).body.debeDesde, todayStr());
    assert.equal((await api('PUT', '/M1-2', { debe: true, montoDebe: 4000 })).body.debeDesde, todayStr());
    assert.equal((await api('PUT', '/M1-2', { debe: true, debeDesde: '2026-10-01' })).body.debeDesde, '2026-10-01');
    assert.equal((await api('PUT', '/M1-2', { debe: true, debeDesde: daysFromNow(1) })).status, 400);
    const ultimo = await PlanificadorCambio.findOne({ order: [['id', 'DESC']] });
    assert.deepEqual(JSON.parse(ultimo.campos), ['debeDesde']);
    assert.equal((await api('PUT', '/M1-2', { debe: false })).body.debeDesde, null);
  });

  test('marcar como hecha, deshacer y no borrar mensajes enviados', async () => {
    let r = await tareasDiarias();
    const t = r.pendientes.find(x => x.clave === 'c:1');
    assert.equal(t.renovacion, 15000);
    assert.equal((await api('POST', '/recordatorios', { idPantalla: 'M1-1', tipo: 'renovacion', canal: 'manual', etapa: t.motivos[0].etapa })).status, 201);
    r = await tareasDiarias();
    const hecha = r.hechasHoy.find(x => x.clave === 'c:1');
    assert.ok(hecha && !r.pendientes.some(x => x.clave === 'c:1'));
    assert.equal((await api('DELETE', `/recordatorios/${hecha.motivos[0].contactoId}`)).status, 200);
    assert.ok((await tareasDiarias()).pendientes.some(x => x.clave === 'c:1'));

    const envio = await api('POST', '/recordatorios', { idPantalla: 'M1-3', tipo: 'cobro', canal: 'whatsapp' });
    assert.equal((await api('DELETE', `/recordatorios/${envio.body.id}`)).status, 400);
    assert.equal(await Recordatorio.count(), 1);
    // Un cobro de deuda no cuenta como recordatorio de renovación
    assert.equal((await api('GET', '/recordatorios/resumen')).body.efectividad.pantallas, 0);
    assert.ok(!JSON.stringify(r).includes('password'));
  });
});
