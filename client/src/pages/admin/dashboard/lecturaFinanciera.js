// "Análisis económico-financiero" del Dashboard: convierte los datos de
// GET /dashboard-bi en lecturas cortas. Cada conclusión depende de las cifras;
// si falta un dato para comparar, se dice o se omite. Pruebas al lado.
import { serieHastaHoy } from './pulso'

const num = (v, d = 1) => Number(v).toLocaleString('es-CO', { maximumFractionDigits: d })
const pesos = (v) => `${v < 0 ? '-' : ''}$${Math.abs(Math.round(v || 0)).toLocaleString('es-CO')}`
const pct = (v) => `${num(v)}%`
const variacion = (a, b) => (b > 0 ? Math.round(((a - b) / b) * 1000) / 10 : null)
const margen = (ing, cos) => (ing > 0 ? Math.round(((ing - cos) / ing) * 1000) / 10 : null)
const movio = (v) => (v === 0 ? 'quedaron iguales' : `${v > 0 ? 'subieron' : 'bajaron'} ${pct(Math.abs(v))}`)
const suma = (l) => l.reduce((s, m) => s + m.valor, 0)
const cuantos = (n, uno, varios) => `${num(n, 0)} ${n === 1 ? uno : varios}`

// Años cerrados completos: el primero solo cuenta si hay ventas desde enero
export function aniosCompletos(porAnio = [], porMes = []) {
  const cerrados = porAnio.filter(a => !a.parcial && a.ingresos > 0)
  const primero = cerrados[0]
  if (!primero) return { anios: [], incompleto: null }
  const mesInicial = porMes.filter(m => String(m.anio) === String(primero.anio) && m.ingresos > 0).map(m => m.key).sort()[0]
  const incompleto = primero.completo != null ? !primero.completo : !!mesInicial && !mesInicial.endsWith('-01')
  return { anios: incompleto ? cerrados.slice(1) : cerrados, incompleto: incompleto ? primero.anio : null }
}

function crecimiento({ porAnio, porMes }) {
  const { anios, incompleto } = aniosCompletos(porAnio, porMes)
  if (anios.length < 2) return null
  const [a, b] = anios.slice(-2)
  const v = variacion(b.ingresos, a.ingresos)
  const p = anios[0], n = Number(b.anio) - Number(p.anio)
  const anual = n > 1 ? (Math.pow(b.ingresos / p.ingresos, 1 / n) - 1) * 100 : null
  return {
    tone: v > 0 ? 'good' : v > -10 ? 'neutral' : 'bad',
    title: `Años completos: ${b.anio} frente a ${a.anio}`,
    text: `Los ingresos ${movio(v)}: de ${pesos(a.ingresos)} a **${pesos(b.ingresos)}**.`
      + (anual == null ? '' : ` Desde ${p.anio} el cambio promedio es de **${pct(anual)} por año**.`)
      + (incompleto ? ` ${incompleto} no se usa para comparar porque sus ventas no empiezan en enero.` : ''),
  }
}

function anioCorrido({ comparativoYTD: y }, linea) {
  if (!y) return null
  const title = `${y.etiqueta} ${y.anioActual} frente a ${y.anioAnterior}`
  if (!(y.ingresosAnterior > 0)) {
    return { tone: 'neutro', title, text: `Entraron **${pesos(y.ingresosActual)}** y los costos fueron ${pesos(y.costosActual)}. No hay ingresos de ${y.anioAnterior} en esos meses para comparar.` }
  }
  const v = variacion(y.ingresosActual, y.ingresosAnterior), c = variacion(y.costosActual, y.costosAnterior)
  const mA = margen(y.ingresosActual, y.costosActual), mB = margen(y.ingresosAnterior, y.costosAnterior)
  const puntos = mA == null ? null : Math.round((mA - mB) * 10) / 10
  const gana = y.ingresosActual - y.costosActual, ganaba = y.ingresosAnterior - y.costosAnterior
  const comparable = y.costosActual > 0 && y.costosAnterior > 0
  return {
    tone: v < -10 || (comparable && gana < ganaba * 0.9) ? 'bad' : v < 0 || (comparable && gana < ganaba) ? 'neutral' : 'good',
    title,
    text: `Los ingresos ${movio(v)} (${pesos(y.ingresosAnterior)} → **${pesos(y.ingresosActual)}**)`
      + (c == null ? `. Los costos fueron ${pesos(y.costosActual)}; no hay costos de ${y.anioAnterior} para comparar.`
        : ` y los costos ${movio(c)} (${pesos(y.costosAnterior)} → ${pesos(y.costosActual)}).`)
      + (comparable ? ` Quedaron **${pesos(gana)}**, ${gana >= ganaba ? 'más' : 'menos'} que los ${pesos(ganaba)} del año pasado${puntos == null ? '' : `, con un margen de ${pct(mA)} (${puntos === 0 ? 'igual' : `${num(Math.abs(puntos))} puntos ${puntos > 0 ? 'más' : 'menos'}`})`}.` : ''),
    accion: linea === 'equipos' ? (v < 0 ? '**Mover los equipos**: ofrécelos a los clientes que ya tienes y revisa qué hay disponible en Inventario Equipos.' : null)
      : v < 0 ? '**Recuperar ingresos**: empieza por los clientes vencidos y las ofertas de regreso de Análisis de Bajas.'
      : comparable && gana < ganaba ? '**Cuidar el costo**: entra más dinero pero queda menos. Revisa las últimas recargas y las pantallas libres que ya pagaste.' : null,
  }
}

