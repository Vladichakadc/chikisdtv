// Quién ha entrado a la aplicación (página Seguridad)
const express = require('express');
const router = express.Router();
const asyncHandler = require('../../middleware/asyncHandler');
const { FALLIDOS, MUCHOS, fallidosDelDia, listarIngresos } = require('../../services/ingresosSesion');

router.get('/ingresos-sesion', asyncHandler(async (_req, res) => {
  const [l, fallidos] = await Promise.all([listarIngresos(), fallidosDelDia()]);
  res.set('Cache-Control', 'no-store').json({ ingresos: l.map(x => ({ ...x, fallo: FALLIDOS.includes(x.resultado) })), fallidos, alerta: fallidos >= MUCHOS });
}));

module.exports = router;
