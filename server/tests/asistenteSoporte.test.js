// Soporte de nivel 1: qué falla reconoce en las palabras del cliente, qué
// revisa antes de pedirle pasos y cómo sigue cuando contesta.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-soporte';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-soporte-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { Planificador, CuentaPadre, TablaCliente, FallaCuenta, VentaEquipo } = require('../models');
const { responder } = require('../bot');
const { resolver } = require('../bot/acciones');
const { reconocer } = require('../bot/sintomas');
const { TIPOS_FALLA } = require('../utils/catalogoFallas');
const { daysFromNow, todayStr } = require('../utils/dateUtils');

const FRASES = {
  'Sin señal': ['no le llega la señal', 'se me fue la señal', 'no le cargan los canales', 'dice que no puede ver nada', 'no tiene señal'],
  'Se congela': ['se le queda pegado', 'el partido se traba mucho', 'se queda cargando', 'se le corta a cada rato', 'se queda dando vueltas'],
  'Pantalla negra': ['la pantalla se le pone negra', 'se ve todo negro'],
  'Imagen borrosa o pixelada': ['se ve borroso', 'se ve en cuadritos', 'se le ve muy mal'],
  'Sin sonido': ['no se le escucha', 'no suena', 'se quedó mudo'],
  'Sonido desfasado de la imagen': ['el audio va atrasado', 'la voz no coincide'],
  'Faltan canales': ['le faltan canales', 'no le aparece el canal de Win'],
  'Películas o series no abren': ['no le abren las películas', 'las series no cargan'],
  'Guía de programación vacía': ['la guía le sale vacía'],
  'Audio o subtítulos en otro idioma': ['la película le sale en inglés'],
  'Clave o acceso': ['no lo deja entrar', 'la clave no le sirve', 'le dice usuario incorrecto'],
  'Cuenta bloqueada': ['le dice que la cuenta está bloqueada'],
  'Límite de dispositivos': ['le sale límite de dispositivos', 'le sale demasiados equipos conectados'],
  'Aparece vencida estando al día': ['le aparece vencida y ya pagó', 'le sale expirado'],
  'Pide iniciar sesión de nuevo': ['le pide iniciar sesión', 'se le cerró la sesión'],
  'La aplicación no abre': ['no le abre la app', 'la aplicación no le carga', 'la app del fire tv no abre'],
  'La aplicación se cierra sola': ['la app se le cierra', 'se sale sola de la aplicación'],
  'La aplicación pide actualizar': ['le pide actualizar'],
  'La aplicación ya no aparece': ['se le borró la aplicación', 'la app ya no le aparece'],
  'Error al instalar o actualizar la aplicación': ['no puede instalar la aplicación'],
  'FlujoTV: error 508': ['le sale error 508'],
  'Fire TV: bloquea la aplicación': ['amazon le bloqueó la aplicación'],
  'Fire TV: no deja instalar aplicaciones': ['el fire no le deja instalar'],
  'Downloader: no aparece en la tienda': ['al cliente no le aparece downloader'],
  'Downloader: sin permiso para instalar': ['downloader le pide permiso de apps desconocidas'],
  'Downloader: el código no abre o no descarga': ['el código de downloader no abre', 'downloader no le descarga'],
  'Downloader: dice aplicación no instalada': ['le sale aplicación no instalada'],
  'Downloader: error al analizar el paquete': ['sale un error al analizar el paquete'],
  'Fire TV: pide cuenta de Amazon': ['le pide la cuenta de amazon'],
  'Fire TV: no enciende o se queda en el logo': ['el fire tv no prende', 'el fire se queda en el logo'],
  'Fire TV: el control no responde': ['el control del fire stick no funciona'],
  'Fire TV: el televisor no lo detecta': ['el televisor no detecta el fire'],
  'TV Box: lento o sin espacio': ['el tv box está lento'],
  'TV Box: se reinicia o se calienta': ['el box se calienta mucho'],
  'El equipo no conecta al wifi': ['no le conecta al wifi'],
  'Internet lento o inestable': ['el internet está muy lento'],
  'Solo falla con un operador de internet': ['solo falla con claro'],
};

