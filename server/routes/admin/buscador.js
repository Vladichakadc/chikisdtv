const router = require('express').Router();
const { asyncHandler } = require('../../middleware/asyncHandler');
const { indiceBuscador } = require('../../services/buscador');
const { enCache } = require('../../utils/cacheDashboard');

// El buscador rápido (Ctrl+K). Cualquier cambio guardado vacía la caché.
router.get('/buscador', asyncHandler(async (req, res) => {
  res.json(await enCache('buscador', () => indiceBuscador()));
}));

module.exports = router;
