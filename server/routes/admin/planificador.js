const express = require('express');
const router = express.Router();
const { debeDesdeAlEditar } = require('../../services/fechaDeuda');
const { Op } = require('sequelize');
const { Planificador, CuentaPadre, Venta, Client, Plan, Recordatorio, AccesoCredencial, TablaCliente, PlanificadorCambio } = require('../../models');
const { registrarCambio, presentar, deshacerCambio, deshacerLote, ConflictoDeshacer } = require('../../services/historialPlanificador');
const { registrarRenovacion, inicioSugerido, ErrorRenovacion } = require('../../services/renovacionService');
const { conCuentaPadre, guardarDatosCuenta, mapaCuentas } = require('../../services/cuentaPadreDatos');
const { buscarUltimosPagos } = require('../../utils/ultimosPagos');
const asyncHandler = require('../../middleware/asyncHandler');
const { crearExcel, enviarExcel, fechaCorta } = require('../../utils/excelCorporativo');
const { todayStr } = require('../../utils/dateUtils');
const { fechaValida, errorEdicionPlanificador } = require('../../utils/validaciones');
const { importFromExcel, autoFixCuentaIdMismatches } = require('../../services/planificadorImportService');
const { autoImportarSiDisponible } = require('../../utils/excelOrigen');
const { sincronizarCuentasPadre, syncPendiente } = require('../../services/sincronizarCuentasPadre');
const { prepararBaja, registrarBaja, ErrorBaja } = require('../../services/bajaPlanificador');
// Reglas únicas de estado (ver utils/planificadorAlerta.js): la alerta se
// recalcula según la fecha vigente y la cortesía es la columna `cortesia`.
const { DIAS_ALERTA, calcDias: calcDiasDB, alertaFromDias, estadoFromDias, varianteDe, esCortesia } = require('../../utils/planificadorAlerta');

const DIAS_ALERTA_CP = 30;

function calcCPVariante(dias) {
  if (dias == null) return 'sin_fecha';
  if (dias <= 0) return 'vencida';
  if (dias <= DIAS_ALERTA_CP) return 'alerta';
  return 'vigente';
}

// Detecta pantallas cuyo cuentaId no coincide con el prefijo de su idPantalla
// DESPUÉS de que autoFixCuentaIdMismatches() ya corrió: lo que queda son filas
// sin CuentaPadre coincidente — requieren revisión manual.
function findCuentaIdMismatches(pantallas) {
  return pantallas
    .filter(p => {
      const prefix = (p.idPantalla || '').split('-')[0];
      return prefix && p.cuentaId && prefix !== p.cuentaId;
    })
    .map(p => ({
      idPantalla: p.idPantalla,
      cuentaId: p.cuentaId,
      cuentaIdEsperado: p.idPantalla.split('-')[0],
    }));
}

// Las contraseñas de cuentas padre NO viajan en las cargas del Planificador:
// el navegador las pide solo cuando el admin decide verlas
// (POST /planificador/credenciales), y cada acceso queda en la bitácora.
function sinPassword(p) {
  if (!p) return p;
  const { password, ...resto } = p;
  return { ...resto, tienePassword: !!password };
}

