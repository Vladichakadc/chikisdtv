// Ofertas de regreso (quién volvió), fallas por cuenta padre y canal de llegada.
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-registros';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-registros-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const express = require('express');
const sequelize = require('../config/database');
const { Baja, Venta, CuentaPadre, Planificador, AvisoFalla } = require('../models');
const { unirOfertas, resumenOfertas } = require('../services/ofertasRegreso');
const { errorTablaCliente } = require('../utils/validaciones');
const { ensureModelColumns } = require('../utils/ensureModelColumns');
const TablaCliente = require('../models/TablaCliente');
const { todayStr, daysFromNow } = require('../utils/dateUtils');

const HOY = '2026-03-10';
const baja = (idBaja, customerId, fechaRegreso = null, valorRegreso = null) => ({ idBaja, customerId, fechaRegreso, valorRegreso });
let n = 0;
const oferta = (idBaja, fecha, extra) => ({ id: ++n, idBaja, fecha, descuento: 30, validaHasta: null, respuesta: null, ...extra });

describe('ofertas de regreso', () => {
  test('el regreso cuenta para la última oferta hecha antes del pago', () => {
    const [c] = unirOfertas([baja('B1', '1', '2026-02-10')], [oferta('B1', '2026-02-01'), oferta('B1', '2026-02-10'), oferta('B1', '2026-02-20')], HOY);
    assert.deepEqual(c.ofertas.map(o => [o.fecha, o.estado]), [['2026-02-20', 'ya_habia_vuelto'], ['2026-02-10', 'volvio'], ['2026-02-01', 'sin_respuesta']]);
  });
  test('si volvió antes de la oferta no se le atribuye; vigente espera; la respuesta anotada manda', () => {
    const estados = (r, o) => unirOfertas([r], [o], HOY)[0].ofertas[0].estado;
    assert.equal(estados(baja('B1', '1', '2026-01-10'), oferta('B1', '2026-02-01')), 'ya_habia_vuelto');
    assert.equal(resumenOfertas(unirOfertas([baja('B1', '1', '2026-01-10')], [oferta('B1', '2026-02-01')], HOY)).clientes, 0);
    assert.equal(estados(baja('B1', '1'), oferta('B1', '2026-03-08', { validaHasta: HOY })), 'esperando');
    assert.equal(estados(baja('B1', '1'), oferta('B1', '2026-03-08', { validaHasta: HOY, respuesta: 'no' })), 'no');
  });
  test('el resumen cuenta cada cliente una vez y separa por descuento', () => {
    const filas = unirOfertas(
      [baja('B1', '1', '2026-02-10', 60000), baja('B2', '1'), baja('B3', '3'), baja('B4', null)],
      [oferta('B1', '2026-02-01'), oferta('B2', '2026-03-01', { descuento: 10 }), oferta('B3', '2026-02-01', { descuento: 10 }), oferta('B3', '2026-02-05'), oferta('B4', '2026-02-05', { descuento: null })], HOY);
    const r = resumenOfertas(filas);
    assert.deepEqual([r.clientes, r.volvieron, r.pct, r.valor], [3, 1, 33.3, 60000]);
    assert.deepEqual(r.porDescuento.map(d => [d.descuento, d.clientes, d.volvieron]), [[30, 2, 1], [null, 1, 0]]);
    assert.equal(resumenOfertas([]).pct, null);
  });
});

test('canal: solo de la lista, y vacío se permite', () => {
  assert.match(errorTablaCliente({ canal: 'Radio' }, { customerId: '1' }), /lista/);
  assert.equal(errorTablaCliente({ canal: 'TikTok' }, { customerId: '1' }), null);
  assert.equal(errorTablaCliente({ canal: '' }, { customerId: '1' }), null);
});

