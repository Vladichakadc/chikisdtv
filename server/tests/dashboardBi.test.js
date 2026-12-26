// /dashboard-bi: las cortesías no bajan el ticket, las ventas sin cliente no
// forman un cliente falso y los cambios de cuenta no son cancelaciones.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-bi-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'pruebas';

const express = require('express');
const sequelize = require('../config/database');
const { Venta, VentaEquipo, CostoPantalla, Baja, Planificador } = require('../models');

let server, k, bi, fin, leer;
before(async () => {
  await sequelize.sync();
  const anio = String(new Date().getFullYear());
  const v = (i, customerId, precioVenta, tipoPago) => ({ idVM: `V${i}`, customerId, precioVenta, tipoPago, tipoPlan: 'Plan Mensual', anio, mes: 'Enero', fecha: `${anio}-01-05` });
  await Venta.bulkCreate([
    v(1, 'c1', 20000, 'Renovacion'), v(2, 'c2', 20000, 'Renovacion'), v(3, 'c3', 60000, 'Activacion Pantalla'),
    v(4, 'c1', 0, 'Cortesia'), v(5, null, 300000, 'Renovacion'),
    v(6, 'c4', 50000, 'Renovacion'), v(7, 'c5', 50000, 'Activacion Pantalla'),
  ]);
  // Año anterior: empieza en octubre, así que no sirve para medir crecimiento
  const ant = String(Number(anio) - 1);
  await Venta.create({ idVM: 'V9', customerId: 'c1', precioVenta: 0, tipoPago: 'Cortesia', tipoPlan: 'Plan Mensual', anio: ant, mes: 'Octubre', fecha: `${ant}-10-05` });
  await VentaEquipo.bulkCreate([{ idVM: 'E1', customerId: 'c2', anio, mes: 'Enero', fecha: `${anio}-01-06`, precioVenta: 500000, costo: 200000 }, { idVM: 'E2', customerId: 'c2', anio: ant, mes: 'Octubre', fecha: `${ant}-10-06`, precioVenta: 10000, costo: 5000 }]);
  await CostoPantalla.create({ idRecarga: 'R1', anio, mes: 'Enero', costoCOP: 99000, impuesto4x100COP: 1000, fecha: `${anio}-01-02` });
  const b = (i, motivo) => ({ idBaja: `B${i}`, customerId: `x${i}`, motivo, pantallas: 1, anio, mes: 'Enero' });
  await Baja.bulkCreate([b(1, 'Cambio de cuenta o de pantalla'), b(2, 'Precio o problemas económicos')]);
  await Planificador.create({ idPantalla: 'M1-1', cuentaId: 'M1', nickname: 'uno', customerId: 'c1', pantallas: 3 });
  const app = express();
  app.use(require('../routes/admin/dashboard'));
  await new Promise(r => { server = app.listen(0, r); });
  leer = async (r) => (await fetch(`http://localhost:${server.address().port}/dashboard-bi${r}`)).json();
  bi = await leer(''); fin = await leer('/finanzas');
  k = bi.kpis;
});
after(async () => { server.close(); await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('el ticket y las renovaciones se miden sobre pagos, sin cortesías', () => {
  assert.equal(k.numPagos, 6);
  assert.equal(k.ticketPromedio, 83333);
  assert.equal(k.tasaRenovacionPct, 66.7);
  assert.equal(k.ingresoRenovacionPct, 78);
});
test('las ventas sin cliente suman al ingreso, pero no son un cliente', () => {
  assert.equal(k.ingresosLicencias, 500000);
  assert.equal(k.numClientesCompradores, 5);
  assert.equal(k.concentracionTop20Pct, 74.6); // c2: 530.000 de 710.000, con sus equipos
});
test('un cambio de cuenta no cuenta como cancelación', () => {
  assert.equal(k.pantallasCanceladas, 1);
  assert.equal(k.churnPct, 25);
  assert.equal(bi.porAnio.at(-1).numBajas, 1);
});
test('Dashboard y Análisis Financiero muestran las mismas cifras', () => {
  assert.deepEqual([k.ingresosTotales, k.costosTotales, k.gananciaTotal, k.margenPctTotal],
    [fin.totales.ingresos, fin.totales.costos, fin.totales.ganancia, fin.totales.margen]);
  assert.equal(k.ingresosTotales, 1010000); // licencias + equipos
  assert.equal(k.costosTotales, 305000);    // recargas + 4x1000 + equipos
  const cifras = (l, clave) => l.map(x => [x[clave], x.ingresos, x.costos, x.ganancia, x.parcial]);
  assert.deepEqual(cifras(bi.porMes, 'mes'), cifras(fin.serie, 'mes'));
  assert.deepEqual(cifras(bi.porAnio, 'anio'), cifras(fin.anual, 'anio'));
  assert.equal(k.concentracionTop20Pct, fin.concentracion.curva.find(p => p.pctClientes === 20).pctIngresos);
  assert.equal(k.arpu, fin.concentracion.porCliente);
});
test('el año en curso crece contra los mismos meses cerrados del anterior', () => {
  const c = bi.porAnio.at(-1).comparacion, y = bi.comparativoYTD;
  if (!c) return assert.equal(y?.crecimientoIngresosPct ?? null, null); // enero: aún no hay meses cerrados
  assert.deepEqual([c.ingresos, c.ingresosAnterior, c.etiqueta, c.crecimientoIngresosPct], [y.ingresosActual, y.ingresosAnterior, y.etiqueta, y.crecimientoIngresosPct]);
  assert.deepEqual([c.costos, c.costosAnterior, c.crecimientoCostosPct], [y.costosActual, y.costosAnterior, y.crecimientoCostosPct]);
  assert.equal(bi.porAnio[0].comparacion, null); // antes del primer año no hay nada
});

test('un año incompleto no se usa para medir el crecimiento', () => {
  assert.deepEqual(bi.porAnio.map(a => a.completo), [false, false]);
  assert.ok(bi.porAnio.every(a => a.crecimientoIngresosPct === null));
  assert.equal(bi.porAnio.at(-1).parcial, true); // aunque el mes actual no tenga movimientos
});
test('los filtros por línea se reparten el total y coinciden con Análisis Financiero', async () => {
  const con = (f, ruta = '/resultados') => leer(`${ruta}?filtros=${encodeURIComponent(JSON.stringify(f))}`);
  const lic = await con({ lineas: ['Licencias TV'] }), equ = await con({ lineas: ['Equipos'] });
  for (const c of ['ingresosTotales', 'costosTotales', 'gananciaTotal']) assert.equal(lic.kpis[c] + equ.kpis[c], k[c], c);
  assert.equal(equ.kpis.numPagos, 0);
  assert.equal(equ.tipoPago.length, 0);
  assert.ok(equ.porMes.every(m => m.mrr === 0 && m.ingLicencias === 0));
  const anio = bi.porAnio.at(-1).anio, f = { lineas: ['Equipos'], anios: [anio], meses: ['1'] };
  const r = await con(f), a = await con(f, '/finanzas');
  assert.deepEqual([r.kpis.ingresosTotales, r.kpis.costosTotales, r.kpis.margenPctTotal], [a.totales.ingresos, a.totales.costos, a.totales.margen]);
  assert.deepEqual(r.porMes.map(m => m.mes), [`${anio}-01`]);
  assert.deepEqual(r.porAnio.map(x => x.anio), [anio]);
  assert.equal(new Set(r.historial.map(m => m.anio)).size, 2); // conserva el año anterior para comparar
  assert.equal((await fetch(`http://localhost:${server.address().port}/dashboard-bi/resultados?filtros=[1]`)).status, 400);
});
test('sin filtros, los resultados son los mismos del Dashboard', async () => {
  const r = await leer('/resultados');
  assert.deepEqual(r.porMes, bi.porMes);
  assert.deepEqual(r.porAnio, bi.porAnio);
  assert.deepEqual(r.comparativoYTD, bi.comparativoYTD);
});
