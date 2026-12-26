const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { Client, Plan, Baja, Venta, VentaEquipo, CostoPantalla, Planificador, TablaCliente, CuentaPadre } = require('../../models');
const { calcDias, alertaFromDias, varianteDe } = require('../../utils/planificadorAlerta');
const { crearExcel, enviarExcel, fechaCorta } = require('../../utils/excelCorporativo');
const { todayStr, getPeriodoActual } = require('../../utils/dateUtils');
const { esPago } = require('../../utils/ingresos');
const { categoriaMotivo } = require('../../utils/motivosBaja');
const esCancelacion = (b) => categoriaMotivo(b.motivo).clave !== 'cambio_cuenta';
const asyncHandler = require('../../middleware/asyncHandler');
const { enCache } = require('../../utils/cacheDashboard');
const { indicadoresOperacion, claveCliente } = require('../../services/dashboardOperacion');
const { tareasDiarias } = require('../../services/tareasDiarias');
const { analisisRetencion, leerFiltros } = require('../../services/retencion');
const { segmentosLtv } = require('../../services/ltvSegmentos');
const { analisisFinanciero, leerFiltros: leerFiltrosFinanzas } = require('../../services/finanzas');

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
const MES_NUM = {
  ENERO: 1, FEBRERO: 2, MARZO: 3, ABRIL: 4, MAYO: 5, JUNIO: 6,
  JULIO: 7, AGOSTO: 8, SEPTIEMBRE: 9, OCTUBRE: 10, NOVIEMBRE: 11, DICIEMBRE: 12,
};
const mesNum = (m) => MES_NUM[(m || '').toString().trim().toUpperCase()] || 0;

// /dashboard-bi recalcula MRR/LTV/cohortes/Pareto sobre 5 tablas: se guarda en
// la caché del Dashboard (utils/cacheDashboard.js), que se borra sola con cada
// escritura — una venta o renovación nueva se ve de inmediato.
router.get('/dashboard-bi', asyncHandler(async (_req, res) => {
  res.json(await enCache('bi', calcularDashboardBi));
}));

