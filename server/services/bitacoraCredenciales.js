// Deja constancia de quién vio contraseñas, cuándo y para qué. Si no se puede
// guardar, avisa en el registro del servidor sin frenar la consulta.
const { AccesoCredencial } = require('../models');

const MAX_IDS = 1000;

// ids: idPantalla de cada contraseña mostrada (cuentaId al exportar Cuentas Padre)
async function registrarAccesoCredencial(req, motivo, ids) {
  try {
    await AccesoCredencial.create({
      usuarioId:    req.user?.id ?? null,
      usuarioEmail: req.user?.email ?? null,
      motivo,
      cantidad:     ids.length,
      idPantallas:  JSON.stringify(ids.slice(0, MAX_IDS)),
      ip:           req.ip || null,
    });
  } catch (e) {
    console.warn('[CREDENCIALES] No se pudo registrar el acceso:', e.message);
  }
}

module.exports = { registrarAccesoCredencial };
