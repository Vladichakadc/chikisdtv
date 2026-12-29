// Las cuentas de Chiki (semanas, metas, precios), seguir una lista y los datos
// de los gráficos.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-calculos';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-calculos-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { Planificador, CuentaPadre, TablaCliente, Venta } = require('../models');
const { responder } = require('../bot');
const { parDe, valorDicho } = require('../bot/consultasCalculo');
const { columnas, conBarras, sinGrafica } = require('../bot/graficos');
const { leerContexto } = require('../bot/contexto');
const { consultas } = require('../bot/consultas');
const { daysFromNow } = require('../utils/dateUtils');

const pedir = (t, contexto) => responder(t, { id: 1, email: 'admin@test.com' }, contexto);
const G = [['Ana', 'Rojas'], ['Bruno', 'Diaz'], ['Celia', 'Paz'], ['Dario', 'Cano']];
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const mesAtras = (k) => { const h = new Date(); return new Date(h.getFullYear(), h.getMonth() - k, 10).toLocaleDateString('en-CA'); };
let k = 0;
const pago = (i, fecha, precioVenta, x = {}) => ({ idVM: `V${++k}`, customerId: String(i), nombre: G[i - 1][0], apellido: G[i - 1][1], nickname: `nk${i}`, fecha, anio: fecha.slice(0, 4), mes: MESES[Number(fecha.slice(5, 7)) - 1], tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', precioVenta, medioPago: 'Nequi', ...x });

before(async () => {
  await sequelize.sync({ force: true });
  await CuentaPadre.create({ cuentaId: 'M001', nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: daysFromNow(90), credito: 14 });
  await TablaCliente.bulkCreate(G.map(([nombre, apellido], i) => ({ customerId: String(i + 1), nombre, apellido, movil: '300' })));
  const p = (i, d, x = {}) => ({ idPantalla: `M001-${i}`, cuentaId: 'M001', customerId: String(i), nombre: G[i - 1][0], apellido: G[i - 1][1], nickname: `nk${i}`, pantallas: 1, duracionPlan: 1, duracionReal: daysFromNow(d), ...x });
  await Planificador.bulkCreate([p(1, 2), p(2, 3, { debe: true, montoDebe: 15000, pantallas: 2 }), p(3, 5, { debe: true, montoDebe: 40000 }), p(4, 50, { debe: true, montoDebe: 9000 })]);
  // 12 meses cerrados: Ana 20.000, Bruno 30.000 cada mes. Celia pagó una vez
  await Venta.bulkCreate([...Array.from({ length: 12 }, (_, m) => [pago(1, mesAtras(m + 1), 20000), pago(2, mesAtras(m + 1), 30000)]).flat(), pago(3, mesAtras(14), 5000)]);
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('semanas: la que va en curso se compara hasta el mismo día', () => {
  const jueves = new Date(2026, 11, 17, 10), f = (t) => { const p = parDe(t, jueves); return [p.a.desde, p.a.hasta, p.b.desde, p.b.hasta]; };
  assert.deepEqual(f('esta semana contra la pasada'), ['2026-12-14', '2026-12-17', '2026-12-07', '2026-12-10']);
  assert.deepEqual(f('la semana pasada comparada con la anterior'), ['2026-12-07', '2026-12-13', '2026-11-30', '2026-12-06']);
  assert.deepEqual(f('compara la semana pasada'), ['2026-12-07', '2026-12-13', '2026-11-30', '2026-12-06']);
  assert.deepEqual(f('vendi mas que ayer'), ['2026-12-17', '2026-12-17', '2026-12-16', '2026-12-16']);
  assert.deepEqual(f('hoy contra el mismo dia de la semana pasada'), ['2026-12-17', '2026-12-17', '2026-12-10', '2026-12-10']);
  assert.deepEqual(f('esta quincena contra la anterior'), ['2026-12-16', '2026-12-17', '2026-12-01', '2026-12-02']);
  // El 31 no existe en la quincena anterior: no se pasa del 15
  assert.equal(parDe('esta quincena contra la anterior', new Date(2026, 11, 31)).b.hasta, '2026-12-15');
  assert.equal(parDe('esta quincena contra la anterior', new Date(2027, 0, 3)).b.desde, '2026-12-16');
});

test('valores escritos de varias formas', () => {
  for (const [t, v] of [['2 millones', 2e6], ['dos millones', 2e6], ['un millon y medio', 1.5e6], ['medio millon', 5e5], ['$1.500.000', 1.5e6], ['1,5 millones', 1.5e6], ['800 mil', 8e5], ['2000 pesos', 2000], ['en 3 dias', null], ['un cliente', null]]) assert.equal(valorDicho(t), v, t);
});

test('cada pregunta llega a su cuenta, y no a otra', async () => {
  for (const [t, i] of [['¿cuánto vendí la semana pasada comparado con la anterior?', 'comparar_fechas'], ['¿cuánto me falta para llegar a 2 millones este mes?', 'falta_para'], ['si subo el precio 2000 pesos, ¿cuánto gano?', 'precio'],
    ['muéstrame las ventas por mes', 'ventas_mes'], ['¿cuánto me falta para la meta?', 'metas'], ['compara este mes con el mes pasado', 'comparar'], ['recuérdame llamar a Ana mañana', 'por_aprender'], ['recuérdame cuánto debe Bruno', 'cliente'], ['exporta los vencidos a excel', 'por_aprender'],
    ['¿quiénes vencen mañana y cuánto suman?', 'por_cobrar']]) assert.equal((await pedir(t)).intencion, i, t);
});

test('cuánto falta y qué pasa con el precio, con las cifras a la vista', async () => {
  const f = await pedir('¿cuánto me falta para llegar a 1 millón?');
  assert.match(f.texto, /te faltan \$1\.000\.000/);
  assert.equal(f.avance.parte, 0);
  const p = await pedir('si subo el precio 5000 pesos, ¿cuánto gano?');
  assert.match(p.texto, /entrarían \$10\.000 más al mes/); // 2 pagos al mes
  assert.match(p.nota, /24 pagos.*12 meses cerrados.*no un pronóstico/);
  assert.match((await pedir('si subo el precio 10%, ¿cuánto gano?')).texto, /entrarían \$5\.000 más/);
  assert.match((await pedir('si bajo el precio 30 mil, ¿qué pasa?')).texto, /no quedaría nada/);
  assert.match((await pedir('si subo el precio del plan, ¿cuánto gano?')).texto, /Dime cuánto/);
});

test('el mes facturado y la fecha del pago: si no dan igual, lo dice', async () => {
  assert.doesNotMatch((await pedir('ventas por mes')).texto, /mes facturado/);
  const f = mesAtras(1), otro = mesAtras(2), v = await Venta.create(pago(4, f, 7000, { anio: otro.slice(0, 4), mes: MESES[Number(otro.slice(5, 7)) - 1] }));
  require('../utils/cacheDashboard').invalidarCache();
  assert.match((await pedir('ventas por mes')).texto, /Uso el mes facturado.*Por fecha de pago/);
  await v.destroy();
  require('../utils/cacheDashboard').invalidarCache();
});

test('sigue la lista anterior: filtra, ordena y encadena', async () => {
  const r = await pedir('¿quién vence en los próximos 10 días?'), quien = (x) => x.filas.map(f => f.titulo.split(' ')[0]);
  assert.deepEqual(quien(r), ['Ana', 'Bruno', 'Celia']);
  const deben = await pedir('de esos, ¿cuáles deben?', r.contexto);
  assert.deepEqual(quien(deben).sort(), ['Bruno', 'Celia']); // Dario debe, pero no estaba en la lista
  assert.match(deben.texto, /De los 3 clientes de esa lista, 2 cumplen: que deben\. Deben \$55\.000/);
  const orden = await pedir('ordénalos por valor', deben.contexto);
  assert.deepEqual(quien(orden), ['Bruno', 'Celia']);
  assert.match(orden.filas[0].detalle, /360\.000/);
  assert.deepEqual(quien(await pedir('y los de 2 pantallas', orden.contexto)), ['Bruno']);
  // Un paso que no entiende no daña lo que ya llevaba
  const nada = await pedir('ordénalos por color', deben.contexto);
  assert.match(nada.texto, /Los puedo ordenar/);
  assert.equal(nada.contexto.pasos.length, 1);
  // Sin lista antes, no inventa una
  assert.notEqual((await pedir('ordénalos por valor')).intencion, 'de_esos');
});

test('el contexto que llega del navegador se revisa', () => {
  const de = (c) => leerContexto(c, consultas);
  assert.equal(de({ intencion: 'de_esos', base: { intencion: 'constructor', texto: 'x' }, pasos: ['a'] }).base, undefined);
  assert.equal(de({ intencion: 'de_esos', base: { intencion: 'de_esos', texto: 'x' }, pasos: ['a'] }).base, undefined);
  assert.deepEqual(de({ intencion: 'de_esos', base: { intencion: 'deudas', texto: 'x' }, pasos: ['a', 5, {}, 'b'.repeat(400)] }).pasos, ['a']);
});

test('gráficos: se piden con palabras y nunca cambian la cifra', async () => {
  assert.equal(sinGrafica('hazme una grafica de las ventas del ano'), 'ventas del ano');
  assert.equal(sinGrafica('hazme una grafica'), '');
  assert.equal(sinGrafica('cuanto vendi'), null);
  const r = await pedir('hazme una gráfica de las ventas por mes');
  assert.equal(r.grafico.datos.length, 12);
  assert.equal(r.grafico.datos.at(-1).texto, r.filas[0].detalle.split(' ·')[0]);
  const antes = await pedir('ventas por mes');
  assert.ok((await pedir('muéstramelo en una gráfica', antes.contexto)).grafico);
  assert.match((await pedir('gráfica de cuentas padre por vencer')).texto, /no tengo gráfico/);
  assert.ok((await pedir('gráfica de medios de pago')).filas);
  // Una pérdida o un solo dato no se dibujan
  assert.equal(columnas([{ nombre: 'a', valor: 1 }]), undefined);
  assert.equal(columnas([{ nombre: 'a', valor: 1 }, { nombre: 'b', valor: -1 }]), undefined);
  assert.deepEqual(conBarras([{ t: 1 }, { t: 2 }], [10, 5]).map(f => f.barra), [1, 0.5]);
});
