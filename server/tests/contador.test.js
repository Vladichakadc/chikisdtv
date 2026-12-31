// Chiki como analista financiero y contador: las cifras se comparan con las de
// Análisis Financiero y Gastos y Metas, y lo que no se puede saber se dice.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-contador';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-contador-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const M = require('../models');
const { responder } = require('../bot');
const { contadorDe, nivel, VARAS } = require('../bot/contador');
const { analisisFinanciero } = require('../services/finanzas');
const { planFinanciero } = require('../services/planFinanciero');
const { invalidarCache } = require('../utils/cacheDashboard');
const { daysFromNow, todayStr } = require('../utils/dateUtils');
const { cop } = require('../bot/texto');

const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const de = (k, d = 1) => { const h = new Date(), f = new Date(h.getFullYear(), h.getMonth() - k, d).toLocaleDateString('en-CA'); return { fecha: f, anio: f.slice(0, 4), mes: MES[Number(f.slice(5, 7)) - 1] }; };
const pedir = (t) => responder(t, { id: 1, email: 'a@test.com' });
const todo = (r) => `${r.texto} ${(r.filas || []).map(f => `${f.titulo}: ${f.detalle}`).join(' | ')}`;
const dato = (r, titulo) => r.filas.find(f => f.titulo.startsWith(titulo))?.detalle;
const G = [['Ana', 'Rojas'], ['Bruno', 'Diaz'], ['Celia', 'Paz'], ['Dario', 'Cano'], ['Elsa', 'Vega'], ['Fabio', 'Luna']];
const persona = (i) => ({ customerId: String(i + 1), nombre: G[i][0], apellido: G[i][1], nickname: `nk${i}` });

before(async () => { await sequelize.sync({ force: true }); });
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('sin datos no concluye nada, y no se rompe', async () => {
  for (const t of ['dame conclusiones financieras', 'estado de resultados', 'indicadores financieros', 'balance general', 'escenarios de caja', '¿cuánto puedo retirar?', '¿qué gastos puedo recortar?', '¿cuánto debo pagar de iva?']) {
    const r = await pedir(t);
    assert.doesNotMatch(todo(r), /NaN|undefined|null|Infinity/, t);
    assert.doesNotMatch(r.texto, /es rentable/, t);
  }
});

