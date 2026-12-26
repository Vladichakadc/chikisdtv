const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { Client, Plan, Baja, Venta, VentaEquipo, CostoPantalla, Planificador, TablaCliente, CuentaPadre } = require('../../models');
const { calcDias, alertaFromDias, varianteDe } = require('../../utils/planificadorAlerta');
const { crearExcel, enviarExcel, fechaCorta } = require('../../utils/excelCorporativo');
const { todayStr, getPeriodoActual, esMesParcial, esAnioParcial } = require('../../utils/dateUtils');
const { esPago } = require('../../utils/ingresos');
const { categoriaMotivo } = require('../../utils/motivosBaja');
const asyncHandler = require('../../middleware/asyncHandler');
const { enCache } = require('../../utils/cacheDashboard');
const { indicadoresOperacion } = require('../../services/dashboardOperacion');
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
  const [bajasHistorico, bajasEsteAnio] = await Promise.all([
    Baja.count(),
    Baja.count({ where: { anio: anioActual } }),
  ]);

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
  const costos = await CostoPantalla.findAll({ attributes: ['anio', 'mes', 'costoCOP', 'impuesto4x100COP'] });
  // Atributos combinados: cubre tanto el agregado por año/mes (abajo) como el
  // desglose por tipo de dispositivo más adelante (antes eran dos SELECT separados)
  // customerId/fechaBaja/tipoPlan se usan para reconstruir la vida real del cliente (ver "vida real" más abajo).
  const bajas  = await Baja.findAll({ attributes: ['anio', 'mes', 'devolucion', 'tipoFire', 'pantallas', 'customerId', 'fechaBaja', 'tipoPlan', 'motivo'], raw: true });
  // Un cambio de cuenta o de pantalla no es un cliente perdido (igual que en Análisis de Bajas)
  const cancelaciones = bajas.filter(b => categoriaMotivo(b.motivo).clave !== 'cambio_cuenta');

  // ─── Agregación por año ───────────────────────────────────────────────────
  const anios = [...new Set([
    ...ventas.map(v => v.anio), ...costos.map(c => c.anio), ...bajas.map(b => String(b.anio)),
  ])].filter(Boolean).sort();

  const sumBy = (arr, keyFn, valFn) => {
    const m = {};
    for (const r of arr) {
      const k = keyFn(r);
      m[k] = (m[k] || 0) + (Number(valFn(r)) || 0);
    }
    return m;
  };
  const countBy = (arr, keyFn) => {
    const m = {};
    for (const r of arr) { const k = keyFn(r); m[k] = (m[k] || 0) + 1; }
    return m;
  };

  const ingresosPorAnio = sumBy(ventas, v => v.anio, v => v.precioVenta);
  const ventasCountPorAnio = countBy(ventas, v => v.anio);
  const costosPorAnio = sumBy(costos, c => c.anio, c => Number(c.costoCOP || 0) + Number(c.impuesto4x100COP || 0));
  const bajasCountPorAnio = countBy(cancelaciones, b => String(b.anio));
  // Altas REALES (solo activaciones nuevas) — distinto de numVentas, que mezcla
  // renovaciones (~82% del histórico) con activaciones y no sirve para medir
  // crecimiento neto de clientes (ver "Net Growth" en Análisis de Bajas).
  const ventasActivacion = ventas.filter(v => v.tipoPago === 'Activacion Pantalla');
  const activacionesCountPorAnio = countBy(ventasActivacion, v => v.anio);

  let prevIngresos = null;
  let prevCostos = null;
  const porAnio = anios.map(anio => {
    const ingresos = Math.round(ingresosPorAnio[anio] || 0);
    const costosVal = Math.round(costosPorAnio[anio] || 0);
    const margen = ingresos - costosVal;
    const margenPct = ingresos > 0 ? (margen / ingresos) * 100 : 0;
    const crecimientoIngresosPct = prevIngresos != null && prevIngresos > 0 ? ((ingresos - prevIngresos) / prevIngresos) * 100 : null;
    const crecimientoCostosPct = prevCostos != null && prevCostos > 0 ? ((costosVal - prevCostos) / prevCostos) * 100 : null;
    prevIngresos = ingresos;
    prevCostos = costosVal;
    return {
      anio,
      ingresos,
      costos: costosVal,
      margen,
      margenPct: Number(margenPct.toFixed(1)),
      crecimientoIngresosPct: crecimientoIngresosPct != null ? Number(crecimientoIngresosPct.toFixed(1)) : null,
      crecimientoCostosPct: crecimientoCostosPct != null ? Number(crecimientoCostosPct.toFixed(1)) : null,
      numVentas: ventasCountPorAnio[anio] || 0,
      numActivaciones: activacionesCountPorAnio[anio] || 0,
      numBajas: bajasCountPorAnio[anio] || 0,
      // Año en curso (incompleto) — no comparable contra años cerrados; ver dateUtils.js
      parcial: esAnioParcial(anio, periodo),
    };
  });

  // ─── Agregación mensual (serie de tiempo anio-mes) ────────────────────────
  const monthKey = (anio, mes) => `${anio}-${String(mesNum(mes)).padStart(2, '0')}`;
  const ingresosPorMes = sumBy(ventas, v => monthKey(v.anio, v.mes), v => v.precioVenta);
  const ventasCountPorMes = countBy(ventas, v => monthKey(v.anio, v.mes));
  const activacionesCountPorMes = countBy(ventasActivacion, v => monthKey(v.anio, v.mes));
  const costosPorMes = sumBy(costos, c => monthKey(c.anio, c.mes), c => Number(c.costoCOP || 0) + Number(c.impuesto4x100COP || 0));

  const monthKeys = [...new Set([...Object.keys(ingresosPorMes), ...Object.keys(costosPorMes)])]
    .filter(k => k.split('-')[1] !== '00')
    .sort();
  const MES_LABEL = ['', 'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const porMes = monthKeys.map(key => {
    const [anio, mm] = key.split('-');
    const ingresos = Math.round(ingresosPorMes[key] || 0);
    const costosVal = Math.round(costosPorMes[key] || 0);
    return {
      key,
      label: `${MES_LABEL[Number(mm)]} ${anio.slice(2)}`,
      anio,
      ingresos,
      costos: costosVal,
      margen: ingresos - costosVal,
      numVentas: ventasCountPorMes[key] || 0,
      numActivaciones: activacionesCountPorMes[key] || 0,
      // Mes en curso (incompleto) — no comparable contra meses cerrados; ver dateUtils.js
      parcial: esMesParcial(anio, mm, periodo),
    };
  });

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
  const totalIngresos = ventas.reduce((s, v) => s + (Number(v.precioVenta) || 0), 0);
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
  const totalCostos = Math.round(costos.reduce((s, c) => s + Number(c.costoCOP || 0) + Number(c.impuesto4x100COP || 0), 0));
  const margenTotal = Math.round(totalIngresos) - totalCostos;
  const margenPctTotal = totalIngresos > 0 ? Number(((margenTotal / totalIngresos) * 100).toFixed(1)) : 0;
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

  // ─── Rentabilidad: markup, cobertura y punto de equilibrio ────────────────
  // Margen (sobre ingresos) vs. Markup (sobre costos): dos lecturas distintas
  // que un financiero distingue — la primera mide eficiencia de precio, la
  // segunda mide cuánto "multiplica" cada peso invertido en costo operativo.
  const markupPct = totalCostos > 0 ? Number(((margenTotal / totalCostos) * 100).toFixed(1)) : 0;
  const coberturaCostos = totalCostos > 0 ? Number((totalIngresos / totalCostos).toFixed(2)) : 0;
  const puntoEquilibrioVentas = ticketPromedio > 0 ? Math.ceil(totalCostos / ticketPromedio) : 0;

  // ─── Ventas: concentración (Pareto), ARPU y productividad por pantalla ────
  const ventasPorCliente = {};
  for (const v of ventas) {
    // Sin cliente registrado no se puede atribuir: juntarlas crearía un cliente falso muy grande
    const cid = String(v.customerId || '').trim();
    if (!cid || !(Number(v.precioVenta) > 0)) continue;
    ventasPorCliente[cid] = (ventasPorCliente[cid] || 0) + (Number(v.precioVenta) || 0);
  }
  const ingresosPorClienteOrdenados = Object.values(ventasPorCliente).sort((a, b) => b - a);
  const numClientesCompradores = ingresosPorClienteOrdenados.length;
  const top20Count = Math.max(1, Math.ceil(numClientesCompradores * 0.2));
  const top20Revenue = ingresosPorClienteOrdenados.slice(0, top20Count).reduce((s, v) => s + v, 0);
  const ingresosConCliente = ingresosPorClienteOrdenados.reduce((s, v) => s + v, 0);
  const concentracionTop20Pct = ingresosConCliente > 0 ? Number(((top20Revenue / ingresosConCliente) * 100).toFixed(1)) : 0;
  const arpu = numClientesCompradores > 0 ? Math.round(ingresosConCliente / numClientesCompradores) : 0;

  // Curva de concentración (similar a una curva de Lorenz/Pareto): qué % del
  // ingreso acumulan los clientes ordenados de mayor a menor aporte, en
  // deciles — permite graficar visualmente la brecha frente a una
  // distribución equitativa (la diagonal de referencia).
  const paretoIngresos = [];
  for (let i = 1; i <= 10; i++) {
    const pctClientes = i * 10;
    const cantidad = Math.max(1, Math.round((pctClientes / 100) * numClientesCompradores));
    const acumulado = ingresosPorClienteOrdenados.slice(0, cantidad).reduce((s, v) => s + v, 0);
    paretoIngresos.push({
      pctClientes,
      pctIngresos: ingresosConCliente > 0 ? Number(((acumulado / ingresosConCliente) * 100).toFixed(1)) : 0,
    });
  }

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

  // ─── Bajas: comparativo año a año con desglose por tipo de dispositivo ────
  const bajasPorAnioMap = {};
  for (const r of bajas) {
    const anio = r.anio || 0;
    if (!bajasPorAnioMap[anio]) bajasPorAnioMap[anio] = { anio, total: 0, pantallas: 0, tipos: {} };
    bajasPorAnioMap[anio].total += 1;
    bajasPorAnioMap[anio].pantallas += Number(r.pantallas || 0);
    const tipo = (r.tipoFire || '').trim() || 'Sin clasificar';
    bajasPorAnioMap[anio].tipos[tipo] = (bajasPorAnioMap[anio].tipos[tipo] || 0) + 1;
  }
  let bajasPrevTotal = null;
  const bajasPorAnioDetalle = Object.values(bajasPorAnioMap)
    .filter(b => b.anio)
    .sort((a, b) => a.anio - b.anio)
    .map(b => {
      const variacionPct = bajasPrevTotal != null && bajasPrevTotal > 0
        ? Number((((b.total - bajasPrevTotal) / bajasPrevTotal) * 100).toFixed(1)) : null;
      bajasPrevTotal = b.total;
      return {
        anio: b.anio,
        total: b.total,
        pantallas: b.pantallas,
        variacionPct,
        tipoPrincipal: Object.entries(b.tipos).sort((x, y) => y[1] - x[1])[0]?.[0] || null,
      };
    });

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
    const cid = p.cuentaId;
    if (!cid) continue;
    if (!ocupadosPorCuenta[cid]) ocupadosPorCuenta[cid] = { total: 0, ocupadas: 0 };
    const np = Number(p.pantallas) || 1;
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
  const mesesConVentas = porMes.filter(m => m.numVentas > 0 && !m.parcial);
  const ultimosMeses = mesesConVentas.slice(-7);
  let sumaCrecMensual = 0;
  let conteoCrecMensual = 0;
  for (let i = 1; i < ultimosMeses.length; i++) {
    const prev = ultimosMeses[i - 1].ingresos;
    const cur = ultimosMeses[i].ingresos;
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
  const ingYTD       = ventas.filter(v => Number(v.anio) === anioHoy    && mesNum(v.mes) <= mesesCerrados && mesNum(v.mes) > 0).reduce((s, v) => s + (Number(v.precioVenta) || 0), 0);
  const cosYTD       = costos.filter(c => Number(c.anio) === anioHoy    && mesNum(c.mes) <= mesesCerrados && mesNum(c.mes) > 0).reduce((s, c) => s + Number(c.costoCOP || 0) + Number(c.impuesto4x100COP || 0), 0);
  const ingYTDAnt    = ventas.filter(v => Number(v.anio) === anioYTDAnt && mesNum(v.mes) <= mesesCerrados && mesNum(v.mes) > 0).reduce((s, v) => s + (Number(v.precioVenta) || 0), 0);
  const cosYTDAnt    = costos.filter(c => Number(c.anio) === anioYTDAnt && mesNum(c.mes) <= mesesCerrados && mesNum(c.mes) > 0).reduce((s, c) => s + Number(c.costoCOP || 0) + Number(c.impuesto4x100COP || 0), 0);
  const bajasYTD = (anio) => cancelaciones.filter(b => Number(b.anio) === anio && mesNum(b.mes) <= mesesCerrados && mesNum(b.mes) > 0).length;
  const comparativoYTD = mesesCerrados > 0 && (ingYTD > 0 || ingYTDAnt > 0) ? {
    etiqueta:           `Ene–${MES_LABEL[mesesCerrados]}`,
    anioActual:          anioHoy,
    anioAnterior:        anioYTDAnt,
    mesesCerrados,
    ingresosActual:      Math.round(ingYTD),
    costosActual:        Math.round(cosYTD),
    ingresosAnterior:    Math.round(ingYTDAnt),
    costosAnterior:      Math.round(cosYTDAnt),
    bajasActual:         bajasYTD(anioHoy),
    bajasAnterior:       bajasYTD(anioYTDAnt),
    crecimientoIngresosPct: ingYTDAnt > 0 ? Number((((ingYTD - ingYTDAnt) / ingYTDAnt) * 100).toFixed(1)) : null,
    crecimientoCostosPct:   cosYTDAnt > 0 ? Number((((cosYTD - cosYTDAnt) / cosYTDAnt) * 100).toFixed(1)) : null,
  } : null;

  // ─── Clientes en riesgo de churn: VENCIDO / PROXIMO A VENCER + LTV ───────
  const ltvByCid = {};
  for (const c of ltvRows) ltvByCid[c.cid] = c.ingresos;
  const riesgoAcc = {};
  // Misma regla que el resto del Dashboard (services/dashboardOperacion.js)
  const ALERTA_DE_VARIANTE = { vencido: 'VENCIDO', alerta: 'PROXIMO A VENCER' };
  for (const fila of alertaRows) {
    if (!fila.customerId) continue;
    const alertaVariante = ALERTA_DE_VARIANTE[varianteDe(fila)];
    if (!alertaVariante) continue;
    const a = { ...fila, alertaReal: alertaVariante };
    if (!riesgoAcc[a.customerId]) {
      riesgoAcc[a.customerId] = {
        customerId:   a.customerId,
        nombre:       `${a.nombre || ''} ${a.apellido || ''}`.trim() || a.nickname || 'Sin nombre',
        nickname:     a.nickname || '',
        alerta:       a.alertaReal,
        ltvHistorico: Math.round(ltvByCid[a.customerId] || 0),
        venceEl:       a.duracionReal || null,
        diasRestantes: a.diasRestantes ?? null,
      };
    }
    const acc = riesgoAcc[a.customerId];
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
    paretoIngresos,
    bajasPorAnioDetalle,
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
      ingresosTotales: Math.round(totalIngresos),
      costosTotales: totalCostos,
      margenTotal,
      margenPctTotal,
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
      margenPctUltimo: ultimo?.margenPct ?? null,
      margenPctAnterior: penultimo?.margenPct ?? null,
      // Rentabilidad
      markupPct,
      coberturaCostos,
      puntoEquilibrioVentas,
      // Ventas
      concentracionTop20Pct,
      numClientesCompradores,
      arpu,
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
    attributes: ['customerId', 'nombre', 'apellido', 'nickname', 'precioVenta', 'fecha'],
    raw: true,
  });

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
      cliente: [e.nombre, e.apellido].filter(Boolean).join(' ').trim() || e.nickname || e.customerId,
      nickname: e.nickname,
      numVentas: e.numVentas,
      totalIngresos: Math.round(e.totalIngresos),
      ticketPromedio: e.numVentas > 0 ? Math.round(e.totalIngresos / e.numVentas) : 0,
      ultimaCompra: e.ultimaCompra,
      pctTotal: totalIngresos > 0 ? Number(((e.totalIngresos / totalIngresos) * 100).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.totalIngresos - a.totalIngresos);

  return {
    totalIngresos: Math.round(totalIngresos),
    numClientes: clientes.length,
    arpu: clientes.length > 0 ? Math.round(totalIngresos / clientes.length) : 0,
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
