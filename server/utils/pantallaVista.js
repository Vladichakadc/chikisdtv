// Pantalla del Planificador como la ve el navegador: con sus días y estado
// calculados y sin la contraseña.
const { calcDias: calcDiasDB, alertaFromDias, estadoFromDias, esCortesia } = require('./planificadorAlerta');

// Las contraseñas de cuentas padre NO viajan en las cargas del Planificador:
// el navegador las pide solo cuando el admin decide verlas
// (POST /planificador/credenciales), y cada acceso queda en la bitácora.
function sinPassword(p) {
  if (!p) return p;
  const { password, ...resto } = p;
  return { ...resto, tienePassword: !!password };
}

function enrichPantalla(raw) {
  const diasVencimiento     = calcDiasDB(raw.finalizacion);
  const diasVencimientoReal = calcDiasDB(raw.duracionReal);
  return {
    ...raw,
    diasVencimiento,
    diasVencimientoReal,
    estado:     estadoFromDias(diasVencimiento),
    estadoReal: estadoFromDias(diasVencimientoReal),
    alerta:     '',
    cortesia:   esCortesia(raw.cortesia),
    alertaReal: alertaFromDias(diasVencimientoReal, raw.cortesia),
  };
}

module.exports = { sinPassword, enrichPantalla };