test('conclusiones: cifras de las páginas, qué atender y una sola acción', async () => {
  await M.TablaCliente.bulkCreate(G.map((_, i) => ({ customerId: String(i + 1), nombre: G[i][0], apellido: G[i][1] })));
  await M.CuentaPadre.create({ cuentaId: 'M001', nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: daysFromNow(200), credito: 14 });
  await M.Planificador.bulkCreate(G.map((_, i) => ({ ...persona(i), idPantalla: `M001-${i + 1}`, cuentaId: 'M001', pantallas: 1, duracionPlan: 1, tipoPlan: 'Plan Mensual', duracionReal: daysFromNow(5 + i), debe: i === 0, montoDebe: i === 0 ? 50000 : null })));
  let k = 0;
  // Ana paga más que todos; este año se vende más que el anterior
  for (let m = 25; m >= 0; m--) await M.Venta.bulkCreate(G.map((_, i) => ({ idVM: `V${++k}`, ...persona(i), idPantalla: `M001-${i + 1}`, ...de(m), tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', precioVenta: (i === 0 ? 100000 : 20000) + (m < 12 ? 5000 : 0) })));
  await M.CostoPantalla.bulkCreate([...Array(26)].map((_, m) => ({ idRec: `C${m}`, ...de(m), creditos: 100, costoCOP: 60000, impuesto4x100COP: 240, costoUSD: 15, trm: 4000 })));
  invalidarCache();
  const r = await pedir('genera conclusiones financieras'), f = await analisisFinanciero({});
  assert.equal(r.intencion, 'conclusiones');
  assert.match(r.texto, /^El negocio es rentable: en los últimos 12 meses, hasta hoy/);
  assert.match(r.texto, /pide atención: .*dependencia/);
  assert.match(dato(r, 'Dependencia'), /Ana Rojas es quien más pesa/);
  assert.match(dato(r, 'Crecimiento'), /subieron/);
  assert.ok(r.filas[0].titulo.endsWith('atención')); // lo urgente, primero
  assert.match(r.estudio.accion, /Asegura a Ana Rojas|Cobra/);
  assert.ok(r.estudio.noSupe.some(x => /gastos fijos/.test(x)) && r.estudio.noSupe.some(x => /caja/i.test(x)));
  assert.ok(f.totales.ingresos > 0);
  assert.doesNotMatch(JSON.stringify(r), /secret[oa]/);
});

test('estado de resultados: cuadra con Análisis Financiero y respeta el período', async () => {
  const { serie } = await analisisFinanciero({}), hoy = todayStr().slice(0, 7), pasado = serie.at(-2), nombre = `${MES[Number(pasado.numMes) - 1].toLowerCase()} de ${pasado.anio}`;
  let r = await pedir(`estado de resultados de ${nombre}`);
  assert.equal(r.intencion, 'estado_resultados');
  assert.equal(dato(r, 'Total de ingresos'), cop(pasado.ingresos));
  assert.ok(dato(r, 'Ganancia bruta').startsWith(cop(pasado.ganancia)));
  assert.equal(dato(r, 'Resultado del período'), undefined); // sin gastos registrados no se inventa el neto
  assert.match(r.estudio.noSupe[0], /gastos fijos/);
  const anio = hoy.slice(0, 4), suyos = serie.filter(m => m.anio === anio);
  assert.equal(dato(await pedir('pérdidas y ganancias de este año'), 'Total de ingresos'), cop(suyos.reduce((s, m) => s + m.ingresos, 0)));
  assert.match((await pedir('estado de resultados de esta semana')).texto, /se guardan por mes/);
  // Con gastos desde antes, sí hay resultado del período
  await M.GastoFijo.create({ nombre: 'Internet', monto: 30000, cadaMeses: 1, dia: 5, categoria: 'Internet y servicios', desde: de(25).fecha.slice(0, 7) });
  invalidarCache();
  r = await pedir(`estado de resultados de ${nombre}`);
  assert.ok(dato(r, 'Gastos fijos').startsWith(cop(30000)));
  assert.ok(dato(r, 'Resultado del período').startsWith(cop(pasado.ganancia - 30000)));
  // Si el período empieza antes que los gastos, no se resta a medias
  const gasto = await M.GastoFijo.findOne({ where: { nombre: 'Internet' } });
  await gasto.update({ desde: hoy });
  invalidarCache();
  assert.equal(dato(await pedir('estado de resultados'), 'Resultado del período'), undefined);
  await gasto.update({ desde: de(25).fecha.slice(0, 7) });
});

test('caja: escenarios y retiro salen de la proyección, y piden el dato que falta', async () => {
  invalidarCache();
  assert.match((await pedir('¿cuánto puedo retirar este mes?')).texto, /necesito saber cuánto dinero tienes hoy/);
  await M.Setting.create({ key: 'cajaSaldo', value: JSON.stringify({ monto: 500000, fecha: todayStr() }) });
  invalidarCache();
  const { caja, gastoMensual } = await planFinanciero(), r = await pedir('¿cuánto me puedo pagar de sueldo?');
  assert.ok(r.texto.includes(cop(Math.min(500000, caja.peorSemana.saldo) - gastoMensual)), r.texto);
  const e = await pedir('escenarios financieros');
  assert.equal(e.intencion, 'escenarios');
  assert.ok(dato(e, 'Lo esperado').includes(cop(caja.totales.entra)) && dato(e, 'Si renuevan todos').includes(cop(500000 + caja.totales.posible - caja.totales.sale)));
  assert.match(e.nota, /no un pronóstico/);
  assert.match(todo(await pedir('indicadores financieros')), /Meses de reserva en caja/);
  assert.match((await pedir('¿cuál es mi liquidez?')).texto, /aguantaría/);
});

test('un contador honesto: ni impuestos ni patrimonio inventados', async () => {
  const i = await pedir('¿cuánto debo pagar de iva?');
  assert.equal(i.intencion, 'impuestos');
  assert.match(i.texto, /No calculo IVA/);
  const b = await pedir('balance general');
  assert.match(b.texto, /completo no lo puedo hacer/);
  assert.ok(dato(b, 'Tienes: por cobrar').includes(cop(50000)));
});

test('cada pregunta llega a lo suyo, y lo demás sigue igual', async () => {
  const van = { conclusiones: ['¿cómo están las finanzas?', 'haz un diagnóstico financiero', '¿el negocio es rentable?', 'dame conclusiones', '¿qué recomiendas para mejorar las finanzas?', '¿estoy perdiendo plata?', 'analiza las finanzas del negocio'],
    estado_resultados: ['estado de resultados', 'pyg del mes', 'resumen financiero de este mes'], recortes: ['¿qué gastos puedo recortar?', '¿en qué puedo ahorrar?'], costos: ['¿cuánto pago de 4x1000?'], metas: ['presupuesto contra real'],
    como_se_hace: ['¿qué es el balance general?', '¿qué es el flujo de caja?', '¿qué es el margen neto?', '¿cuál es la diferencia entre costo y gasto?', '¿qué es el punto de equilibrio?'],
    caja: ['¿me alcanza la caja?'], gastos: ['¿cuáles son mis gastos fijos?'], diagnostico: ['¿cómo va el negocio?'], deudas: ['¿quién me debe?'], bajas: ['¿quién se fue este mes?'], cliente: ['Ana Rojas'] };
  for (const [i, l] of Object.entries(van)) for (const t of l) assert.equal((await pedir(t)).intencion, i, t);
  for (const t of ['quiero dar de baja a ana', 'explicame analisis financiero', 'grafica de ingresos', 'cuanto vendi', 'bajar el precio']) assert.equal(contadorDe(t), null, t);
});

test('las varas: el borde cuenta como dentro', () => {
  assert.deepEqual([60, 59, 40, 39].map(v => nivel(v, VARAS.margen)), ['bien', 'ojo', 'ojo', 'mal']);
  assert.deepEqual([9, 10, 20].map(v => nivel(v, VARAS.dependencia, false)), ['bien', 'ojo', 'mal']);
});

test('si antes no hay recargas anotadas, no compara la ganancia', async () => {
  for (const c of await M.CostoPantalla.findAll()) if (Number(String(c.idRec).slice(1)) >= 12) await c.destroy();
  invalidarCache();
  const r = await pedir('dame conclusiones financieras'), i = await pedir('indicadores financieros'), e = await pedir('estado de resultados');
  assert.doesNotMatch(dato(r, 'Crecimiento'), /La ganancia pasó/);
  assert.ok(r.estudio.noSupe.some(x => /no hay recargas registradas/.test(x)));
  assert.doesNotMatch(i.texto, /hace un año/);
  assert.match(e.texto, /no comparo la ganancia/);
});
