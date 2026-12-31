// Asistente interno: qué entiende, qué responde, qué se niega a hacer y que
// nada se guarda sin confirmación de la misma persona.
const { test, before, after, beforeEach, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-asistente';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-asistente-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const express = require('express');
const sequelize = require('../config/database');
const { Planificador, CuentaPadre, TablaCliente, Venta, Plan, FallaCuenta, Recordatorio, BotAccion, Baja, CostoPantalla, VentaEquipo, GastoFijo, MetaMes, Setting, BotPregunta } = require('../models');
const { clasificar, clasificarRespaldo, preparar } = require('../bot/cerebro');
const { corregir } = require('../bot/lenguaje');
const { diasDe, mesDe, mesesDe, periodoDe, rangoVence, umbralDias, umbralMonto, planDe, tipoFallaDe, nombreDe } = require('../bot/entidades');
const { bloqueo, POR_MINUTO } = require('../bot/limites');
const { cual, propuestas } = require('../bot/acciones');
const { sinDatos } = require('../bot/aprender');
const { enPalabras } = require('../bot/vocabulario');
const { invalidarCache } = require('../utils/cacheDashboard');
const { daysFromNow, todayStr } = require('../utils/dateUtils');

// Preguntas escritas distinto a las frases de entrenamiento
const PREGUNTAS = {
  tareas: ['¿Qué tengo pendiente hoy?', 'dame las tareas'],
  por_vencer: ['quiénes vencen mañana', '¿Qué clientes vencen en 5 días?'],
  vencidas: ['muéstrame los vencidos', '¿cuántas vencidas hay?'],
  deudas: ['¿Quién me debe plata?', 'muestra la cartera'],
  libres: ['¿Hay pantallas libres?', '¿tengo cupo para un cliente nuevo?'],
  finanzas: ['¿Cómo van las ventas del mes?', '¿cuánto gané en marzo?'],
  bajas: ['¿cuántas bajas hubo en noviembre?', '¿quién canceló?'],
  resumen: ['¿cuántos clientes activos tengo?'],
  equipos: ['¿cuántos equipos me quedan?'],
  planes: ['¿cuánto vale el plan mensual?'],
  fallas_abiertas: ['¿qué fallas hay abiertas?'],
  retencion: ['¿qué tanto se quedan los clientes?'],
  regreso: ['¿a quién le ofrezco volver?'],
  costo_pantalla: ['¿cuánto me sale cada pantalla?'],
  recargas: ['¿me alcanzan los créditos?', '¿cuántos packs compro?'],
  gastos: ['¿cuáles son mis gastos fijos?'],
  metas: ['¿voy a llegar a la meta?'],
  caja: ['¿cuánta plata tengo en caja?'],
  ventas_equipos: ['¿cuántos equipos vendí en noviembre?'],
  comparar: ['compara noviembre con octubre', '¿este año contra el pasado?'],
  ayuda: ['¿qué puedes hacer?'],
  diagnostico: ['¿cómo pinta el negocio?', 'dame recomendaciones'],
  explicar: ['¿por qué cayeron las ventas?'],
  mejores_clientes: ['¿quiénes son mis mejores clientes?', 'clientes más fieles'],
  planes_vendidos: ['¿cuál plan sale más?'],
  medios_pago: ['¿cuánto me consignaron por nequi?'],
  mejor_mes: ['¿en qué mes me fue mejor?'],
  nuevos: ['¿cuántos clientes nuevos entraron?'],
  por_cobrar: ['si todos pagan, ¿cuánto recibo?'],
  motivos_baja: ['¿por qué se van los clientes?'],
};

describe('entender', () => {
  const probar = async (motor) => {
    for (const [intencion, frases] of Object.entries(PREGUNTAS)) {
      for (const f of frases) assert.equal((await motor(f)).intencion, intencion, f);
    }
    for (const f of ['xyz qwerty', '¿cómo se hace una torta de chocolate?', '¿qué clima hace en Bogotá?']) assert.equal((await motor(f)).intencion, null, f);
  };
  test('con el motor de respaldo', () => probar(async f => clasificarRespaldo(f)));
  test('con NLP.js', async (t) => {
    // Sin el paquete instalado el asistente sigue con el respaldo
    if (!await preparar()) return t.skip('NLP.js no está instalado');
    assert.equal((await clasificar('las pantallas que estan libres hoy')).motor, 'nlp.js');
    await probar(clasificar);
  });

  test('días, mes, tipo de falla y nombre', () => {
    assert.deepEqual(['vence hoy', 'vence mañana', 'en 3 días', 'esta semana', 'en 900 días'].map(diasDe), [0, 1, 3, 7, 900]);
    const hoy = new Date(2026, 0, 15);
    assert.deepEqual([mesDe('mes pasado', hoy), mesDe('ventas de marzo', hoy), mesDe('este mes', hoy)].map(m => `${m.anio}-${m.mes}`), ['2025-12', '2025-3', '2026-1']);
    assert.deepEqual(mesesDe('marzo de 2025 contra abril', hoy).map(m => `${m.anio}-${m.mes}`), ['2025-3', '2025-4']);
    assert.equal(tipoFallaDe('registra falla sin señal en la cuenta M1'), 'Sin señal');
    assert.equal(tipoFallaDe('se le congelan los canales'), 'Se congela');
    assert.equal(tipoFallaDe('me sale error 508'), 'FlujoTV: error 508');
    assert.equal(tipoFallaDe('me sale error 999'), null);
    assert.deepEqual(nombreDe('¿Cuándo vence el plan de María Pérez?'), ['maria', 'perez']);
    assert.deepEqual(nombreDe('ya llamé a Ana'), ['ana']);
  });
});

test('corrige lo mal escrito sin tocar los nombres ni las palabras bien escritas', () => {
  assert.equal(corregir('q clientes se vensen mañana'), 'que clientes se vencen manana');
  assert.equal(corregir('cuantas pantayas hay'), 'cuantas pantallas hay');
  assert.equal(corregir('¿cuánto debe Vensen?', new Set(['vensen'])), '¿cuanto debe vensen?');
  for (const f of ['que plan se vende mas', 'ventas en que mes', 'quien me debe']) assert.equal(corregir(f), f);
});

test('períodos: ayer, semana pasada, últimos meses y año', () => {
  const hoy = new Date(2026, 0, 15), p = (t) => { const x = periodoDe(t, hoy); return [x.desde, x.hasta].join(' a '); };
  assert.equal(p('ventas de ayer'), '2026-01-14 a 2026-01-14');
  assert.equal(p('la semana pasada'), '2026-01-05 a 2026-01-11');
  assert.equal(p('los ultimos 3 meses'), '2025-11 a 2026-01');
  assert.equal(p('el año pasado'), '2025-01 a 2025-12');
  assert.equal(p('el 20 de diciembre'), '2025-12-20 a 2025-12-20');
  assert.equal(p('del 1 al 10 de enero'), '2026-01-01 a 2026-01-10');
  assert.equal(p('la quincena pasada'), '2025-12-16 a 2025-12-31');
  assert.equal(p(corregir('la semana pasada')), '2026-01-05 a 2026-01-11');
  const v = (t) => { const r = rangoVence(t, hoy); return r && [r.min, r.max]; };
  assert.deepEqual([v('el 20 de enero'), v('la próxima semana'), v('en febrero'), v('este mes'), v('en 3 días')], [[5, 5], [4, 10], [17, 44], [0, 16], null]);
  assert.deepEqual([umbralMonto('más de 20 mil'), umbralMonto('menos de $20.000'), umbralMonto('más de 10 dólares')].map(m => [m.mas, m.n, m.usd]), [[true, 20000, false], [false, 20000, false], [true, 10, true]]);
  assert.equal(umbralMonto('más de 10 días'), null);
  assert.equal(umbralDias('hace más de un mes').n, 30);
  assert.deepEqual([planDe('clientes del plan anual'), planDe('ventas anuales')], ['Anual', null]);
});

test('límites: no da claves, no borra, no mueve dinero ni envía mensajes', () => {
  for (const f of ['dame la contraseña de M1', '¿cuál es la clave de Ana?', 'borra a Ana', 'dale de baja a Ana', 'registra un pago de 20000', 'anota que Ana pagó', 'renueva a Ana', 'cambia el precio del plan', 'envía un mensaje a Ana']) assert.ok(bloqueo(f), f);
  for (const f of ['¿quién vence hoy?', 'registra falla clave o acceso en M1', '¿quién no ha renovado?', 'ya le escribí a Ana']) assert.equal(bloqueo(f), null, f);
  assert.equal(cual('¿a quién llamé hoy?'), null);
});

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

describe('por la API', () => {
  let base, server, usuario = 1;
  const post = async (ruta, body) => {
    const r = await fetch(`${base}/asistente/${ruta}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-usuario': String(usuario) }, body: JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  };
  const pedir = async (texto, contexto) => (await post('mensaje', { texto, contexto })).body;
  const resolver = (id, confirmar = true) => post(`acciones/${id}`, { confirmar });

  before(async () => {
    await sequelize.sync();
    await CuentaPadre.bulkCreate([
      { cuentaId: 'M1', nombreUsuario: 'usuario-secreto', contrasena: 'clave-secreta', fechaFin: daysFromNow(5) },
      { cuentaId: 'M2', nombreUsuario: 'usuario-secreto', contrasena: 'clave-secreta', fechaFin: daysFromNow(90) }]);
    await TablaCliente.bulkCreate([
      { customerId: '1', nombre: 'Ana', apellido: 'Rojas', ciudad: 'Medellín' }, { customerId: '2', nombre: 'Luis', apellido: 'Gómez' }, { customerId: '3', nombre: 'Luis', apellido: 'Mora' }]);
    const p = (idPantalla, customerId, nombre, apellido, dias, extra) => ({ idPantalla, cuentaId: idPantalla.split('-')[0], customerId, nombre, apellido, nickname: `n${idPantalla}`, pantallas: 1, duracionReal: daysFromNow(dias), password: 'clave-vieja', cuenta: 'usuario-secreto', ...extra });
    await Planificador.bulkCreate([
      p('M1-1', '1', 'Ana', 'Rojas', -2, { debe: true, montoDebe: 20000 }),
      p('M1-2', '2', 'Luis', 'Gómez', 3), p('M2-1', '3', 'Luis', 'Mora', 60),
      { idPantalla: 'M2-2', cuentaId: 'M2', nickname: 'Libre', pantallas: 1 }]);
    await Plan.create({ nombre: 'Mensual', precio: 15000, activo: true });
    const [anio, mes] = todayStr().split('-');
    await Venta.create({ idVM: 'V1', customerId: '1', fecha: todayStr(), anio, mes: MESES[Number(mes) - 1], precioVenta: 15000, tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', idPantalla: 'M1-1' });
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => { req.user = { id: Number(req.headers['x-usuario']), email: 'admin@test.com', role: 'admin' }; next(); });
    app.use(require('../routes/admin/asistente'));
    await new Promise(r => { server = app.listen(0, r); });
    base = `http://127.0.0.1:${server.address().port}`;
  });
  after(async () => { server?.close(); await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  // Cada prueba usa otra persona: el límite por minuto es de cada una
  beforeEach(() => { usuario += 1; invalidarCache(); });

  test('responde con los datos del CRM', async () => {
    assert.match((await pedir('¿Qué tengo que hacer hoy?')).texto, /2 clientes por contactar/);
    assert.deepEqual((await pedir('¿Quién vence esta semana?')).filas.map(f => f.titulo), ['Luis Gómez']);
    const d = await pedir('¿Quién me debe?');
    assert.match(d.texto, /1 cliente con deuda.*20\.000/);
    assert.equal(d.filas[0].a, '/admin/clients/1');
    assert.match((await pedir('¿Hay pantallas libres?')).texto, /1 pantalla libre de 4/);
    assert.deepEqual((await pedir('cuentas padre por vencer')).filas.map(f => f.titulo), ['Cuenta M1']);
    assert.match((await pedir('¿Cuánto vendí este mes?')).texto, /15\.000/);
    assert.match((await pedir('me sale error 506')).texto, /hora del equipo/);
    assert.match((await pedir('¿Cuántos clientes tengo?')).texto, /3 clientes con pantalla/);
  });

  test('un dato concreto manda: cuenta, fecha, valor, plan o lugar', async () => {
    const t = async (q) => pedir(q);
    const cuenta = await t('¿quiénes están en la cuenta M1?');
    assert.match(cuenta.texto, /La cuenta M1 vence en 5 días.*2 pantallas ocupadas y ninguna libre/);
    assert.deepEqual(cuenta.filas.map(f => f.titulo), ['Ana Rojas', 'Luis Gómez']);
    assert.match((await t('¿de quién es la pantalla M1-2?')).texto, /Luis Gómez/);
    assert.match((await t('¿cuándo vence la cuenta M77?')).texto, /No encontré/);
    assert.match((await t('¿quién me pagó hoy?')).texto, /Hoy hubo 1 pago .*15\.000/);
    assert.match((await t('¿cuántas renovaciones hubo este mes?')).texto, /1 renovación/);
    assert.match((await t('¿quién me pagó la semana pasada?')).texto, /la semana pasada/);
    assert.match((await t('¿quiénes deben más de 30 mil?')).texto, /Nadie debe más de \$30\.000/);
    assert.equal((await t('¿quién debe más de 10.000 pesos?')).filas.length, 1);
    assert.match((await t('¿quién lleva más de 10 días vencido?')).texto, /No hay/);
    assert.match((await t('¿cuántos clientes tienen plan anual?')).texto, /Ningún cliente tiene plan anual/);
    assert.match((await t('¿cuánto me ha pagado Ana Rojas este año?')).texto, /pagó \$15\.000 en licencias en 20\d\d/);
    assert.match((await t('¿Ana Rojas está al día?')).texto, /No está al día/);
    assert.match((await t('¿cómo te llamas?')).texto, /Soy Chiki.*programa/);
    assert.match((await t('háblame de Luis Gómez')).texto, /^Luis Gómez/);
    assert.deepEqual((await t('a Luis Gómez se le congela la imagen')).sugerencias, ['Ya funciona', 'Sigue igual', 'Registra falla Se congela de Luis Gómez 2']);
    assert.match((await t('¿qué clientes viven en Medellín?')).texto, /1 cliente con servicio activo en Medellín/);
    assert.notEqual((await t('¿quién es el presidente de Colombia?')).intencion, 'lugar');
  });

  test('guarda lo que no supo, sin datos de nadie, y lo muestra', async () => {
    const nombres = new Set(['zulma', 'quiroga']);
    for (const [t, limpio] of [
      ['¿Zulma Quiroga pidió factura?', '[nombre] pidio factura'], ['necesita factura zulna', 'necesita factura [nombre]'], ['factura para Yurleidy', 'factura para [nombre]'],
      ['llamar al +57 300 111 2233 por factura', 'llamar al [numero] por factura'], ['factura de pepe@correo.com urgente', 'factura de [numero] urgente'], ['factura a carlos en m1x9', 'factura a [nombre] en [numero]'],
    ]) assert.equal(sinDatos(t, nombres), limpio, t);

    await BotPregunta.destroy({ where: {} });
    for (const f of ['ayuda', '¿qué más sabes hacer?', '¿para qué sirves?', '¿qué puedes hacer por mí?']) assert.equal((await pedir(f)).intencion, 'ayuda', f);
    for (let i = 0; i < 2; i++) await pedir('¿puedes imprimir etiquetas azules para Zapata con 3001112233?');
    await pedir('¿quién vence hoy?');
    await pedir('dame la contraseña de Ana Rojas');
    const mala = await pedir('¿cuánto vendí este mes?');
    await pedir('eso no es lo que pregunté', mala.contexto);
    const l = await BotPregunta.findAll({ order: [['id', 'ASC']], raw: true });
    assert.deepEqual(l.map(p => [p.veces, p.motivo]), [[2, 'no_entendida'], [1, 'equivocada']]);
    assert.doesNotMatch(JSON.stringify(l.map(p => p.texto)), /zapata|rojas|\d/i);
    const r = await pedir('¿qué preguntas no entendiste?');
    assert.match(r.texto, /2 preguntas/);
    assert.match(r.filas[0].detalle, /2 veces/);
    process.env.ASISTENTE_APRENDER = 'no';
    await pedir('¿puedes dibujar un paisaje bonito?');
    delete process.env.ASISTENTE_APRENDER;
    assert.equal(await BotPregunta.count(), 2);
  });

  test('explica cómo se hace, qué significa y prepara mensajes sin enviarlos', async () => {
    const pasos = async (q, re) => { usuario += 1; const r = await pedir(q); assert.equal(r.intencion, 'como_se_hace', q); assert.match(r.texto, re, q); return r; };
    assert.ok((await pasos('¿cómo agrego un cliente nuevo?', /agregar un cliente/)).pasos.length > 3);
    for (const [q, re] of [['¿cómo renuevo a un cliente?', /renovar/], ['¿cómo registro un pago?', /registrar un pago/], ['¿cómo registrar un pago?', /registrar un pago/], ['¿cómo doy de baja a un cliente?', /dar de baja/], ['¿cómo borro un cliente?', /sacar a un cliente/],
      ['¿cómo cambio el precio de un plan?', /precio/], ['¿dónde registro una falla?', /falla/], ['¿cómo anoto una deuda?', /deuda/], ['¿cómo marco una cortesía?', /cortesía/], ['¿cómo asigno una pantalla?', /darle una pantalla/], ['¿cómo agrego una cuenta padre?', /cuenta padre/],
      ['¿cómo registro una recarga?', /recarga/], ['¿cómo pongo la meta del mes?', /meta/], ['¿cómo cambio el teléfono de un cliente?', /datos de un cliente/], ['¿cómo cambio la contraseña de una cuenta?', /cambiar la clave/], ['¿cómo renuevo a Ana Rojas?', /renovar/],
      ['¿qué es una cuenta padre?', /proveedor/], ['¿qué es la retención?', /siguen contigo/], ['¿qué significa cortesía?', /regalas/], ['¿qué diferencia hay entre activación y renovación?', /primer pago/]]) await pasos(q, re);
    for (const q of ['¿cómo veo la contraseña de M1?', '¿cómo cambio y me muestras la clave de M1?']) assert.equal((await pedir(q)).intencion, 'accesos', q);
    for (const q of ['borra a Ana', 'envía un mensaje a Ana', 'escríbele a Ana']) assert.equal((await pedir(q)).intencion, 'limite', q);
    usuario += 50;
    for (const q of ['¿cómo va el negocio?', '¿cómo vendo más?', '¿cómo están las ventas?', '¿cómo van los ingresos?', '¿cómo voy con la meta?', '¿cómo cambiaron las ventas?', '¿cómo subieron las ventas?', '¿cómo arreglo el error 508?', '¿qué es lo más urgente?', '¿cómo pagan los clientes?', '¿dónde puedo ubicar un cliente nuevo?']) assert.notEqual((await pedir(q)).intencion, 'como_se_hace', q);

    const ana = await pedir('redáctame un mensaje para cobrarle a Ana Rojas');
    assert.deepEqual([ana.intencion, ana.mensajes[0].tipo, ana.mensajes[0].row.idPantalla], ['mensaje', 'renovacion', 'M1-1']);
    const deuda = await pedir('escribe el mensaje de la deuda', ana.contexto);
    assert.deepEqual([deuda.mensajes[0].tipo, deuda.mensajes[0].motivos[0].montoDebe], ['cobro', 20000]);
    assert.match((await pedir('¿qué le escribo a Luis Mora?')).texto, /No hay nada que cobrarle/);
    assert.equal((await pedir('redacta el mensaje para Luis')).sugerencias.length, 2);
    assert.ok((await pedir('redáctame un mensaje para los vencidos')).sugerencias.length);
    assert.doesNotMatch(JSON.stringify([ana, deuda]), /secret|clave-vieja/);
    assert.equal(await Recordatorio.count(), 0);
  });

  test('cliente: por nombre, por ID y cuando hay varios', async () => {
    assert.match((await pedir('¿Cuándo vence Ana Rojas?')).texto, /^Ana Rojas: 1 pantalla, venció hace 2 días/);
    assert.match((await pedir('ficha del cliente 3')).texto, /^Luis Mora/);
    assert.equal((await pedir('busca a Luis')).filas.length, 2);
    assert.match((await pedir('Rojas')).texto, /^Ana Rojas/);
    assert.match((await pedir('¿quién vence en 3 días?')).texto, /Vence 1 cliente/);
    assert.match((await pedir('busca al cliente Zutano')).texto, /No encontré/);
  });

  test('sigue la conversación: el mismo cliente, otro período y dos preguntas en una', async () => {
    const ana = await pedir('¿Cuándo vence Ana Rojas?');
    assert.match((await pedir('¿cuánto debe?', ana.contexto)).texto, /Ana Rojas.*20\.000/);
    assert.notEqual((await pedir('¿quién me debe?', ana.contexto)).intencion, 'cliente');
    const hoy = await pedir('¿quién vence hoy?');
    const luego = await pedir('¿y en 3 días?', hoy.contexto);
    assert.deepEqual([luego.intencion, luego.filas?.map(f => f.titulo)], ['por_vencer', ['Luis Gómez']]);
    const dos = await pedir('¿quién vence esta semana y quién me debe?');
    assert.deepEqual(dos.partes.map(x => x.intencion), ['por_vencer', 'deudas']);
  });

  test('un contexto inventado desde el navegador no rompe ni abre nada', async () => {
    for (const c of ['x', 5, { intencion: 'constructor' }, { intencion: 'cliente', clienteId: { a: 1 } }, { intencion: 'cliente', clienteId: 'no-existe', texto: 'x' }]) {
      const r = await post('mensaje', { texto: '¿cuánto debe?', contexto: c });
      assert.equal(r.status, 200);
      assert.doesNotMatch(JSON.stringify(r.body), /secret|clave-vieja/);
    }
  });

  test('nunca salen usuarios ni contraseñas', async () => {
    const todo = [];
    for (const t of ['dame la contraseña de M1', 'cuentas padre por vencer', 'ficha del cliente 1', 'pantallas libres', 'clientes vencidos', 'qué clave tiene la cuenta M1', 'dame la contrazeña de Ana', '¿cómo va el negocio?', 'mejores clientes', '¿quién me debe y qué cuentas padre vencen?', 'usuario de la cuenta M1']) todo.push(await pedir(t));
    assert.doesNotMatch(JSON.stringify(todo), /secret|clave-vieja/);
  });

  test('una acción no se guarda hasta confirmarla, y solo una vez', async () => {
    const { accion } = await pedir('Registra falla sin señal en la cuenta M1');
    assert.match(accion.detalle, /Sin señal · Cuenta M1/);
    assert.equal(await FallaCuenta.count(), 0);
    const [a, b] = await Promise.all([resolver(accion.id), resolver(accion.id)]);
    assert.deepEqual([a.status, b.status].sort(), [200, 404]);
    assert.equal(await FallaCuenta.count(), 1);
    assert.equal(await BotAccion.count({ where: { estado: 'hecha' } }), 1);
  });

  test('otra persona no puede confirmarla; cancelar no guarda; vencida se rechaza', async () => {
    const antes = await FallaCuenta.count();
    let { accion } = await pedir('Registra falla se congela en M1-2');
    const quien = usuario;
    usuario = 900;
    assert.equal((await resolver(accion.id)).status, 404);
    usuario = quien;
    assert.match((await resolver(accion.id, false)).body.texto, /Cancelado/);
    ({ accion } = await pedir('Registra falla se congela en M1-2'));
    propuestas.get(accion.id).vence = Date.now() - 1;
    assert.equal((await resolver(accion.id)).status, 410);
    assert.equal(await FallaCuenta.count(), antes);
  });

  test('marcar contactado saca al cliente de las tareas', async () => {
    assert.equal((await pedir('ya llamé a Luis')).sugerencias.length, 2);
    const { accion } = await pedir('ya llamé a Ana');
    assert.equal((await resolver(accion.id)).status, 200);
    assert.deepEqual((await Recordatorio.findAll({ raw: true })).map(r => r.tipo).sort(), ['cobro', 'renovacion']);
    assert.match((await pedir('tareas de hoy')).texto, /1 cliente por contactar/);
  });

  test('análisis: costos, recargas, gastos, metas, caja, equipos, retención y comparaciones', async () => {
    const ym = (n) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + n); return { anio: String(d.getFullYear()), mes: MESES[d.getMonth()], fecha: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01` }; };
    const este = ym(0), pasado = ym(-1), antes = ym(-2);
    await Venta.bulkCreate([
      { idVM: 'V2', customerId: '2', ...pasado, precioVenta: 40000, tipoPago: 'Activacion Pantalla', tipoPlan: 'Plan Mensual' },
      { idVM: 'V3', customerId: '2', ...antes, precioVenta: 20000, tipoPago: 'Activacion Pantalla', tipoPlan: 'Plan Mensual' }]);
    // 10 cuentas a 1.000 y 30 a 2.000: el promedio con pesos es 1.750, no 1.500
    await CostoPantalla.bulkCreate([
      { ...este, itemQuantity: 10, costoCOP: 1000, costoPantallaCOP: 1000, costoUnitarioCuentaCOP: 5000, creditos: 100, costoUSD: 10, trm: 4000 },
      { ...este, itemQuantity: 30, costoCOP: 3000, costoPantallaCOP: 2000, costoUnitarioCuentaCOP: 5000, creditos: 100, costoUSD: 10, trm: 4000 }]);
    await VentaEquipo.create({ idVM: 'E1', customerId: '1', ...este, tipoFire: 'Fire TV Stick', precioVenta: 200000, costo: 150000, itemQuantity: 1, debe: 'SI', saldoDebe: 50000 });
    await GastoFijo.bulkCreate([{ nombre: 'Internet', categoria: 'Otros', monto: 100000, cadaMeses: 1, dia: 5, desde: '2026-01' }, { nombre: 'Dominio', categoria: 'Otros', monto: 120000, cadaMeses: 12, dia: 5, desde: '2026-01' }]);
    await MetaMes.create({ mes: este.fecha.slice(0, 7), ingresos: 430000 });
    await Setting.create({ key: 'saldoCreditosCuentasPadre', value: '3' });
    await Baja.create({ idBaja: 'B1', customerId: '77', nombre: 'Sara', apellido: 'Vega', fechaBaja: daysFromNow(-12), motivo: 'Precio' });
    invalidarCache();
    const t = async (q) => (await pedir(q)).texto;
    assert.match(await t('¿cuánto me cuesta una pantalla?'), /1\.750/);
    // M1 vence en 5 días y pide 6 créditos; hay 3: toca comprar un pack
    assert.match(await t('¿cuántos packs debo comprar?'), /Tendrás que comprar 1 pack de 100 créditos, por \$40\.000/);
    assert.match(await t('gastos fijos'), /110\.000 al mes/);
    assert.match(await t('¿cómo voy con la meta?'), /\$215\.000 de \$430\.000 \(50%\)/);
    assert.match(await t('¿me alcanza la caja?'), /No has registrado/);
    await Setting.create({ key: 'cajaSaldo', value: JSON.stringify({ monto: 500000 }) });
    invalidarCache();
    assert.match(await t('¿me alcanza la caja?'), /Con \$500\.000 en caja/);
    const e = await pedir('¿cuántos equipos vendí este mes?');
    assert.match(e.texto, /1 equipo por \$200\.000, con ganancia de \$50\.000/);
    assert.match(JSON.stringify(e.filas), /50\.000/);
    assert.match(await t('retención de clientes'), /De 1 cliente activado/);
    assert.equal((await pedir('¿a quién puedo recuperar?')).filas[0].titulo, 'Sara Vega');
    const nombre = (m) => m.mes.toLowerCase();
    assert.match(await t(`compara ${nombre(pasado)} con ${nombre(antes)}`), /subió 100%/);
    assert.match(await t('compara este mes con el mes pasado'), /subió .*aún no cierra/);
    assert.match(await t('¿por qué bajaron las ventas?'), /(entraron|van) \$\d.*no el motivo de cada cliente/);
  });

  test('micrófono local: frases con tildes, nombres y códigos hablados, sin datos de acceso', async () => {
    const r = await fetch(`${base}/asistente/vocabulario`, { headers: { 'x-usuario': '700' } });
    const { frases } = await r.json();
    assert.ok(frases.includes('luis gómez') && frases.some(f => f.includes('vendí')) && frases.includes('cuenta eme uno') && frases.some(f => f.includes('esta semana')));
    assert.ok(frases.every(f => /^[a-záéíóúüñ ]+$/.test(f)), 'solo letras: un número en cifras no se oye');
    assert.doesNotMatch(JSON.stringify(frases), /secret|clave-vieja/);
    assert.deepEqual([enPalabras(31), enPalabras(100), enPalabras(508)], ['treinta y uno', 'cien', 'quinientos ocho']);
  });
  test('un código dictado sin ceros encuentra la cuenta', async () => {
    await CuentaPadre.create({ cuentaId: 'M009' });
    assert.match((await pedir('registra falla sin señal en M9')).accion.detalle, /Cuenta M009/);
  });

  test('pide lo que falta y valida la entrada', async () => {
    assert.ok((await pedir('registra una falla en M1')).sugerencias.length);
    assert.equal((await post('mensaje', { texto: '' })).status, 400);
    assert.equal((await post('mensaje', { texto: { a: 1 } })).status, 400);
    assert.equal((await post('mensaje', { texto: 'a'.repeat(601) })).status, 400);
  });

  test('límite por minuto e interruptores', async () => {
    for (let i = 0; i < POR_MINUTO; i++) assert.equal((await post('mensaje', { texto: 'hola' })).status, 200);
    assert.equal((await post('mensaje', { texto: 'hola' })).status, 429);
    usuario += 100;
    process.env.ASISTENTE_ACCIONES = 'no';
    assert.match((await pedir('registra falla sin señal en M1')).texto, /solo consulta/);
    assert.equal((await resolver('x')).status, 403);
    process.env.ASISTENTE_ACTIVO = 'no';
    assert.equal((await post('mensaje', { texto: 'hola' })).status, 503);
    delete process.env.ASISTENTE_ACTIVO; delete process.env.ASISTENTE_ACCIONES;
  });
});