function ritmo({ porMes }, hoy, linea) {
  const s = serieHastaHoy(porMes, 'ingresos', 15, hoy)
  const ult = suma(s.slice(-3)), ant = suma(s.slice(-6, -3)), anio = suma(s.slice(0, 3))
  const v = variacion(ult, ant), va = variacion(ult, anio)
  if (v == null) return null
  const base = va ?? v
  return {
    tone: base >= 0 ? 'good' : base > -10 ? 'neutral' : 'bad',
    title: 'Ritmo de los últimos 3 meses, hasta hoy',
    text: `De ${s[12].etiqueta} a ${s[14].etiqueta} entraron **${pesos(ult)}**. Los ingresos ${movio(v)} frente a los 3 meses anteriores (${pesos(ant)})`
      + (va == null ? '.' : ` y ${movio(va)} frente a los mismos meses del año pasado (${pesos(anio)}).`)
      + (linea === 'equipos' ? '' : ' Los planes semestrales y anuales entran completos en el mes del pago, así que unos pocos pueden mover mucho estas cifras.'),
    accion: base < 0 && linea !== 'equipos' ? '**Mover el corto plazo**: contacta a quienes vencen en los próximos 14 días (Guía de renovaciones).' : null,
  }
}

function rentabilidad({ kpis: k, porAnio }, linea, periodo) {
  if (!(k.ingresosTotales > 0)) return null
  const sinCosto = porAnio.filter(a => a.ingLicencias > 0 && !(a.costoLicencias > 0)).map(a => a.anio)
  const pagos = k.numPagos ?? 0, cubre = pagos >= k.puntoEquilibrioVentas
  const m = k.margenPctTotal
  const cuando = periodo ? 'En el período elegido' : 'En toda la historia'
  // Los equipos dejan otro margen que las licencias: no se les pone la misma vara
  if (linea === 'equipos') {
    return {
      tone: m < 0 ? 'bad' : 'neutro',
      title: 'Cuánto queda de cada equipo',
      text: `${cuando} se vendieron ${cuantos(k.unidadesEquipos ?? 0, 'equipo', 'equipos')} por ${pesos(k.ingresosTotales)} y costaron ${pesos(k.costosTotales)}: ${k.gananciaTotal >= 0 ? `de cada $100 quedan **$${num(m, 0)}**` : `**se perdieron ${pesos(-k.gananciaTotal)}**`}.`,
      accion: m < 0 ? '**Revisar el precio de los equipos**: se venden por menos de lo que cuestan. Revísalos en Venta de Equipos.' : null,
    }
  }
  const costos = linea === 'licencias' ? 'las recargas' : 'los costos (recargas y equipos)'
  return {
    tone: m < 40 ? 'bad' : m < 60 || sinCosto.length ? 'neutral' : 'good',
    title: 'Cuánto queda de cada venta',
    text: `${cuando} entraron ${pesos(k.ingresosTotales)} y ${costos} ${linea === 'licencias' ? 'costaron' : 'fueron'} ${pesos(k.costosTotales)}: de cada $100 quedan **$${num(m, 0)}**. Es antes de gastos fijos, que están en Gastos y metas.`
      + ` Cada pago de licencia es de ${pesos(k.ticketPromedio)} en promedio.`
      + (k.costosLicencias > 0 ? ` Para cubrir las recargas hacían falta ${cuantos(k.puntoEquilibrioVentas, 'pago', 'pagos')} y hubo ${num(pagos, 0)}: ${cubre ? 'están cubiertas' : '**todavía no se cubren**'}.` : '')
      + (sinCosto.length ? ` **Ojo**: ${sinCosto.join(', ')} ${sinCosto.length === 1 ? 'tiene' : 'tienen'} ventas pero no recargas registradas, así que el margen real es menor.` : ''),
    accion: sinCosto.length ? `**Completar las recargas** de ${sinCosto.join(', ')} en Costo Pantalla para conocer el margen real.`
      : m < 40 ? '**Subir el margen**: revisa el precio de los planes que menos dejan en Planes.' : null,
  }
}