let n = 0;
const usuario = () => ({ id: 1000 + n, email: 'admin@test.com' });
const pedir = (t, contexto) => responder(t, usuario(), contexto);
const titulos = (r) => (r.filas || []).map(f => f.titulo);

before(async () => {
  await sequelize.sync();
  await CuentaPadre.bulkCreate([['M1', 40], ['M2', -1], ['M3', 40]].map(([cuentaId, d]) => ({ cuentaId, nombreUsuario: 'usuario-secreto', contrasena: 'clave-secreta', fechaFin: daysFromNow(d) })));
  const g = [['1', 'Ana', 'Rojas'], ['2', 'Luis', 'Gómez'], ['3', 'Luis', 'Mora'], ['4', 'Marta', 'Díaz'], ['5', 'Pedro', 'Cano'], ['6', 'Rosa', 'Vega']];
  await TablaCliente.bulkCreate(g.map(([customerId, nombre, apellido]) => ({ customerId, nombre, apellido, movil: `300000000${customerId}`, pais: 'Colombia' })));
  const p = (idPantalla, i, d) => ({ idPantalla, cuentaId: idPantalla.split('-')[0], customerId: g[i - 1][0], nombre: g[i - 1][1], apellido: g[i - 1][2], nickname: `nick${idPantalla.replace('-', '')}`, pantallas: 1, duracionReal: daysFromNow(d), password: 'clave-vieja', cuenta: 'usuario-secreto' });
  await Planificador.bulkCreate([p('M1-1', 1, 20), p('M1-2', 2, -3), p('M2-1', 3, 20), p('M3-1', 4, 20), p('M3-2', 5, 20), p('M1-3', 6, 20)]);
  await VentaEquipo.create({ idVM: 'E1', customerId: '1', tipoFire: 'Fire TV Stick HD', fecha: todayStr() });
  const f = (cuentaId, customerId, tipo, extra) => ({ cuentaId, customerId, tipo, fecha: todayStr(), ...extra });
  await FallaCuenta.bulkCreate([
    f('M3', '4', 'Sin señal', { idPantalla: 'M3-1', cliente: 'Marta Díaz' }),
    ...[1, 2, 3].map(i => f('M1', null, 'Se congela', { solucionada: todayStr(), solucion: i < 3 ? 'Se liberó memoria' : 'Se reinició el router' }))]);
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });
beforeEach(() => { n += 1; });

test('reconoce la falla como la cuenta un cliente', () => {
  for (const [tipo, frases] of Object.entries(FRASES)) for (const f of frases) assert.equal(reconocer(f).tipo, tipo, f);
  for (const tipo of TIPOS_FALLA.filter(t => t !== 'Otra')) assert.equal(reconocer(`Registra falla ${tipo} de Ana Rojas 1`).tipo, tipo, tipo);
  for (const f of ['¿cuántos equipos vendí?', '¿quién no ha renovado?', '¿Ana sale vencida?', 'hola']) assert.equal(reconocer(f).tipo, null, f);
});

test('responde con soporte sin cliente, y no confunde otras preguntas', async () => {
  for (const f of Object.values(FRASES).flat()) assert.equal((await pedir(f)).intencion, 'guia_falla', f);
  for (const f of ['¿quién no ha renovado?', '¿qué fallas hay abiertas?', '¿cuántos equipos vendí este mes?', '¿por qué se van los clientes?', '¿cómo registro una falla?', '¿qué cuentas están sin señal?', '¿hay pantallas libres?', 'traduce hola en inglés', '¿quién no tiene teléfono?', '¿cuál es la falla más común?', '¿Ana Rojas está vencida?']) assert.notEqual((await pedir(f)).intencion, 'guia_falla', f);
});

test('si depende del equipo, lo pregunta', async () => {
  const r = await pedir('no me enciende el aparato');
  assert.match(r.texto, /Qué equipo tiene/);
  assert.equal(r.soporte, undefined);
  assert.equal((await pedir(r.sugerencias[1], r.contexto)).soporte.tipo, 'TV Box: no enciende o se queda en el logo');
});