describe('rutas', () => {
  let base, server;
  const api = async (metodo, ruta, body) => {
    const r = await fetch(base + ruta, { method: metodo, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  };
  before(async () => {
    // Base anterior, sin la columna `canal`
    await sequelize.query('CREATE TABLE tabla_clientes (customerId VARCHAR(255) PRIMARY KEY, nombre VARCHAR(255), createdAt DATETIME, updatedAt DATETIME)');
    await sequelize.query("INSERT INTO tabla_clientes VALUES ('1','Ana',datetime('now'),datetime('now'))");
    await ensureModelColumns(TablaCliente);
    await sequelize.sync();
    await Baja.create({ idBaja: 'BAJA1', customerId: '1', nombre: 'Ana', fechaBaja: daysFromNow(-40), motivo: 'Precio' });
    await CuentaPadre.bulkCreate([{ cuentaId: 'M1', nombreUsuario: 'secreto', contrasena: 'clave' }, { cuentaId: 'M2' }]);
    await Planificador.create({ idPantalla: 'M1-1', cuentaId: 'M1', nickname: 'ana', pantallas: 2 });
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => { req.user = { email: 'admin@test.com', role: 'admin' }; next(); });
    for (const r of ['registros', 'bajas', 'clients']) app.use(require(`../routes/admin/${r}`));
    await new Promise(r => { server = app.listen(0, r); });
    base = `http://127.0.0.1:${server.address().port}`;
  });
  after(async () => { server?.close(); await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  test('el canal se guarda en una base que no tenía la columna', async () => {
    assert.equal((await api('PUT', '/clients/tabla-clientes/1', { canal: 'Instagram' })).body.canal, 'Instagram');
  });

  test('oferta: se registra, el mismo día se actualiza y al pagar queda como que volvió', async () => {
    const datos = { idBaja: 'BAJA1', descuento: 30, plan: 'Anual', valor: 100000, medio: 'WhatsApp', validaHasta: daysFromNow(3) };
    assert.equal((await api('POST', '/ofertas-regreso', datos)).status, 201);
    assert.equal((await api('POST', '/ofertas-regreso', { ...datos, descuento: 20 })).status, 200);
    let c = (await api('GET', '/bajas/retencion')).body.candidatos[0];
    assert.deepEqual(c.ofertas.map(o => [o.descuento, o.estado]), [[20, 'esperando']]);
    assert.equal((await api('PATCH', `/ofertas-regreso/${c.ofertas[0].id}`, { respuesta: 'interesado' })).body.respuesta, 'interesado');
    await Venta.create({ idVM: 'V1', customerId: '1', fecha: todayStr(), precioVenta: 90000, tipoPago: 'Renovacion', tipoPlan: 'Plan Anual' });
    const r = (await api('GET', '/bajas/retencion')).body;
    assert.equal(r.candidatos[0].ofertas[0].estado, 'volvio');
    assert.deepEqual([r.resumenOfertas.volvieron, r.resumenOfertas.valor], [1, 90000]);
  });

  test('oferta: rechaza lo que no cuadra', async () => {
    const mal = async (extra) => (await api('POST', '/ofertas-regreso', { idBaja: 'BAJA1', medio: 'WhatsApp', ...extra })).status;
    assert.deepEqual([await mal({ idBaja: 'X' }), await mal({ medio: 'Paloma' }), await mal({ descuento: 150 }), await mal({ fecha: daysFromNow(2) }), await mal({ validaHasta: daysFromNow(-2) })], [404, 400, 400, 400, 400]);
  });

  test('las marcas del navegador se importan una sola vez', async () => {
    const marcas = { BAJA1: daysFromNow(-10), NOEXISTE: daysFromNow(-10), BAJA2: 'x' };
    assert.equal((await api('POST', '/ofertas-regreso/importar', { marcas })).body.importadas, 1);
    assert.equal((await api('POST', '/ofertas-regreso/importar', { marcas })).body.importadas, 0);
  });

  test('falla: varias cuentas a la vez, solución y sin datos de acceso', async () => {
    const f = { cuentas: ['M1', 'M2'], fecha: daysFromNow(-2), tipo: 'Sin señal' };
    assert.equal((await api('POST', '/fallas-cuenta', f)).body.registradas, 2);
    assert.equal((await api('POST', '/fallas-cuenta', { ...f, cuentas: ['M9'] })).status, 400);
    assert.equal((await api('POST', '/fallas-cuenta', { ...f, tipo: 'Rara' })).status, 400);
    const r = (await api('GET', '/fallas-cuenta')).body;
    // Las que ya se usaban siguen, sin repetidas, y se marca lo que es del cliente
    for (const t of ['Sin señal', 'Se congela', 'Faltan canales', 'Clave o acceso', 'Cuenta bloqueada', 'Otra']) assert.ok(r.tipos.includes(t), t);
    assert.equal(new Set(r.tipos).size, r.tipos.length);
    const { id } = (await api('POST', '/fallas-cuenta', { ...f, cuentas: ['M1'], tipo: 'Fire TV: el control no responde' })).body.ids.map(i => ({ id: i }))[0];
    assert.deepEqual((await api('GET', '/fallas-cuenta')).body.fallas.filter(x => x.tipoDelCliente).map(x => x.id), [id]);
    await api('DELETE', `/fallas-cuenta/${id}`);
    assert.ok(!JSON.stringify(r).includes('secreto'));
    const m1 = r.fallas.find(x => x.cuentaId === 'M1');
    assert.equal(m1.pantallas, 2);
    assert.equal((await api('PUT', `/fallas-cuenta/${m1.id}`, { solucionada: daysFromNow(-5) })).status, 400);
    assert.equal((await api('PUT', `/fallas-cuenta/${m1.id}`, { solucionada: todayStr() })).body.solucionada, todayStr());
    assert.equal((await api('DELETE', `/fallas-cuenta/${m1.id}`)).status, 200);
  });
  test('avisos: un mensaje por cliente, sin repetir, y al arreglarse sigue quien cambió de cuenta', async () => {
    await CuentaPadre.bulkCreate([{ cuentaId: 'A1', contrasena: 'secreta-a1' }, { cuentaId: 'A2' }]);
    await Planificador.bulkCreate([
      { idPantalla: 'A1-1', cuentaId: 'A1', nickname: 'rosa1', nombre: 'Rosa', customerId: '90' },
      { idPantalla: 'A2-1', cuentaId: 'A2', nickname: 'rosa2', nombre: 'Rosa', customerId: '90' },
      { idPantalla: 'A1-2', cuentaId: 'A1', nickname: 'leo', nombre: 'Leo', customerId: '91' },
      { idPantalla: 'A1-3', cuentaId: 'A1', nickname: 'suelto' }]);
    await TablaCliente.create({ customerId: '90', movil: '3001112233', pais: 'Colombia' });
    const { ids } = (await api('POST', '/fallas-cuenta', { cuentas: ['A1', 'A2'], fecha: todayStr(), tipo: 'Sin señal' })).body;
    const leer = async () => (await api('GET', `/fallas-cuenta/avisos?ids=${ids}`)).body;
    let r = await leer();
    assert.deepEqual(r.clientes.map(c => [c.clave, c.nicknames, c.fallas.length, c.telefono]),
      [['c:91', ['leo'], 1, null], ['c:90', ['rosa1', 'rosa2'], 2, '3001112233'], ['p:A1-3', ['suelto'], 1, null]]);
    assert.doesNotMatch(JSON.stringify(r), /secreta/);
    const rosa = { ids: r.clientes[1].fallas, clave: 'c:90', etapa: 'aviso', canal: 'whatsapp' };
    for (let i = 0; i < 2; i++) assert.equal((await api('POST', '/fallas-cuenta/avisos', rosa)).status, 201);
    assert.equal((await api('POST', '/fallas-cuenta/avisos', { ...rosa, etapa: 'x' })).status, 400);
    assert.equal((await api('POST', '/fallas-cuenta/avisos', { ...rosa, ids: [99999] })).status, 404);
    // Rosa pasa a otra cuenta y entra alguien nuevo
    await Planificador.update({ cuentaId: 'M1' }, { where: { customerId: '90' } });
    await Planificador.create({ idPantalla: 'A1-4', cuentaId: 'A1', nickname: 'nuevo', nombre: 'Nuevo', customerId: '95' });
    for (const id of ids) await api('PUT', `/fallas-cuenta/${id}`, { solucionada: todayStr() });
    r = await leer();
    assert.equal(r.etapa, 'arreglada');
    assert.deepEqual(r.clientes.map(c => [c.clave, c.nicknames, c.avisado]), [['c:91', ['leo'], false], ['c:90', [], true], ['p:A1-3', ['suelto'], false]]);
    const lista = async () => (await api('GET', '/fallas-cuenta')).body.fallas.find(f => f.id === ids[0]);
    assert.deepEqual([(await lista()).avisados, (await lista()).porContar], [1, 1]);
    await api('POST', '/fallas-cuenta/avisos', { ...rosa, etapa: 'arreglada' });
    assert.equal((await lista()).porContar, 0);
    await Planificador.destroy({ where: { customerId: ['90', '91', '95'] } });
    for (const id of ids) await api('DELETE', `/fallas-cuenta/${id}`);
    assert.equal(await AvisoFalla.count(), 0);
  });
  test('falla de un cliente: guarda cuenta y afectados, y al arreglarla la causa', async () => {
    await Planificador.create({ idPantalla: 'M1-2', cuentaId: 'M1', nickname: 'luz1', nombre: 'Luz', apellido: 'Paz', customerId: '77', pantallas: 1 });
    await Planificador.create({ idPantalla: 'M1-3', cuentaId: 'M1', nickname: 'Libre' });
    const f = { idPantalla: 'M1-2', fecha: todayStr(), tipo: 'Se congela' };
    assert.equal((await api('POST', '/fallas-cuenta', f)).status, 201);
    assert.equal((await api('POST', '/fallas-cuenta', { ...f, idPantalla: 'M1-3' })).status, 400);
    assert.equal((await api('POST', '/fallas-cuenta', { ...f, cuentas: [], idPantalla: '' })).status, 400);
    await api('POST', '/fallas-cuenta', { cuentas: ['M1'], fecha: todayStr(), tipo: 'Otra' });
    const r = (await api('GET', '/fallas-cuenta')).body;
    const x = r.fallas.find(y => y.idPantalla === 'M1-2');
    assert.deepEqual([x.cuentaId, x.cliente, x.customerId, x.clientes, x.pantallas], ['M1', 'Luz Paz', '77', ['77'], 1]);
    assert.deepEqual(r.fallas.find(y => y.cuentaId === 'M1' && !y.idPantalla && y.tipo === 'Otra').clientes, ['77']);
    assert.ok(r.pantallas.every(p => p.idPantalla !== 'M1-3'));
    assert.equal((await api('PUT', `/fallas-cuenta/${x.id}`, { causa: 'Rara' })).status, 400);
    const y = (await api('PUT', `/fallas-cuenta/${x.id}`, { solucionada: todayStr(), causa: 'Equipo del cliente', solucion: 'Reinició' })).body;
    assert.deepEqual([y.causa, y.solucion, y.cliente], ['Equipo del cliente', 'Reinició', 'Luz Paz']);
  });
});
