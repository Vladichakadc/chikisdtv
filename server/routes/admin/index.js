const express = require('express');
const router = express.Router();
const { verifyToken, requireRole, requireFreshPassword } = require('../../middleware/authMiddleware');

// Todas las rutas de administración requieren rol admin
router.use(verifyToken);
router.use(requireRole('admin'));
// Con la contraseña vencida o temporal no se usa el panel hasta cambiarla
router.use(requireFreshPassword);
router.use(require('./excel'));
router.use(require('./asistente'));
router.use(require('./ingresos'));
// Cualquier escritura exitosa invalida la caché de indicadores del Dashboard
router.use(require('../../utils/cacheDashboard').invalidarTrasEscritura);

router.use(require('./buscador'));
router.use(require('./dashboard'));
router.use(require('./clients'));
router.use(require('./plans'));
router.use(require('./subscriptions'));
router.use(require('./ventasLicencia'));
router.use(require('./ventasEquipos'));
router.use(require('./payments'));
router.use(require('./devices'));
router.use(require('./inventarioEquipos'));
router.use(require('./planificador'));
router.use(require('./cuentasPadre'));
router.use(require('./bajas'));
router.use(require('./costoPantalla'));
router.use(require('./backup'));
router.use(require('./settings'));
router.use(require('./planFinanciero'));
router.use(require('./registros'));

module.exports = router;