async function registrarAccesoCredencial(req, motivo, idPantallas) {
  try {
    await AccesoCredencial.create({
      usuarioId:    req.user?.id ?? null,
      usuarioEmail: req.user?.email ?? null,
      motivo,
      cantidad:     idPantallas.length,
      idPantallas:  JSON.stringify(idPantallas.slice(0, 1000)),
      ip:           req.ip || null,
    });
  } catch (e) {
    console.warn('[CREDENCIALES] No se pudo registrar el acceso:', e.message);
  }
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

// Misma regla que la UI (utils/planificadorAlerta.varianteDe)
const getRowVariantExport = (p, diasAlerta) => varianteDe(p, diasAlerta);

// ─── Exportación a Excel ───────────────────────────────────────────────────

const ESTADO_EXCEL = { VIGENTE: 'bien', VENCIDO: 'mal', CORTESIA: 'marca', ALERTA: 'alerta', 'PROXIMO A VENCER': 'alerta' };
const estadoExcel = (v) => (v ? ESTADO_EXCEL[String(v).toUpperCase()] || 'neutro' : null);
const diasExcel = (dias) => (dias == null ? null : dias <= 0 ? 'mal' : dias <= DIAS_ALERTA ? 'alerta' : 'bien');
const mesesPlan = (p) => (p.duracionPlan != null ? Math.floor(Number(p.duracionPlan)) : null);

// Misma lógica de "Tipo Plan" de la tabla (rowHelpers.js: getPlanSortVal)
function tipoPlanExcel(p) {
  if (p.tipoPlan) return p.tipoPlan;
  const d = mesesPlan(p);
  return d == null ? '' : { 14: 'Plan Anual', 7: 'Plan Semestral', 1: 'Plan Mensual' }[d] || 'REVISAR';
}

const COLUMNAS_PLANIFICADOR = [
  { grupo: 'CUENTA', titulo: 'ID Cuenta', ancho: 11, valor: p => p.cuentaId },
  { grupo: 'CUENTA', titulo: 'Cuenta', ancho: 20, valor: p => p.cuenta },
  { grupo: 'CUENTA', titulo: 'Contraseña', ancho: 17, valor: p => p.password },
  { grupo: 'CUENTA', titulo: 'Crédito', ancho: 10, tipo: 'entero', valor: p => p.credito },
  { grupo: 'CUENTA', titulo: 'Inicio', ancho: 13, tipo: 'fecha', valor: p => p.inicio },
  { grupo: 'CUENTA', titulo: 'Fin', ancho: 13, tipo: 'fecha', valor: p => p.finalizacion },
  { grupo: 'CUENTA', titulo: 'Días', ancho: 10, tipo: 'dias', valor: p => p.diasVencimiento, estado: p => diasExcel(p.diasVencimiento) },
  { grupo: 'CUENTA', titulo: 'Estado', ancho: 13, tipo: 'centro', valor: p => p.estado, estado: p => estadoExcel(p.estado) },
  { grupo: 'CLIENTE', titulo: 'Nombre', ancho: 18, valor: p => p.nombre },
  { grupo: 'CLIENTE', titulo: 'Apellido', ancho: 24, valor: p => p.apellido },
  { grupo: 'CLIENTE', titulo: 'Pantalla', ancho: 12, valor: p => p.idPantalla },
  { grupo: 'CLIENTE', titulo: 'ID Cliente', ancho: 12, valor: p => p.customerId },
  { grupo: 'CLIENTE', titulo: 'Nickname', ancho: 20, valor: p => p.nickname },
  { grupo: 'PLAN', titulo: 'Pantallas', ancho: 12, tipo: 'entero', total: 'suma', valor: p => p.pantallas },
  { grupo: 'PLAN', titulo: 'Meses', ancho: 9, tipo: 'entero', valor: mesesPlan },
  { grupo: 'PLAN', titulo: 'Tipo Plan', ancho: 24, valor: tipoPlanExcel, estado: p => (tipoPlanExcel(p) === 'REVISAR' ? 'mal' : null) },
  { grupo: 'PLAN', titulo: 'Inicio Real', ancho: 13, tipo: 'fecha', valor: p => p.inicioReal },
  { grupo: 'PLAN', titulo: 'Fin Real', ancho: 13, tipo: 'fecha', valor: p => p.duracionReal },
  { grupo: 'PLAN', titulo: 'Días Real', ancho: 11, tipo: 'dias', valor: p => p.diasVencimientoReal, estado: p => diasExcel(p.diasVencimientoReal) },
  { grupo: 'PLAN', titulo: 'Estado Real', ancho: 13, tipo: 'centro', valor: p => p.estadoReal, estado: p => estadoExcel(p.estadoReal) },
  { grupo: 'PLAN', titulo: 'Alerta Real', ancho: 19, tipo: 'centro', valor: p => p.alertaReal, estado: p => estadoExcel(p.alertaReal) },
  { grupo: 'DEUDA', titulo: 'Debe', ancho: 9, tipo: 'centro', valor: p => (p.debe ? 'Sí' : ''), estado: p => (p.debe ? 'mal' : null) },
  { grupo: 'DEUDA', titulo: 'Debe COP', ancho: 14, tipo: 'cop', total: 'suma', valor: p => (p.debe ? p.montoDebe || null : null) },
  { grupo: 'DEUDA', titulo: 'Debe USD', ancho: 13, tipo: 'usd', total: 'suma', valor: p => (p.debe ? p.montoDebeUSD || null : null) },
];

// ============ PLANIFICADOR (DB + Excel import) ============

// GET /planificador — lee desde DB, auto-importa desde Excel si está vacía,
// y aplica autocorrección de cuentaId en cada carga (self-healing).
router.get('/planificador', asyncHandler(async (_req, res) => {
  // Lectura pura: las correcciones (autofix de cuentaId, duraciones enteras,
  // pantallas libres de cuentas padre nuevas) corren al arrancar el servidor y
  // tras cada cambio que las necesita — no en cada carga de la página.
  const count = await Planificador.count();
  if (count === 0) await autoImportarSiDisponible(importFromExcel);
  const records = await Planificador.findAll({ order: [['cuentaId', 'ASC'], ['idPantalla', 'ASC']] });
  // Datos de cuenta (usuario, crédito, fechas) desde Cuentas Padre: única fuente
  const cuentas = await mapaCuentas();
  const pantallas = (await conCuentaPadre(records.map(r => r.toJSON()), { cuentas })).map(enrichPantalla);

  // ── Cuentas Padre: estado en tiempo real ────────────────────────────────
  const cps = [...cuentas.values()];
  const cpMap = Object.fromEntries(cps.map(cp => [String(cp.cuentaId).trim(), cp]));

  const cuentasPadreStatus = cps.map(cp => {
    const diasAlFin = calcDiasDB(cp.fechaFin);
    return {
      cuentaId: cp.cuentaId,
      nombre:   cp.nombreUsuario || null,
      fin:      cp.fechaFin      || null,
      diasAlFin,
      variante: calcCPVariante(diasAlFin),
      estado:   cp.estado || null,
    };
  }).sort((a, b) => (a.diasAlFin ?? Infinity) - (b.diasAlFin ?? Infinity));

  // ── Capacidad por cuenta (pantallas totales vs. libres/ocupadas) ────────
  const byAccount = {};
  pantallas.forEach(p => {
    if (!byAccount[p.cuentaId]) byAccount[p.cuentaId] = [];
    byAccount[p.cuentaId].push(p);
  });
  const capacidadPorCuenta = Object.entries(byAccount).map(([cuentaId, rows]) => {
    const cp       = cpMap[cuentaId];
    const capacidad = rows.reduce((s, p) => s + (Number(p.pantallas) || 1), 0);
    const libres    = rows
      .filter(p => getRowVariantExport(p, DIAS_ALERTA) === 'libre')
      .reduce((s, p) => s + (Number(p.pantallas) || 1), 0);
    const ocupadas  = capacidad - libres;
    const diasAlFin = cp ? calcDiasDB(cp.fechaFin) : null;
    return {
      cuentaId,
      nombre:      cp?.nombreUsuario || null,
      diasAlFin,
      varianteCp:  calcCPVariante(diasAlFin),
      capacidad,
      ocupadas,
      libres,
      pctOcupacion: capacidad ? Math.round((ocupadas / capacidad) * 100) : 0,
    };
  }).sort((a, b) => a.cuentaId.localeCompare(b.cuentaId));

  res.json({
    diasAlerta: DIAS_ALERTA,
    pantallas: pantallas.map(sinPassword),
    inconsistencias:     findCuentaIdMismatches(pantallas),
    cuentasPadreStatus,
    capacidadPorCuenta,
    syncPendiente: await syncPendiente(cuentas),
  });
}));

// POST /planificador/sync-cuentas-padre — "Sincronizar CP": agrega pantallas de
// cuentas padre nuevas y devuelve el informe por cuenta (usuario, crédito,
// fechas y estado de la contraseña) de lo que cambió desde la última vez.
router.post('/planificador/sync-cuentas-padre', asyncHandler(async (req, res) => {
  const r = await sincronizarCuentasPadre({ usuarioEmail: req.user?.email });
  if (!r) return res.status(404).json({ error: 'No hay cuentas padre en la base de datos' });
  if (r.creadas) await autoFixCuentaIdMismatches();
  res.json({ ...r, diasAlerta: DIAS_ALERTA });
}));

// Comprobante de pago: último pago de la pantalla en la tabla de ventas
// (módulo Pagos) + teléfono del cliente para reenviarlo por WhatsApp.
// Vínculo con Pagos: idPantalla + customerId, con el nickname como respaldo
// (ver utils/ultimosPagos.js) — renombrar un nickname ya no pierde el pago.
// También devuelve las pantallas del cliente (agrupadas por customerId) con su
// último pago, y el catálogo activo para el mensaje de
// renovación. Todo con un número fijo de consultas (sin N+1). Las contraseñas
// NO se incluyen: se piden aparte con POST /planificador/credenciales.
router.get('/planificador/comprobante/:nickname', asyncHandler(async (req, res) => {
  const nickname   = String(req.params.nickname || '').trim();
  const idPantalla = String(req.query.idPantalla || '').trim();
  let customerId   = String(req.query.customerId || '').trim() || null;

  const filas = customerId
    ? await Planificador.findAll({
        where: {
          customerId,
          nickname: { [Op.and]: [{ [Op.not]: null }, { [Op.ne]: '' }, { [Op.notLike]: '%libre%' }] },
        },
        attributes: ['idPantalla', 'nickname', 'customerId', 'inicioReal', 'duracionReal', 'debe', 'montoDebe', 'montoDebeUSD', 'cuentaId', 'cuenta', 'pantallas'],
        order: [['nickname', 'ASC']],
        raw: true,
      })
    : [];

  // Usuario IPTV de cada pantalla: el de su cuenta padre
  const filasCuenta = await conCuentaPadre(filas);
  filas.forEach((f, i) => { f.cuenta = filasCuenta[i].cuenta; });
  const objetivo = { idPantalla, customerId, nickname };
  const pagos = await buscarUltimosPagos([objetivo, ...filas]);
  const pago = pagos.get(idPantalla || `nick:${nickname}`) || null;

  // Sin customerId en la fila se usa el de la última venta (comportamiento previo)
  if (!customerId) customerId = pago?.customerId || null;
  // Teléfono: el de la ficha del cliente (Client.phone) o el móvil de Tabla
  // Clientes; el país permite poner el indicativo correcto en WhatsApp.
  let telefono = null;
  let pais = null;
  let tipoCliente = null; // Final / Individual / Revendedor → Tipo Pantalla de la venta
  if (customerId) {
    const [cliente, ficha] = await Promise.all([
      Client.findOne({ where: { customerId }, attributes: ['phone'] }),
      TablaCliente.findByPk(customerId, { attributes: ['movil', 'pais', 'tipoCliente'] }),
    ]);
    telefono = (cliente?.phone || '').trim() || (ficha?.movil || '').trim() || null;
    pais = (ficha?.pais || '').trim() || null;
    tipoCliente = (ficha?.tipoCliente || '').trim() || null;
  }

  // Cada pantalla con su último pago. Cuáles entran en el comprobante y cuánto
  // suman se decide en el cliente (planificador/comprobante.js).
  const pantallasDetalle = filas.map((f) => {
    const ultimo = pagos.get(f.idPantalla) || null;
    const dias = calcDiasDB(f.duracionReal);
    return {
      idPantalla:   f.idPantalla,
      nickname:     f.nickname,
      cuentaId:     f.cuentaId,
      cuenta:       f.cuenta,
      pantallas:    f.pantallas,
      inicioPlan:   f.inicioReal,
      finPlan:      f.duracionReal,
      dias,
      debe:         !!f.debe,
      montoDebe:    f.montoDebe,
      montoDebeUSD: f.montoDebeUSD,
      pago:         ultimo ? { idVM: ultimo.idVM, tipoPago: ultimo.tipoPago, tipoPlan: ultimo.tipoPlan, precioVenta: ultimo.precioVenta, medioPago: ultimo.medioPago, fecha: ultimo.fecha, vinculo: ultimo.vinculo } : null,
    };
  });
  const pantallasCliente = Math.max(1, pantallasDetalle.length);

  const catalogo = await Plan.findAll({
    where: { activo: true },
    attributes: ['nombre', 'precio', 'duracionDias', 'numeroPantallas'],
    order: [['numeroPantallas', 'ASC'], ['duracionDias', 'ASC']],
  });

  res.json({ pago, telefono, pais, tipoCliente, pantallasCliente, catalogo, pantallasDetalle });
}));

// POST /planificador/credenciales — devuelve las contraseñas de las pantallas
// pedidas y deja constancia de quién las vio, cuándo y para qué.
const MOTIVOS_CREDENCIAL = new Set(['tabla', 'estatus', 'comprobante', 'edicion']);
router.post('/planificador/credenciales', asyncHandler(async (req, res) => {
  const ids = Array.isArray(req.body?.idPantallas)
    ? [...new Set(req.body.idPantallas.map(v => String(v || '').trim()).filter(Boolean))]
    : [];
  const motivo = String(req.body?.motivo || '').trim();
  if (!ids.length) return res.status(400).json({ error: 'Indica al menos una pantalla (idPantallas).' });
  if (ids.length > 1000) return res.status(400).json({ error: 'Máximo 1000 pantallas por solicitud.' });
  if (!MOTIVOS_CREDENCIAL.has(motivo)) return res.status(400).json({ error: 'Motivo de acceso no válido.' });

  // La contraseña vive (cifrada) en Cuentas Padre; la columna del Planificador
  // es solo respaldo para pantallas cuya cuenta no está en Cuentas Padre.
  const filas = await conCuentaPadre(await Planificador.findAll({ where: { idPantalla: { [Op.in]: ids } }, attributes: ['idPantalla', 'cuentaId', 'password'], raw: true }));
  await registrarAccesoCredencial(req, motivo, filas.map(f => f.idPantalla));
  res.json({ credenciales: Object.fromEntries(filas.map(f => [f.idPantalla, f.password || ''])) });
}));

// GET /planificador/credenciales/accesos — bitácora de accesos (más recientes primero)
router.get('/planificador/credenciales/accesos', asyncHandler(async (req, res) => {
  const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 100));
  const accesos = await AccesoCredencial.findAll({ order: [['createdAt', 'DESC']], limit, raw: true });
  res.json({ accesos: accesos.map(a => ({ ...a, idPantallas: (() => { try { return JSON.parse(a.idPantallas || '[]') } catch { return [] } })() })) });
}));

