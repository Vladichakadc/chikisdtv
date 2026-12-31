// Lecturas en lenguaje natural de los gráficos del Dashboard y el bloque
// "Análisis económico-financiero". Separado de DashboardHome para que la
// página quede en la composición y este módulo, en la lógica de las narrativas.
import { formatCurrency } from '../../../utils/excelUtils'
import { lecturaFinanciera } from './lecturaFinanciera'

// ─── Lecturas de los gráficos ─────────────────────────────────────────────────

const pct1 = (v) => `${Math.abs(v).toLocaleString('es-CO', { maximumFractionDigits: 1 })}%`
const cambio = (v) => (Math.abs(v) < 0.05 ? 'igual' : `${pct1(v)} ${v > 0 ? 'más' : 'menos'}`)
const cuantas = (n, t) => `${n} ${n === 1 ? t.uno : t.varios}`

export function narrarIngresosCostosAnio(porAnio) {
  const completos = (porAnio || []).filter(a => a.completo)
  const [ant, ult] = completos.slice(-2)
  const enCurso = porAnio?.find(a => a.parcial)
  const c = enCurso?.comparacion
  const nota = !enCurso ? '' : c?.crecimientoGananciaPct == null ? ` **${enCurso.anio}** no ha terminado y todavía no se puede comparar.`
    : ` **${enCurso.anio}** no ha terminado: en ${c.etiqueta} van ${formatCurrency(c.ganancia)}, ${cambio(c.crecimientoGananciaPct)} que en ${c.hastaHoy ? 'las mismas fechas' : 'los mismos meses'} de ${c.anioAnterior}.`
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
export function narrarTendenciaMensual(porMes, campo = 'ganancia', conPeriodo = false) {
  const cerrados = (porMes || []).filter(m => !m.parcial), va = (porMes || []).find(m => m.parcial)
  if (cerrados.length < 2) return null
  const nombre = { ganancia: 'la ganancia', ingresos: 'los ingresos', costos: 'los costos', mrr: 'el ingreso recurrente' }[campo]
  const media = (l) => l.reduce((s, m) => s + m[campo], 0) / l.length
  const alto = cerrados.reduce((a, b) => (b[campo] > a[campo] ? b : a)), bajo = cerrados.reduce((a, b) => (b[campo] < a[campo] ? b : a))
  const ult = cerrados.slice(-3), base = cerrados.slice(-12)
  return `El mes más alto para ${nombre} fue **${alto.label}** (${formatCurrency(alto[campo])}) y el más bajo **${bajo.label}** (${formatCurrency(bajo[campo])}).`
    + (cerrados.length > 3 && !conPeriodo ? ` Los últimos ${ult.length} meses completos promedian **${formatCurrency(media(ult))}**, frente a ${formatCurrency(media(base))} de los últimos ${base.length}.` : '')
    + (!va ? '' : ` **${va.label}** va en ${formatCurrency(va[campo])}; ${cerrados.at(-1).label} llevaba ${formatCurrency(cerrados.at(-1).alDia?.[campo] ?? cerrados.at(-1)[campo])} el mismo día.`)
}

// `t`: textos de la línea elegida (filtroResultados.js)
export function narrarVentasAnio(resumen, anio, t, cuando = anio) {
  const { totalIngresos, totalVentas, ticketPromedio, mejorMes, peorMes, crecimientoIngresosPct, crecimientoVentasPct, periodo } = resumen
  return `En **${cuando}** entraron **${formatCurrency(totalIngresos)}** en ${cuantas(totalVentas, t)}, ${formatCurrency(ticketPromedio)} por cada ${t.uno} en promedio.`
    + (mejorMes && peorMes && mejorMes.mes !== peorMes.mes ? ` El mejor mes ${mejorMes.parcial ? 'es' : 'fue'} **${mejorMes.label}** (${formatCurrency(mejorMes.ingresos)}${mejorMes.parcial ? ', y aún no termina' : ''}) y el más bajo con ventas, **${peorMes.label}** (${formatCurrency(peorMes.ingresos)}).` : '')
    + (crecimientoIngresosPct == null ? ` No hay ventas de ${anio - 1} para comparar.`
      : ` En ${periodo}, el ingreso fue ${cambio(crecimientoIngresosPct)} que en ${anio - 1}${crecimientoVentasPct == null ? '' : ` y la cantidad, ${cambio(crecimientoVentasPct)}`}.`)
}

const lista = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0])

