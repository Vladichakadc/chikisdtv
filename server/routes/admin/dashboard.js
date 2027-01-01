const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { Client, Plan, Baja, Venta, VentaEquipo, CostoPantalla, Planificador, TablaCliente, CuentaPadre } = require('../../models');
const { crearExcel, enviarExcel, fechaCorta } = require('../../utils/excelCorporativo');
const { todayStr } = require('../../utils/dateUtils');
const { esPago } = require('../../utils/ingresos');
const asyncHandler = require('../../middleware/asyncHandler');
const { enCache } = require('../../utils/cacheDashboard');
const { indicadoresOperacion } = require('../../services/dashboardOperacion');
const { tareasDiarias } = require('../../services/tareasDiarias');
const { analisisRetencion, leerFiltros } = require('../../services/retencion');
const { factoresBaja } = require('../../services/factoresBaja');
const { arbolIngresos, leerOpciones } = require('../../services/arbolIngresos');
const { indicadoresSuscripcion } = require('../../services/indicadoresSuscripcion');
const { calendario } = require('../../services/calendario');
const { movimientoClientes } = require('../../services/movimientoClientes');
const { arbolCasos, leerCasos } = require('../../services/arbolCasos');
const { enRiesgo } = require('../../bot/riesgo');
const { analisisFinanciero, leerFiltros: leerFiltrosFinanzas } = require('../../services/finanzas');
const { resultadosNegocio } = require('../../services/resultadosNegocio');
const { calcularDashboardBi, esCancelacion } = require('../../services/dashboardBi');

const operacionEnCache = () => enCache('operacion', () => indicadoresOperacion());

// ============ OPERACIÓN (vencidas, por vencer, deuda, capacidad, equipos) ============
// Fuente única de los indicadores operativos del Dashboard. Reemplaza la
// descarga del Planificador completo: devuelve conteos y la guía de
// renovaciones de 14 días (sin datos de acceso). Las listas completas de
// vencidas / por vencer se abren en el Planificador.
router.get('/dashboard/operacion', asyncHandler(async (_req, res) => {
  const { listas, ...resumen } = await operacionEnCache(); // eslint-disable-line no-unused-vars
  res.json(resumen);
}));

// Lista diaria de tareas: cobrar, recordar la renovación y llamar a vencidos
router.get('/dashboard/tareas', asyncHandler(async (_req, res) => {
  res.json(await enCache('tareas', () => tareasDiarias()));
}));

