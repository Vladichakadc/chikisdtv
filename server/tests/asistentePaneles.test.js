// Lo que pide el tablero del negocio y Chiki aprendió: ventas por día, fallas por
// equipo y por lugar, quiénes se van según un dato, metas que no son de plata, por qué
// cambió el ingreso según lo que se elija, recuperados y ofertas.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-paneles';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-paneles-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { Planificador, CuentaPadre, TablaCliente, Venta, Baja, FallaCuenta, MetaMes } = require('../models');
const { responder } = require('../bot');
const { factoresBaja } = require('../services/factoresBaja');
const { analisisPagos } = require('../services/analisisPagos');
const { daysFromNow: D, todayStr } = require('../utils/dateUtils');

const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const per = (f) => ({ anio: f.slice(0, 4), mes: MES[Number(f.slice(5, 7)) - 1] });
const cop = (v) => `$${v.toLocaleString('es-CO')}`;
let id = 1;
const pedir = (t, ctx) => responder(t, { id: id++, email: 'admin@test.com' }, ctx);

// 12 clientes: los 6 primeros con Fire TV en Honduras, el resto con TV Box en Colombia
const N = Array.from({ length: 12 }, (_, i) => String(i + 1));
before(async () => {
  await sequelize.sync({ force: true });
  await CuentaPadre.create({ cuentaId: 'M001', nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: D(40), credito: 14 });
  await TablaCliente.bulkCreate(N.map((c, i) => ({ customerId: c, nombre: `Cliente${c}`, apellido: 'Prueba', pais: i < 6 ? (i % 2 ? 'honduras' : 'Honduras') : 'Colombia', tipoCliente: 'Individual' })));
  await Planificador.bulkCreate(N.slice(0, 11).map((c, i) => ({ idPantalla: `M001-${c}`, cuentaId: 'M001', customerId: c, nombre: `Cliente${c}`, apellido: 'Prueba', nickname: `nk${c}`, pantallas: 1, duracionPlan: 1, duracionReal: D(10 + i) })));
  const ventas = [];
  N.forEach((c, i) => { for (let k = 4; k >= 0; k--) { if (i === 11 && k < 3) continue; const fecha = D(-2 - k * 30); ventas.push({ idVM: `V${c}-${k}`, customerId: c, nombre: `Cliente${c}`, nickname: `nk${c}`, fecha, ...per(fecha), tipoPago: k === 4 ? 'Activacion Pantalla' : 'Renovacion', tipoPlan: 'Plan Mensual', tipoFire: i < 6 ? 'Fire TV Stick' : 'TV Box', precioVenta: 20000, medioPago: 'Nequi' }); } });
  await Venta.bulkCreate(ventas);
  const falla = (c, hace, mas) => ({ cuentaId: 'M001', fecha: D(-hace), tipo: 'Sin señal', customerId: c, cliente: `Cliente${c}`, idPantalla: `M001-${c}`, clientes: JSON.stringify([c]), pantallas: 1, ...mas });
  await FallaCuenta.bulkCreate([falla('7', 20, { causa: 'Servidor del proveedor caído', solucionada: D(-18) }), falla('8', 15, { causa: 'Versión de la aplicación con errores', solucionada: D(-15) }), falla('9', 3), falla('1', 4, { causa: 'Servidor del proveedor caído' })]);
  await Baja.create({ idBaja: 'BAJA1', customerId: '3', nombre: 'Cliente3', nickname: 'nk3', fechaBaja: D(-45), ...per(D(-45)), pantallas: 1, tipoPlan: 'Plan Mensual', motivo: 'Precio', devolucion: 'NO', cortesia: 'NO' });
  await MetaMes.create({ mes: todayStr().slice(0, 7), ingresos: 0, renovaciones: 40 });
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('ventas por día: mismos totales que Análisis de Pagos, y solo el período pedido', async () => {
  const d = (await analisisPagos({})).diario, total = d.dias.reduce((s, x) => s + x.ingresos, 0), r = await pedir('ventas por día');
  assert.equal(r.intencion, 'ventas_dia');
  assert.ok(r.texto.includes(`entraron ${cop(total)} por licencias`), r.texto);
  assert.match(r.texto, /Hubo 29 días sin pagos/);
  assert.match((await pedir('ventas por día de los últimos 90 días del plan anual')).texto, /No hay pagos de licencias del plan anual/i);
  assert.match((await pedir('ventas por día del año pasado')).texto, /son muchos para verlos uno por uno/);
  for (const t of ['pagos diarios', 'cuánto vendí cada día', 'muéstrame lo que entró día a día']) assert.equal((await pedir(t)).intencion, 'ventas_dia', t);
});

test('fallas por equipo: compara la parte de sus clientes, no los reportes', async () => {
  for (const t of ['¿Qué equipo falla más?', 'problemas por dispositivo', 'los fire tv fallan más que los tv box']) {
    const r = await pedir(t);
    assert.equal(r.intencion, 'fallas_equipo', t);
    assert.match(r.texto, /el equipo que más falla es TV Box: lo reportaron 3 de sus 5 clientes, el 60%/);
    assert.deepEqual(r.filas.map(f => f.titulo), ['TV Box', 'Fire TV']);
  }
});

test('dónde estuvo el problema: proveedor, aplicación o internet, y dice lo que falta', async () => {
  const r = await pedir('¿cuántas fallas son del servidor?');
  assert.match(r.texto, /^2 de 3 fallas con causa anotada fueron por proveedor o servidor/);
  assert.match(r.texto, /Otra no tiene causa/);
  assert.match((await pedir('problemas por aplicación')).texto, /^1 de 3 fallas con causa anotada fue por la aplicación/);
  assert.match((await pedir('¿cuántos problemas fueron por internet?')).texto, /ninguna fue por internet del cliente/);
  const c = await pedir('casos resueltos y pendientes');
  assert.match(c.texto, /se reportaron 4 fallas: 2 resueltas y 2 pendientes/);
  assert.equal(c.avance.parte, 0.5);
  // Lo que cuenta un cliente sigue siendo soporte
  assert.equal((await pedir('no me sirve la aplicación')).intencion, 'guia_falla');
});

test('quiénes se van, según un dato: las cifras de la página, sin hablar de causas', async () => {
  const d = await factoresBaja(), f = d.factores.find(x => x.clave === 'equipo'), r = await pedir('¿Se van más los que tienen Fire TV?');
  assert.equal(r.intencion, 'factor');
  assert.equal(r.filas.length, f.grupos.length);
  assert.ok(r.filas[0].detalle.includes(`se fueron ${f.grupos[0].seFueron} de ${f.grupos[0].clientes}`));
  assert.match(r.texto, /puede ser casualidad|no prueba que sea la causa/);
  for (const [t, clave] of [['la gente de honduras se va más', 'el país'], ['los que pagan tarde se van más', 'cómo pagan'], ['los referidos se quedan más', 'cómo llegaron'], ['influye el plan en las cancelaciones', 'el plan']]) {
    const x = await pedir(t); assert.equal(x.intencion, 'factor', t); assert.ok(x.texto.includes(clave), `${t}: ${x.texto}`);
  }
  const p = d.embudo.pasos[1], s = await pedir('¿cuántos renuevan por segunda vez?');
  assert.ok(s.texto.startsWith(`La segunda renovación la hicieron ${p.renovaron} de ${p.renovaron + p.noVolvieron} clientes`), s.texto);
});

test('metas de renovaciones y de recuperados, cada una con lo suyo', async () => {
  const r = await pedir('¿Cómo va la meta de renovaciones?');
  assert.equal(r.intencion, 'meta');
  assert.match(r.texto, /de 40 renovaciones/);
  assert.equal(r.avance.meta, '40');
  assert.match((await pedir('meta de clientes recuperados')).texto, /no tiene meta de clientes recuperados/);
  const como = await pedir('¿cómo pongo la meta de renovaciones?');
  assert.equal(como.intencion, 'como_se_hace');
  assert.match(como.texto, /meta del mes/);
});

test('por qué cambió el ingreso, mirado por lo que se pida; y el ingreso de un país', async () => {
  const r = await pedir('¿Por qué cambió el ingreso por país en los últimos 3 meses?');
  assert.equal(r.intencion, 'cambio_ingreso');
  assert.match(r.texto, /últimos 3 meses .* frente a los 3 meses anteriores.*Mirado por país/);
  const pagos = (await analisisPagos({})).distribucion.ultimos12.paises.find(p => p.nombre === 'Honduras'), h = await pedir('¿cuánto entra de Honduras?');
  assert.equal(h.intencion, 'ingresos_pais');
  assert.ok(h.texto.startsWith(`De Honduras entraron ${cop(pagos.ingresos)}`), h.texto);
  assert.match((await pedir('cuánto entra de Ecuador')).texto, /^No hay clientes con Ecuador/);
});

test('recuperados, recurrentes, ofertas y vendedor: dice lo que hay y lo que no se puede saber', async () => {
  const r = await pedir('clientes recuperados');
  assert.match(r.texto, /^1 cliente que se había ido volvió a pagar/);
  assert.equal(r.filas[0].titulo.startsWith('Cliente3'), true);
  assert.match((await pedir('clientes recurrentes')).texto, /^12 de 12 clientes que pagaron|^11 de 12/);
  assert.match((await pedir('¿Funcionan las ofertas de regreso?')).texto, /Aún no has registrado ofertas/);
  assert.match((await pedir('ventas por vendedor')).texto, /no guardan quién vendió/);
});

test('"¿y el mes pasado?" sigue el tema', async () => {
  const a = await pedir('ventas por día');
  const b = await responder('¿y el mes pasado?', { id: 999, email: 'admin@test.com' }, a.contexto);
  assert.equal(b.intencion, 'ventas_dia');
  assert.notEqual(a.texto, b.texto);
});

test('los 8 indicadores de la suscripción: los mismos de la página, también con su nombre en inglés', async () => {
  const d = await require('../services/indicadoresSuscripcion').indicadoresSuscripcion(), x = d.renovacion.doce, p = (v) => `${String(v).replace('.', ',')}%`;
  const k = await pedir('indicadores de suscripción');
  assert.equal(k.intencion, 'kpis');
  assert.equal(k.filas.length, 8);
  assert.ok(k.filas[2].detalle.startsWith(p(x.renovacion)));
  for (const [t, intencion] of [['renewal rate', 'tasa_renovacion'], ['¿qué porcentaje renueva?', 'tasa_renovacion'], ['recovery rate', 'tasa_recuperacion'], ['¿cuántos pagan después de vencer?', 'tasa_recuperacion'], ['ARPU', 'arpu'], ['customer lifetime value', 'valor_cliente'], ['churn rate', 'abandono'], ['revenue lost', 'bajas_detalle'], ['device distribution', 'equipos_clientes'], ['¿qué equipos usan mis clientes?', 'equipos_clientes'], ['mrr', 'recurrente'], ['¿qué es el renewal rate?', 'como_se_hace'], ['¿qué es el ARPU?', 'como_se_hace']]) assert.equal((await pedir(t)).intencion, intencion, t);
  assert.ok((await pedir('tasa de renovación')).texto.includes(`se renovó el ${p(x.renovacion)}: ${x.tiempo + x.tarde} de ${x.vencian}`));
  assert.match((await pedir('tasa de renovación del plan anual')).texto, /No hay planes del plan Anual/i);
  assert.match((await pedir('¿cuántos clientes usan Fire TV?')).texto, /^6 clientes usan Fire TV, el 54,5% de 11/);
  // Pedir que renueve sigue siendo algo que no hace
  assert.equal((await pedir('renueva a Cliente1')).intencion, 'limite');
});

test('calendario, cascada, árbol y cambios de plan: las cifras de su página', async () => {
  const { calendario } = require('../services/calendario'), { movimientoClientes } = require('../services/movimientoClientes'), { analisisRetencion } = require('../services/retencion'), { renovacion } = require('../services/indicadoresSuscripcion');
  const m = (await movimientoClientes()).meses.at(-1), r = await pedir('¿con cuántos clientes empecé el mes?');
  assert.equal(r.intencion, 'cascada');
  assert.ok(r.texto.includes(`con ${m.inicial} cliente`) && r.texto.includes(`hoy vas en ${m.final}`), r.texto);
  assert.equal(m.final, (await analisisRetencion({})).siguenHoy);
  // Vence el D(10)…D(20): siempre hay alguno en este mes o en el que viene
  const mes = D(12).slice(0, 7), dias = (await calendario(mes)).dias, c = await pedir(`calendario de vencimientos de ${MES[Number(mes.slice(5)) - 1]}`);
  assert.equal(c.intencion, 'calendario');
  const cuentan = mes === todayStr().slice(0, 7) ? dias.filter(d => d.fecha >= todayStr()) : dias;
  assert.ok(c.texto.includes(`vencen ${cuentan.reduce((s, d) => s + d.vencen.length, 0)} plan`), c.texto);
  const a = await pedir('¿de dónde salen las fallas por equipo y causa?');
  assert.equal(a.intencion, 'arbol_casos');
  assert.match(a.texto, /hubo 4 fallas\. El camino que más pesa: TV Box \(3\) → /);
  const k = (await renovacion()).cambios, p = await pedir('¿a qué plan se pasan?');
  assert.ok(p.texto.startsWith(`De ${k.total} planes`), p.texto);
  assert.match((await pedir('¿cuántos pasaron de mensual a anual?')).texto, /^Nadie pasó de Mensual a Anual/);
  for (const t of ['¿quién bajó de plan?', 'cambios de plan']) assert.equal((await pedir(t)).intencion, 'cambios_plan', t);
  for (const t of ['¿qué días vencen más planes?', 'días con más fallas']) assert.equal((await pedir(t)).intencion, 'calendario', t);
  assert.equal((await pedir('mapa de calor de fallas')).intencion, 'noc');
});
