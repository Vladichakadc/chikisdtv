const express = require('express');
const router = express.Router();
const { Client, Planificador, Baja, Venta } = require('../../models');
const asyncHandler = require('../../middleware/asyncHandler');
const { conCuentaPadre } = require('../../services/cuentaPadreDatos');
const { importFromExcel } = require('../../services/planificadorImportService');
const { Op } = require('sequelize');
const { siguienteIdBaja } = require('../../services/bajaPlanificador');
const { analisisBajas, leerFiltros } = require('../../services/analisisBajas');
const { retencionBajas } = require('../../services/retencionBajas');
const { MOTIVOS_BAJA } = require('../../utils/motivosBaja');
const { errorBaja } = require('../../utils/validaciones');
const nombresMotivos = MOTIVOS_BAJA.map(m => m.nombre);

// ============ BAJAS CRUD ============

// Generar siguiente ID de baja automáticamente
router.get('/bajas/next-id', asyncHandler(async (_req, res) => {
  res.json({ nextId: await siguienteIdBaja() });
}));

// Análisis de Bajas (services/analisisBajas.js): motivos, ingreso perdido,
// vida antes de la baja, recuperados y bajas sin motivo para clasificar
router.get('/bajas/analisis', asyncHandler(async (req, res) => {
  const filtros = leerFiltros(req.query.filtros);
  if (!filtros) return res.status(400).json({ error: 'Los filtros no son válidos' });
  res.json(await analisisBajas({ filtros }));
}));

// Plan de retención: clientes dados de baja que no han vuelto, con su último
// plan, teléfono y el catálogo activo para armar la oferta de regreso
router.get('/bajas/retencion', asyncHandler(async (_req, res) => {
  res.json(await retencionBajas());
}));

// Clasificar el motivo de una baja ya registrada
router.patch('/bajas/:id/motivo', asyncHandler(async (req, res) => {
  const motivo = String(req.body?.motivo || '').trim();
  if (!nombresMotivos.includes(motivo)) return res.status(400).json({ error: 'Elige un motivo del catálogo.' });
  const baja = await Baja.findByPk(req.params.id);
  if (!baja) return res.status(404).json({ error: 'Baja no encontrada' });
  const observaciones = req.body?.observaciones != null ? String(req.body.observaciones).trim() || null : baja.observaciones;
  await baja.update({ motivo, observaciones });
  res.json(baja);
}));

// Obtener nicknames de clientes activos del Planificador
router.get('/bajas/nicknames', asyncHandler(async (_req, res) => {
  // Auto-importar si está vacío
  let count = await Planificador.count();
  if (count === 0) {
    console.log('[NICKNAMES] Planificador vacío, importando desde Excel...');
    await importFromExcel();
  }

  // Usuario IPTV de cada pantalla: el de su cuenta padre (única fuente)
  const pantallas = await conCuentaPadre(await Planificador.findAll({ raw: true }));
  console.log(`[NICKNAMES] Planificador: ${pantallas.length} registros`);

  // Bajas históricas para enriquecer datos
  let bajasHist = [];
  try { bajasHist = await Baja.findAll({ raw: true }); } catch(e) {}

  const nicknameMap = {};
  pantallas.forEach(p => {
    if (!p.nickname || !p.nickname.trim()) return;
    const nick = p.nickname.trim();

    const data = {
      nickname: nick,
      nombre: p.nombre || '',
      apellido: p.apellido || '',
      customerId: p.customerId || '',
      pantallas: p.pantallas || 1,
      fechaInicio: p.inicio || null,
      idPantalla: p.idPantalla || '',
      cuentaId: p.cuentaId || '',
      cuenta: p.cuenta || '',
    };

    // Tipo Plan calculado desde duración
    const dur = p.duracionPlan != null ? Math.floor(Number(p.duracionPlan)) : null;
    if (dur === 14) data.tipoPlan = 'Plan Anual';
    else if (dur === 7) data.tipoPlan = 'Plan Semestral';
    else if (dur === 1) data.tipoPlan = 'Plan Mensual';
    else if (dur != null) data.tipoPlan = 'REVISAR';

    // Tipo Pantalla derivado del número de pantallas
    const np = p.pantallas || 1;
    data.tipoPantalla = np === 1 ? 'Individual' : np <= 3 ? 'Familiar' : 'Revendedor';

    // Enriquecer con datos de bajas previas
    const hist = bajasHist.find(b => b.nickname && b.nickname.trim() === nick);
    if (hist) {
      data.sku = hist.sku || '';
      data.tipoFire = hist.tipoFire || '';
      data.tipoPlan = hist.tipoPlan || '';
      data.tipoPantalla = hist.tipoPantalla || '';
      data.cuentaDedicada = hist.cuentaDedicada || '';
      data.cortesia = hist.cortesia || '';
      data.devolucion = hist.devolucion || '';
    }

    nicknameMap[nick] = data;
  });

  const result = Object.values(nicknameMap).sort((a, b) => a.nickname.localeCompare(b.nickname));
  console.log(`[NICKNAMES] Devolviendo ${result.length} nicknames`);
  res.json(result);
}));


