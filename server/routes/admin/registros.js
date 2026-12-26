// Registros que se llevan a mano: ofertas de regreso y fallas por cuenta padre.
const express = require('express');
const router = express.Router();
const { Baja, OfertaRegreso, FallaCuenta, AvisoFalla, CuentaPadre } = require('../../models');
const asyncHandler = require('../../middleware/asyncHandler');
const { fechaValida } = require('../../utils/validaciones');
const { todayStr } = require('../../utils/dateUtils');
const { TIPOS_FALLA, CAUSAS_FALLA, fallasCuenta, nombreCompleto, pantallasEnUso } = require('../../services/fallasCuenta');
const { ETAPAS, CANALES, datosAvisoFallas } = require('../../services/avisoFallas');

const MEDIOS = ['WhatsApp', 'Copiada', 'Llamada', 'En persona', 'Otro'];
const RESPUESTAS = ['interesado', 'no'];
const texto = (v, max = 200) => String(v ?? '').trim().slice(0, max) || null;
const vacio = (v) => v === '' || v == null;
const pasada = (v) => fechaValida(v) && v <= todayStr();

// ── Ofertas de regreso (se leen con GET /bajas/retencion) ───────────────────
function leerOferta(body) {
  const d = {
    idBaja: texto(body.idBaja), fecha: String(body.fecha || todayStr()),
    descuento: vacio(body.descuento) ? null : Number(body.descuento), plan: texto(body.plan, 60),
    valor: vacio(body.valor) ? null : Math.round(Number(body.valor)),
    validaHasta: body.validaHasta ? String(body.validaHasta) : null,
    medio: String(body.medio || ''), respuesta: body.respuesta || null, nota: texto(body.nota),
  };
  if (!d.idBaja) return { error: 'Falta la baja a la que pertenece la oferta' };
  if (!pasada(d.fecha)) return { error: 'La fecha de la oferta no es válida o es futura' };
  if (d.descuento != null && !(Number.isInteger(d.descuento) && d.descuento >= 0 && d.descuento <= 100)) return { error: 'El descuento debe estar entre 0 y 100' };
  if (d.valor != null && !(d.valor >= 0)) return { error: 'El valor debe ser un número mayor o igual a 0' };
  if (d.validaHasta && (!fechaValida(d.validaHasta) || d.validaHasta < d.fecha)) return { error: 'La fecha límite no puede ser anterior a la oferta' };
  if (!MEDIOS.includes(d.medio)) return { error: 'Elige cómo le hiciste la oferta' };
  if (d.respuesta && !RESPUESTAS.includes(d.respuesta)) return { error: 'La respuesta no es válida' };
  return { d };
}

// Una oferta por baja y día: si se reenvía el mismo día se actualiza la que hay
router.post('/ofertas-regreso', asyncHandler(async (req, res) => {
  const { error, d } = leerOferta(req.body || {});
  if (error) return res.status(400).json({ error });
  if (!await Baja.count({ where: { idBaja: d.idBaja } })) return res.status(404).json({ error: 'Baja no encontrada' });
  const previa = await OfertaRegreso.findOne({ where: { idBaja: d.idBaja, fecha: d.fecha } });
  if (previa) return res.json(await previa.update({ ...d, respuesta: d.respuesta || previa.respuesta, nota: d.nota || previa.nota }));
  res.status(201).json(await OfertaRegreso.create({ ...d, usuarioEmail: req.user?.email }));
}));

// Marcas "Oferta enviada" que antes se guardaban solo en el navegador
router.post('/ofertas-regreso/importar', asyncHandler(async (req, res) => {
  const marcas = Object.entries(req.body?.marcas || {}).slice(0, 2000)
    .filter(([, f]) => fechaValida(f)).map(([idBaja, f]) => ({ idBaja, fecha: f > todayStr() ? todayStr() : f }));
  const [bajas, hechas] = await Promise.all([
    Baja.findAll({ where: { idBaja: marcas.map(m => m.idBaja) }, attributes: ['idBaja'], raw: true }),
    OfertaRegreso.findAll({ where: { idBaja: marcas.map(m => m.idBaja) }, attributes: ['idBaja', 'fecha'], raw: true }),
  ]);
  const existe = new Set(bajas.map(b => b.idBaja)), ya = new Set(hechas.map(o => `${o.idBaja}|${o.fecha}`));
  const nuevas = marcas.filter(m => existe.has(m.idBaja) && !ya.has(`${m.idBaja}|${m.fecha}`));
  await OfertaRegreso.bulkCreate(nuevas.map(m => ({ ...m, medio: 'WhatsApp', nota: 'Enviada antes de llevar este registro', usuarioEmail: req.user?.email })));
  res.json({ importadas: nuevas.length });
}));

router.patch('/ofertas-regreso/:id', asyncHandler(async (req, res) => {
  const oferta = await OfertaRegreso.findByPk(req.params.id);
  if (!oferta) return res.status(404).json({ error: 'Oferta no encontrada' });
  const respuesta = req.body?.respuesta || null;
  if (respuesta && !RESPUESTAS.includes(respuesta)) return res.status(400).json({ error: 'La respuesta no es válida' });
  res.json(await oferta.update({ respuesta }));
}));