// POST /planificador/recordatorios — registra un recordatorio/comprobante enviado
const TIPOS_RECORDATORIO  = new Set(['renovacion', 'comprobante', 'cobro']);
const ETAPAS_COBRO = new Set(['antes', 'dia', 'despues']);
const CANALES_RECORDATORIO = new Set(['whatsapp', 'copiado', 'manual']);
router.post('/planificador/recordatorios', asyncHandler(async (req, res) => {
  const idPantalla = String(req.body?.idPantalla || '').trim();
  const tipo  = String(req.body?.tipo || '').trim();
  const canal = String(req.body?.canal || '').trim();
  if (!idPantalla) return res.status(400).json({ error: 'idPantalla es obligatorio.' });
  if (!TIPOS_RECORDATORIO.has(tipo) || !CANALES_RECORDATORIO.has(canal)) {
    return res.status(400).json({ error: 'Tipo o canal de recordatorio no válido.' });
  }
  const etapa = req.body?.etapa ? String(req.body.etapa).trim() : null;
  if (etapa && !ETAPAS_COBRO.has(etapa)) return res.status(400).json({ error: 'Etapa de cobro no válida.' });
  const pantalla = await Planificador.findByPk(idPantalla, { raw: true });
  if (!pantalla) return res.status(404).json({ error: 'Pantalla no encontrada' });

  const dias = calcDiasDB(pantalla.duracionReal);
  const rec = await Recordatorio.create({
    idPantalla,
    nickname:        pantalla.nickname || null,
    customerId:      pantalla.customerId || null,
    tipo,
    canal,
    etapa:           tipo === 'renovacion' ? etapa : null,
    estadoAlEnviar:  estadoFromDias(dias) || null,
    diasAlEnviar:    dias,
    finPlanAlEnviar: pantalla.duracionReal || null,
    usuarioEmail:    req.user?.email || null,
  });
  res.status(201).json({ id: rec.id, idPantalla, tipo, canal, etapa: rec.etapa, createdAt: rec.createdAt });
}));