// ============ DASHBOARD STATS ============
router.get('/dashboard-stats', asyncHandler(async (_req, res) => {
  const totalClients = await Client.count({ where: { role: 'user', estatus: 'Activo' } });
  const totalPlans = await Plan.count({ where: { activo: true } });
  const operacion = await operacionEnCache();

  // Fuente de verdad para ingresos = Venta (licencias) + VentaEquipo (hardware).
  // La tabla Payment es un sistema CRM paralelo que NO refleja la actividad real del negocio
  // y queda EXCLUIDA del cómputo de ingresos para que sea consistente con dashboard-bi/finanzas.
  const [ingLicencias, ingEquipos] = await Promise.all([
    Venta.sum('precioVenta').then(v => v || 0),
    VentaEquipo.sum('precioVenta').then(v => v || 0),
  ]);
  const totalIngresos = Math.round(ingLicencias + ingEquipos);

  const today = new Date();

  // Subscription y Payment son tablas congeladas (importadas una sola vez el
  // 2026-06-06, nunca actualizadas desde entonces) — NO se usan para KPIs del
  // Dashboard. La deuda/cartera vigente vive en Planificador.debe/montoDebe
  // (misma fuente que usa /plans/performance para "conDeuda"/"montoDeuda").
  // Clientes únicos con deuda (no filas), separada en COP y USD
  const clientesConDeuda = operacion.deuda.clientes;
  const montoDeudaTotal = operacion.deuda.cop;
  const montoDeudaUSD = operacion.deuda.usd;

  // ─── Cruce con Clientes (TablaCliente): mezcla de canal y alcance geográfico
  const [clientesFinal, clientesRevendedor, paisesRows] = await Promise.all([
    TablaCliente.count({ where: { tipoCliente: 'Final' } }),
    TablaCliente.count({ where: { tipoCliente: 'Revendedor' } }),
    TablaCliente.findAll({ attributes: ['pais'], raw: true }),
  ]);
  const paisesCount = new Set(paisesRows.map(r => (r.pais || '').trim()).filter(Boolean)).size;

  // ─── Cruce con Bajas: termómetro de cancelaciones/churn del año en curso ──
  const anioActual = today.getFullYear();
  // Un cambio de cuenta o de pantalla no es un cliente perdido (igual que en Análisis de Bajas)
  const bajasReales = (await Baja.findAll({ attributes: ['anio', 'motivo'], raw: true })).filter(esCancelacion);
  const bajasHistorico = bajasReales.length;
  const bajasEsteAnio = bajasReales.filter(b => Number(b.anio) === anioActual).length;

  // ─── Cruce con Cuentas Padre: inventario/capacidad instalada en cupos ─────
  const [cuentasPadreTotal, creditoCuentasPadreTotal] = await Promise.all([
    CuentaPadre.count(),
    CuentaPadre.sum('credito'),
  ]);

  // ─── Cruce con Costo Pantalla: inversión operativa del año en curso ───────
  const costosAnioRows = await CostoPantalla.findAll({
    attributes: ['costoCOP', 'impuesto4x100COP'],
    where: { anio: String(anioActual) },
    raw: true,
  });
  const inversionRecargasAnio = Math.round(
    costosAnioRows.reduce((s, c) => s + Number(c.costoCOP || 0) + Number(c.impuesto4x100COP || 0), 0)
  );

  // ─── Cruce con Planificador: capacidad disponible para nuevas ventas ──────
  // Replica la clasificación "libre" de PlanificadorPage (nickname que indica
  // "libre" o pantalla totalmente sin nombre/apellido/nickname asignado).
  // totalPantallas = SUM(pantallas) — no COUNT(*): una fila puede representar
  // más de una pantalla cuando un cliente tiene varias configuradas bajo el
  // mismo slot (columna # del Planificador).
  const pantallasRows = await Planificador.findAll({ attributes: ['nombre', 'apellido', 'nickname', 'pantallas'], raw: true });
  let pantallasLibres = 0;
  let totalPantallas = 0;
  for (const s of pantallasRows) {
    const np = Number(s.pantallas) || 0;
    totalPantallas += np;
    const nombre = (String(s.nombre ?? '') + String(s.apellido ?? '')).trim();
    const nickname = (s.nickname || '').trim();
    if (nickname.toLowerCase().includes('libre') || (!nombre && !nickname)) pantallasLibres += np;
  }

  res.json({
    totalClients,
    totalPlans,
    // Equipos: Inventario de Equipos (la tabla Device es legado y está vacía)
    totalDevices: operacion.equipos.disponibles,
    equipos: operacion.equipos,
    totalIngresos,
    clientesConDeuda,
    montoDeudaTotal,
    montoDeudaUSD,
    // ── Cruces con otros módulos: dan contexto de negocio a las tarjetas ──
    clientesFinal,
    clientesRevendedor,
    paisesCount,
    anioActual,
    bajasHistorico,
    bajasEsteAnio,
    cuentasPadreTotal,
    creditoCuentasPadreTotal: Math.round(creditoCuentasPadreTotal || 0),
    inversionRecargasAnio,
    totalPantallas,
    pantallasLibres,
  });
}));

// ============ BUSINESS INTELLIGENCE (Ventas vs Costos) ============
// /dashboard-bi recalcula MRR/LTV/cohortes/Pareto sobre 5 tablas: se guarda en
// la caché del Dashboard (utils/cacheDashboard.js), que se borra sola con cada
// escritura — una venta o renovación nueva se ve de inmediato.
router.get('/dashboard-bi', asyncHandler(async (_req, res) => {
  res.json(await enCache('bi', calcularDashboardBi));
}));

// GET /dashboard-bi/resultados?filtros={"lineas":[…],"anios":[…],"meses":[…]}
// La parte de "Resultados del negocio" con los filtros del Dashboard.
router.get('/dashboard-bi/resultados', asyncHandler(async (req, res) => {
  const filtros = leerFiltrosFinanzas(req.query.filtros);
  if (!filtros) return res.status(400).json({ error: 'Los filtros no tienen un formato válido.' });
  const tablas = await enCache('resultados', async () => ({
    ventas: await Venta.findAll({ attributes: ['anio', 'mes', 'fecha', 'precioVenta', 'tipoPago', 'tipoPlan'], raw: true }),
    cancelaciones: (await Baja.findAll({ attributes: ['anio', 'mes', 'fechaBaja', 'motivo'], raw: true })).filter(esCancelacion),
  }));
  res.json(await resultadosNegocio(tablas, filtros));
}));

