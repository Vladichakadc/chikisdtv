// Asistente interno (server/bot). La sesión de administrador ya la validó
// routes/admin/index.js. Va antes de la invalidación de caché porque preguntar
// no cambia datos; al confirmar una acción la limpia bot/acciones.js.
const express = require('express');
const router = express.Router();
const VOZ_POR_MINUTO = 60; // va frase por frase
const { rateLimit } = require('express-rate-limit');
const asyncHandler = require('../../middleware/asyncHandler');
const { filasParaExcel, responder } = require('../../bot');
const { crearExcel, enviarExcel, fechaCorta } = require('../../utils/excelCorporativo');
const { todayStr } = require('../../utils/dateUtils');
const { vocabulario } = require('../../bot/vocabulario');
const { resolver } = require('../../bot/acciones');
const { datosAvisoCredenciales } = require('../../services/avisoCredenciales');
const { registrarAccesoCredencial } = require('../../services/bitacoraCredenciales');
const { consultas } = require('../../bot/consultas');
const { opinar } = require('../../bot/opiniones');
const { preguntasDe } = require('../../bot/porPagina');
const { comentarios } = require('../../bot/comentarios');
const { presentar } = require('../../bot/recordar');
const { cambiarRecordatorio, pendientes } = require('../../services/recordatoriosPersonales');
const { puntosDeHoy } = require('../../bot/resumenDia');
const { MAX_VOZ, hayVoz, hablar, calentar } = require('../../voz');
const { MAX_TEXTO, POR_MINUTO, ACCIONES_POR_MINUTO, activo, permiteAcciones, permiteClaves } = require('../../bot/limites');

// Por persona, no por IP: el equipo puede compartir la misma conexión
const limitar = (max) => rateLimit({
  windowMs: 60 * 1000, max, standardHeaders: true, legacyHeaders: false,
  keyGenerator: (req) => `u:${req.user.id}`,
  message: { error: 'Vas muy rápido. Espera un minuto y vuelve a intentar.' },
});

router.use('/asistente', (_req, res, next) => (activo() ? next() : res.status(503).json({ error: 'El asistente está apagado.' })));

router.post('/asistente/mensaje', limitar(POR_MINUTO), asyncHandler(async (req, res) => {
  const { texto, contexto } = req.body || {}, ruta = typeof req.body?.ruta === 'string' ? req.body.ruta.slice(0, 80).replace(/\/+$/, '') : undefined;
  if (typeof texto !== 'string' || !texto.trim()) return res.status(400).json({ error: 'Escribe una pregunta' });
  if (texto.length > MAX_TEXTO) return res.status(400).json({ error: `Escribe máximo ${MAX_TEXTO} letras` });
  res.json(await responder(texto.trim(), req.user, contexto, { ruta, zona: typeof req.body?.zona === 'string' ? req.body.zona.slice(0, 60) : undefined }));
}));

// Una lista del chat completa, en Excel. Llega el contexto de la respuesta, no las filas
const DE_CLIENTES = [['titulo', 'Cliente', 30], ['id', 'ID', 10], ['telefono', 'Teléfono', 18], ['detalle', 'Detalle', 34], ['plan', 'Plan', 18], ['pantallas', 'Pantallas', 12, 'entero'], ['vence', 'Vence', 13, 'fecha'], ['debe', 'Debe COP', 14, 'cop'], ['debeUSD', 'Debe USD', 13, 'usd'], ['ciudad', 'Ciudad', 18], ['pais', 'País', 16]];
const DE_OTROS = [['titulo', 'Concepto', 36], ['detalle', 'Detalle', 60]];
router.post('/asistente/excel', limitar(ACCIONES_POR_MINUTO), asyncHandler(async (req, res) => {
  const r = await filasParaExcel(req.body?.contexto);
  if (!r) return res.status(400).json({ error: 'Esa lista ya no se puede bajar. Vuelve a pedirla.' });
  const hoy = todayStr(), n = r.filas.length;
  await enviarExcel(res, crearExcel({
    hoja: 'Lista', titulo: r.titulo, subtitulo: `Generado ${fechaCorta(hoy)} · ${n} ${n === 1 ? 'fila' : 'filas'}`, filas: r.filas,
    columnas: (r.deClientes ? DE_CLIENTES : DE_OTROS).map(([clave, titulo, ancho, tipo]) => ({ titulo, ancho, tipo, valor: f => f[clave] })),
  }), `Lista_${hoy}`);
}));

// Lo que el micrófono local necesita para reconocer nombres y códigos
router.get('/asistente/vocabulario', limitar(POR_MINUTO), asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'no-store').json({ frases: await vocabulario() });
}));