// DELETE /planificador/recordatorios/:id — desmarca una tarea marcada a mano
// como hecha. Los mensajes enviados no se borran: son el registro del contacto.
router.delete('/planificador/recordatorios/:id', asyncHandler(async (req, res) => {
  const rec = await Recordatorio.findByPk(req.params.id);
  if (!rec) return res.status(404).json({ error: 'Registro no encontrado' });
  if (rec.canal !== 'manual') return res.status(400).json({ error: 'Solo se puede desmarcar lo que se marcó a mano.' });
  await rec.destroy();
  res.json({ message: 'Tarea pendiente de nuevo' });
}));

// GET /planificador/recordatorios/resumen?dias=30 — último recordatorio de
// renovación por pantalla + efectividad: de las pantallas recordadas en la
// ventana, cuántas renovaron después (su fin de plan se movió hacia adelante).
router.get('/planificador/recordatorios/resumen', asyncHandler(async (req, res) => {
  const dias = Math.min(365, Math.max(1, Number(req.query.dias) || 30));
  const desde = new Date(Date.now() - dias * 86400000);
  const recs = await Recordatorio.findAll({
    where: { tipo: 'renovacion', createdAt: { [Op.gte]: desde } },
    order: [['createdAt', 'ASC']],
    raw: true,
  });

  const ultimos = {};
  const primeroPorPantalla = {};
  for (const r of recs) {
    if (!primeroPorPantalla[r.idPantalla]) primeroPorPantalla[r.idPantalla] = r;
    ultimos[r.idPantalla] = { fecha: r.createdAt, canal: r.canal, total: (ultimos[r.idPantalla]?.total || 0) + 1 };
  }

  const ids = Object.keys(primeroPorPantalla);
  const actuales = ids.length
    ? await Planificador.findAll({ where: { idPantalla: { [Op.in]: ids } }, attributes: ['idPantalla', 'duracionReal'], raw: true })
    : [];
  const finActual = Object.fromEntries(actuales.map(a => [a.idPantalla, a.duracionReal]));
  const renovaron = ids.filter(id => {
    const antes = primeroPorPantalla[id].finPlanAlEnviar;
    const ahora = finActual[id];
    return ahora && (!antes || String(ahora) > String(antes));
  });
  renovaron.forEach(id => { if (ultimos[id]) ultimos[id].renovo = true; });

  // Secuencia de cobro: etapas ya enviadas en el CICLO actual de la pantalla
  // (recordatorios cuyo fin de plan al enviar es el fin de plan vigente). Si
  // la pantalla renovó, su ciclo cambió y la secuencia vuelve a empezar.
  for (const r of recs) {
    if (!r.etapa || !ultimos[r.idPantalla]) continue;
    if (String(r.finPlanAlEnviar || '') !== String(finActual[r.idPantalla] || '')) continue;
    const u = ultimos[r.idPantalla];
    u.etapas = [...new Set([...(u.etapas || []), r.etapa])];
  }

  res.json({
    dias,
    ultimos,
    efectividad: {
      enviados:  recs.length,
      pantallas: ids.length,
      renovaron: renovaron.length,
      tasa:      ids.length ? Math.round((renovaron.length / ids.length) * 100) : 0,
    },
  });
}));

