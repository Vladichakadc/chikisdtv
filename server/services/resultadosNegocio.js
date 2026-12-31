// "Resultados del negocio" del Dashboard con sus filtros (línea, año y mes).
// Ingresos, costos y ganancia salen de services/finanzas.js, igual que en
// Análisis Financiero: las dos pantallas no pueden mostrar cifras distintas.
//
// Lo que es solo de licencias (ticket, renovación, tipo de pago, MRR) usa los
// pagos del mismo período. El crecimiento de las tarjetas solo mide años
// completos; `comparacion` mide cada año contra los mismos meses del anterior. El
// mes en curso también cuenta, contra ese mes del año pasado hasta el mismo día.
const { analisisFinanciero, claveMes, diaDe } = require('./finanzas');
const { getPeriodoActual } = require('../utils/dateUtils');
const { esPago } = require('../utils/ingresos');

const LICENCIAS = 'Licencias TV';
const MES_LABEL = ['', 'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
// Cada pago se lleva a su equivalente mensual: un plan anual no infla su mes
const MESES_POR_PLAN = { 'Plan Mensual': 1, 'Plan Semestral': 6, 'Plan Anual': 12 };
const mrrDe = (v) => (Number(v.precioVenta) || 0) / (MESES_POR_PLAN[v.tipoPlan] || 1);

const dosCifras = (n) => String(n).padStart(2, '0');
const pct1 = (a, b) => (b > 0 ? Number(((a / b) * 100).toFixed(1)) : 0);
const variacion = (a, b) => (b > 0 ? Number((((a - b) / b) * 100).toFixed(1)) : null);
const contar = (filas, clave) => filas.reduce((m, f) => { const k = clave(f); m[k] = (m[k] || 0) + 1; return m; }, {});
const conLinea = ({ margen, ...m }) => ({ ...m, margenPct: margen, costoLicencias: m.recargas + m.impuesto });

// "Ene–Nov" si son seguidos, "Ene, Mar" si no, "Año completo" si están todos
function etiquetaMeses(meses) {
  if (meses.length === 12) return 'Año completo';
  if (meses.length > 1 && meses.at(-1) - meses[0] === meses.length - 1) return `${MES_LABEL[meses[0]]}–${MES_LABEL[meses.at(-1)]}`;
  return meses.map(m => MES_LABEL[m]).join(', ');
}

// Con el mes en curso adentro: "Ene–Dic, hasta hoy"
const conHoy = ({ meses, hastaHoy }) => (hastaHoy ? `${meses.length === 12 ? 'Ene–Dic' : etiquetaMeses(meses)}, hasta hoy` : etiquetaMeses(meses));

// ventas: pagos de licencias (sin filtrar) · cancelaciones: bajas reales
async function resultadosNegocio({ ventas, cancelaciones }, filtros = {}, periodo = getPeriodoActual()) {
  const { lineas, anios = [], meses = [] } = filtros;
  const fin = await analisisFinanciero(filtros);
  // Sin el filtro de año: para comparar con el anterior aunque no esté elegido
  const base = anios.length ? await analisisFinanciero({ lineas, meses }) : fin;
  const linea = meses.length ? await analisisFinanciero({ lineas }) : base;
  const primerMes = linea.serie[0]?.mes || '';
  const mesesSel = (meses.length ? meses.map(Number) : MES_LABEL.map((_, i) => i).slice(1)).sort((a, b) => a - b);
  // Antes del primer registro de la línea no hay dato: no es un mes en $0
  const existe = (anio, mes) => !!primerMes && `${anio}-${dosCifras(mes)}` >= primerMes;

  const conLicencias = !lineas?.length || lineas.includes(LICENCIAS);
  const pagosLinea = conLicencias ? ventas.filter(esPago) : [];
  const enPeriodo = (v) => {
    const ym = claveMes(v);
    return !!ym && (!anios.length || anios.includes(ym.slice(0, 4))) && (!meses.length || meses.includes(String(Number(ym.slice(5)))));
  };
  const pagos = pagosLinea.filter(enPeriodo);

  // ─── Por mes ──────────────────────────────────────────────────────────────
  const activaciones = conLicencias ? ventas.filter(v => v.tipoPago === 'Activacion Pantalla') : [];
  const activacionesPorMes = contar(activaciones, claveMes);
  const mrr = {}, mrrAlDia = {}, tope = periodo.dia || 31;
  for (const v of pagosLinea) { const k = claveMes(v); mrr[k] = (mrr[k] || 0) + mrrDe(v); if (diaDe(v) <= tope) mrrAlDia[k] = (mrrAlDia[k] || 0) + mrrDe(v); }
  const activacionesAlDia = contar(activaciones.filter(v => diaDe(v) <= tope), claveMes);
  const aMeses = (serie) => serie.map(conLinea).map(m => ({
    ...m,
    alDia: { ...conLinea(m.alDia), numVentas: m.alDia.ventas, movimientos: m.alDia.ventas + m.alDia.unidades, numActivaciones: activacionesAlDia[m.mes] || 0, mrr: Math.round(mrrAlDia[m.mes] || 0) },
    key: m.mes,
    label: `${MES_LABEL[Number(m.numMes)]} ${m.anio.slice(2)}`,
    numVentas: m.ventas, // pagos de licencias
    movimientos: m.ventas + m.unidades, // pagos + equipos vendidos
    numActivaciones: activacionesPorMes[m.mes] || 0,
    mrr: Math.round(mrr[m.mes] || 0),
  }));
  const porMes = aMeses(fin.serie);

  // Un año contra el anterior, en los meses que existen en los dos. En el mes en
  // curso, el del año pasado va hasta el mismo día
  const contraAnterior = (anio) => {
    const cerrados = mesesSel.filter(m => anio < periodo.anioActual || (anio === periodo.anioActual && m <= periodo.mesActual));
    const enAmbos = cerrados.filter(m => existe(anio - 1, m));
    const comparable = enAmbos.length > 0;
    const usados = comparable ? enAmbos : cerrados;
    const hastaHoy = anio === periodo.anioActual && usados.includes(periodo.mesActual);
    const sumarAnio = (a) => base.serie.filter(m => Number(m.anio) === a && usados.includes(Number(m.numMes)))
      .map(m => (hastaHoy && a < anio && Number(m.numMes) === periodo.mesActual ? m.alDia : m))
      .reduce((t, m) => ({ ingresos: t.ingresos + m.ingresos, costos: t.costos + m.costos, ganancia: t.ganancia + m.ganancia }), { ingresos: 0, costos: 0, ganancia: 0 });
    const act = sumarAnio(anio), ant = sumarAnio(anio - 1);
    return {
      comparable, hastaHoy, meses: usados, act, ant,
      crecimientoIngresosPct: comparable ? variacion(act.ingresos, ant.ingresos) : null,
      crecimientoCostosPct: comparable ? variacion(act.costos, ant.costos) : null,
      crecimientoGananciaPct: comparable ? variacion(act.ganancia, ant.ganancia) : null,
    };
  };

  // ─── Por año ──────────────────────────────────────────────────────────────
  const bajasPorAnio = contar(cancelaciones, b => String(b.anio));
  const activacionesPorAnio = contar(activaciones.filter(claveMes), v => claveMes(v).slice(0, 4));
  const aniosBase = base.anual.map(conLinea).map(a => ({
    ...a,
    completo: !a.parcial && existe(a.anio, mesesSel[0]),
    numVentas: base.serie.reduce((s, m) => s + (m.anio === a.anio ? m.ventas : 0), 0),
    numActivaciones: activacionesPorAnio[a.anio] || 0,
    numBajas: bajasPorAnio[a.anio] || 0,
  }));
  aniosBase.forEach((a, i) => {
    const ant = aniosBase[i - 1];
    const comparable = a.completo && ant?.completo && Number(ant.anio) === Number(a.anio) - 1;
    a.crecimientoIngresosPct = comparable ? variacion(a.ingresos, ant.ingresos) : null;
    a.crecimientoCostosPct = comparable ? variacion(a.costos, ant.costos) : null;
    a.crecimientoGananciaPct = comparable ? variacion(a.ganancia, ant.ganancia) : null;
    const c = contraAnterior(Number(a.anio));
    a.comparacion = !c.comparable ? null : {
      anioAnterior: Number(a.anio) - 1, etiqueta: conHoy(c), hastaHoy: c.hastaHoy, todos: c.meses.length === mesesSel.length,
      ingresos: Math.round(c.act.ingresos), ingresosAnterior: Math.round(c.ant.ingresos),
      ganancia: Math.round(c.act.ganancia), gananciaAnterior: Math.round(c.ant.ganancia),
      costos: Math.round(c.act.costos), costosAnterior: Math.round(c.ant.costos),
      crecimientoIngresosPct: c.crecimientoIngresosPct, crecimientoCostosPct: c.crecimientoCostosPct, crecimientoGananciaPct: c.crecimientoGananciaPct,
    };
  });
  const porAnio = aniosBase.filter(a => !anios.length || anios.includes(a.anio));
  const ultimo = porAnio.filter(a => !a.parcial).at(-1) || null;
  const anterior = ultimo ? aniosBase[aniosBase.indexOf(ultimo) - 1] || null : null;

  // ─── Contra el año anterior: el más reciente elegido (o el año en curso), en
  // sus meses hasta hoy, frente a los mismos meses del año anterior ───────────
  const anioComp = anios.length ? Math.max(...anios.map(Number)) : periodo.anioActual;
  const { comparable, hastaHoy, meses: mesesComp, act, ant, ...crecimiento } = contraAnterior(anioComp);
  const bajasDe = (anio) => cancelaciones.filter(b => Number(b.anio) === anio && mesesComp.includes(Number(claveMes(b)?.slice(5)))
    && !(hastaHoy && anio < anioComp && Number(claveMes(b).slice(5)) === periodo.mesActual && diaDe(b, b.fechaBaja) > tope)).length;
  const comparativoYTD = mesesComp.length && (act.ingresos > 0 || ant.ingresos > 0) ? {
    etiqueta: conHoy({ meses: mesesComp, hastaHoy }), hastaHoy,
    anioActual: anioComp,
    anioAnterior: anioComp - 1,
    meses: mesesComp.length,
    ingresosActual: Math.round(act.ingresos), costosActual: Math.round(act.costos), gananciaActual: Math.round(act.ganancia),
    ingresosAnterior: Math.round(ant.ingresos), costosAnterior: Math.round(ant.costos), gananciaAnterior: Math.round(ant.ganancia),
    bajasActual: bajasDe(anioComp), bajasAnterior: bajasDe(anioComp - 1),
    ...crecimiento,
  } : null;

  // ─── Licencias: tipo de pago, ticket y renovación ─────────────────────────
  const t = fin.totales;
  const costosLicencias = t.recargas + t.impuesto;
  const porTipo = {};
  for (const v of pagos) {
    const tipo = v.tipoPago || 'Sin clasificar';
    porTipo[tipo] ??= { tipo, cantidad: 0, total: 0 };
    porTipo[tipo].cantidad += 1;
    porTipo[tipo].total += Number(v.precioVenta) || 0;
  }
  const tipoPago = Object.values(porTipo)
    .map(x => ({ ...x, total: Math.round(x.total), pctTotal: pct1(x.total, t.ingLicencias) }))
    .sort((a, b) => b.total - a.total);
  // Las cortesías en $0 no son un pago: contarlas baja el ticket (utils/ingresos.js)
  const ticketPromedio = pagos.length ? Math.round(t.ingLicencias / pagos.length) : 0;
  const renovacion = porTipo.Renovacion || { cantidad: 0, total: 0 };

  return {
    porAnio, porMes, comparativoYTD, tipoPago,
    historial: aMeses(linea.serie), // toda la línea, sin año ni mes: para comparar un mes con el del año anterior
    tiposEquipo: fin.tiposEquipo,
    opciones: fin.opciones,
    kpis: {
      ingresosTotales: Math.round(t.ingresos),
      ingresosLicencias: Math.round(t.ingLicencias),
      ingresosEquipos: Math.round(t.ingEquipos),
      costosTotales: Math.round(t.costos),
      costosLicencias: Math.round(costosLicencias),
      costosEquipos: Math.round(t.costoEquipos),
      gananciaTotal: Math.round(t.ganancia),
      margenPctTotal: t.margen,
      unidadesEquipos: fin.serie.reduce((s, m) => s + m.unidades, 0),
      ticketPromedio,
      numPagos: pagos.length,
      tasaRenovacionPct: pct1(renovacion.cantidad, pagos.length), // de cada 100 pagos
      ingresoRenovacionPct: pct1(renovacion.total, t.ingLicencias), // de cada $100
      anioActual: ultimo?.anio || null, // último año cerrado del período
      anioAnterior: anterior?.anio || null,
      crecimientoIngresosUltimo: ultimo?.crecimientoIngresosPct ?? null,
      crecimientoCostosUltimo: ultimo?.crecimientoCostosPct ?? null,
      crecimientoGananciaUltimo: ultimo?.crecimientoGananciaPct ?? null,
      margenPctUltimo: ultimo?.margenPct ?? null,
      margenPctAnterior: anterior?.margenPct ?? null,
      puntoEquilibrioVentas: ticketPromedio > 0 ? Math.ceil(costosLicencias / ticketPromedio) : 0,
      concentracionTop20Pct: fin.concentracion.curva.find(p => p.pctClientes === 20)?.pctIngresos ?? null,
      numClientesCompradores: fin.concentracion.clientes,
      arpu: fin.concentracion.porCliente,
    },
  };
}

module.exports = { resultadosNegocio, mrrDe };