router.delete('/ofertas-regreso/:id', asyncHandler(async (req, res) => {
  if (!await OfertaRegreso.destroy({ where: { id: req.params.id } })) return res.status(404).json({ error: 'Oferta no encontrada' });
  res.json({ ok: true });
}));

// ── Fallas y soporte ────────────────────────────────────────────────────────
function leerFalla(body) {
  const d = {
    fecha: String(body.fecha || ''), tipo: String(body.tipo || ''), detalle: texto(body.detalle),
    solucionada: body.solucionada ? String(body.solucionada) : null, causa: body.causa || null, solucion: texto(body.solucion),
  };
  if (!pasada(d.fecha)) return { error: 'La fecha de la falla no es válida o es futura' };
  if (!TIPOS_FALLA.includes(d.tipo)) return { error: 'Elige qué pasó' };
  if (d.causa && !CAUSAS_FALLA.includes(d.causa)) return { error: 'La causa no es válida' };
  if (d.solucionada && (!pasada(d.solucionada) || d.solucionada < d.fecha)) return { error: 'La fecha de solución debe estar entre el día de la falla y hoy' };
  return { d };
}

router.get('/fallas-cuenta', asyncHandler(async (_req, res) => res.json(await fallasCuenta())));

// Avisos por WhatsApp a los afectados. ?ids=1,2 si la falla cubre varias cuentas
const idsFalla = (v) => [...new Set((Array.isArray(v) ? v : String(v || '').split(',')).map(Number))].filter(n => Number.isInteger(n) && n > 0);

router.get('/fallas-cuenta/avisos', asyncHandler(async (req, res) => {
  const ids = idsFalla(req.query.ids);
  const datos = ids.length ? await datosAvisoFallas(ids) : null;
  if (!datos) return res.status(404).json({ error: 'Falla no encontrada' });
  res.json(datos);
}));

router.post('/fallas-cuenta/avisos', asyncHandler(async (req, res) => {
  const { clave, etapa, canal } = req.body || {};
  const ids = idsFalla(req.body?.ids);
  if (!/^[cp]:.{1,60}$/.test(String(clave || '')) || !ETAPAS.includes(etapa) || !CANALES.includes(canal)) return res.status(400).json({ error: 'El aviso no es válido' });
  if (!ids.length || await FallaCuenta.count({ where: { id: ids } }) !== ids.length) return res.status(404).json({ error: 'Falla no encontrada' });
  await AvisoFalla.bulkCreate(ids.map(fallaId => ({ fallaId, clave, etapa, canal, usuarioEmail: req.user?.email })), { ignoreDuplicates: true });
  res.status(201).json({ ok: true });
}));

// Reporte de un cliente (`idPantalla`) o falla general, que puede afectar
// varias cuentas: en ese caso queda un registro por cada una
router.post('/fallas-cuenta', asyncHandler(async (req, res) => {
  const { error, d } = leerFalla(req.body || {});
  if (error) return res.status(400).json({ error });
  const usuarioEmail = req.user?.email;

  if (req.body.idPantalla) {
    const [p] = await pantallasEnUso({ idPantalla: String(req.body.idPantalla) });
    if (!p) return res.status(400).json({ error: 'Esa pantalla ya no tiene cliente. Recarga la página' });
    const falla = await FallaCuenta.create({
      ...d, cuentaId: p.cuentaId, idPantalla: p.idPantalla, customerId: p.customerId, cliente: nombreCompleto(p),
      clientes: JSON.stringify(p.customerId ? [p.customerId] : []), pantallas: Number(p.pantallas) || 1, usuarioEmail,
    });
    return res.status(201).json({ registradas: 1, ids: [falla.id] });
  }

  const ids = Array.isArray(req.body.cuentas) ? [...new Set(req.body.cuentas.map(String))] : [];
  if (!ids.length) return res.status(400).json({ error: 'Elige el cliente o al menos una cuenta padre' });
  if (await CuentaPadre.count({ where: { cuentaId: ids } }) !== ids.length) return res.status(400).json({ error: 'Una de las cuentas ya no existe. Recarga la página' });
  const usadas = await pantallasEnUso({ cuentaId: ids });
  const creadas = await FallaCuenta.bulkCreate(ids.map((cuentaId) => {
    const suyas = usadas.filter(p => p.cuentaId === cuentaId);
    return {
      ...d, cuentaId, usuarioEmail, pantallas: suyas.reduce((n, p) => n + (Number(p.pantallas) || 1), 0),
      clientes: JSON.stringify([...new Set(suyas.map(p => p.customerId).filter(Boolean))]),
    };
  }));
  res.status(201).json({ registradas: creadas.length, ids: creadas.map(f => f.id) });
}));

router.put('/fallas-cuenta/:id', asyncHandler(async (req, res) => {
  const falla = await FallaCuenta.findByPk(req.params.id);
  if (!falla) return res.status(404).json({ error: 'Falla no encontrada' });
  const { error, d } = leerFalla({ ...falla.get(), ...req.body });
  if (error) return res.status(400).json({ error });
  res.json(await falla.update(d));
}));

router.delete('/fallas-cuenta/:id', asyncHandler(async (req, res) => {
  if (!await FallaCuenta.destroy({ where: { id: req.params.id } })) return res.status(404).json({ error: 'Falla no encontrada' });
  await AvisoFalla.destroy({ where: { fallaId: req.params.id } });
  res.json({ ok: true });
}));

module.exports = router;