// ── Renovación en un paso ───────────────────────────────────────────────
// GET /planificador/renovar/opciones — planes y medios de pago usados en Pagos
// + catálogo activo, para el formulario "Registrar renovación".
router.get('/planificador/renovar/opciones', asyncHandler(async (_req, res) => {
  const distintos = async (col) => (await Venta.findAll({
    attributes: [[Venta.sequelize.fn('DISTINCT', Venta.sequelize.col(col)), col]],
    where: { [col]: { [Op.and]: [{ [Op.not]: null }, { [Op.ne]: '' }] } },
    raw: true,
  })).map(r => String(r[col]).trim()).filter(Boolean);
  const [tiposPlan, mediosPago, skus, tiposFire, tiposPantalla, catalogo, skuFire] = await Promise.all([
    distintos('tipoPlan'),
    distintos('medioPago'),
    distintos('sku'),
    distintos('tipoFire'),
    distintos('tipoPantalla'),
    Plan.findAll({ where: { activo: true }, attributes: ['nombre', 'precio', 'duracionDias', 'numeroPantallas'], raw: true }),
    Venta.findAll({
      attributes: ['sku', 'tipoFire', 'fecha'],
      where: { sku: { [Op.and]: [{ [Op.not]: null }, { [Op.ne]: '' }] }, tipoFire: { [Op.and]: [{ [Op.not]: null }, { [Op.ne]: '' }] } },
      order: [['fecha', 'ASC']],
      raw: true,
    }),
  ]);
  const unicos = (l) => [...new Set(l)].sort((a, b) => a.localeCompare(b, 'es'));
  // Tipo de equipo más reciente registrado para cada SKU (al cambiar el SKU)
  const tipoFirePorSku = {};
  for (const v of skuFire) tipoFirePorSku[String(v.sku).trim()] = String(v.tipoFire).trim();
  res.json({
    tiposPlan: unicos(tiposPlan),
    mediosPago: unicos(mediosPago.filter(m => !/^cortes/i.test(m))),
    skus: unicos(skus),
    tiposFire: unicos(tiposFire),
    tiposPantalla: unicos(tiposPantalla),
    tipoFirePorSku,
    catalogo,
  });
}));

