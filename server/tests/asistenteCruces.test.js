// El asistente cruza datos e investiga: las cifras se comparan con lo que hay en
// la base, y lo que no reconoce o no puede afirmar tiene que decirlo.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-cruces';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-cruces-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { Planificador, CuentaPadre, TablaCliente, Venta, VentaEquipo, FallaCuenta, Baja } = require('../models');
const { responder } = require('../bot');
const { invalidarCache } = require('../utils/cacheDashboard');
const { daysFromNow } = require('../utils/dateUtils');

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const NOMBRES = ['Adela', 'Bruno', 'Celia', 'Dario', 'Elsa', 'Fabio', 'Gina', 'Hector', 'Irma', 'Jairo', 'Karen', 'Leandro', 'Marcos', 'Nora', 'Octavio', 'Petra'];
const pedir = (t, contexto) => responder(t, { id: 1, email: 'a@a.com' }, contexto);
let idVenta = 0;
const venta = (customerId, dias, precioVenta, tipoPlan, extra) => { const fecha = daysFromNow(dias), [anio, mes] = fecha.split('-'); return { idVM: `V${idVenta += 1}`, customerId, fecha, anio, mes: MESES[mes - 1], precioVenta, tipoPago: 'Renovacion', tipoPlan, medioPago: 'Nequi', ...extra }; };

before(async () => {
  await sequelize.sync();
  await CuentaPadre.create({ cuentaId: 'M1', nombreUsuario: 'usuario-secreto', contrasena: 'clave-secreta', fechaFin: daysFromNow(60) });
  // Los pares son de Cali y los impares de Pasto. 1-8 activos, 9-16 se fueron
  await TablaCliente.bulkCreate(NOMBRES.map((nombre, i) => ({ customerId: String(i + 1), nombre, apellido: 'Prueba', ciudad: i % 2 ? 'Cali' : 'Pasto', canal: i < 8 ? 'Instagram' : 'Facebook', tipoCliente: i === 0 ? 'Revendedor' : 'Final', movil: i === 2 ? null : `30011122${i + 10}`, referido: i === 4 || i === 5 ? '1' : null })));
  await Planificador.bulkCreate(NOMBRES.slice(0, 8).map((nombre, i) => ({ idPantalla: `M1-${i + 1}`, cuentaId: 'M1', customerId: String(i + 1), nombre, apellido: 'Prueba', nickname: `nk${i + 1}`, pantallas: 1, tipoPlan: i < 4 ? 'Plan Mensual' : 'Plan Anual', duracionReal: daysFromNow(i === 1 ? -3 : 20 + i), debe: i === 1 || i === 5, montoDebe: i === 1 ? 20000 : i === 5 ? 90000 : 0 })));
  await Venta.bulkCreate([
    ...[1, 2, 3, 4].flatMap(c => [venta(String(c), -100, 15000, 'Plan Mensual', { tipoPago: 'Activacion Pantalla' }), venta(String(c), -63, 15000, 'Plan Mensual')]),
    ...[5, 6, 7, 8].map(c => venta(String(c), -100, 150000, 'Plan Anual', { tipoPago: 'Activacion Pantalla', medioPago: 'Bancolombia' })),
    ...NOMBRES.slice(8).map((_, i) => venta(String(i + 9), -100, 15000, 'Plan Mensual', { tipoPago: 'Activacion Pantalla' })),
  ]);
  await Baja.bulkCreate(NOMBRES.slice(8).map((nombre, i) => ({ idBaja: `B${i}`, customerId: String(i + 9), nombre, apellido: 'Prueba', fechaBaja: daysFromNow(-20), motivo: i < 5 ? 'Precio' : null, tipoPlan: 'Plan Mensual' })));
  await FallaCuenta.bulkCreate([{ cuentaId: 'M1', customerId: '2', tipo: 'Se congela', fecha: daysFromNow(-4) }, { cuentaId: 'M1', customerId: '3', tipo: 'Se congela', fecha: daysFromNow(-4) }]);
  await VentaEquipo.create({ idVM: 'E1', customerId: '4', nombre: 'Dario', apellido: 'Prueba', tipoFire: 'Fire TV', fecha: daysFromNow(-30), precioVenta: 200000 });
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });
beforeEach(() => invalidarCache());

const nombres = (r) => r.filas.map(f => f.titulo.split(' ')[0]).sort();

test('cruza varios filtros y dice con cuáles', async () => {
  const casos = [
    ['clientes de Cali que deben', ['Bruno', 'Fabio'], /de Cali, que deben/], ['clientes de Cali con plan anual que deben', ['Fabio'], /plan anual/], ['clientes de Cali que deben más de 50 mil', ['Fabio'], /\$50\.000/],
    ['clientes con plan mensual que han tenido fallas', ['Bruno', 'Celia'], /fallas/], ['clientes de Pasto sin fallas', ['Adela', 'Elsa', 'Gina'], /sin fallas/], ['clientes que compraron equipo y tienen plan mensual', ['Dario'], /equipo/],
    ['clientes que pagan por Bancolombia', ['Elsa', 'Fabio', 'Gina', 'Hector'], /Bancolombia/], ['cuántos revendedores tengo', ['Adela'], /revendedor/], ['quiénes han pagado más de 100 mil en total', ['Elsa', 'Fabio', 'Gina', 'Hector'], /100\.000/], ['clientes de Cali vencidos', ['Bruno'], /vencido/],
    ['clientes de Cali y Pasto que deben', ['Bruno', 'Fabio'], /de (Cali o Pasto|Pasto o Cali)/], ['mis mejores clientes de Pasto', ['Adela', 'Celia', 'Elsa', 'Gina', 'Irma', 'Karen'], /Pasto/],
  ];
  for (const [q, quienes, dice] of casos) { const r = await pedir(q); assert.equal(r.intencion, 'explorar', q); assert.deepEqual(nombres(r), quienes, q); assert.match(r.texto, dice, q); }
});

