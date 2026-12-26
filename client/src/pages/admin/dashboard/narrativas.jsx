// Lecturas en lenguaje natural de los gráficos del Dashboard y el bloque
// "Análisis económico-financiero". Separado de DashboardHome para que la
// página quede en la composición y este módulo, en la lógica de las narrativas.
import { formatCurrency } from '../../../utils/excelUtils'
import { MES_LABELS } from './biShared'
import { lecturaFinanciera } from './lecturaFinanciera'

// ─── Lecturas de los gráficos ─────────────────────────────────────────────────

const pct1 = (v) => `${Math.abs(v).toLocaleString('es-CO', { maximumFractionDigits: 1 })}%`
const cambio = (v) => (Math.abs(v) < 0.05 ? 'igual' : `${pct1(v)} ${v > 0 ? 'más' : 'menos'}`)
const pagosDe = (n) => `${n} ${n === 1 ? 'pago' : 'pagos'}`

export function narrarIngresosCostosAnio(porAnio) {
  const completos = (porAnio || []).filter(a => a.completo)
  const [ant, ult] = completos.slice(-2)
  const enCurso = porAnio?.find(a => a.parcial)
  const nota = enCurso ? ` **${enCurso.anio}** no ha terminado: para compararlo mira el año corrido, arriba.` : ''
  if (!ult) return `Hace falta tener dos años completos para medir el crecimiento.${nota}`
  const frases = [`En **${ult.anio}** quedaron ${formatCurrency(ult.ganancia)}`]
  frases.push(ult.crecimientoGananciaPct == null ? `, frente a ${formatCurrency(ant.ganancia)} en ${ant.anio}.` : `: ${cambio(ult.crecimientoGananciaPct)} que en ${ant.anio}.`)
  if (ult.margenPct != null && ant.margenPct != null) {
    const d = ult.margenPct - ant.margenPct
    frases.push(` El margen ${Math.abs(d) < 0.05 ? 'quedó igual' : `${d > 0 ? 'subió' : 'bajó'} ${Math.abs(d).toLocaleString('es-CO', { maximumFractionDigits: 1 })} puntos`}: pasó de ${pct1(ant.margenPct)} a ${pct1(ult.margenPct)}.`)
  }
  return frases.join('') + nota
}

// `campo`: la medida que se está viendo en el gráfico
export function narrarTendenciaMensual(porMes, campo = 'ganancia') {
  const cerrados = (porMes || []).filter(m => !m.parcial && (m.ingresos > 0 || m.costos > 0))
  if (cerrados.length < 2) return null
  const nombre = { ganancia: 'la ganancia', ingresos: 'los ingresos', costos: 'los costos', mrr: 'el ingreso recurrente' }[campo]
  const media = (l) => l.reduce((s, m) => s + m[campo], 0) / l.length
  const alto = cerrados.reduce((a, b) => (b[campo] > a[campo] ? b : a)), bajo = cerrados.reduce((a, b) => (b[campo] < a[campo] ? b : a))
  const ult = cerrados.slice(-3), base = cerrados.slice(-12)
  return `El mes más alto para ${nombre} fue **${alto.label}** (${formatCurrency(alto[campo])}) y el más bajo **${bajo.label}** (${formatCurrency(bajo[campo])}).`
    + (cerrados.length > 3 ? ` Los últimos ${ult.length} meses cerrados promedian **${formatCurrency(media(ult))}**, frente a ${formatCurrency(media(base))} de los últimos ${base.length}.` : '')
}

export function narrarVentasLicenciaAnio(resumen, anio) {
  const { totalIngresos, totalVentas, ticketPromedio, mejorMes, peorMes, crecimientoIngresosPct, crecimientoVentasPct, periodo } = resumen
  return `En **${anio}** entraron **${formatCurrency(totalIngresos)}** en ${pagosDe(totalVentas)} de licencias, ${formatCurrency(ticketPromedio)} cada uno en promedio.`
    + (mejorMes && peorMes && mejorMes.mes !== peorMes.mes ? ` El mejor mes cerrado fue **${mejorMes.label}** (${formatCurrency(mejorMes.ingresos)}) y el más bajo **${peorMes.label}** (${formatCurrency(peorMes.ingresos)}).` : '')
    + (crecimientoIngresosPct == null ? ` No hay datos de ${anio - 1} para comparar.`
      : ` ${periodo ? `De ${periodo}` : 'En los mismos meses'}, el ingreso fue ${cambio(crecimientoIngresosPct)} que en ${anio - 1}${crecimientoVentasPct == null ? '' : ` y los pagos, ${cambio(crecimientoVentasPct)}`}.`)
}

