// Historial, contactos, ofertas, accesos a claves, y el detalle de bajas, fallas
// y pagos: Chiki responde con lo registrado y las cifras de cada página.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-registro';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-registro-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { Planificador, PlanificadorCambio, CuentaPadre, TablaCliente, Recordatorio, OfertaRegreso, AccesoCredencial, Baja, Venta, FallaCuenta } = require('../models');
const { responder } = require('../bot');
const { analisisBajas } = require('../services/analisisBajas');
const { analisisPagos } = require('../services/analisisPagos');
const { daysFromNow, todayStr } = require('../utils/dateUtils');

const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const enMes = (atras, dia = 10) => { const h = new Date(); return new Date(h.getFullYear(), h.getMonth() - atras, dia).toLocaleDateString('en-CA'); };
const pedir = (t, c) => responder(t, { id: 1, email: 'a@test.com' }, c);
const titulos = (r) => r.filas.map(f => f.titulo);
const pesos = (n) => `$${Math.round(n).toLocaleString('es-CO')}`;
const incluye = (texto, parte) => assert.ok(texto.includes(parte), `"${parte}" no está en: ${texto}`);

before(async () => {
  await sequelize.sync();
  await CuentaPadre.create({ cuentaId: 'M1', nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: daysFromNow(60) });
  await TablaCliente.bulkCreate([['1', 'Ana', 'Rojas'], ['2', 'Luis', 'Mora'], ['8', 'Rita', 'Paz'], ['9', 'Saul', 'Vega']].map(([customerId, nombre, apellido]) => ({ customerId, nombre, apellido })));
  await Planificador.bulkCreate([['M1-1', '1', 'Ana', 'Rojas'], ['M1-2', '2', 'Luis', 'Mora']].map(([idPantalla, customerId, nombre, apellido]) => ({ idPantalla, cuentaId: 'M1', customerId, nombre, apellido, nickname: `n${customerId}`, pantallas: 1, duracionReal: daysFromNow(20), password: 'secreta' })));
  const foto = (id, n, a, extra) => JSON.stringify({ idPantalla: `M1-${id}`, customerId: id, nombre: n, apellido: a, ...extra });
  await PlanificadorCambio.create({ accion: 'editar', idPantalla: 'M1-1', campos: '["debe"]', antes: foto('1', 'Ana', 'Rojas', { debe: false }), despues: foto('1', 'Ana', 'Rojas', { debe: true }), usuarioEmail: 'maria@x.com' });
  await PlanificadorCambio.create({ accion: 'renovar', idPantalla: 'M1-2', campos: '["duracionReal"]', antes: foto('2', 'Luis', 'Mora', { duracionReal: '2026-01-01' }), despues: foto('2', 'Luis', 'Mora', { duracionReal: '2026-02-01' }), usuarioEmail: 'pedro@x.com' });
  await Recordatorio.create({ idPantalla: 'M1-1', customerId: '1', nickname: 'n1', tipo: 'cobro', canal: 'whatsapp', usuarioEmail: 'maria@x.com' });
  await Recordatorio.create({ idPantalla: 'M1-2', customerId: '2', nickname: 'n2', tipo: 'comprobante', canal: 'manual', usuarioEmail: 'maria@x.com' });
  await AccesoCredencial.create({ usuarioEmail: 'maria@x.com', motivo: 'ver', cantidad: 1, idPantallas: '["M1-1"]' });
  await Baja.bulkCreate([['B1', '8', 'Rita', 'Paz', 40, 'Precio alto', 'Plan Mensual'], ['B2', '9', 'Saul', 'Vega', 30, 'Falla del servicio', 'Plan Mensual']].map(([idBaja, customerId, nombre, apellido, d, motivo, tipoPlan]) => ({ idBaja, customerId, nombre, apellido, fechaBaja: daysFromNow(-d), motivo, tipoPlan })));
  await OfertaRegreso.bulkCreate([{ idBaja: 'B1', fecha: daysFromNow(-5), descuento: 10, medio: 'whatsapp', respuesta: 'interesado' }, { idBaja: 'B2', fecha: daysFromNow(-4), medio: 'whatsapp' }]);
  const v = (i, customerId, fecha, tipoPago, tipoPlan, precioVenta, medioPago) => ({ idVM: `V${i}`, customerId, fecha, anio: fecha.slice(0, 4), mes: MES[Number(fecha.slice(5, 7)) - 1], tipoPago, tipoPlan, precioVenta, medioPago });
  await Venta.bulkCreate([v(1, '8', daysFromNow(-100), 'Activacion Pantalla', 'Plan Mensual', 20000, 'Nequi'), v(2, '9', daysFromNow(-90), 'Activacion Pantalla', 'Plan Mensual', 30000, 'Nequi'),
    v(3, '1', enMes(1, 3), 'Renovacion', 'Plan Anual', 170000, 'PayPal'), v(4, '1', enMes(2, 3), 'Renovacion', 'Plan Mensual', 20000, 'Nequi')]);
  const f = (tipo, causa, d, r) => ({ cuentaId: 'M1', tipo, causa, fecha: daysFromNow(-d), solucionada: r == null ? null : daysFromNow(-r) });
  await FallaCuenta.bulkCreate([f('Se congela', 'Memoria llena', 20, 18), f('Se congela', 'Memoria llena', 12, 12), f('Sin señal', null, 3, null)]);
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('historial: quién cambió qué, en general, de una pantalla o de un cliente', async () => {
  assert.match((await pedir('¿qué cambios se hicieron hoy en el planificador?')).texto, /2 cambios del Planificador hoy. Lo último: pedro renovó la pantalla M1-2 hoy a las .*Fin real pasó de 2026-01-01 a 2026-02-01/);
  assert.match((await pedir('¿quién cambió la pantalla M1-1?')).texto, /maria editó la pantalla M1-1.*Debe pasó de no a sí/);
  assert.match((await pedir('¿qué cambios tuvo Ana Rojas?')).texto, /1 cambio de Ana Rojas/);
  assert.match((await pedir('¿qué cambios se hicieron ayer?')).texto, /No hay cambios/);
});

test('contactos: a quién, por qué medio y cuándo', async () => {
  const r = await pedir('¿a quién contacté hoy?');
  assert.match(r.texto, /2 clientes/);
  assert.deepEqual(titulos(await pedir('¿a quiénes les mandamos recordatorio esta semana?')), ['Ana Rojas']);
  assert.match((await pedir('¿cuándo contactamos a Ana Rojas?')).texto, /último contacto con Ana Rojas fue hoy.*cobro por WhatsApp/);
  // Lo que falta por hacer sigue siendo otra pregunta
  for (const q of ['¿a quién tengo que llamar?', '¿a quién contacto hoy?']) assert.notEqual((await pedir(q)).intencion, 'contactos', q);
});

test('quién vio claves, sin mostrar ninguna', async () => {
  const r = await pedir('¿quién vio las claves?');
  assert.match(r.texto, /solo maria vio claves/);
  assert.doesNotMatch(JSON.stringify(r), /secret/);
  assert.equal((await pedir('dame la clave de la cuenta M1')).intencion, 'accesos');
});

test('ofertas de regreso: a quién y qué respondió', async () => {
  const r = await pedir('¿a quién le ofrecí volver?');
  assert.match(r.texto, /2 clientes: 0 volvieron, a 1 le interesó, 0 dijeron que no y 1 no ha respondido/);
  assert.deepEqual(titulos(await pedir('¿quién respondió la oferta de regreso?')), ['Rita Paz']);
  assert.deepEqual(titulos(await pedir('¿quién no ha respondido la oferta?')), ['Saul Vega']);
  assert.equal((await pedir('¿a quién le ofrezco volver?')).intencion, 'regreso');
});

test('bajas: plata, duración y plan, como en Análisis de Bajas', async () => {
  await pedir('¿cuántas bajas hubo?'); // las dos consultas guardan datos distintos en caché
  const { resumen } = (await analisisBajas()).porPeriodo.ultimos12;
  incluye((await pedir('¿cuánta plata perdí por las bajas?')).texto, `2 bajas, que sumaban ${pesos(resumen.ingresoPerdido)} al mes`);
  incluye((await pedir('¿cuánto tiempo duran antes de irse?')).texto, `promedio ${String(resumen.vidaPromedio).replace('.', ',')} meses`);
  assert.match((await pedir('¿qué plan se va más?')).texto, /más bajas es Mensual: 2 de 2/);
});

test('fallas: causa más común y cuánto tardan', async () => {
  assert.match((await pedir('¿cuál es la causa más común de las fallas?')).texto, /"Memoria llena", con 2 casos. 1 de 3 fallas no tienen causa/);
  assert.match((await pedir('¿cuánto nos demoramos en arreglar una falla?')).texto, /en promedio 1 día.*2 fallas solucionadas; 1 sigue abierta/);
});

test('pagos: promedio, dólares, días y renovaciones, como en Análisis de Pagos', async () => {
  const a = await analisisPagos({}), d = a.distribucion.ultimos12;
  incluye((await pedir('¿cuál es el ticket promedio?')).texto, `en promedio de ${pesos(a.resumen.doceMeses.ticket)}`);
  incluye((await pedir('¿cuánto entró en dólares?')).texto, `${pesos(d.usd.ingresos)} por medios en dólares, el ${String(d.usd.pct).replace('.', ',')}%`);
  assert.match((await pedir('¿qué días del mes pagan más?')).texto, /del 1 al 5 de cada mes/);
  assert.match((await pedir('¿renovaciones o clientes nuevos, qué entra más?')).texto, /las renovaciones: \$190\.000/);
  assert.match((await pedir('¿cuál es el pago promedio del plan anual?')).texto, /plan Anual fue en promedio de \$170\.000/);
});

test('copias de seguridad: dice si no hay', async () => {
  const r = await pedir('¿cuándo fue la última copia de seguridad?');
  assert.equal(r.intencion, 'copias');
  assert.match(r.texto, /No hay copias|última copia/);
  assert.ok(todayStr());
});
