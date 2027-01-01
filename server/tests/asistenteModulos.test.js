// Inventario, recargas y márgenes: Chiki da las cifras de cada página, y lo que
// aún no consulta lo dice en vez de contestar otra cosa.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-modulos';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-modulos-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { InventarioEquipo, VentaEquipo, CostoPantalla, Venta, Planificador, CuentaPadre } = require('../models');
const { responder } = require('../bot');
const { rendimientoPlanes } = require('../services/rendimientoPlanes');
const { indicadoresOperacion } = require('../services/dashboardOperacion');
const { daysFromNow } = require('../utils/dateUtils');

const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
// Día 10 del mes que fue hace `atras` meses
const fecha = (atras) => { const h = new Date(), d = new Date(h.getFullYear(), h.getMonth() - atras, 10); return d.toLocaleDateString('en-CA'); };
const deFecha = (f) => ({ fecha: f, anio: f.slice(0, 4), mes: MES[Number(f.slice(5, 7)) - 1] });
const pedir = (t) => responder(t, { id: 1, email: 'a@test.com' });

before(async () => {
  await sequelize.sync();
  await CuentaPadre.create({ cuentaId: 'M1', nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: daysFromNow(60) });
  const eq = (idInventario, descripcion, proveedor, costo, precio, estado, d, extra) => ({ idInventario, descripcion, proveedor, costoUniCOP: costo, costoTotalCOP: costo * (extra?.cantidad || 1), precioSugerido: precio, ganancia: (precio - costo) * (extra?.cantidad || 1), cantidad: 1, estado, fechaCompra: daysFromNow(-d), ...extra });
  await InventarioEquipo.bulkCreate([
    eq('in1', 'Fire TV Stick HD', 'Amazon', 100000, 150000, 'En Bodega', 40, { cantidad: 2 }), // sin serie
    eq('in2', 'Fire TV Stick HD', 'Amazon', 100000, 150000, 'En Bodega', 20, { serie: 'S2' }), // tiene venta
    eq('in3', 'TV Box Onn 4K', 'Walmart', 80000, 160000, 'En Bodega', 10, { serie: 'S3' }),
    eq('in4', 'TV Box Onn 4K', 'Walmart', 80000, 160000, 'Averiado', 10, { serie: 'S4' })]);
  await VentaEquipo.create({ idVM: 'E1', customerId: '1', tipoFire: 'Fire TV Stick HD', serial: 'S2', ...deFecha(fecha(1)), precioVenta: 150000, costo: 100000, itemQuantity: 1 });
  await CostoPantalla.bulkCreate([[1, 100000, 4000, 'Nequi', 100], [2, 300000, 4200, 'Tarjeta', 215]].map(([m, c, trm, medioPago, creditos]) => ({ accion: 'Recarga', creditos, ...deFecha(fecha(m)), costoCOP: c, impuesto4x100COP: 400, costoUSD: 50, trm, itemQuantity: 1, costoPantallaCOP: 5000, medioPago })));
  await Venta.bulkCreate([[1, 'Plan Mensual', 20000], [2, 'Plan Mensual', 20000], [1, 'Plan Anual', 1200000]].map(([m, tipoPlan, precioVenta], i) => ({ idVM: `V${i}`, customerId: '1', ...deFecha(fecha(m)), precioVenta, tipoPlan, tipoPago: 'Renovacion', pantallas: 1, idPantalla: 'M1-1' })));
  await Planificador.bulkCreate([{ idPantalla: 'M1-1', cuentaId: 'M1', customerId: '1', nombre: 'Ana', apellido: 'Rojas', nickname: 'ana', pantallas: 1, duracionReal: daysFromNow(20) }, { idPantalla: 'M1-2', cuentaId: 'M1', nickname: 'Libre', pantallas: 1 }]);
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('inventario: cuenta lo que hay en bodega aunque no tenga serie, igual que la página', async () => {
  const r = await pedir('¿qué equipos hay disponibles?');
  assert.match(r.texto, /Hay 3 equipos en bodega, de 5 registrados. 1 está en otro estado/);
  assert.deepEqual((await indicadoresOperacion()).equipos, { total: 5, disponibles: 3, vendidos: 1 });
  assert.match((await pedir('¿cuántos fire tv quedan en bodega?')).texto, /2 equipos de Fire TV Stick HD en bodega/);
});

test('inventario: capital, costo, proveedor, tiempo y utilidad', async () => {
  assert.match((await pedir('¿cuánto capital tengo en bodega?')).texto, /\$280\.000 en 3 equipos.*\$460\.000/);
  assert.match((await pedir('¿cuánto me costó el fire tv stick?')).texto, /Fire TV Stick HD te ha costado en promedio \$100\.000.*\$150\.000/);
  assert.match((await pedir('¿a qué proveedor le compré?')).texto, /Amazon: \$300\.000/);
  assert.match((await pedir('¿cuánto lleva guardado cada equipo?')).texto, /30 días en promedio. El más antiguo lleva 40 días/);
  assert.match((await pedir('¿qué referencia deja más utilidad?')).texto, /TV Box Onn 4K, con 100%.*\$80\.000 por equipo.*\$180\.000/);
  assert.match((await pedir('¿cuánto he invertido en equipos?')).texto, /5 equipos por \$460\.000/);
});

test('recargas: última, gasto, dólar y medio, no pagos de clientes', async () => {
  assert.match((await pedir('¿cuál fue la última recarga?')).texto, new RegExp(`el ${fecha(1)}: \\$100\\.400 \\(US\\$50\\).*Nequi`));
  assert.match((await pedir('¿a cuánto pagué el dólar en los últimos 3 meses?')).texto, /a \$4\.100 en promedio.*a \$4\.000/);
  assert.match((await pedir('¿con qué medio pagué las recargas en los últimos 3 meses?')).texto, /Tarjeta: \$300\.400/);
  assert.match((await pedir('¿cuánto gasté en recargas en los últimos 3 meses?')).texto, /\$400\.800 en 2 recargas/);
  assert.notEqual((await pedir('¿cuántos créditos necesito?')).intencion, 'recargas_hechas');
});

test('recargas: créditos comprados, sin confundirlos con los que hacen falta', async () => {
  const r = await pedir('¿cuántos créditos recargué en los últimos 3 meses?');
  assert.match(r.texto, /recargaste 315 créditos en 2 recargas: alcanzan para 52 cuentas/);
  assert.match(r.texto, /no el saldo/);
  assert.equal((await pedir('¿cuántos créditos recargué cada año?')).intencion, 'recargas_hechas');
  for (const q of ['¿cuántos créditos me faltan para recargar todo?', '¿cuántos créditos debo comprar?']) assert.notEqual((await pedir(q)).intencion, 'recargas_hechas');
});

test('márgenes: por plan como en Planes, del negocio y por pantalla', async () => {
  const anual = (await rendimientoPlanes()).planes.find(p => p.plan === 'Plan Anual');
  assert.equal(anual.margenPctEstimado, 95);
  const r = await pedir('¿qué plan deja mejor margen?');
  assert.match(r.texto, /es Anual: de cada \$100 te quedan \$95/);
  assert.match((await pedir('¿cuál es el plan menos rentable?')).texto, /más bajo es Mensual/);
  // 1.240.000 + 150.000 de ingresos; 400.800 + 100.000 de costos
  assert.match((await pedir('¿qué margen tengo?')).texto, /64%: entraron \$1\.390\.000 y quedaron \$889\.200/);
  assert.match((await pedir('¿licencias o equipos, qué deja más?')).texto, /más las licencias: \$839\.200, contra \$50\.000/);
  assert.match((await pedir('¿cuánto deja cada pantalla al mes?')).texto, /deja \$69\.933 al mes/);
});

test('lo que aún no consulta lo dice, sin dar otro dato', async () => {
  const r = await pedir('¿a cómo está el dólar hoy?');
  assert.equal(r.intencion, 'por_aprender');
  assert.match(r.texto, /Todavía no consulto/);
  assert.equal(r.filas, undefined);
  for (const q of ['¿a quién tengo que llamar?', '¿a quién le ofrezco volver?', '¿cuántos equipos vendí este año?', 'el fire tv no prende']) assert.notEqual((await pedir(q)).intencion, 'por_aprender', q);
});