test('revisa al cliente: equipo, plan, cuenta y lo que ha funcionado', async () => {
  const r = await pedir('a Ana Rojas se le congela la imagen');
  assert.equal(r.soporte.tipo, 'Se congela');
  assert.equal(r.soporte.equipo, 'fire');
  assert.equal(r.soporte.cliente.nombre, 'Ana');
  assert.equal(r.soporte.cliente.telefono, '3000000001');
  assert.doesNotMatch(r.texto, /Ojo/);
  assert.match(r.filas.find(f => f.titulo === 'Lo que más ha funcionado').detalle, /Se liberó memoria \(2 de 3\)/);
  assert.doesNotMatch(JSON.stringify(r), /secret|clave-vieja/);
});

test('avisa primero lo que el cliente no puede arreglar', async () => {
  assert.match((await pedir('Luis Gómez no tiene señal')).texto, /Ojo, su plan venció hace 3 días/);
  assert.match((await pedir('Luis Mora no tiene señal')).texto, /cuenta padre M2 venció/);
  const pedro = await pedir('a Pedro Cano no le llega la señal');
  assert.match(pedro.texto, /otro cliente de su cuenta reportó/);
  assert.equal(pedro.soporte.deCuenta, true);
  // Un control dañado no tiene que ver con el plan
  assert.doesNotMatch((await pedir('Fire TV: el control no responde: Luis Gómez 2')).texto, /Ojo/);
});

test('pide aclarar cuando el nombre es de varios y entiende el ID', async () => {
  const r = await pedir('a Luis se le congela');
  assert.equal(r.sugerencias.length, 2);
  assert.match((await pedir(r.sugerencias[1])).texto, /^Se congela/);
  assert.equal((await pedir('en la pantalla M1-1 se congela')).soporte.cliente.nombre, 'Ana');
});

test('sigue igual: escala y ofrece registrarla', async () => {
  const a = await pedir('a Ana Rojas se le congela');
  const b = await pedir('Sigue igual', a.contexto);
  assert.match(b.texto, /pasa a nivel 2/);
  assert.ok(titulos(b).includes('Memoria llena'));
  const { accion } = await pedir(b.sugerencias[0], b.contexto);
  assert.match(accion.detalle, /Se congela · Ana Rojas \(M1-1\) · hoy/);
  // Ya registrada: no se ofrece repetirla
  const m = await pedir('a Marta Díaz no le llega la señal');
  assert.ok(titulos(m).includes('Ya está registrada'));
  assert.ok(!m.sugerencias.some(s => s.startsWith('Registra')));
  assert.match((await pedir('ya funciona', m.contexto)).texto, /sigue abierta/);
});

test('ya funciona: guarda con qué se arregló, solo si se confirma', async () => {
  const a = await pedir('a Rosa Vega le pide actualizar');
  const b = await pedir('Ya funciona', a.contexto);
  assert.doesNotMatch((await pedir('Ya funciona', (await pedir('a Rosa Vega se le ve borroso')).contexto)).sugerencias[0], /proveedor/);
  assert.ok(b.sugerencias.some(s => /solucionada: Se actualizó la aplicación$/.test(s)));
  const antes = await FallaCuenta.count();
  const { accion } = await pedir(b.sugerencias.find(s => /Se actualizó/.test(s)), b.contexto);
  assert.equal(await FallaCuenta.count(), antes);
  await resolver(accion.id, usuario(), true);
  const f = await FallaCuenta.findOne({ where: { customerId: '6' }, raw: true });
  assert.deepEqual([f.tipo, f.solucion, f.solucionada], ['La aplicación pide actualizar', 'Se actualizó la aplicación', todayStr()]);
  // Una solución que nombra la clave o el pago no se toma como un pedido de verla o de cobrar
  for (const s of ['Se cambió la clave de la cuenta', 'Se reactivó al recibir el pago']) assert.ok((await pedir(`Registra falla Clave o acceso de Rosa Vega 6, solucionada: ${s}`)).accion, s);
  assert.equal((await pedir('dame la clave de la cuenta M1')).intencion, 'accesos');
});

test('sigue la conversación: "se le congela" es del cliente anterior', async () => {
  const a = await pedir('¿cuándo vence Ana Rojas?');
  assert.equal((await pedir('se le congela', a.contexto)).soporte.cliente.nombre, 'Ana');
  assert.equal((await pedir('¿qué hago si se congela?')).soporte.cliente, null);
});
