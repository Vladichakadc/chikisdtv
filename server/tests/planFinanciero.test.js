// Gastos y metas: cuándo se paga cada gasto, ganancia real, meta del mes,
// caja de 90 días y cambios de valor sin alterar los meses pasados.
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-plan-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const express = require('express');
const sequelize = require('../config/database');
const { GastoFijo, MetaMes, Venta, Planificador } = require('../models');
const s = require('../services/planFinanciero');
const { todayStr, daysFromNow } = require('../utils/dateUtils');

const g = (extra) => ({ nombre: 'Internet', categoria: 'Otros', monto: 100, cadaMeses: 1, dia: 5, desde: '2026-01', hasta: null, ...extra });
const SIEMPRE = { general: 1, casos: 50, de: () => 1 };
const MITAD = { general: 0.5, casos: 50, de: () => 0.5 };
const HOY = '2026-03-10';
const base = { pantallas: [], pagos: new Map(), tasas: SIEMPRE, cuentas: [], costos: [], creditos: 0, gastos: [], saldo: null, hoy: HOY };
const pant = (id, vence, extra = {}) => ({ idPantalla: id, nombre: 'C', nickname: id, pantallas: 1, duracionReal: vence, cortesia: false, ...extra });
const pago = (idVM, precioVenta, tipoPlan = 'Plan Semestral') => ({ idVM, precioVenta, tipoPlan });

describe('gastos', () => {
  test('mensual, anual, una sola vez y con último mes', () => {
    const t = (x, ym) => s.sePagaEn(g(x), ym);
    assert.equal(t({}, '2025-12'), false);
    assert.equal(t({}, '2026-07'), true);
    assert.equal(t({ hasta: '2026-03' }, '2026-04'), false);
    assert.equal(t({ cadaMeses: 12 }, '2027-01'), true);
    assert.equal(t({ cadaMeses: 12 }, '2026-07'), false);
    assert.equal(t({ cadaMeses: 0 }, '2026-01'), true);
    assert.equal(t({ cadaMeses: 0 }, '2026-02'), false);
  });
  test('el próximo pago respeta el ciclo', () => {
    assert.equal(s.proximoMes(g({ cadaMeses: 12, desde: '2025-05' }), '2026-03'), '2026-05');
    assert.equal(s.proximoMes(g({ cadaMeses: 1 }), '2026-03'), '2026-03');
  });
});

describe('probabilidad de renovar', () => {
  const venta = (c, fecha, plan = 'Plan Mensual') => ({ customerId: c, nickname: c, fecha, precioVenta: 100, tipoPlan: plan });
  test('con pocos casos no descuenta nada; con suficientes usa lo que pasó', () => {
    const pocas = s.tasasRenovacion([venta('1', '2026-01-01')], HOY);
    assert.equal(pocas.general, null);
    assert.equal(pocas.de('Plan Mensual'), 1);
    // 30 clientes vencieron el 1-ene: 15 volvieron a pagar (el segundo vencimiento aún está en gracia)
    const ventas = [];
    for (let i = 0; i < 30; i++) { ventas.push(venta(`c${i}`, '2025-12-01')); if (i < 15) ventas.push(venta(`c${i}`, '2026-01-20')); }
    const t = s.tasasRenovacion(ventas, HOY);
    assert.equal(t.casos, 30);
    assert.equal(t.de('Plan Mensual'), 0.5);
    assert.equal(t.de('Plan Anual'), 0.5); // sin casos propios usa la general
  });
});

test('recuperados: cada cliente una vez, el mes en que volvió a pagar', () => {
  const f = (customerId, fechaRegreso, categoria = 'precio') => ({ customerId, fechaRegreso, categoria });
  assert.deepEqual(s.recuperadosPorMes([f('1', '2026-03-02'), f('1', '2026-03-02'), f('2', '2026-03-09'), f('3', null), f('4', '2026-04-01'), f('5', '2026-04-01', 'cambio_cuenta')]), { '2026-03': 2, '2026-04': 1 });
});

