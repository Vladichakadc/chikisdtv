// Indicadores del negocio de GET /dashboard-bi: ingreso recurrente, valor de los
// clientes, riesgo y ocupación. Los usan el Dashboard, Análisis Financiero y el
// asistente, para que muestren siempre el mismo número.
const { Baja, Venta, Planificador, TablaCliente } = require('../models');
const { calcDias, alertaFromDias, varianteDe } = require('../utils/planificadorAlerta');
const { esPago } = require('../utils/ingresos');
const { categoriaMotivo } = require('../utils/motivosBaja');
const { cambioTrimestral } = require('../utils/ritmo');
const { claveCliente } = require('./dashboardOperacion');
const { segmentosLtv } = require('./ltvSegmentos');
const { claveMes } = require('./finanzas');
const { resultadosNegocio, mrrDe } = require('./resultadosNegocio');
const { mesesCorridos } = require('../utils/corridos');
const { todayStr } = require('../utils/dateUtils');

const esCancelacion = (b) => categoriaMotivo(b.motivo).clave !== 'cambio_cuenta';

async function calcularDashboardBi() {

  const ventas = await Venta.findAll({ attributes: ['anio', 'mes', 'precioVenta', 'tipoPago', 'estado', 'customerId', 'tipoPlan', 'fecha'] });
  // Atributos combinados: cubre tanto el agregado por año/mes (abajo) como el
  // desglose por tipo de dispositivo más adelante (antes eran dos SELECT separados)
  // customerId/fechaBaja/tipoPlan se usan para reconstruir la vida real del cliente (ver "vida real" más abajo).
  const bajas  = await Baja.findAll({ attributes: ['anio', 'mes', 'devolucion', 'tipoFire', 'pantallas', 'customerId', 'fechaBaja', 'tipoPlan', 'motivo'], raw: true });
  // Un cambio de cuenta o de pantalla no es un cliente perdido (igual que en Análisis de Bajas)
  const cancelaciones = bajas.filter(esCancelacion);

  // Ingresos, costos, años, meses y tipo de pago (services/resultadosNegocio.js):
  // el mismo cálculo que usa el Dashboard cuando se aplican filtros.
  const resultados = await resultadosNegocio({ ventas, cancelaciones });
  const { porMes } = resultados;
  const totalIngresos = resultados.kpis.ingresosLicencias; // solo licencias
  const totalCostos = resultados.kpis.costosLicencias; // solo licencias

  // ─── MRR normalizado por tipo de plan ────────────────────────────────────
  // Cada venta se normaliza a su equivalente mensual según la duración del
  // plan vendido, eliminando el efecto "lump-sum" de los planes anuales o
  // semestrales que distorsiona el momentum si se usan ingresos brutos.
  const mrrPorTipoPlanMap = {};
  for (const v of ventas) {
    if (!esPago(v) || !claveMes(v)) continue;
    const planKey = v.tipoPlan || 'Sin clasificar';
    mrrPorTipoPlanMap[planKey] = (mrrPorTipoPlanMap[planKey] || 0) + mrrDe(v);
  }

  // KPIs de MRR: el último mes corrido, hasta hoy, contra el anterior. Incluye lo
  // que va del mes sin la caída falsa de comparar unos días con un mes completo
  // (utils/corridos.js).
  const corridos = mesesCorridos(porMes, ['mrr'], todayStr().slice(0, 7));
  const mesesConMrr = corridos.filter(m => m.mrr > 0);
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

  // Ritmo del recurrente: últimos 3 meses, hasta hoy, contra los 3 anteriores
  const primerMrr = corridos.findIndex(m => m.mrr > 0);
  const momentumMrrPct = primerMrr < 0 ? null : cambioTrimestral(corridos.slice(primerMrr).map(m => m.mrr));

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
    ...resultados,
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
      ...resultados.kpis,
      churnPct,
      pantallasCanceladas: bajasYTDChurn,
      totalPantallas,
      ingresoPorPantalla,
      costoPorPantalla,
      // MRR / ARR normalizados
      mrrActual,
      arrActual,
      mrrMesLabel: ultimoMesObj ? 'último mes, hasta hoy' : null,
      crecimientoMrrMomPct,
      momentumMrrPct,
    },
  };

  return payload;
}

module.exports = { calcularDashboardBi, esCancelacion };
