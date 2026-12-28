// Fallas y soporte: reportes de clientes y caídas de cuentas padre, con los
// datos para saber qué cuentas dan problemas y qué bajas vinieron después.
// Los resúmenes se arman en la página (client: pages/admin/fallas/resumen.js),
// porque cambian con los filtros.
const { FallaCuenta, AvisoFalla, CuentaPadre, Planificador, Baja } = require('../models');
const { todayStr } = require('../utils/dateUtils');
const { categoriaMotivo } = require('../utils/motivosBaja');
const { GRUPOS_FALLA, TIPOS_FALLA, GRUPOS_CAUSA, CAUSAS_FALLA, CAUSAS_PROBABLES, GRUPOS_SOLUCION, SOLUCIONES_PROBABLES, GUIA_FALLA, origenDe } = require('../utils/catalogoFallas');

const enUso = (p) => !!p.nickname && !/libre/i.test(p.nickname);
const nombreCompleto = (p) => [p.nombre, p.apellido].map(v => String(v || '').trim()).filter(Boolean).join(' ') || p.nickname || null;
const porId = (a, b) => a.localeCompare(b, 'es', { numeric: true });

// Aquí nunca viajan usuario ni contraseña de la cuenta
async function pantallasEnUso(where = {}) {
  const l = await Planificador.findAll({ where, attributes: ['idPantalla', 'cuentaId', 'customerId', 'nombre', 'apellido', 'nickname', 'pantallas'], raw: true });
  return l.filter(enUso);
}

async function fallasCuenta() {
  const [fallas, cuentas, pantallas, bajas, avisos] = await Promise.all([
    FallaCuenta.findAll({ order: [['fecha', 'DESC'], ['id', 'DESC']], raw: true }),
    CuentaPadre.findAll({ attributes: ['cuentaId'], raw: true }),
    pantallasEnUso(),
    Baja.findAll({ attributes: ['idBaja', 'customerId', 'nombre', 'apellido', 'nickname', 'fechaBaja', 'motivo'], raw: true }),
    AvisoFalla.findAll({ attributes: ['fallaId', 'clave', 'etapa'], raw: true }),
  ]);
  const claves = (id, etapa) => avisos.filter(a => a.fallaId === id && a.etapa === etapa).map(a => a.clave);
  return {
    hoy: todayStr(), tipos: TIPOS_FALLA, gruposTipos: GRUPOS_FALLA,
    causas: CAUSAS_FALLA, gruposCausas: GRUPOS_CAUSA, causasProbables: CAUSAS_PROBABLES,
    gruposSoluciones: GRUPOS_SOLUCION, solucionesProbables: SOLUCIONES_PROBABLES, guias: GUIA_FALLA,
    fallas: fallas.map((f) => {
      const avisados = claves(f.id, 'aviso'), contados = claves(f.id, 'arreglada');
      return { ...f, origen: origenDe(f), clientes: f.clientes ? JSON.parse(f.clientes) : [], avisados: avisados.length, porContar: avisados.filter(c => !contados.includes(c)).length };
    }),
    cuentas: cuentas.map(c => c.cuentaId).sort(porId),
    pantallas: pantallas.map(p => ({ idPantalla: p.idPantalla, cuentaId: p.cuentaId, customerId: p.customerId, nickname: p.nickname, pantallas: Number(p.pantallas) || 1, cliente: nombreCompleto(p) }))
      .sort((a, b) => a.cliente.localeCompare(b.cliente, 'es') || porId(a.idPantalla, b.idPantalla)),
    // Un cambio de cuenta no es un cliente que se fue
    bajas: bajas.filter(b => b.fechaBaja).map(b => ({ idBaja: b.idBaja, customerId: b.customerId, cliente: nombreCompleto(b), fechaBaja: b.fechaBaja, motivo: b.motivo, clave: categoriaMotivo(b.motivo).clave }))
      .filter(b => b.clave !== 'cambio_cuenta'),
  };
}

module.exports = { TIPOS_FALLA, CAUSAS_FALLA, nombreCompleto, pantallasEnUso, fallasCuenta };