// Obtener último registro de venta por nickname (para autocompletar SKU / Tipo Fire TV)
router.get('/bajas/last-venta/:nickname', asyncHandler(async (req, res) => {
  const nick = (req.params.nickname || '').trim();
  if (!nick) return res.json(null);

  const venta = await Venta.findOne({
    where: { nickname: nick },
    order: [
      ['fecha', 'DESC'],
      ['createdAt', 'DESC'],
    ],
    attributes: ['sku', 'tipoFire', 'nombre', 'apellido', 'customerId', 'tipoPlan', 'tipoPantalla', 'cuentaDedicada', 'cortesia'],
  });

  res.json(venta || null);
}));

router.get('/bajas', asyncHandler(async (_req, res) => {
  const bajas = await Baja.findAll({
    include: [{ model: Client, as: 'client', attributes: ['id', 'name', 'email', 'phone'], required: false }],
    order: [['createdAt', 'DESC']]
  });
  res.json(bajas);
}));

router.get('/bajas/:id', asyncHandler(async (req, res) => {
  const baja = await Baja.findByPk(req.params.id, {
    include: [{ model: Client, as: 'client' }]
  });
  if (!baja) return res.status(404).json({ error: 'Baja no encontrada' });
  res.json(baja);
}));

router.post('/bajas', asyncHandler(async (req, res) => {
  const errorValidacion = errorBaja(req.body || {}, { nueva: true });
  if (errorValidacion) return res.status(400).json({ error: errorValidacion });
  const { id, ...datos } = req.body; // el id lo asigna la base
  const baja = await Baja.create(datos);
  res.status(201).json(baja);
}));

router.put('/bajas/:id', asyncHandler(async (req, res) => {
  const baja = await Baja.findByPk(req.params.id);
  if (!baja) return res.status(404).json({ error: 'Baja no encontrada' });
  // Solo se revisa lo que cambió: bajas viejas del Excel se siguen pudiendo editar
  const { id, ...datos } = req.body || {};
  const cambiados = Object.fromEntries(Object.entries(datos).filter(([k, v]) => String(v ?? '') !== String(baja.get(k) ?? '')));
  // "Otro motivo" necesita observaciones: se revisan los valores finales de ambos
  if (cambiados.motivo !== undefined || cambiados.observaciones !== undefined) {
    cambiados.motivo = cambiados.motivo !== undefined ? cambiados.motivo : baja.motivo;
    cambiados.observaciones = cambiados.observaciones !== undefined ? cambiados.observaciones : baja.observaciones;
  }
  const errorValidacion = errorBaja(cambiados);
  if (errorValidacion) return res.status(400).json({ error: errorValidacion });
  await baja.update(datos);
  res.json(baja);
}));

router.delete('/bajas/:id', asyncHandler(async (req, res) => {
  await Baja.destroy({ where: { id: req.params.id } });
  res.json({ message: 'Baja eliminada' });
}));

module.exports = router;