describe('caja de 90 días', () => {
  test('un pago que cubre dos pantallas entra una vez; libres, cortesías y vencidas no', () => {
    const c = s.armarCaja({
      ...base,
      pantallas: [
        pant('A', '2026-03-20'), pant('B', '2026-03-25'), pant('D', '2026-03-20', { cortesia: true }),
        pant('E', '2026-03-01'), pant('F', '2026-04-01'), pant('G', '2026-09-01'), pant('LIBRE', '2026-03-20', { nombre: '' }),
      ],
      pagos: new Map([['A', pago('v1', 1000)], ['B', pago('v1', 1000)], ['D', pago('v2', 9)], ['E', pago('v3', 500)], ['F', null], ['G', pago('v5', 9)], ['LIBRE', pago('v6', 9)]]),
    });
    assert.equal(c.totales.entra, 1000);
    assert.deepEqual(c.fuera, { sinPago: 1, vencidas: 500 });
  });
  test('un plan mensual se cobra varias veces y cada vez es menos probable', () => {
    const c = s.armarCaja({ ...base, tasas: MITAD, pantallas: [pant('A', '2026-03-15')], pagos: new Map([['A', pago('v1', 1000, 'Plan Mensual')]]) });
    assert.equal(c.totales.posible, 3000); // 15-mar, 15-abr y 15-may
    assert.equal(c.totales.entra, 500 + 250 + 125);
  });
  test('gastos por fecha de pago: lo ya vencido este mes no vuelve a salir', () => {
    const c = s.armarCaja({ ...base, gastos: [g({ dia: 5 }), g({ nombre: 'Arriendo', dia: 31, monto: 10 })], saldo: { monto: 250, fecha: HOY } });
    assert.deepEqual(c.salidas.map(x => x.fecha), ['2026-03-31', '2026-04-05', '2026-04-30', '2026-05-05', '2026-05-31', '2026-06-05']);
    assert.equal(c.totales.queda, 250 - 330);
    assert.equal(c.primeraEnRojo, c.semanas.at(-1).desde);
    assert.equal(c.semanas.at(-1).hasta, c.hasta);
  });
  test('compra un pack de créditos solo cuando el saldo no alcanza', () => {
    const cuentas = ['2026-03-12', '2026-03-20', '2026-04-20', '2026-12-01'].map(fechaFin => ({ fechaFin }));
    const costos = [{ creditos: 100, costoUSD: 200, trm: 4000, fecha: '2026-02-01' }, { creditos: 100, costoUSD: 200, trm: 3000, fecha: '2025-02-01' }];
    const c = s.armarCaja({ ...base, cuentas, costos, creditos: 12 });
    assert.deepEqual(c.salidas.map(x => [x.fecha, x.monto]), [['2026-04-20', 800000]]);
    assert.equal(c.recargas.cuentas, 3);
  });
});

describe('meses, meta y punto de equilibrio', () => {
  const m = (mes, ingresos, costos) => ({ mes, ingresos, costos, ganancia: ingresos - costos });
  const caja = { entradas: [{ fecha: '2026-03-20', esperado: 300 }, { fecha: '2026-04-02', esperado: 900 }] };
  const r = s.resumenMeses({
    serie: [m('2025-03', 700, 0), m('2025-12', 1000, 500), m('2026-01', 1000, 500), m('2026-02', 1000, 500), m('2026-03', 400, 100)],
    gastos: [g({ desde: '2026-02' }), g({ desde: '2026-03', cadaMeses: 12, monto: 1200 }), g({ desde: '2026-02', cadaMeses: 0, monto: 50 })],
    metas: [{ mes: '2026-03', ingresos: 2000, activaciones: 5 }, { mes: '2026-02', ingresos: 900, activaciones: null }],
    activaciones: { '2026-02': 4, '2026-03': 2 }, caja, hoy: HOY,
  });
  test('la ganancia real empieza en el primer mes con gastos', () => {
    assert.deepEqual(r.meses.map(x => [x.mes, x.gastos, x.real]), [['2026-02', 150, 350], ['2026-03', 1300, -1000]]);
  });
  test('un gasto anual pesa la doceava parte y los únicos no cuentan', () => {
    assert.equal(r.gastoMensual, 200);
    assert.equal(r.equilibrio, 400); // margen 50 %
  });
  test('mes en curso, referencias y metas pasadas', () => {
    assert.equal(r.actual.diasRestantes, 22);
    assert.equal(r.actual.cierreEsperado, 700);
    assert.equal(r.referencia.promedio3, 1000);
    assert.equal(r.referencia.anioAnterior, 700);
    assert.deepEqual(r.metasIngresos, { '2026-02': 900, '2026-03': 2000 });
    assert.deepEqual(r.historialMetas, [{ mes: '2026-02', meta: 900, metaActivaciones: null, ingresos: 1000, activaciones: 4, metaRenovaciones: null, renovaciones: 0, metaRecuperados: null, recuperados: 0 }]);
  });
});