// POST /planificador/:idPantalla/renovar — crea la venta y extiende el plan
// en una sola transacción (ver services/renovacionService.js)
router.post('/planificador/:idPantalla/renovar', asyncHandler(async (req, res) => {
  try {
    const r = await registrarRenovacion(req.params.idPantalla, req.body || {}, req.user?.email);
    res.status(201).json({ ...r, pantalla: sinPassword(enrichPantalla(r.pantalla)) });
  } catch (e) {
    if (e instanceof ErrorRenovacion) return res.status(e.status).json({ error: e.message });
    throw e;
  }
}));

// ── Dar de baja ─────────────────────────────────────────────────────────
// GET  /planificador/:idPantalla/baja → valores sugeridos para el formulario
// POST /planificador/:idPantalla/baja → registra la baja y deja la pantalla "Libre"
router.get('/planificador/:idPantalla/baja', asyncHandler(async (req, res) => {
  try {
    res.json(await prepararBaja(req.params.idPantalla));
  } catch (e) {
    if (e instanceof ErrorBaja) return res.status(e.status).json({ error: e.message });
    throw e;
  }
}));

router.post('/planificador/:idPantalla/baja', asyncHandler(async (req, res) => {
  try {
    const r = await registrarBaja(req.params.idPantalla, req.body || {}, req.user?.email);
    res.status(201).json({ baja: r.baja, cambioId: r.cambioId, pantalla: sinPassword(enrichPantalla(r.pantalla)) });
  } catch (e) {
    if (e instanceof ErrorBaja) return res.status(e.status).json({ error: e.message });
    throw e;
  }
}));

// ── Historial y deshacer ────────────────────────────────────────────────
// GET /planificador/historial?limit=50&idPantalla=…
router.get('/planificador/historial', asyncHandler(async (req, res) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const where = req.query.idPantalla ? { idPantalla: String(req.query.idPantalla) } : {};
  const cambios = await PlanificadorCambio.findAll({ where, order: [['id', 'DESC']], limit });
  res.json({ cambios: cambios.map(presentar) });
}));

const responderDeshacer = (fn) => asyncHandler(async (req, res) => {
  try {
    res.json({ ok: true, ...(await fn(req)) });
  } catch (e) {
    if (e instanceof ConflictoDeshacer) return res.status(409).json({ error: e.message, detalles: e.detalles });
    throw e;
  }
});

// POST /planificador/historial/:id/deshacer — revierte un cambio puntual
router.post('/planificador/historial/:id/deshacer', responderDeshacer(async (req) => {
  const r = await deshacerCambio(Number(req.params.id), req.user?.email);
  return { resultado: r, message: `Cambio deshecho en la pantalla ${r.idPantalla}.` };
}));

// POST /planificador/historial/lote/:lote/deshacer — revierte una operación completa
router.post('/planificador/historial/lote/:lote/deshacer', responderDeshacer(async (req) => {
  const r = await deshacerLote(String(req.params.lote), req.user?.email);
  return { ...r, message: `${r.deshechos} cambio(s) deshecho(s).` };
}));

// GET /planificador/promos — promociones registradas en "Tipo de Plan" de las
// pantallas (p. ej. "3+1"). Pagos las usa para sugerirlas en Nueva Venta sin
// descargar el Planificador completo.
router.get('/planificador/promos', asyncHandler(async (_req, res) => {
  const filas = await Planificador.findAll({
    attributes: [[Planificador.sequelize.fn('DISTINCT', Planificador.sequelize.col('tipoPlan')), 'tipoPlan']],
    where: { tipoPlan: { [Op.and]: [{ [Op.not]: null }, { [Op.ne]: '' }] } },
    raw: true,
  });
  res.json({ promos: [...new Set(filas.map(f => String(f.tipoPlan).trim()).filter(Boolean))].sort() });
}));

