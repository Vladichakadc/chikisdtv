// Fallas y soporte: reportes de clientes y caídas de cuentas padre, con los
// datos para saber qué cuentas dan problemas y qué bajas vinieron después.
// Los resúmenes se arman en la página (client: pages/admin/fallas/resumen.js),
// porque cambian con los filtros.
const { FallaCuenta, AvisoFalla, CuentaPadre, Planificador, Baja } = require('../models');
const { todayStr } = require('../utils/dateUtils');
const { fechaValida } = require('../utils/validaciones');
const { categoriaMotivo } = require('../utils/motivosBaja');
const { GRUPOS_FALLA, TIPOS_FALLA, GRUPOS_CAUSA, CAUSAS_FALLA, CAUSAS_PROBABLES, GRUPOS_SOLUCION, SOLUCIONES_PROBABLES, GUIA_FALLA, origenDe, lugarFalla } = require('../utils/catalogoFallas');

const { equiposPorCliente } = require('./equipoCliente');

const enUso = (p) => !!p.nickname && !/libre/i.test(p.nickname);
const nombreCompleto = (p) => [p.nombre, p.apellido].map(v => String(v || '').trim()).filter(Boolean).join(' ') || p.nickname || null;
const porId = (a, b) => a.localeCompare(b, 'es', { numeric: true });

// Aquí nunca viajan usuario ni contraseña de la cuenta
async function pantallasEnUso(where = {}) {
  const l = await Planificador.findAll({ where, attributes: ['idPantalla', 'cuentaId', 'customerId', 'nombre', 'apellido', 'nickname', 'pantallas'], raw: true });
  return l.filter(enUso);
}

async function fallasCuenta() {
  const [fallas, cuentas, pantallas, bajas, avisos, equipos] = await Promise.all([
    FallaCuenta.findAll({ order: [['fecha', 'DESC'], ['id', 'DESC']], raw: true }),
    CuentaPadre.findAll({ attributes: ['cuentaId'], raw: true }),
    pantallasEnUso(),
    Baja.findAll({ attributes: ['idBaja', 'customerId', 'nombre', 'apellido', 'nickname', 'fechaBaja', 'motivo'], raw: true }),
    AvisoFalla.findAll({ attributes: ['fallaId', 'clave', 'etapa'], raw: true }),
    equiposPorCliente(),
  ]);
  const equipoDe = (id) => equipos.get(String(id ?? '').trim()) || null;
  const claves = (id, etapa) => avisos.filter(a => a.fallaId === id && a.etapa === etapa).map(a => a.clave);
  return {
    hoy: todayStr(), tipos: TIPOS_FALLA, gruposTipos: GRUPOS_FALLA,
    causas: CAUSAS_FALLA, gruposCausas: GRUPOS_CAUSA, causasProbables: CAUSAS_PROBABLES,
    gruposSoluciones: GRUPOS_SOLUCION, solucionesProbables: SOLUCIONES_PROBABLES, guias: GUIA_FALLA,
    fallas: fallas.map((f) => {
      // Preguntarle si ya quedó también es haberle escrito
      const preguntados = claves(f.id, 'confirmar'), avisados = [...new Set([...claves(f.id, 'aviso'), ...preguntados])], contados = claves(f.id, 'arreglada');
      return { ...f, origen: origenDe(f), lugar: lugarFalla(f), equipo: equipoDe(f.customerId), clientes: f.clientes ? JSON.parse(f.clientes) : [], avisados: avisados.length, preguntados: preguntados.length, porContar: avisados.filter(c => !contados.includes(c)).length };
    }),
    cuentas: cuentas.map(c => c.cuentaId).sort(porId),
    pantallas: pantallas.map(p => ({ idPantalla: p.idPantalla, cuentaId: p.cuentaId, customerId: p.customerId, nickname: p.nickname, pantallas: Number(p.pantallas) || 1, cliente: nombreCompleto(p), equipo: equipoDe(p.customerId) }))
      .sort((a, b) => a.cliente.localeCompare(b.cliente, 'es') || porId(a.idPantalla, b.idPantalla)),
    // Un cambio de cuenta no es un cliente que se fue
    bajas: bajas.filter(b => b.fechaBaja).map(b => ({ idBaja: b.idBaja, customerId: b.customerId, cliente: nombreCompleto(b), fechaBaja: b.fechaBaja, motivo: b.motivo, clave: categoriaMotivo(b.motivo).clave }))
      .filter(b => b.clave !== 'cambio_cuenta'),
  };
}

const texto = (v, max = 200) => String(v ?? '').trim().slice(0, max) || null;
const pasada = (v) => fechaValida(v) && v <= todayStr();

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

// Reporte de un cliente (`idPantalla`) o falla general, que puede afectar
// varias cuentas: en ese caso queda un registro por cada una.
// Devuelve { status, error } o { ids }
async function registrarFalla(body, usuarioEmail) {
  const { error, d } = leerFalla(body || {});
  if (error) return { status: 400, error };

  if (body.idPantalla) {
    const [p] = await pantallasEnUso({ idPantalla: String(body.idPantalla) });
    if (!p) return { status: 400, error: 'Esa pantalla ya no tiene cliente. Recarga la página' };
    const falla = await FallaCuenta.create({
      ...d, cuentaId: p.cuentaId, idPantalla: p.idPantalla, customerId: p.customerId, cliente: nombreCompleto(p),
      clientes: JSON.stringify(p.customerId ? [p.customerId] : []), pantallas: Number(p.pantallas) || 1, usuarioEmail,
    });
    return { ids: [falla.id] };
  }

  const ids = Array.isArray(body.cuentas) ? [...new Set(body.cuentas.map(String))] : [];
  if (!ids.length) return { status: 400, error: 'Elige el cliente o al menos una cuenta padre' };
  if (await CuentaPadre.count({ where: { cuentaId: ids } }) !== ids.length) return { status: 400, error: 'Una de las cuentas ya no existe. Recarga la página' };
  const usadas = await pantallasEnUso({ cuentaId: ids });
  const creadas = await FallaCuenta.bulkCreate(ids.map((cuentaId) => {
    const suyas = usadas.filter(p => p.cuentaId === cuentaId);
    return {
      ...d, cuentaId, usuarioEmail, pantallas: suyas.reduce((n, p) => n + (Number(p.pantallas) || 1), 0),
      clientes: JSON.stringify([...new Set(suyas.map(p => p.customerId).filter(Boolean))]),
    };
  }));
  return { ids: creadas.map(f => f.id) };
}

module.exports = { leerFalla, registrarFalla, TIPOS_FALLA, CAUSAS_FALLA, nombreCompleto, pantallasEnUso, fallasCuenta };