function origen({ kpis: k, tipoPago = [] }) {
  const act = tipoPago.find(t => t.tipo === 'Activacion Pantalla')
  if (!(k.numPagos ?? k.ingresosTotales) || k.ingresoRenovacionPct == null) return null
  const r = k.ingresoRenovacionPct
  return {
    tone: 'neutro',
    title: 'De dónde viene el dinero',
    text: `Las renovaciones traen el **${pct(r)} del ingreso de licencias** (${pct(k.tasaRenovacionPct)} de los pagos)${act ? ` y las activaciones el ${pct(act.pctTotal)}` : ''}. `
      + (r >= 50 ? 'El negocio vive sobre todo de los clientes que ya tiene.' : 'El negocio depende más de vender a clientes nuevos que de renovar.'),
  }
}

function cancelaciones({ kpis: k, porAnio, comparativoYTD: y }) {
  const actual = porAnio.find(a => a.parcial)
  if (!actual || k.churnPct == null) return null
  const n = k.pantallasCanceladas ?? 0
  const comp = y && (y.bajasActual > 0 || y.bajasAnterior > 0)
  return {
    tone: k.churnPct < 20 ? 'good' : k.churnPct < 35 ? 'neutral' : 'bad',
    title: 'Cancelaciones del año',
    text: n === 0 ? `En ${actual.anio} no hay pantallas canceladas.`
      : `En ${actual.anio} se ${n === 1 ? 'ha' : 'han'} cancelado **${cuantos(n, 'pantalla', 'pantallas')}**: el ${pct(k.churnPct)} de las que están ocupadas hoy más las canceladas.`
        + (comp ? ` En ${y.etiqueta} hubo ${cuantos(y.bajasActual, 'baja', 'bajas')}, frente a ${num(y.bajasAnterior, 0)} en los mismos meses de ${y.anioAnterior}.` : '')
        + ' No cuenta los cambios de cuenta o de pantalla.',
    accion: k.churnPct >= 20 || (comp && y.bajasActual - y.bajasAnterior >= 3) ? '**Frenar las bajas**: revisa los motivos en Análisis de Bajas y usa el botón de retención.' : null,
  }
}

function dependencia({ kpis: k }, linea, periodo) {
  if (!(k.numClientesCompradores >= 5)) return null
  const c = k.concentracionTop20Pct
  return {
    tone: c < 50 ? 'good' : c < 65 ? 'neutral' : 'bad',
    title: 'Dependencia de pocos clientes',
    text: `El 20% de los clientes que más paga aporta el **${pct(c)}** del ingreso. Cada cliente ha dejado en promedio ${pesos(k.arpu)} ${periodo ? 'en el período elegido' : 'en toda su historia'}${linea === 'todas' ? ', con equipos incluidos' : ''} (${num(k.numClientesCompradores, 0)} clientes).`,
    accion: c >= 50 && linea !== 'equipos' ? '**Cuidar a los que más pagan**: contáctalos antes de que venzan. La lista está en Ingreso por cliente.' : null,
  }
}

// `filtros`: los del Dashboard. Lo que no aplica a la línea o al período elegido se omite.
export function lecturaFinanciera(bi, hoy = new Date(), { linea = 'todas', anios = [], meses = [] } = {}) {
  if (!bi?.kpis || !bi.porAnio?.length) return null
  const d = { ...bi, porMes: bi.porMes || [] }
  const periodo = anios.length > 0 || meses.length > 0
  const equipos = linea === 'equipos'
  const items = [
    anioCorrido(d, linea), !periodo && ritmo(d, hoy, linea), crecimiento(d), rentabilidad(d, linea, periodo),
    !equipos && origen(d), !equipos && !meses.length && cancelaciones(d), dependencia(d, linea, periodo),
  ].filter(Boolean)
  if (!items.length) return null
  const peso = { bad: 0, neutral: 1 }
  const acciones = items.filter(i => i.accion).sort((a, b) => (peso[a.tone] ?? 2) - (peso[b.tone] ?? 2)).slice(0, 4)
  items.push({
    tone: 'reco', title: 'Qué hacer primero',
    text: acciones.length ? acciones.map((a, i) => `${i + 1}. ${a.accion}`).join('\n') : 'Ninguna de estas cifras muestra una alerta. Mantén el contacto con los clientes antes de que venzan.',
  })
  return items
}