// GET /planificador/export — descarga el Planificador completo como .xlsx
router.get('/planificador/export', asyncHandler(async (req, res) => {
  const records   = await Planificador.findAll({ order: [['cuentaId', 'ASC'], ['idPantalla', 'ASC']] });
  // El Excel incluye contraseñas: queda constancia en la bitácora
  await registrarAccesoCredencial(req, 'exportar_excel', records.map(r => r.idPantalla));
  const pantallas = (await conCuentaPadre(records.map(r => r.toJSON()))).map(enrichPantalla);
  const hoy = todayStr();
  const libro = crearExcel({
    hoja: 'Planificador', titulo: 'Planificador', columnas: COLUMNAS_PLANIFICADOR, filas: pantallas,
    subtitulo: `Generado ${fechaCorta(hoy)} · ${pantallas.length} registros · ${pantallas.filter(p => p.debe).length} con deuda`,
  });
  await enviarExcel(res, libro, `Planificador_${hoy}`);
}));

// POST /planificador — crea una pantalla adicional dentro de una cuenta padre
// existente, manteniendo el mismo Usuario IPTV (bloque CUENTA compartido).
// Usado por "Crear pantalla adicional" del modal Editar Pantalla: p. ej. si la
// cuenta 087 tiene 087-1..087-3, el nuevo slot sugerido es 087-4.
router.post('/planificador', asyncHandler(async (req, res) => {
  const idPantalla = String(req.body.idPantalla || '').trim();
  const cuentaId   = String(req.body.cuentaId   || '').trim();
  if (!idPantalla) return res.status(400).json({ error: 'El ID de la nueva pantalla es obligatorio' });
  if (!cuentaId)   return res.status(400).json({ error: 'La cuenta padre (cuentaId) es obligatoria' });

  const conflict = await Planificador.findByPk(idPantalla);
  if (conflict) return res.status(409).json({ error: `Ya existe una pantalla con el ID "${idPantalla}". Elige otro.` });

  // Los datos de cuenta salen de Cuentas Padre (no se copian). Solo si la cuenta
  // no existe allí se heredan de una pantalla hermana (respaldo legado).
  const cp      = await CuentaPadre.findByPk(cuentaId);
  const hermana = cp ? null : await Planificador.findOne({ where: { cuentaId } });
  const base = cp ? {} : hermana ? {
    cuenta:       hermana.cuenta,
    password:     hermana.password,
    credito:      hermana.credito,
    inicio:       hermana.inicio,
    finalizacion: hermana.finalizacion,
  } : null;
  if (!base) return res.status(404).json({ error: `No existe la cuenta padre "${cuentaId}" ni pantallas registradas en ella.` });

  const record = await Planificador.create({
    idPantalla,
    cuentaId,
    ...base,
    nickname:  String(req.body.nickname || '').trim() || 'Libre',
    pantallas: 1,
    debe:      false,
  });
  await registrarCambio({ accion: 'crear', idPantalla, antes: null, despues: record, usuarioEmail: req.user?.email });
  res.status(201).json(sinPassword(enrichPantalla(await conCuentaPadre(record.toJSON()))));
}));

