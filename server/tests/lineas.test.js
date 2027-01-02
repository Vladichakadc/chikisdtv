// Licencias y equipos juntos, o una sola línea: en cada página y en Chiki.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-lineas-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');
const sequelize = require('../config/database');
const { Venta, VentaEquipo, TablaCliente } = require('../models');
const { calcularAnalisisPagos, analisisPagos } = require('../services/analisisPagos');
const { calcularServicioClientes } = require('../services/servicioClientes');
const { calcularIngresosCliente, ingresosPorCliente } = require('../services/ingresosCliente');
const { armarMes } = require('../services/calendario');
const { descomponer, prepararFilas, leerOpciones } = require('../services/arbolIngresos');
const { lineaDe } = require('../bot/linea');
const { responder } = require('../bot');
const { daysFromNow } = require('../utils/dateUtils');
const pedir = (t, c) => responder(t, { id: 1, email: 'a@test.com' }, c);

const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const lic = (fecha, precioVenta, extra) => ({ fecha, precioVenta, tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', medioPago: 'Nequi', customerId: '1', ...extra });
const equ = (fecha, precioVenta, extra) => ({ fecha, precioVenta, tipoFire: 'Fire TV Stick', itemQuantity: 1, medioPago: 'Bancolombia', customerId: '1', ...extra });
const ventas = [lic('2026-10-02', 100), lic('2026-10-05', 300, { customerId: '2' })];
const equipos = [equ('2026-10-03', 600, { itemQuantity: 2 }), equ('2026-09-03', 200, { customerId: '3', tipoFire: null })];
const con = (linea, filtros = {}) => calcularAnalisisPagos(ventas, { hoy: '2026-11-10', equipos, filtros: { linea, ...filtros }, fichas: [{ customerId: '3', pais: 'Honduras', tipoCliente: 'Revendedor' }] });

before(async () => {
  await sequelize.sync();
  const de = (fecha) => ({ fecha, anio: fecha.slice(0, 4), mes: MES[Number(fecha.slice(5, 7)) - 1] });
  await TablaCliente.bulkCreate([{ customerId: '1', nombre: 'Ana', apellido: 'Paz', pais: 'Honduras' }, { customerId: '2', nombre: 'Beto', apellido: 'Gil', pais: 'Colombia' }]);
  await Venta.bulkCreate([{ idVM: 'V1', ...lic(daysFromNow(-3), 15000), ...de(daysFromNow(-3)) }, { idVM: 'V2', ...lic(daysFromNow(-2), 25000, { customerId: '2' }), ...de(daysFromNow(-2)) }]);
  await VentaEquipo.bulkCreate([{ idVM: 'E1', nombre: 'Ana', ...equ(daysFromNow(-2), 200000), ...de(daysFromNow(-2)) }, { idVM: 'E2', ...equ(daysFromNow(-1), 0), ...de(daysFromNow(-1)) }]);
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('pagos: todas = licencias + equipos, en el total y en cada gráfica', () => {
  const t = con('todas'), l = con('licencias'), e = con('equipos');
  assert.deepEqual([t, l, e].map(x => x.seleccion.ingresos), [1200, 400, 800]);
  assert.deepEqual(con(undefined).seleccion, t.seleccion); // sin elegir, las dos
  for (const k of ['medios', 'lineas', 'tiposCliente', 'paises', 'dias']) {
    const suma = (d) => d.distribucion.seleccion[k].reduce((s, x) => s + x.ingresos, 0);
    assert.deepEqual([suma(t), suma(l), suma(e)], [1200, 400, 800], k);
  }
  for (const x of t.serie) assert.equal(x.renovacion + x.activacion + x.otros + x.equipos, x.ingresos);
  assert.equal(t.distribucion.seleccion.tiposCliente.find(x => x.nombre === 'Revendedor').ingresos, 200); // de la ficha
});

test('pagos: un equipo no es un plan ni una renovación', () => {
  const t = con('todas'), d = t.distribucion.seleccion;
  assert.deepEqual(d.planes.map(p => [p.nombre, p.ingresos, p.pct]), [['Mensual', 400, 100]]);
  assert.deepEqual(d.equipos.map(p => [p.nombre, p.ingresos]), [['Fire TV Stick', 600], ['Sin clasificar', 200]]);
  assert.deepEqual(t.opciones.planes, ['Mensual']);
  assert.equal(t.seleccion.clientes, 3);
  assert.equal(t.seleccion.recurrentes, 0); // pagó y compró un equipo: no renovó
  assert.equal(t.seleccion.unidades, 3);
  assert.equal(con('equipos').opciones.planes.length, 0);
  assert.equal(con('todas', { planes: 'Mensual' }).seleccion.ingresos, 400);
  assert.equal(con('todas', { tipos: 'equipos' }).seleccion.ingresos, 800);
});

test('clientes, calendario, árbol e ingreso por cliente separan las dos líneas', () => {
  const c = calcularServicioClientes({ ventas, equipos: [...equipos, equ('2026-10-09', 0)] }, { hoy: '2026-11-10' });
  assert.deepEqual([c[1].recaudo12m, c[1].equipos12m, c[1].compras, c[1].unidades], [100, 600, 1, 2]);
  assert.deepEqual([c[3].recaudo12m, c[3].totalEquipos, c[3].ultimoPago], [0, 200, null]);

  const d = armarMes('2026-10', '2026-11-10', { pagos: ventas, equipos }).dias;
  assert.equal(d.reduce((s, x) => s + x.ingresos, 0), 1000);
  assert.deepEqual(d[2].pagos.map(p => [p.linea, p.equipo, p.monto]), [['equipos', 'Fire TV Stick', 600]]);

  const mes = (l) => l.map(x => ({ ...x, anio: '2026', mes: MES[Number(x.fecha.slice(5, 7)) - 1] }));
  const filas = prepararFilas({ ventas: mes(ventas), equipos: mes(equipos), fichas: [] }), hoy = { mes: '2026-10', dia: 31 };
  const arbol = (linea) => descomponer(filas, { periodo: 'tres', linea }, hoy).niveles[0];
  assert.deepEqual(['todas', 'licencias', 'equipos', undefined].map(l => arbol(l).ahora), [1200, 400, 800, 1200]);
  assert.equal(arbol('equipos').valor, 'Equipos');
  assert.equal(leerOpciones({ linea: 'otra' }), null);

  const r = calcularIngresosCliente([...ventas, ...equipos]);
  assert.deepEqual([r.totalIngresos, r.numClientes, r.clientes[0].customerId, r.clientes[0].totalIngresos], [1200, 3, '1', 700]);
});

test('de la base: una venta de equipo en $0 no cuenta', async () => {
  assert.deepEqual([(await analisisPagos({})).seleccion.ingresos, (await analisisPagos({ filtros: { linea: 'equipos' } })).seleccion.ventas], [240000, 1]);
  assert.equal((await ingresosPorCliente('licencias')).totalIngresos, 40000);
  assert.equal((await ingresosPorCliente('cualquiera')).linea, 'todas');
});

test('Chiki: qué línea pide cada pregunta', () => {
  for (const [t, l] of [['ventas por día', 'todas'], ['ventas de equipos por día', 'equipos'], ['ventas de licencias por día', 'licencias'], ['licencias y equipos por día', 'todas'], ['ventas del plan anual por día', 'licencias'], ['cuánto entró por Fire TV', 'equipos']]) assert.equal(lineaDe(t), l, t);
});

test('Chiki responde las dos líneas o la que se le pide, y lo dice', async () => {
  const casos = [
    ['ventas por día', /\$240\.000 por licencias y equipos.*De equipos fueron \$200\.000/], ['ventas de equipos por día', /\$200\.000 por equipos/], ['ventas de licencias por día', /\$40\.000 por licencias,/],
    ['¿cuánto entra de Honduras?', /\$215\.000 por licencias y equipos/], ['¿por qué medio me pagan más?', /por Bancolombia: \$200\.000/], ['¿por qué medio me pagan más las licencias?', /de licencias entró por Nequi: \$40\.000/],
  ];
  for (const [q, re] of casos) assert.match((await pedir(q)).texto, re, q);
});