describe('API', () => {
  let srv, url;
  const mes = todayStr().slice(0, 7);
  const pedir = async (metodo, ruta, body) => {
    const r = await fetch(url + ruta, { method: metodo, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  };
  before(async () => {
    await sequelize.sync();
    const app = express();
    app.use(express.json(), require('../utils/cacheDashboard').invalidarTrasEscritura, require('../routes/admin/planFinanciero'));
    srv = app.listen(0); url = `http://127.0.0.1:${srv.address().port}`;
  });
  after(async () => { srv.close(); await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  test('rechaza gastos incompletos', async () => {
    for (const x of [{ nombre: '' }, { categoria: 'X' }, { monto: 0 }, { cadaMeses: 5 }, { dia: 32 }, { desde: '2026-13' }, { hasta: '2025-01' }]) {
      assert.equal((await pedir('POST', '/gastos-fijos', g(x))).status, 400, JSON.stringify(x));
    }
    assert.equal(await GastoFijo.count(), 0);
  });
  test('cambiar el valor conserva los meses pasados; corregir los cambia', async () => {
    const desde = s.masMeses(mes, -3);
    const { body } = await pedir('POST', '/gastos-fijos', g({ desde }));
    const nuevo = await pedir('PUT', `/gastos-fijos/${body.id}`, g({ desde, monto: 150 }));
    const filas = await GastoFijo.findAll({ order: ['id'], raw: true });
    assert.equal(filas.length, 2);
    assert.equal(filas[0].monto, 100);
    assert.equal(filas[0].hasta, s.masMeses(mes, -1));
    assert.equal(nuevo.body.desde, mes);
    assert.equal(s.gastosDelMes(filas, s.masMeses(mes, -1)), 100);
    assert.equal(s.gastosDelMes(filas, mes), 150);

    await pedir('PUT', `/gastos-fijos/${filas[0].id}`, { ...filas[0], monto: 90, corregir: true });
    assert.equal(await GastoFijo.count(), 2);
    assert.equal((await GastoFijo.findByPk(filas[0].id)).monto, 90);
    // Cambiar solo el nombre no parte el gasto
    await pedir('PUT', `/gastos-fijos/${filas[1].id}`, { ...filas[1], nombre: 'Fibra' });
    assert.equal(await GastoFijo.count(), 2);
  });
  test('meta: se guarda, se borra y no se cambia la de un mes cerrado', async () => {
    assert.equal((await pedir('PUT', `/metas/${s.masMeses(mes, -1)}`, { ingresos: 1 })).status, 400);
    assert.equal((await pedir('PUT', `/metas/${mes}`, { ingresos: -1 })).status, 400);
    await pedir('PUT', `/metas/${mes}`, { ingresos: '500000', activaciones: '' });
    assert.equal((await pedir('GET', '/plan-financiero')).body.meta.ingresos, 500000);
    await pedir('PUT', `/metas/${mes}`, {});
    assert.equal(await MetaMes.count(), 0);
  });
  test('metas de renovaciones y de recuperados: se guardan solas y se validan', async () => {
    assert.equal((await pedir('PUT', `/metas/${mes}`, { renovaciones: 2.5 })).status, 400);
    assert.match((await pedir('PUT', `/metas/${mes}`, { recuperados: -1 })).body.error, /clientes recuperados/);
    await pedir('PUT', `/metas/${mes}`, { renovaciones: '40', recuperados: '3' });
    const { meta } = (await pedir('GET', '/plan-financiero')).body;
    assert.deepEqual([meta.ingresos, meta.activaciones, meta.renovaciones, meta.recuperados], [null, null, 40, 3]);
    await pedir('PUT', `/metas/${mes}`, {});
    assert.equal(await MetaMes.count(), 0);
  });
  test('el resumen junta ventas, planificador y saldo de caja', async () => {
    await Venta.create({ idVM: 'V1', customerId: '1', nickname: 'ana1', idPantalla: 'M1-1', fecha: todayStr(), anio: mes.slice(0, 4), mes: ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'][Number(mes.slice(5)) - 1], precioVenta: 20000, tipoPago: 'Activacion Pantalla', tipoPlan: 'Plan Semestral' });
    await Planificador.create({ idPantalla: 'M1-1', cuentaId: 'M1', nombre: 'Ana', customerId: '1', nickname: 'ana1', pantallas: 1, duracionReal: daysFromNow(20) });
    assert.equal((await pedir('PUT', '/caja-saldo', { monto: -5 })).status, 400);
    await pedir('PUT', '/caja-saldo', { monto: 1000 });
    const { body } = await pedir('GET', '/plan-financiero');
    assert.equal(body.actual.ingresos, 20000);
    assert.equal(body.actual.activaciones, 1);
    assert.equal(body.actual.gastos, 150);
    assert.equal(body.caja.totales.entra, 20000);
    assert.equal(body.caja.saldo.monto, 1000);
    assert.equal(body.caja.saldo.fecha, todayStr());
    assert.equal(body.caja.entradas, undefined);
  });
});