// PUT /planificador/:idPantalla — actualiza un registro
// Solo afecta a la pantalla editada (nunca a otras pantallas de la misma cuenta)
router.put('/planificador/:idPantalla', asyncHandler(async (req, res) => {
  const { idPantalla } = req.params;
  const pantalla = await Planificador.findByPk(idPantalla);
  if (!pantalla) return res.status(404).json({ error: 'Pantalla no encontrada' });

  // Usuario IPTV, contraseña, crédito y fechas de la CUENTA no se guardan aquí:
  // van a Cuentas Padre (abajo) y aplican a todas las pantallas de esa cuenta.
  const STRING_FIELDS = ['nombre', 'apellido', 'customerId', 'nickname', 'tipoPlan'];
  const FLOAT_FIELDS = ['porcentaje', 'montoDebe', 'montoDebeUSD'];
  // duracionPlan se guarda como meses enteros (el Excel de origen traía días/30 con decimales)
  const INT_FIELDS = ['pantallas', 'duracionPlan'];
  const DATE_FIELDS = ['inicioReal', 'duracionReal'];
  const EDITABLE_FIELDS = [...STRING_FIELDS, ...FLOAT_FIELDS, ...INT_FIELDS, ...DATE_FIELDS, 'debe'];

  const update = {};
  for (const f of EDITABLE_FIELDS) {
    if (req.body[f] === undefined) continue;
    const val = req.body[f];
    if (f === 'debe') update[f] = Boolean(val);
    else if (STRING_FIELDS.includes(f)) update[f] = (val ?? '').toString().trim() || null;
    else if (INT_FIELDS.includes(f)) update[f] = val !== '' && val != null ? Math.round(Number(val)) : null;
    else if (FLOAT_FIELDS.includes(f)) update[f] = val !== '' && val != null ? Number(val) : null;
    else if (DATE_FIELDS.includes(f)) update[f] = (val || '').toString().trim() || null;
  }
  // Cortesía: campo propio. Se acepta `cortesia` (booleano) o, por compatibilidad,
  // `alertaReal: 'CORTESIA'`. El texto calculado de alerta (VENCIDO, PROXIMO A
  // VENCER…) ya no se guarda; alertaReal solo conserva el marcador legado.
  if (req.body.cortesia !== undefined) update.cortesia = Boolean(req.body.cortesia);
  else if (req.body.alertaReal !== undefined) update.cortesia = esCortesia(req.body.alertaReal);
  if (update.cortesia !== undefined) update.alertaReal = update.cortesia ? 'CORTESIA' : null;

  // Si se desactiva "Debe", los montos adeudados (COP y USD) no deben persistir
  if (update.debe === false) { update.montoDebe = null; update.montoDebeUSD = null; }

  const debeDesde = debeDesdeAlEditar({ debiaAntes: !!pantalla.debe, debe: update.debe, enviada: req.body.debeDesde });
  if (debeDesde !== undefined) update.debeDesde = debeDesde;

  // Formatos y rangos: pantallas >= 1, meses >= 0, deuda >= 0, fechas reales y
  // fin no anterior al inicio (comparando con lo guardado si solo llega una fecha)
  // Solo lo que cambió: un dato viejo del Excel no debe impedir guardar otros campos
  const cambiados = Object.fromEntries(Object.entries(update).filter(([k, v]) => String(v ?? '') !== String(pantalla.get(k) ?? '')));
  let errorValidacion = errorEdicionPlanificador(cambiados);
  if (!errorValidacion && (cambiados.inicioReal || cambiados.duracionReal)) {
    const inicio = update.inicioReal !== undefined ? update.inicioReal : String(pantalla.inicioReal || '').slice(0, 10);
    const fin = update.duracionReal !== undefined ? update.duracionReal : String(pantalla.duracionReal || '').slice(0, 10);
    if (fechaValida(inicio) && fechaValida(fin) && fin < inicio) {
      errorValidacion = 'La fecha de fin no puede ser anterior a la fecha de inicio';
    }
  }
  if (errorValidacion) return res.status(400).json({ error: errorValidacion });

  // Reasignar la pantalla a otra cuenta padre (cuentaId no admite null — es la clave de agrupación)
  if (req.body.cuentaId !== undefined && req.body.cuentaId && req.body.cuentaId !== pantalla.cuentaId) {
    update.cuentaId = String(req.body.cuentaId).trim();
  }

  // Cambiar el slot de pantalla (idPantalla = clave primaria) — solo si no choca con uno existente
  let finalId = idPantalla;
  if (req.body.idPantalla !== undefined && req.body.idPantalla) {
    const newId = String(req.body.idPantalla).trim();
    if (newId !== idPantalla) {
      const conflict = await Planificador.findByPk(newId);
      if (conflict) return res.status(409).json({ error: `Ya existe una pantalla con el ID "${newId}". Elige otro.` });
      update.idPantalla = newId;
      finalId = newId;
    }
  }

  if (Object.keys(update).length > 0) {
    await Planificador.update(update, { where: { idPantalla } });
  }
  // Datos de la cuenta → Cuentas Padre (de la cuenta final si se reasignó)
  const camposCuenta = await guardarDatosCuenta(update.cuentaId || pantalla.cuentaId, req.body);
  // Al mover la pantalla de cuenta o de slot se re-alinea cuentaId (antes lo
  // hacía la siguiente carga del Planificador)
  if (update.cuentaId || update.idPantalla) await autoFixCuentaIdMismatches();

  const updated = await Planificador.findByPk(finalId);
  await registrarCambio({ accion: 'editar', idPantalla, antes: pantalla, despues: updated, usuarioEmail: req.user?.email });
  res.json({ ...sinPassword(enrichPantalla(await conCuentaPadre(updated.toJSON()))), cuentaPadreActualizada: camposCuenta });
}));

// DELETE /planificador/:idPantalla — elimina un registro
router.delete('/planificador/:idPantalla', asyncHandler(async (req, res) => {
  const { idPantalla } = req.params;
  const pantalla = await Planificador.findByPk(idPantalla);
  if (!pantalla) return res.status(404).json({ error: 'Pantalla no encontrada' });
  await Planificador.destroy({ where: { idPantalla } });
  const cambio = await registrarCambio({ accion: 'eliminar', idPantalla, antes: pantalla, despues: null, usuarioEmail: req.user?.email });
  res.json({ message: `Pantalla ${idPantalla} eliminada`, cambioId: cambio?.id ?? null });
}));


// POST /planificador/import — fuerza re-importación desde Excel (sobrescribe DB)
// importFromExcel() aplica autofix internamente tras el import.
router.post('/planificador/import', asyncHandler(async (_req, res) => {
  const count = await importFromExcel();
  res.json({ message: `${count} pantallas importadas desde Excel` });
}));

module.exports = router;