// ============ ANÁLISIS FINANCIERO ============
// GET /dashboard-bi/finanzas?filtros={"lineas":[…],"anios":[…],"meses":[…]}
// Reglas y cálculo: services/finanzas.js
router.get('/dashboard-bi/finanzas', asyncHandler(async (req, res) => {
  const filtros = leerFiltrosFinanzas(req.query.filtros);
  if (!filtros) return res.status(400).json({ error: 'Los filtros no tienen un formato válido.' });
  res.json(await analisisFinanciero(filtros));
}));

// ============ COHORT RETENTION ANALYSIS ============
// GET /dashboard-bi/retencion — Análisis de Retención (services/retencion.js):
// supervivencia por cobertura del plan, corte en el último mes cerrado y
// promedios ponderados por clientes. Reemplaza al antiguo /dashboard-bi/cohorts.
router.get('/dashboard-bi/retencion', asyncHandler(async (req, res) => {
  const filtros = leerFiltros(req.query.filtros);
  if (!filtros) return res.status(400).json({ error: 'Los filtros no son válidos' });
  res.json(await analisisRetencion({ filtros }));
}));

// Quiénes se van más y en qué renovación (services/factoresBaja.js), con los
// mismos filtros de Análisis Retención
router.get('/dashboard-bi/factores-baja', asyncHandler(async (req, res) => {
  const filtros = leerFiltros(req.query.filtros);
  if (!filtros) return res.status(400).json({ error: 'Los filtros no son válidos' });
  res.json(await factoresBaja({ filtros }));
}));

// Los 8 indicadores de una suscripción (services/indicadoresSuscripcion.js)
router.get('/dashboard-bi/suscripcion', asyncHandler(async (_req, res) => res.json(await indicadoresSuscripcion())));

// Vencimientos, pagos y fallas de cada día de un mes (services/calendario.js)
router.get('/dashboard-bi/calendario', asyncHandler(async (req, res) => {
  const mes = String(req.query.mes || todayStr().slice(0, 7));
  if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(mes)) return res.status(400).json({ error: 'El mes no es válido' });
  res.json(await calendario(mes));
}));

// Con cuántos clientes empezó cada mes, quién llegó, volvió y se fue
router.get('/dashboard-bi/movimiento-clientes', asyncHandler(async (req, res) => {
  const filtros = leerFiltros(req.query.filtros);
  if (!filtros) return res.status(400).json({ error: 'Los filtros no son válidos' });
  res.json(await movimientoClientes({ filtros }));
}));

// Bajas o fallas, abiertas dato por dato (services/arbolCasos.js)
router.get('/dashboard-bi/arbol-casos', asyncHandler(async (req, res) => {
  const opciones = leerCasos(req.query);
  if (!opciones) return res.status(400).json({ error: 'El período o el recorrido no son válidos' });
  res.json(await arbolCasos(opciones));
}));

// Quién podría irse y por qué: la misma lista que da Chiki (bot/riesgo.js)
router.get('/dashboard-bi/podrian-irse', asyncHandler(async (_req, res) => {
  res.json({ clientes: (await enRiesgo()).map(x => ({ id: x.c.id || null, nombre: x.c.nombre, nivel: x.nivel, puntos: x.puntos, razones: x.s.map(y => y.dice), vence: x.c.vence, alMes: Math.round(x.alMes) })) });
}));

// Por qué cambió el ingreso, abriendo grupo por grupo (services/arbolIngresos.js)
router.get('/dashboard-bi/arbol-ingresos', asyncHandler(async (req, res) => {
  const opciones = leerOpciones(req.query);
  if (!opciones) return res.status(400).json({ error: 'El período o el recorrido no son válidos' });
  res.json(await arbolIngresos(opciones));
}));