export function narrarVentasLicenciaMes(resumen, mes, anio) {
  const { mesActual, mesAnteriorAnio, ticketPromedioMes, crecimientoIngresosMesPct, pctDelAnio } = resumen.mesDetalle
  const nombreMes = MES_LABELS[mes - 1]
  const antes = mesAnteriorAnio?.numVentas ? `${formatCurrency(mesAnteriorAnio.ingLicencias)} en ${pagosDe(mesAnteriorAnio.numVentas)}` : null
  if (mesActual.numVentas === 0) {
    return `**${nombreMes} ${anio}** no tiene pagos de licencias.${antes ? ` En ${nombreMes} ${anio - 1} hubo ${antes}.` : ''}`
  }
  return `En **${nombreMes} ${anio}** entraron **${formatCurrency(mesActual.ingresos)}** en ${pagosDe(mesActual.numVentas)} (${formatCurrency(ticketPromedioMes)} cada uno en promedio), el ${pct1(pctDelAnio)} de lo que va del año.`
    + (mesActual.parcial ? ' El mes no ha terminado, así que todavía no se compara.'
      : crecimientoIngresosMesPct != null ? ` Es ${cambio(crecimientoIngresosMesPct)} que en ${nombreMes} ${anio - 1} (${antes}).` : ` No hay datos de ${nombreMes} ${anio - 1} para comparar.`)
}

export function narrarVentasLicenciaComparativo(comparativo, anio) {
  // Solo meses cerrados y con datos posibles en los dos años
  const cerrados = (comparativo || []).filter(m => m.comparable)
  const actual = cerrados.reduce((s, m) => s + m.ingresos, 0), antes = cerrados.reduce((s, m) => s + m.ingresosAnterior, 0)
  if (!cerrados.length || !antes) return `No hay meses cerrados con datos en ${anio} y ${anio - 1} para comparar.`
  const arriba = cerrados.filter(m => m.ingresos > m.ingresosAnterior).length
  const v = ((actual - antes) / antes) * 100
  const flojo = cerrados.reduce((a, m) => (!a || m.ingresos - m.ingresosAnterior < a.ingresos - a.ingresosAnterior ? m : a), null)
  return `En **${arriba} de ${cerrados.length} meses cerrados**, ${anio} superó al mismo mes de ${anio - 1}. En total van ${formatCurrency(actual)} frente a ${formatCurrency(antes)}: **${cambio(v)}**.`
    + (flojo.ingresos < flojo.ingresosAnterior ? ` La mayor diferencia en contra fue en **${flojo.label}** (${formatCurrency(flojo.ingresos - flojo.ingresosAnterior)}).` : '')
}

export function narrarComposicion(tipoPago) {
  const [a, b] = tipoPago || []
  if (!a) return null
  const nombre = (t) => (t.tipo === 'Renovacion' ? 'Renovación' : t.tipo === 'Activacion Pantalla' ? 'Activación' : t.tipo)
  return `**${nombre(a)}** trae el ${pct1(a.pctTotal)} del ingreso de licencias (${formatCurrency(a.total)} en ${pagosDe(a.cantidad)})${b ? ` y **${nombre(b)}** el ${pct1(b.pctTotal)}` : ''}.`
}

// ─── Análisis económico-financiero (los textos salen de lecturaFinanciera.js) ──────

export function FinancialAnalysis({ bi }) {
  const items = lecturaFinanciera(bi)
  if (!items) return null

  const toneStyles = {
    good:    { bar: 'bg-emerald-500', chip: 'bg-emerald-100 text-emerald-700', label: 'Favorable' },
    neutral: { bar: 'bg-amber-400',   chip: 'bg-amber-100 text-amber-700',     label: 'A vigilar' },
    bad:     { bar: 'bg-red-500',     chip: 'bg-red-100 text-red-700',         label: 'Atención' },
    neutro:  { bar: 'bg-slate-300',   chip: 'bg-slate-100 text-slate-600',     label: 'Dato' },
    reco:    { bar: 'bg-orange-500',  chip: 'bg-orange-100 text-orange-700',   label: 'Recomendación' },
  }

  return (
    <div className="space-y-3">
      {items.map((it, i) => {
        const ts = toneStyles[it.tone]
        return (
          <div key={i} className="flex gap-3 bg-white rounded-xl border border-orange-100 shadow-sm overflow-hidden">
            <div className={`w-1.5 ${ts.bar} flex-shrink-0`} />
            <div className="py-3 pr-4">
              <div className="flex items-center gap-2 mb-1">
                <h4 className="font-semibold text-brand-accent text-sm">{it.title}</h4>
                <span className={`text-[10px] uppercase tracking-wide font-bold px-2 py-0.5 rounded-full ${ts.chip}`}>{ts.label}</span>
              </div>
              <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                {it.text.split('**').map((chunk, j) => j % 2 === 1 ? <strong key={j} className="text-gray-800">{chunk}</strong> : chunk)}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}