// `r`: ventasDeAnios(); los años van del más antiguo al más reciente
export function narrarVentasAnios(r, t, cuando) {
  const [antes, ult] = r.porAnio.slice(-2)
  return `En **${cuando}** entraron **${formatCurrency(r.totalIngresos)}** en ${cuantas(r.totalVentas, t)}: ${lista([...r.porAnio].reverse().map(a => `${formatCurrency(a.totalIngresos)} en ${a.anio}`))}.`
    + (antes.anio !== ult.anio - 1 || ult.crecimientoIngresosPct == null ? '' : ` Comparando los mismos meses (${ult.periodo}), ${ult.anio} trajo ${cambio(ult.crecimientoIngresosPct)} que ${antes.anio}.`)
}

export function narrarVentasMes(m, anio, t) {
  const antes = m.movimientosAnterior ? `${formatCurrency(m.ingresosAnterior)} en ${cuantas(m.movimientosAnterior, t)}` : null
  if (m.movimientos === 0) {
    return `**${m.label} ${anio}** no tiene ventas de ${t.de}.${antes ? ` En ${m.label} ${anio - 1} hubo ${antes}.` : ''}`
  }
  return `En **${m.label} ${anio}** entraron **${formatCurrency(m.ingresos)}** en ${cuantas(m.movimientos, t)} (${formatCurrency(m.ticket)} en promedio).`
    + (m.parcial && m.crecimientoIngresosPct != null ? ` El mes va en curso: es ${cambio(m.crecimientoIngresosPct)} que lo que llevaba ${m.label} ${anio - 1} el mismo día (${formatCurrency(m.ingresosRef)}).`
      : m.crecimientoIngresosPct != null ? ` Es ${cambio(m.crecimientoIngresosPct)} que en ${m.label} ${anio - 1} (${antes || formatCurrency(m.ingresosAnterior)}).` : ` No hay ventas de ${m.label} ${anio - 1} para comparar.`)
}

export function narrarVentasComparativo(comparativo, anio) {
  // Solo meses con datos posibles en los dos años; el que va en curso, al mismo día
  const usados = (comparativo || []).filter(m => m.comparable)
  const ref = (m) => m.ingresosRef ?? m.ingresosAnterior
  const actual = usados.reduce((s, m) => s + m.ingresos, 0), antes = usados.reduce((s, m) => s + ref(m), 0)
  if (!usados.length || !antes) return `No hay meses con datos en ${anio} y ${anio - 1} para comparar.`
  const arriba = usados.filter(m => m.ingresos > ref(m)).length
  const v = ((actual - antes) / antes) * 100
  const flojo = usados.reduce((a, m) => (!a || m.ingresos - ref(m) < a.ingresos - ref(a) ? m : a), null)
  return `En **${arriba} de ${usados.length} meses**, ${anio} superó al mismo mes de ${anio - 1}${usados.some(m => m.parcial) ? ' (el que va en curso, contra el mismo día)' : ''}. En total van ${formatCurrency(actual)} frente a ${formatCurrency(antes)}: **${cambio(v)}**.`
    + (flojo.ingresos < ref(flojo) ? ` La mayor diferencia en contra fue en **${flojo.label}** (${formatCurrency(flojo.ingresos - ref(flojo))}).` : '')
}

// `partes`: las mismas de la torta (composicionIngreso)
export function narrarComposicion(partes) {
  const total = (partes || []).reduce((s, p) => s + p.valor, 0)
  if (!total) return null
  const [a, b] = [...partes].sort((x, y) => y.valor - x.valor)
  const parte = (p) => pct1((p.valor / total) * 100)
  return `De cada $100 que entran, **${a.nombre}** trae el ${parte(a)} (${formatCurrency(a.valor)})${b ? ` y **${b.nombre}** el ${parte(b)}` : ''}.`
}

// ─── Análisis económico-financiero (los textos salen de lecturaFinanciera.js) ──────

export function FinancialAnalysis({ bi, filtros }) {
  const items = lecturaFinanciera(bi, new Date(), filtros)
  if (!items) return <p className="rounded-xl border border-orange-100 bg-white p-4 text-sm text-gray-600">No hay datos suficientes con estos filtros.</p>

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