async function calcularDashboardBi() {

  // Referencia única para marcar qué mes/año de las series de abajo está EN CURSO
  // (parcial, incompleto) — ver utils/dateUtils.js para el porqué.
  const periodo = getPeriodoActual();

  const ventas = await Venta.findAll({ attributes: ['anio', 'mes', 'precioVenta', 'tipoPago', 'estado', 'customerId', 'tipoPlan', 'fecha'] });
  // Ingresos, costos y ganancia salen del mismo cálculo de Análisis Financiero
  // (services/finanzas.js): licencias + equipos. Así las dos pantallas no pueden
  // mostrar cifras distintas. Lo que es solo de licencias (ticket, MRR, tipo de
  // pago, por pantalla) usa ingLicencias y costoLicencias.
  const fin = await analisisFinanciero();
  // Atributos combinados: cubre tanto el agregado por año/mes (abajo) como el
  // desglose por tipo de dispositivo más adelante (antes eran dos SELECT separados)
  // customerId/fechaBaja/tipoPlan se usan para reconstruir la vida real del cliente (ver "vida real" más abajo).
  const bajas  = await Baja.findAll({ attributes: ['anio', 'mes', 'devolucion', 'tipoFire', 'pantallas', 'customerId', 'fechaBaja', 'tipoPlan', 'motivo'], raw: true });
  // Un cambio de cuenta o de pantalla no es un cliente perdido (igual que en Análisis de Bajas)
  const cancelaciones = bajas.filter(esCancelacion);

  const countBy = (arr, keyFn) => {
    const m = {};
    for (const r of arr) { const k = keyFn(r); m[k] = (m[k] || 0) + 1; }
    return m;
  };

  const bajasCountPorAnio = countBy(cancelaciones, b => String(b.anio));
  // Altas reales: numVentas mezcla renovaciones con activaciones
  const ventasActivacion = ventas.filter(v => v.tipoPago === 'Activacion Pantalla');
  const activacionesCountPorAnio = countBy(ventasActivacion, v => v.anio);

  const variacion = (a, b) => (b > 0 ? Number((((a - b) / b) * 100).toFixed(1)) : null);
  const conLinea = ({ margen, ...m }) => ({ ...m, margenPct: margen, costoLicencias: m.recargas + m.impuesto });
  const monthKey = (anio, mes) => `${anio}-${String(mesNum(mes)).padStart(2, '0')}`;
  const primerMes = fin.serie[0]?.mes || '';

  // ─── Por año ──────────────────────────────────────────────────────────────
  // Solo se mide el crecimiento entre dos años completos: ni el año en curso ni
  // un primer año que no empieza en enero sirven para comparar.
  const porAnio = fin.anual.map(conLinea).map(a => ({
    ...a,
    completo: !a.parcial && (a.anio !== primerMes.slice(0, 4) || primerMes.endsWith('-01')),
    numVentas: a.ventas,
    numActivaciones: activacionesCountPorAnio[a.anio] || 0,
    numBajas: bajasCountPorAnio[a.anio] || 0,
  }));
  porAnio.forEach((a, i) => {
    const ant = porAnio[i - 1];
    const comparable = a.completo && ant?.completo;
    a.crecimientoIngresosPct = comparable ? variacion(a.ingresos, ant.ingresos) : null;
    a.crecimientoCostosPct = comparable ? variacion(a.costos, ant.costos) : null;
    a.crecimientoGananciaPct = comparable ? variacion(a.ganancia, ant.ganancia) : null;
  });

  // ─── Por mes ──────────────────────────────────────────────────────────────
  const MES_LABEL = ['', 'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const activacionesCountPorMes = countBy(ventasActivacion, v => monthKey(v.anio, v.mes));
  const porMes = fin.serie.map(conLinea).map(m => ({
    ...m,
    key: m.mes,
    label: `${MES_LABEL[Number(m.numMes)]} ${m.anio.slice(2)}`,
    numVentas: m.ventas,
    numActivaciones: activacionesCountPorMes[m.mes] || 0,
  }));

  // ─── MRR normalizado por tipo de plan ────────────────────────────────────
  // Cada venta se normaliza a su equivalente mensual según la duración del
  // plan vendido, eliminando el efecto "lump-sum" de los planes anuales o
  // semestrales que distorsiona el momentum si se usan ingresos brutos.
  const MESES_POR_PLAN = { 'Plan Mensual': 1, 'Plan Semestral': 6, 'Plan Anual': 12 };
  const mrrPorMesMap = {};
  const mrrPorTipoPlanMap = {};
  for (const v of ventas) {
    if (!esPago(v)) continue;
    const key = monthKey(v.anio, v.mes);
    if (key.split('-')[1] === '00') continue;
    const divisor = MESES_POR_PLAN[v.tipoPlan] || 1;
    const contrib = (Number(v.precioVenta) || 0) / divisor;
    mrrPorMesMap[key] = (mrrPorMesMap[key] || 0) + contrib;
    const planKey = v.tipoPlan || 'Sin clasificar';
    mrrPorTipoPlanMap[planKey] = (mrrPorTipoPlanMap[planKey] || 0) + contrib;
  }

  // Añadir mrr a cada elemento de porMes
  const porMesConMrr = porMes.map(m => ({
    ...m,
    mrr: Math.round(mrrPorMesMap[m.key] || 0),
  }));

  // KPIs de MRR: mes más reciente CERRADO, anterior, crecimiento MoM, ARR — el mes
  // en curso (parcial) queda fuera: si ya tiene 1 venta el día 1, aparecería como
  // "mrrActual" con una caída falsa frente a un mes anterior completo.
  const mesesConMrr = porMesConMrr.filter(m => m.mrr > 0 && !m.parcial);
  const ultimoMesObj  = mesesConMrr[mesesConMrr.length - 1] || null;
  const penultimoMesObj = mesesConMrr[mesesConMrr.length - 2] || null;
  const mrrActual   = ultimoMesObj?.mrr || 0;
  const arrActual   = mrrActual * 12;
  const crecimientoMrrMomPct = penultimoMesObj?.mrr > 0
    ? Number((((mrrActual - penultimoMesObj.mrr) / penultimoMesObj.mrr) * 100).toFixed(1))
    : null;

  const totalMrrHistorico = Object.values(mrrPorTipoPlanMap).reduce((s, v) => s + v, 0);
  const mrrPorTipoPlan = Object.entries(mrrPorTipoPlanMap)
    .map(([plan, mrr]) => ({
      plan,
      mrr: Math.round(mrr),
      pct: totalMrrHistorico > 0 ? Number(((mrr / totalMrrHistorico) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.mrr - a.mrr);

  // Momentum corregido: variación promedio MoM sobre MRR (no ingresos brutos)
  const ultimosMrr = mesesConMrr.slice(-7);
  let sumaMrrCrec = 0, conteoMrrCrec = 0;
  for (let i = 1; i < ultimosMrr.length; i++) {
    const prev = ultimosMrr[i - 1].mrr;
    const cur  = ultimosMrr[i].mrr;
    if (prev > 0) { sumaMrrCrec += ((cur - prev) / prev) * 100; conteoMrrCrec++; }
  }
  const momentumMrrPct = conteoMrrCrec > 0 ? Number((sumaMrrCrec / conteoMrrCrec).toFixed(1)) : 0;

  // ─── Desglose por tipo de pago ────────────────────────────────────────────
  const totalIngresos = fin.totales.ingLicencias; // solo licencias
  const tipoPagoMap = {};
  for (const v of ventas) {
    if (!esPago(v)) continue;
    const tipo = v.tipoPago || 'Sin clasificar';
    if (!tipoPagoMap[tipo]) tipoPagoMap[tipo] = { tipo, cantidad: 0, total: 0 };
    tipoPagoMap[tipo].cantidad += 1;
    tipoPagoMap[tipo].total += Number(v.precioVenta) || 0;
  }
  const tipoPago = Object.values(tipoPagoMap)
    .map(t => ({ ...t, total: Math.round(t.total), pctTotal: totalIngresos > 0 ? Number(((t.total / totalIngresos) * 100).toFixed(1)) : 0 }))
    .sort((a, b) => b.total - a.total);

  // ─── KPIs generales ───────────────────────────────────────────────────────
  const totalCostos = fin.totales.recargas + fin.totales.impuesto; // solo licencias
  // Las cortesías en $0 no son un pago: contarlas baja el ticket (utils/ingresos.js)
  const numPagos = ventas.filter(esPago).length;
  const ticketPromedio = numPagos > 0 ? Math.round(totalIngresos / numPagos) : 0;
  const renovacion = tipoPagoMap.Renovacion || { cantidad: 0, total: 0 };
  const tasaRenovacionPct = numPagos > 0 ? Number(((renovacion.cantidad / numPagos) * 100).toFixed(1)) : 0; // de cada 100 pagos
  const ingresoRenovacionPct = totalIngresos > 0 ? Number(((renovacion.total / totalIngresos) * 100).toFixed(1)) : 0; // de cada $100
  // Último año CERRADO (no el año en curso): las tarjetas de cabecera dicen
  // "vs. año anterior (año cerrado)" y deben comparar dos años completos, nunca
  // el año en curso (parcial) contra uno cerrado.
  const aniosCerrados = porAnio.filter(a => !a.parcial);
  const ultimo = aniosCerrados[aniosCerrados.length - 1] || null;
  const penultimo = aniosCerrados[aniosCerrados.length - 2] || null;

  const puntoEquilibrioVentas = ticketPromedio > 0 ? Math.ceil(totalCostos / ticketPromedio) : 0;

  // Concentración e ingreso por cliente: los mismos de Análisis Financiero
  const concentracionTop20Pct = fin.concentracion.curva.find(p => p.pctClientes === 20)?.pctIngresos ?? null;

  // pantallas = SUM(columna #): una fila puede representar más de una pantalla
  // cuando un cliente tiene varias configuradas. Usar COUNT(*) subestima el total.
  // alertaReal se recalcula desde la fecha de fin real (duracionReal): el texto
  // almacenado viene del import de Excel y queda obsoleto tras una renovación
  // (misma regla que enrichPantalla en routes/admin/planificador.js).
  const alertaRowsRaw = await Planificador.findAll({ attributes: ['cortesia', 'debe', 'customerId', 'cuentaId', 'nombre', 'apellido', 'nickname', 'pantallas', 'duracionReal'], raw: true });
  const alertaRows = alertaRowsRaw.map(r => {
    const diasRestantes = calcDias(r.duracionReal);
    return { ...r, diasRestantes, alertaReal: alertaFromDias(diasRestantes, r.cortesia) };
  });
  const totalPantallas = alertaRows.reduce((s, r) => s + (Number(r.pantallas) || 0), 0);
  const ingresoPorPantalla = totalPantallas > 0 ? Math.round(totalIngresos / totalPantallas) : 0;
  const costoPorPantalla = totalPantallas > 0 ? Math.round(totalCostos / totalPantallas) : 0;

  // ─── Clientes: distribución geográfica (TablaCliente.pais) ────────────────
  const paisRowsBi = await TablaCliente.findAll({ attributes: ['pais'], raw: true });
  const paisCountMap = {};
  for (const r of paisRowsBi) {
    const pais = (r.pais || '').trim() || 'Sin registrar';
    paisCountMap[pais] = (paisCountMap[pais] || 0) + 1;
  }
  const paisesClientes = Object.entries(paisCountMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([pais, cantidad]) => ({ pais, cantidad, pct: paisRowsBi.length > 0 ? Number(((cantidad / paisRowsBi.length) * 100).toFixed(1)) : 0 }));

  // ─── Planificador: salud operativa por tipo de alerta ─────────────────────
  const alertaCountMap = {};
  let pantallasConDeuda = 0;
  for (const r of alertaRows) {
    const alerta = (r.alertaReal || '').trim() || 'Sin novedad';
    alertaCountMap[alerta] = (alertaCountMap[alerta] || 0) + 1;
    if (r.debe) pantallasConDeuda += 1;
  }
  const planificadorAlertas = Object.entries(alertaCountMap)
    .sort((a, b) => b[1] - a[1])
    .map(([alerta, cantidad]) => ({ alerta, cantidad }));

  // ─── Ocupación de Cuentas Padre ────────────────────────────────────────────
  // La capacidad real de pantallas la define el PLANIFICADOR (suma de la
  // columna # por cuenta) — el campo `credito` de CuentaPadre NO representa
  // cupos de pantalla y no se usa aquí. Ocupada = pantalla con cliente
  // asignado; libre = registrada pero sin asignar (venta posible sin comprar
  // capacidad adicional).
  const ocupadosPorCuenta = {};
  for (const p of alertaRows) {
    const cid = p.cuentaId || 'Sin cuenta';
    if (!ocupadosPorCuenta[cid]) ocupadosPorCuenta[cid] = { total: 0, ocupadas: 0 };
    const np = Number(p.pantallas) || 0;
    ocupadosPorCuenta[cid].total += np;
    const nombre = (String(p.nombre ?? '') + String(p.apellido ?? '')).trim();
    const nickname = (p.nickname || '').trim();
    const esLibre = nickname.toLowerCase().includes('libre') || (!nombre && !nickname);
    if (!esLibre) ocupadosPorCuenta[cid].ocupadas += np;
  }
  const ocupacionDetalle = Object.entries(ocupadosPorCuenta)
    .map(([cuentaId, d]) => ({
      cuentaId,
      capacidad: d.total,
      ocupadas: d.ocupadas,
      libres: Math.max(0, d.total - d.ocupadas),
      pctOcupacion: d.total > 0 ? Math.min(100, Math.round((d.ocupadas / d.total) * 100)) : 0,
    }))
    .sort((a, b) => a.pctOcupacion - b.pctOcupacion || b.libres - a.libres);
  const totalCapacidadCP = ocupacionDetalle.reduce((s, c) => s + c.capacidad, 0);
  const totalOcupadasCP  = ocupacionDetalle.reduce((s, c) => s + c.ocupadas,  0);
  const totalLibresCP    = Math.max(0, totalCapacidadCP - totalOcupadasCP);
  const pctOcupacionGlobal = totalCapacidadCP > 0 ? Math.round((totalOcupadasCP / totalCapacidadCP) * 100) : 0;

  // ─── Tasa de cancelación (churn) REAL: bajas del año en curso vs. base
  // instalada vigente del Planificador. Reemplaza el cálculo anterior, que
  // salía de Subscription (119 registros importados una sola vez el
  // 2026-06-06 y nunca más actualizados — desconectado de Bajas/Planificador).
  // Misma fórmula ya validada en Análisis de Bajas, ahora en la fuente
  // compartida para que Dashboard, Análisis Financiero y Análisis de Bajas
  // muestren siempre el mismo número.
  const anioActualChurn = new Date().getFullYear();
  // Pantallas dadas de baja contra pantallas ocupadas: una baja puede ser de varias
  const bajasYTDChurn = cancelaciones.filter(b => String(b.anio) === String(anioActualChurn)).reduce((s, b) => s + (Number(b.pantallas) || 1), 0);
  const churnPct = (totalOcupadasCP + bajasYTDChurn) > 0
    ? Number(((bajasYTDChurn / (totalOcupadasCP + bajasYTDChurn)) * 100).toFixed(1))
    : 0;

  // ─── LTV (Valor de Vida del Cliente) ─────────────────────────────────────
  // Sin CAC exacto, el LTV = ingreso histórico acumulado desde la primera
  // activación hasta la última transacción registrada.
  // Es el techo de lo que vale invertir en retener a un cliente.
  const primeraActiv = {};
  const ultimaActiv  = {};
  const ingresosCli  = {};
  for (const v of ventas) {
    if (!v.fecha || !v.customerId) continue;
    if (v.tipoPago === 'Activacion Pantalla') {
      if (!primeraActiv[v.customerId] || v.fecha < primeraActiv[v.customerId])
        primeraActiv[v.customerId] = v.fecha;
    }
    if (esPago(v) || v.tipoPago !== 'Cortesia') {
      if (!ultimaActiv[v.customerId] || v.fecha > ultimaActiv[v.customerId])
        ultimaActiv[v.customerId] = v.fecha;
      ingresosCli[v.customerId] = (ingresosCli[v.customerId] || 0) + (Number(v.precioVenta) || 0);
    }
  }
  const mesesEntreF = (f1, f2) => {
    const [d1, d2] = [new Date(f1), new Date(f2)];
    return Math.max(1, (d2.getFullYear() - d1.getFullYear()) * 12 + (d2.getMonth() - d1.getMonth()));
  };
  const ltvRows = [];
  for (const cid of Object.keys(primeraActiv)) {
    const ingresos = ingresosCli[cid] || 0;
    const ultima   = ultimaActiv[cid];
    if (!ultima || ingresos === 0) continue;
    const meses = mesesEntreF(primeraActiv[cid], ultima);
    ltvRows.push({ cid, ingresos, meses, arpuMes: ingresos / meses });
  }
  const ltvSorted = ltvRows.map(c => c.ingresos).sort((a, b) => a - b);
  const qAt = (q) => ltvSorted.length > 0 ? Math.round(ltvSorted[Math.max(0, Math.floor(ltvSorted.length * q) - 1)] || 0) : 0;
  const ltvPromedio     = ltvRows.length > 0 ? Math.round(ltvRows.reduce((s, c) => s + c.ingresos, 0) / ltvRows.length) : 0;
  const vidaMeses       = ltvRows.length > 0 ? Number((ltvRows.reduce((s, c) => s + c.meses,   0) / ltvRows.length).toFixed(1)) : 0;
  const arpuMensualLtv  = ltvRows.length > 0 ? Math.round(ltvRows.reduce((s, c) => s + c.arpuMes, 0) / ltvRows.length) : 0;

  // Segmentos de valor: 5 grupos del 20% de clientes, cuánto del ingreso aporta
  // cada uno y si siguen con servicio (services/ltvSegmentos.js)
  const ltvSegmentos = segmentosLtv(ltvRows, alertaRows);

  // Valor en riesgo: LTV histórico de clientes con pantallas vencidas / próximas
  const clientesRiesgoSet = new Set(
    alertaRows
      .filter(a => ['vencido', 'alerta'].includes(varianteDe(a)))
      .map(a => a.customerId)
      .filter(Boolean)
  );
  const valorEnRiesgo = Math.round(
    ltvRows.filter(c => clientesRiesgoSet.has(c.cid)).reduce((s, c) => s + c.ingresos, 0)
  );

  // Momentum de ventas: variación promedio mes a mes de ingresos en los
  // últimos meses con actividad registrada — sirve como "velocímetro" de
  // corto plazo, complementario al CAGR (que mide tendencia estructural).
  // Excluye el mes en curso (parcial): compararlo contra un mes cerrado
  // completo siempre arroja una caída falsa, sobre todo los primeros días del mes.
  const mesesConVentas = porMes.filter(m => m.numVentas > 0 && !m.parcial); // solo licencias, como el MRR
  const ultimosMeses = mesesConVentas.slice(-7);
  let sumaCrecMensual = 0;
  let conteoCrecMensual = 0;
  for (let i = 1; i < ultimosMeses.length; i++) {
    const prev = ultimosMeses[i - 1].ingLicencias;
    const cur = ultimosMeses[i].ingLicencias;
    if (prev > 0) {
      sumaCrecMensual += ((cur - prev) / prev) * 100;
      conteoCrecMensual++;
    }
  }
  const momentumVentasPct = conteoCrecMensual > 0 ? Number((sumaCrecMensual / conteoCrecMensual).toFixed(1)) : 0;

  // ─── Comparativo YTD (año corrido: Ene–último mes CERRADO vs mismo período año
  // anterior) ── Tope en `mesesCerrados`, NO en el mes en curso: comparar "Ene–Ago
  // 2026" (1 día de agosto) contra "Ene–Ago 2025" (agosto completo) infla la caída
  // artificialmente. Con el tope en el último mes cerrado, ambos lados sí son
  // period-to-period comparables.
  const anioHoy      = periodo.anioActual;
  const mesesCerrados = periodo.mesesCerrados;
  const anioYTDAnt   = anioHoy - 1;
  const corrido = (anio) => porMes.filter(m => Number(m.anio) === anio && Number(m.numMes) <= mesesCerrados)
    .reduce((t, m) => ({ ingresos: t.ingresos + m.ingresos, costos: t.costos + m.costos }), { ingresos: 0, costos: 0 });
  const ytd = corrido(anioHoy), ytdAnt = corrido(anioYTDAnt);
  const bajasYTD = (anio) => cancelaciones.filter(b => Number(b.anio) === anio && mesNum(b.mes) <= mesesCerrados && mesNum(b.mes) > 0).length;
  const comparativoYTD = mesesCerrados > 0 && (ytd.ingresos > 0 || ytdAnt.ingresos > 0) ? {
    etiqueta:           `Ene–${MES_LABEL[mesesCerrados]}`,
    anioActual:          anioHoy,
    anioAnterior:        anioYTDAnt,
    mesesCerrados,
    ingresosActual:      Math.round(ytd.ingresos),
    costosActual:        Math.round(ytd.costos),
    gananciaActual:      Math.round(ytd.ingresos - ytd.costos),
    ingresosAnterior:    Math.round(ytdAnt.ingresos),
    costosAnterior:      Math.round(ytdAnt.costos),
    gananciaAnterior:    Math.round(ytdAnt.ingresos - ytdAnt.costos),
    bajasActual:         bajasYTD(anioHoy),
    bajasAnterior:       bajasYTD(anioYTDAnt),
    // Sin datos desde enero del año anterior no hay contra qué comparar
    crecimientoIngresosPct: primerMes <= `${anioYTDAnt}-01` ? variacion(ytd.ingresos, ytdAnt.ingresos) : null,
    crecimientoCostosPct:   primerMes <= `${anioYTDAnt}-01` ? variacion(ytd.costos, ytdAnt.costos) : null,
    crecimientoGananciaPct: primerMes <= `${anioYTDAnt}-01` ? variacion(ytd.ingresos - ytd.costos, ytdAnt.ingresos - ytdAnt.costos) : null,
  } : null;

  // ─── Clientes en riesgo de churn: VENCIDO / PROXIMO A VENCER + LTV ───────
  const ltvByCid = {};
  for (const c of ltvRows) ltvByCid[c.cid] = c.ingresos;
  const riesgoAcc = {};
  // Misma regla que el resto del Dashboard (services/dashboardOperacion.js)
  const ALERTA_DE_VARIANTE = { vencido: 'VENCIDO', alerta: 'PROXIMO A VENCER' };
  for (const fila of alertaRows) {
    const cliente = claveCliente(fila);
    const alertaVariante = ALERTA_DE_VARIANTE[varianteDe(fila)];
    if (!alertaVariante) continue;
    const a = { ...fila, alertaReal: alertaVariante };
    if (!riesgoAcc[cliente]) {
      riesgoAcc[cliente] = {
        customerId:   a.customerId,
        nombre:       `${a.nombre || ''} ${a.apellido || ''}`.trim() || a.nickname || 'Sin nombre',
        nickname:     a.nickname || '',
        alerta:       a.alertaReal,
        ltvHistorico: Math.round(ltvByCid[a.customerId] || 0),
        venceEl:       a.duracionReal || null,
        diasRestantes: a.diasRestantes ?? null,
      };
    }
    const acc = riesgoAcc[cliente];
    // Si tiene pantalla VENCIDA, escalar la alerta independientemente del orden
    if (a.alertaReal === 'VENCIDO') acc.alerta = 'VENCIDO';
    // Conservar la pantalla más urgente (menos días restantes) como referencia visible
    if (a.diasRestantes != null && (acc.diasRestantes == null || a.diasRestantes < acc.diasRestantes)) {
      acc.diasRestantes = a.diasRestantes;
      acc.venceEl = a.duracionReal || null;
    }
  }
  const riesgoTodos = Object.values(riesgoAcc);
  // Totales reales (la lista de abajo es solo el top 20 por LTV)
  const clientesEnRiesgoResumen = {
    total: riesgoTodos.length,
    vencidos: riesgoTodos.filter(c => c.alerta === 'VENCIDO').length,
    porVencer: riesgoTodos.filter(c => c.alerta !== 'VENCIDO').length,
  };
  const clientesEnRiesgo = riesgoTodos
    .sort((a, b) => b.ltvHistorico - a.ltvHistorico)
    .slice(0, 20);

  // ─── Vida real del cliente en Bajas ──────────────────────────────────────
  // El campo Baja.fecha (importado del Excel original) NO es la fecha de
  // activación original pese a su nombre: en el 80% de los registros está a
  // menos de 15 días de fechaBaja (verificado cruzando con el historial de
  // Ventas), o sea que es más parecida a la fecha de inicio del último ciclo
  // de facturación. La vida real se reconstruye cruzando cada baja con la
  // PRIMERA venta "Activacion Pantalla" del mismo customerId (primeraActiv,
  // ya calculado arriba para el LTV) — se expone el mapa completo para que
  // el front pueda recalcular vida media / distribución con filtros propios
  // por año o por plan sin duplicar esta lógica.
  const activacionPorCliente = primeraActiv;

  const payload = {
    porAnio,
    porMes: porMesConMrr,
    tipoPago,
    mrrPorTipoPlan,
    activacionPorCliente,
    paisesClientes,
    planificadorAlertas,
    pantallasConDeuda,
    ocupacion: {
      totalCapacidad: totalCapacidadCP,
      totalOcupadas:  totalOcupadasCP,
      totalLibres:    totalLibresCP,
      pctOcupacionGlobal,
      detalle: ocupacionDetalle.slice(0, 30),
    },
    comparativoYTD,
    clientesEnRiesgo,
    clientesEnRiesgoResumen,
    ltv: {
      ltvPromedio,
      vidaPromedioMeses: vidaMeses,
      arpuMensualLtv,
      valorEnRiesgo,
      clientesEnRiesgoCount: clientesRiesgoSet.size,
      numClientes: ltvRows.length,
      percentiles: { p25: qAt(0.25), p50: qAt(0.5), p75: qAt(0.75), p90: qAt(0.9), max: ltvSorted[ltvSorted.length - 1] || 0 },
      segmentos: ltvSegmentos,
    },
    kpis: {
      ingresosTotales: Math.round(fin.totales.ingresos),
      ingresosLicencias: Math.round(totalIngresos),
      ingresosEquipos: Math.round(fin.totales.ingEquipos),
      costosTotales: Math.round(fin.totales.costos),
      costosLicencias: Math.round(totalCostos),
      costosEquipos: Math.round(fin.totales.costoEquipos),
      gananciaTotal: Math.round(fin.totales.ganancia),
      margenPctTotal: fin.totales.margen,
      ticketPromedio,
      numPagos,
      tasaRenovacionPct,
      ingresoRenovacionPct,
      churnPct,
      pantallasCanceladas: bajasYTDChurn,
      anioActual: ultimo?.anio || null,
      anioAnterior: penultimo?.anio || null,
      crecimientoIngresosUltimo: ultimo?.crecimientoIngresosPct ?? null,
      crecimientoCostosUltimo: ultimo?.crecimientoCostosPct ?? null,
      crecimientoGananciaUltimo: ultimo?.crecimientoGananciaPct ?? null,
      margenPctUltimo: ultimo?.margenPct ?? null,
      margenPctAnterior: penultimo?.margenPct ?? null,
      // Rentabilidad
      puntoEquilibrioVentas,
      // Ventas
      concentracionTop20Pct,
      numClientesCompradores: fin.concentracion.clientes,
      arpu: fin.concentracion.porCliente,
      totalPantallas,
      ingresoPorPantalla,
      costoPorPantalla,
      momentumVentasPct,
      // MRR / ARR normalizados
      mrrActual,
      arrActual,
      mrrMesLabel: ultimoMesObj?.label || null,
      crecimientoMrrMomPct,
      momentumMrrPct,
    },
  };

  return payload;
}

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
