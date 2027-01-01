// Chiki estudia la aplicación: conoce cada página del menú y contesta cada
// sección con las cifras de esa página, o dice dónde está. Si se agrega una
// página o una sección, estas pruebas la incluyen solas.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-estudio';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-estudio-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { Planificador, CuentaPadre, TablaCliente, Venta, VentaEquipo, Baja, CostoPantalla } = require('../models');
const { responder } = require('../bot');
const { paginas, PARA_QUE, pideMapa } = require('../bot/mapa');
const { PORTITULO } = require('../bot/consultasPaginas');
const { analisisPagos } = require('../services/analisisPagos');
const { analisisRetencion } = require('../services/retencion');
const { daysFromNow } = require('../utils/dateUtils');

const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const hace = (k, d = 10) => { const h = new Date(); return new Date(h.getFullYear(), h.getMonth() - k, d).toLocaleDateString('en-CA'); };
const per = (f) => ({ anio: f.slice(0, 4), mes: MES[Number(f.slice(5, 7)) - 1] });
const pedir = (t, ruta) => responder(t, { id: 1, email: 'admin@test.com' }, undefined, { ruta });
const cop = (v) => `$${v.toLocaleString('es-CO')}`;

before(async () => {
  await sequelize.sync({ force: true });
  const N = [['Ana', 'Rojas'], ['Bruno', 'Diaz'], ['Celia', 'Paz'], ['Dario', 'Cano'], ['Elsa', 'Vega'], ['Fabio', 'Luna']];
  await CuentaPadre.create({ cuentaId: 'M001', nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: daysFromNow(40), credito: 14 });
  await TablaCliente.bulkCreate(N.map(([nombre, apellido], i) => ({ customerId: String(i + 1), nombre, apellido, movil: '300', ciudad: 'Cali', pais: 'Colombia', tipoCliente: 'Individual' })));
  await Planificador.bulkCreate(N.slice(0, 5).map(([nombre, apellido], i) => ({ idPantalla: `M001-${i + 1}`, cuentaId: 'M001', customerId: String(i + 1), nombre, apellido, nickname: `nk${i}`, pantallas: 1, duracionPlan: 1, duracionReal: daysFromNow([-4, 3, 20, 20, 20][i]) })));
  // 30 meses de historia: alcanza para comparar 12 contra 12
  let k = 0;
  const ventas = [];
  for (let m = 30; m >= 1; m--) N.forEach(([nombre, apellido], i) => {
    if (m > 30 - i * 2 || (i === 5 && m < 3)) return;
    const fecha = hace(m), anual = i === 0;
    ventas.push({ idVM: `V${++k}`, customerId: String(i + 1), nombre, apellido, nickname: `nk${i}`, fecha, ...per(fecha), tipoPago: m === 30 - i * 2 ? 'Activacion Pantalla' : 'Renovacion', tipoPlan: anual ? 'Plan Semestral' : 'Plan Mensual', precioVenta: (anual ? 90000 : 20000) + (m < 13 ? 5000 : 0), medioPago: 'Nequi' });
  });
  await Venta.bulkCreate(ventas);
  const f = hace(2, 20);
  await Baja.create({ idBaja: 'BAJA1', customerId: '6', nombre: 'Fabio', apellido: 'Luna', nickname: 'nk5', fechaBaja: f, ...per(f), pantallas: 1, tipoPlan: 'Plan Mensual', motivo: 'Precio alto', devolucion: 'NO', cortesia: 'NO' });
  await CostoPantalla.bulkCreate(Array.from({ length: 30 }, (_, m) => { const fecha = hace(m + 1, 5); return { idCosto: `C${m}`, fecha, ...per(fecha), itemQuantity: 1, creditos: 100, costoCOP: m < 12 ? 70000 : 60000, impuesto4x100COP: 240, costoPantallaCOP: m < 12 ? 5000 : 4000, costoUSD: 15, trm: 4000 }; }));
  await VentaEquipo.bulkCreate([['Fire TV Stick', 1], ['Fire TV Stick', 2], ['ONN 4K', 3]].map(([tipoFire, m], i) => { const fecha = hace(m, 8); return { idVM: `E${i}`, fecha, ...per(fecha), customerId: String(i + 1), nombre: N[i][0], apellido: N[i][1], tipoFire, itemQuantity: 1, precioVenta: 200000, costo: i === 2 ? 60000 : 150000 }; }));
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('conoce todas las páginas del menú y para qué sirve cada una', () => {
  const l = paginas();
  assert.ok(l.length >= 23, `solo leyó ${l.length}`);
  assert.deepEqual(l.filter(p => !p.paraQue).map(p => p.nombre), [], 'escribe su descripción en PARA_QUE (bot/mapa.js)');
  assert.deepEqual(Object.keys(PARA_QUE).filter(r => !l.some(p => p.ruta === r)), [], 'sobra en PARA_QUE');
  assert.ok(l.find(p => p.ruta === '/admin/analisis-financiero').secciones.includes('Regla del 40'), 'lee también los componentes de la página');
  assert.ok(l.every(p => [...p.secciones, ...p.campos].every(s => !/[${}<>]/.test(s))), 'solo textos fijos');
});

test('cada sección de cada página se contesta o se ubica', async () => {
  const titulos = new Set(paginas().flatMap(p => p.secciones).filter(s => s.includes(' ')));
  assert.ok(titulos.size > 100);
  const mal = [];
  for (const t of titulos) {
    const r = await pedir(t);
    if (!r.intencion || /^No encontré un cliente/.test(r.texto)) mal.push(`${t} => ${r.texto.slice(0, 60)}`);
  }
  assert.deepEqual(mal, [], 'agrégala en consultasPaginas.js (null si solo se ve en la página)');
});

test('ningún título enseñado se quedó viejo', () => {
  const hay = new Set(paginas().flatMap(p => p.secciones).map(s => require('../bot/mapa').limpio(s)));
  const viejos = [...PORTITULO.keys()].filter(t => !hay.has(t));
  assert.ok(viejos.length <= 6, `ya no están en las páginas: ${viejos.join(' | ')}`);
});

test('las cifras son las de la página', async () => {
  const d = (await analisisPagos({})).distribucion.ultimos12, r = await analisisRetencion({});
  assert.ok((await pedir('¿Qué planes traen el ingreso?')).texto.includes(cop(d.planes[0].ingresos)));
  assert.equal((await pedir('ingresos por plan')).filas.length, d.planes.length);
  assert.match((await pedir('¿Con qué plan entran?')).texto, /Plan Mensual/);
  assert.match((await pedir('¿En qué mes se van?')).texto, r.momentoCritico ? new RegExp(`mes ${r.momentoCritico.mes} `) : /Aún no hay salidas suficientes/);
  assert.match((await pedir('¿Cómo está su servicio?')).texto, /De 6 clientes registrados, 5 tienen servicio: 3 activos, 1 por vencer y 1 vencido/);
  assert.match((await pedir('¿Qué marca se vende más?')).texto, /Fire TV: 2 de 3/);
  assert.match((await pedir('Utilidad por dispositivo')).texto, /ONN 4K: \$140\.000/);
  assert.match((await pedir('cuántos equipos vendí cada mes')).texto, /3 equipos por \$600\.000/);
  assert.match((await pedir('bajas por plan')).texto, /1 bajas?.*Plan Mensual/);
  const regla = await pedir('Regla del 40'), puente = await pedir('¿Qué movió la ganancia?');
  assert.match(regla.texto, /regla del 40 da -?\d/);
  assert.match(puente.texto, /La ganancia de 12 meses (subió|bajó) \$/);
});

test('para qué sirve, dónde se ve y la página abierta', async () => {
  assert.match((await pedir('¿para qué sirve el planificador?')).texto, /^Planificador tiene todas las pantallas/);
  assert.match((await pedir('explícame esta página', '/admin/bajas')).texto, /^Bajas guarda quién dejó/);
  assert.equal(pideMapa('explicame esta pagina', '/otra/cosa'), null);
  assert.deepEqual((await pedir('¿dónde veo quién vio las claves?')).enlaces.map(e => e.a), ['/admin/cuentas-padre']);
  assert.match((await pedir('¿dónde veo la TRM?')).texto, /Costo Pantalla/);
  assert.match((await pedir('¿qué módulos tiene la página?')).texto, /Conozco las \d+ páginas/);
  assert.match((await pedir('¿qué es el MRR?')).texto, /ingreso recurrente/);
});

test('no se mete en otras preguntas', async () => {
  for (const [t, i] of [['¿dónde vive Ana Rojas?', 'cliente'], ['¿cómo pongo la meta?', 'como_se_hace'], ['¿cuánto vendí este mes?', 'finanzas'], ['¿quién me debe?', 'deudas'], ['¿qué cuentas padre vencen?', 'cuentas_padre']]) assert.equal((await pedir(t)).intencion, i, t);
  assert.equal((await pedir('ingresos por plan en noviembre')).intencion, 'planes_vendidos');
});

test('por qué se van y por qué cambió: los mismos números de las páginas', async () => {
  const { factoresBaja } = require('../services/factoresBaja'), { arbolIngresos } = require('../services/arbolIngresos');
  const d = await factoresBaja(), a = await arbolIngresos({ periodo: 'doce', contra: 'anterior', camino: [] });
  const decir = async (t) => (await responder(t, { id: 1, email: 'a@test.com' })).texto;
  assert.match(await decir('¿Quiénes se van más?'), new RegExp(d.factores.length ? `${d.seFueron} de ${d.clientes} clientes` : 'Aún no hay'));
  assert.match(await decir('¿qué clientes se van más?'), /12 meses se fueron|Aún no hay/);
  assert.match(await decir('embudo de renovaciones'), new RegExp(d.embudo.activaron ? `Activaron ${d.embudo.activaron} ` : 'Aún no hay'));
  assert.match(await decir('¿Por qué cambió el ingreso?'), a.niveles[0].antes ? /ingreso de 12 meses/ : /24 meses/);
});