// La página abierta, si es una del menú
const rutaDe = (req) => (typeof req.query.ruta === 'string' ? req.query.ruta.slice(0, 80).replace(/\/+$/, '') : undefined);

// Lo más importante de hoy, para verlo al abrir sin preguntar
router.get('/asistente/resumen', limitar(POR_MINUTO), asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store').json({ puntos: await puntosDeHoy(), preguntas: preguntasDe(rutaDe(req)) });
}));

// Lo que Chiki va comentando mientras anda por la página
router.get('/asistente/comentarios', limitar(POR_MINUTO), asyncHandler(async (req, res) => {
  const zona = typeof req.query.zona === 'string' ? req.query.zona.slice(0, 60) : undefined;
  res.set('Cache-Control', 'no-store').json({ comentarios: await comentarios({ zona, ruta: rutaDe(req) }) });
}));

// Pulgar arriba o abajo. Solo se guarda el tema y, si estuvo mal, la pregunta sin datos
router.post('/asistente/opinion', limitar(POR_MINUTO), asyncHandler(async (req, res) => {
  const { intencion, util, pregunta } = req.body || {};
  if (typeof util !== 'boolean' || typeof intencion !== 'string' || !Object.hasOwn(consultas, intencion)) return res.status(400).json({ error: 'Falta la opinión' });
  res.json({ guardada: await opinar({ intencion, util, pregunta: typeof pregunta === 'string' ? pregunta.slice(0, MAX_TEXTO) : null }) });
}));

// La voz de Chiki. Preguntar si está la va alistando, para que hable sin demora
router.get('/asistente/voz', limitar(POR_MINUTO), (_req, res) => {
  const lista = hayVoz();
  if (lista) calentar();
  res.set('Cache-Control', 'no-store').json({ lista });
});
router.post('/asistente/voz', limitar(VOZ_POR_MINUTO), asyncHandler(async (req, res) => {
  const texto = typeof req.body?.texto === 'string' ? req.body.texto.trim() : '';
  if (!texto || texto.length > MAX_VOZ) return res.status(400).json({ error: `Manda entre 1 y ${MAX_VOZ} letras` });
  let wav;
  try { wav = await hablar(texto); } catch { return res.status(503).json({ error: 'La voz no está disponible.' }); }
  res.set({ 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' }).send(wav);
}));

// Usuario y contraseña de una cuenta padre, para la tarjeta del chat. Es una
// petición aparte: la clave no pasa por el motor, las respuestas ni sus registros.
// Entra quien ya puede verla en Cuentas Padre, y queda anotado igual que allá.
router.post('/asistente/accesos', limitar(POR_MINUTO), asyncHandler(async (req, res) => {
  if (!permiteClaves()) return res.status(403).json({ error: 'El asistente no muestra claves. Consúltala en Cuentas Padre.' });
  const cuentaId = typeof req.body?.cuentaId === 'string' ? req.body.cuentaId.trim() : '';
  const datos = cuentaId && await datosAvisoCredenciales(cuentaId);
  if (!datos) return res.status(404).json({ error: 'Esa cuenta padre ya no existe.' });
  await registrarAccesoCredencial(req, 'asistente', [datos.cuentaId]);
  res.set('Cache-Control', 'no-store').json({ cuentaId: datos.cuentaId, usuario: datos.usuario, contrasena: datos.contrasena, fechaFin: datos.fechaFin, clientes: datos.clientes });
}));

// Los recordatorios de quien tiene la sesión: el navegador avisa cuando llega la hora
router.get('/asistente/recordatorios', limitar(POR_MINUTO), asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store').json({ recordatorios: presentar(await pendientes(req.user.id)) });
}));
router.post('/asistente/recordatorios/:id', limitar(POR_MINUTO), asyncHandler(async (req, res) => {
  if (!permiteAcciones()) return res.status(403).json({ error: 'El asistente está en modo de solo consulta.' });
  const { status = 200, ...r } = await cambiarRecordatorio(req.params.id, req.user.id, req.body || {});
  res.status(status).json(r);
}));

router.post('/asistente/acciones/:id', limitar(ACCIONES_POR_MINUTO), asyncHandler(async (req, res) => {
  if (!permiteAcciones()) return res.status(403).json({ error: 'El asistente está en modo de solo consulta.' });
  if (typeof req.body?.confirmar !== 'boolean') return res.status(400).json({ error: 'Falta confirmar o cancelar' });
  const { status = 200, ...r } = await resolver(req.params.id, req.user, req.body.confirmar);
  res.status(status).json(r.error ? { error: r.error } : { texto: r.texto });
}));

module.exports = router;
