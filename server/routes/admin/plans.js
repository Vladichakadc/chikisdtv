const express = require('express');
const router = express.Router();
const { Plan } = require('../../models');
const asyncHandler = require('../../middleware/asyncHandler');
const { rendimientoPlanes } = require('../../services/rendimientoPlanes');
const { errorPlan } = require('../../utils/validaciones');

// ============ PLANS CRUD ============
router.get('/plans', asyncHandler(async (_req, res) => {
  const plans = await Plan.findAll({ order: [['precio', 'ASC']] });
  res.json(plans);
}));

// Ingresos, renovaciones, base instalada y margen de cada plan
router.get('/plans/performance', asyncHandler(async (_req, res) => res.json(await rendimientoPlanes())));

router.post('/plans', asyncHandler(async (req, res) => {
  const errorValidacion = errorPlan(req.body || {}, { nuevo: true });
  if (errorValidacion) return res.status(400).json({ error: errorValidacion });
  const { id, ...datos } = req.body;
  const plan = await Plan.create(datos);
  res.status(201).json(plan);
}));

router.put('/plans/:id', asyncHandler(async (req, res) => {
  const plan = await Plan.findByPk(req.params.id);
  if (!plan) return res.status(404).json({ error: 'Plan no encontrado' });
  const { id, ...datos } = req.body || {};
  const errorValidacion = errorPlan(datos);
  if (errorValidacion) return res.status(400).json({ error: errorValidacion });
  await plan.update(datos);
  res.json(plan);
}));

router.delete('/plans/:id', asyncHandler(async (req, res) => {
  await Plan.destroy({ where: { id: req.params.id } });
  res.json({ message: 'Plan eliminado' });
}));

module.exports = router;