// ============ INGRESO POR CLIENTE (detalle de ARPU) ============
async function ingresosPorCliente() {
  const ventas = await Venta.findAll({
    attributes: ['customerId', 'nombre', 'apellido', 'nickname', 'precioVenta', 'fecha', 'tipoPago'],
    raw: true,
  }).then(l => l.filter(esPago));

  const porCliente = {};
  for (const v of ventas) {
    const cid = v.customerId || 'SIN_ID';
    if (!porCliente[cid]) {
      porCliente[cid] = { customerId: cid, nombre: '', apellido: '', nickname: '', totalIngresos: 0, numVentas: 0, ultimaCompra: null };
    }
    const e = porCliente[cid];
    e.totalIngresos += Number(v.precioVenta) || 0;
    e.numVentas += 1;
    if (!e.ultimaCompra || (v.fecha && v.fecha > e.ultimaCompra)) {
      e.ultimaCompra = v.fecha || e.ultimaCompra;
      if (v.nombre) e.nombre = v.nombre;
      if (v.apellido) e.apellido = v.apellido;
      if (v.nickname) e.nickname = v.nickname;
    }
  }

  const totalIngresos = Object.values(porCliente).reduce((s, e) => s + e.totalIngresos, 0);

  const clientes = Object.values(porCliente)
    .map(e => ({
      customerId: e.customerId,
      cliente: e.customerId === 'SIN_ID' ? 'Sin cliente registrado' : [e.nombre, e.apellido].filter(Boolean).join(' ').trim() || e.nickname || e.customerId,
      nickname: e.nickname,
      numVentas: e.numVentas,
      totalIngresos: Math.round(e.totalIngresos),
      ticketPromedio: e.numVentas > 0 ? Math.round(e.totalIngresos / e.numVentas) : 0,
      ultimaCompra: e.ultimaCompra,
      pctTotal: totalIngresos > 0 ? Number(((e.totalIngresos / totalIngresos) * 100).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.totalIngresos - a.totalIngresos);

  // Los pagos sin cliente registrado se listan juntos, pero no son un cliente
  const conId = clientes.filter(c => c.customerId !== 'SIN_ID');
  return {
    totalIngresos: Math.round(totalIngresos),
    numClientes: conId.length,
    arpu: conId.length > 0 ? Math.round(conId.reduce((s, c) => s + c.totalIngresos, 0) / conId.length) : 0,
    clientes,
  };
}

router.get('/dashboard-bi/ingresos-por-cliente', asyncHandler(async (_req, res) => {
  res.json(await ingresosPorCliente());
}));

// Excel del listado; ?q= aplica la misma búsqueda del panel (IngresoPorClientePanel.jsx)
router.get('/dashboard-bi/ingresos-por-cliente/export', asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const filas = (await ingresosPorCliente()).clientes
    .filter(c => !q || [c.cliente, c.customerId, c.nickname].some(t => (t || '').toLowerCase().includes(q)));
  const total = filas.reduce((s, c) => s + c.totalIngresos, 0);
  const ventas = filas.reduce((s, c) => s + c.numVentas, 0);
  const pesos = (v) => `$${Math.round(v).toLocaleString('es-CO')}`;
  const hoy = todayStr();
  const libro = crearExcel({
    hoja: 'Ingreso por cliente', titulo: 'Ingreso por cliente', filas,
    subtitulo: [`Generado ${fechaCorta(hoy)}`, q && `Búsqueda: ${q}`, `${filas.length} clientes`, `Ingreso total ${pesos(total)}`, `Promedio por cliente ${pesos(filas.length ? total / filas.length : 0)}`].filter(Boolean).join(' · '),
    columnas: [
      { titulo: 'Cliente', ancho: 32, valor: c => c.cliente },
      { titulo: 'ID Cliente', ancho: 14, valor: c => c.customerId },
      { titulo: 'Ventas', ancho: 11, tipo: 'entero', total: 'suma', valor: c => c.numVentas },
      { titulo: 'Ingreso total', ancho: 18, tipo: 'cop', total: 'suma', valor: c => c.totalIngresos },
      { titulo: '% del total', ancho: 13, tipo: 'pct', total: 'suma', valor: c => c.pctTotal },
      { titulo: 'Promedio por venta', ancho: 20, tipo: 'cop', total: ventas ? total / ventas : 0, valor: c => c.ticketPromedio },
      { titulo: 'Última compra', ancho: 16, tipo: 'fecha', valor: c => c.ultimaCompra },
    ],
  });
  await enviarExcel(res, libro, `IngresoPorCliente_${hoy}`);
}));

// ============ DETALLE DE VENTAS DE UN CLIENTE (drill-down de ARPU) ============
router.get('/dashboard-bi/ingresos-por-cliente/:customerId', asyncHandler(async (req, res) => {
  const { customerId } = req.params;
  const where = customerId === 'SIN_ID' ? { customerId: null } : { customerId };

  const ventas = await Venta.findAll({
    where,
    attributes: ['idVM', 'fecha', 'tipoPago', 'tipoPlan', 'precioVenta', 'nickname', 'cuenta', 'cuentaId', 'medioPago'],
    order: [['fecha', 'DESC']],
    raw: true,
  });

  res.json({
    customerId,
    ventas: ventas.map(v => ({
      idVM: v.idVM,
      fecha: v.fecha,
      tipoPago: v.tipoPago,
      tipoPlan: v.tipoPlan,
      precioVenta: Math.round(Number(v.precioVenta) || 0),
      nickname: v.nickname,
      cuenta: v.cuenta || v.cuentaId || '',
      medioPago: v.medioPago,
    })),
  });
}));

module.exports = router;