test('reparte por ciudad, plan o canal, y sin nada que cruzar no se mete', async () => {
  // Pasto y Cali: 2 mensuales con dos pagos, 2 anuales y 4 que se fueron cada una
  assert.match((await pedir('¿qué ciudad me deja más plata?')).texto, /Cali.*\$620\.000/); // suma el equipo de $200.000
  assert.match((await pedir('¿qué ciudad me deja más ingresos por licencias?')).texto, /empate.*\$420\.000/);
  assert.match((await pedir('¿qué plan pierde más clientes?')).texto, /Mensual es el plan con más bajas: 8 de 8/);
  assert.match((await pedir('¿por dónde llegan mis clientes?')).texto, /Instagram.*8 de 8/);
  assert.match((await pedir('¿quién me ha referido más clientes?')).texto, /Adela Prueba, con 2/);
  assert.match((await pedir('¿cuánto vendí del plan anual en los últimos 6 meses?')).texto, /\$600\.000/);
  for (const q of ['¿quién me debe?', '¿cuántos clientes tengo?', '¿quién vence esta semana?', '¿cuánto vendí este mes?', '¿cómo va el negocio?', '¿por qué se van los clientes?', '¿qué plan se vende más?']) assert.ok(!['explorar', 'investigar'].includes((await pedir(q)).intencion), q);
});

test('avisa lo que no reconoció en vez de callarlo', async () => {
  assert.match((await pedir('clientes de Tunja que deben')).texto, /No reconocí "tunja"/);
});

test('investiga ventas, bajas, un cliente y los datos que faltan', async () => {
  const b = await pedir('investiga las bajas');
  assert.match(b.texto, /se fueron 8 clientes.*8 activos/);
  assert.match(JSON.stringify(b.filas), /Llegó por: Facebook.*100% de los que se fueron, 0% de los que siguen/);
  assert.doesNotMatch(JSON.stringify(b.filas), /Ciudad:/); // mitad y mitad: no hay diferencia
  assert.match(b.nota, /no la causa/);
  const c = await pedir('investiga a Bruno Prueba');
  assert.match(c.texto, /ha pagado \$30\.000 en 2 pagos.*vencido y además debe/);
  assert.equal((await pedir('investígalo a fondo', (await pedir('¿cuánto debe Bruno Prueba?')).contexto)).contexto.clienteId, '2');
  const d = await pedir('¿qué datos faltan en los clientes?');
  assert.match(JSON.stringify(d.filas), /Activos sin teléfono.*1 de 8/);
  assert.match(JSON.stringify(d.filas), /Bajas del último año sin motivo.*3 de 8/);
  assert.equal((await pedir('investiga las ventas')).intencion, 'investigar');
  // Cada estudio dice sus fuentes, lo que no pudo saber y una sola acción
  const v = await pedir('investiga las ventas'), g = await pedir('investiga el negocio');
  for (const r of [b, c, d, v, g]) {
    if (!r.filas?.length) continue; // sin datos para comparar no hay estudio
    assert.match(r.estudio.fuentes, /\d/, r.texto);
    assert.ok(Array.isArray(r.estudio.noSupe) && r.estudio.noSupe.every(x => typeof x === 'string'), r.texto);
    assert.equal((r.estudio.accion.match(/[.!?](\s|$)/g) || []).length, 1, r.estudio.accion);
    assert.doesNotMatch(JSON.stringify(r.estudio), /undefined|NaN|null|false/);
  }
  assert.match(b.estudio.noSupe.join(' '), /3 de 8 bajas/);
  assert.match(c.estudio.accion, /Bruno Prueba por la deuda y la renovación/);
  assert.doesNotMatch(JSON.stringify([b, c, d, v, g]), /secret/);
});

test('el estudio de ventas ordena por plata y dice a quién escribirle primero', async () => {
  // Quince del mes pasado y del anterior: Bruno (vencido) pagó antes y no renovó
  const mes = (k) => { const h = new Date(), d = new Date(h.getFullYear(), h.getMonth() + k, 15); return { fecha: d.toLocaleDateString('en-CA'), anio: String(d.getFullYear()), mes: MESES[d.getMonth()] }; };
  await Venta.bulkCreate([['2', -2, 45000], ['4', -2, 15000], ['4', -1, 15000]].map(([id, k, p]) => venta(id, 0, p, 'Plan Mensual', { ...mes(k), cuentaId: null })));
  const v = await pedir('investiga las ventas');
  assert.match(v.estudio.accion, /^Escríbele hoy a Bruno Prueba: pagó \$[\d.]+ en .+ y venció hace 3 días\.$/);
  assert.match(v.estudio.fuentes, /^Pagos: \d+ registros? en .+ y \d+ en/);
  assert.match(v.filas[0].titulo, /No renovaron a tiempo|Se fueron|No tenían que pagar aún/);
});
