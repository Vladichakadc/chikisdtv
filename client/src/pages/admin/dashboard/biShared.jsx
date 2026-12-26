// Piezas compartidas de las vistas BI (DashboardHome, AnalisisFinancieroPage,
// BajasPage, ClientsPage): tarjetas KPI, tooltips, etiquetas de valor, tags
// inteligentes y narrativas generadas desde los datos.
import { Valor } from '../../../components/ui/Valor'
import { useState } from 'react'
import { TrendingUp, TrendingDown, Minus, Sparkles, Lightbulb } from 'lucide-react'
import { formatCurrency } from '../../../utils/excelUtils'
import { cn } from '../../../utils/cn'

export const PIE_COLORS = ['#f97316', '#3b82f6', '#10b981', '#a855f7', '#ef4444']
export const MES_LABELS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

// Formato compacto para etiquetas de valor sobre las barras (ej. $1.2M, $850K)
export function formatCompactCurrency(value) {
  if (!value) return ''
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `$${Math.round(value / 1000)}K`
  return formatCurrency(value)
}

// Tinta neutra + halo blanco: etiqueta legible sobre cualquier fondo
export const LABEL_STYLE = {
  fontWeight: 700,
  fill: '#1e293b',
  stroke: '#fff',
  strokeWidth: 3,
  strokeLinejoin: 'round',
  paintOrder: 'stroke',
}

const RADIAN = Math.PI / 180
export function renderDonutLabel({ cx, cy, midAngle, innerRadius, outerRadius, percent }) {
  if (percent < 0.05) return null
  const radius = innerRadius + (outerRadius - innerRadius) / 2
  const x = cx + radius * Math.cos(-midAngle * RADIAN)
  const y = cy + radius * Math.sin(-midAngle * RADIAN)
  return (
    <text
      x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={700}
      fill="#fff" stroke="rgba(15,23,42,0.55)" strokeWidth={3} strokeLinejoin="round" paintOrder="stroke"
    >
      {`${Math.round(percent * 100)}%`}
    </text>
  )
}

// `invertido`: para costos, donde subir es malo
export function GrowthBadge({ pct, invertido }) {
  if (pct == null) return null
  const up = pct > 0
  const flat = Math.abs(pct) < 0.05
  const Icon = flat ? Minus : up ? TrendingUp : TrendingDown
  const color = flat ? 'text-gray-500 bg-gray-100' : up !== !!invertido ? 'text-emerald-700 bg-emerald-100' : 'text-red-700 bg-red-100'
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${color}`}>
      <Icon size={12} />
      {up && !flat ? '+' : ''}{pct.toFixed(1)}%
    </span>
  )
}

export function SmartTag({ tone = 'info', icon: Icon = Sparkles, children }) {
  const styles = {
    good: 'bg-emerald-100 text-emerald-700',
    warn: 'bg-amber-100 text-amber-700',
    bad:  'bg-red-100 text-red-700',
    info: 'bg-sky-100 text-sky-700',
  }
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold max-w-full whitespace-normal sm:whitespace-nowrap ${styles[tone]}`}>
      <Icon size={10} />
      {children}
    </span>
  )
}

// Tarjeta KPI estilo BI. `onClick` la vuelve interactiva (abre el modal
// explicativo del cálculo, o el panel de detalle que decida el padre).
export function BiCard({ icon: Icon, label, value, growth, growthInvertido, growthLabel, sub, variant = 'light', tag, onClick, clickHint = '¿Cómo se calcula?' }) {
  const styles = {
    solid:   'bg-gradient-to-br from-orange-500 to-orange-600 text-white',
    light:   'bg-white border-2 border-orange-200 text-orange-700',
    outline: 'bg-orange-50 border border-orange-300 text-orange-800',
  }
  const iconBg = { solid: 'bg-white/20', light: 'bg-orange-100', outline: 'bg-orange-200/60' }
  const interactive = typeof onClick === 'function'
  return (
    <div
      className={cn(
        styles[variant], 'rounded-xl p-3.5 sm:p-5 shadow-md hover:shadow-lg transition-all hover:-translate-y-0.5 min-w-0',
        interactive && 'cursor-pointer'
      )}
      {...(interactive ? {
        role: 'button',
        tabIndex: 0,
        onClick,
        onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } },
      } : {})}
    >
      <div className="flex items-start justify-between gap-2">
        <p className={`min-w-0 text-[13px] sm:text-sm font-medium leading-snug ${variant === 'solid' ? 'opacity-90' : ''}`}>{label}</p>
        <div className={`${iconBg[variant]} rounded-lg p-2 hidden sm:block flex-shrink-0`}>
          <Icon size={18} />
        </div>
      </div>
      <Valor className="text-xl sm:text-[26px] font-bold mt-1 leading-tight tabular-nums">{value}</Valor>
          {tag && <div className="mt-1.5"><SmartTag tone={tag.tone}>{tag.text}</SmartTag></div>}
          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
            {growth != null && <GrowthBadge pct={growth} invertido={growthInvertido} />}
            {(growthLabel || sub) && (
              <span className={`text-xs ${variant === 'solid' ? 'opacity-75' : 'text-gray-400'}`}>{growthLabel || sub}</span>
            )}
          </div>
          {interactive && (
            <p className={`hidden sm:block text-xs font-semibold mt-2 ${variant === 'solid' ? 'text-white/90' : 'text-brand-primary'}`}>
              {clickHint}
            </p>
          )}
    </div>
  )
}

// Tarjeta KPI de módulo (naranja corporativo) — el mismo diseño que usaban las
// páginas de módulo, ahora con soporte de clic para el modal "¿Cómo se calcula?".
export function ModuleStatCard({ icon: Icon, label, value, sub, variant, onClick }) {
  const styles = {
    solid:   'bg-gradient-to-br from-orange-500 to-orange-600 text-white',
    light:   'bg-white border-2 border-orange-200 text-orange-700',
    outline: 'bg-orange-50 border border-orange-300 text-orange-800',
  }
  const iconBg = {
    solid:   'bg-white/20',
    light:   'bg-orange-100',
    outline: 'bg-orange-200/60',
  }
  const interactive = typeof onClick === 'function'
  return (
    <div
      className={cn(
        styles[variant], 'rounded-xl p-5 shadow-md hover:shadow-lg transition-all hover:-translate-y-0.5',
        interactive && 'cursor-pointer'
      )}
      {...(interactive ? {
        role: 'button', tabIndex: 0, onClick,
        onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } },
      } : {})}
    >
      <div className="flex items-center justify-between">
        <div className="min-w-0 flex-1">
          <p className={`text-sm font-medium ${variant === 'solid' ? 'opacity-90' : ''}`}>{label}</p>
          <Valor className="text-3xl font-bold mt-1">{value}</Valor>
          {sub && <p className={`text-xs mt-1 ${variant === 'solid' ? 'opacity-75' : 'text-orange-500'}`}>{sub}</p>}
          {interactive && (
            <p className={`text-xs font-semibold mt-1.5 ${variant === 'solid' ? 'text-white/90' : 'text-brand-primary'}`}>¿Cómo se calcula?</p>
          )}
        </div>
        <div className={`${iconBg[variant]} rounded-lg p-3 flex-shrink-0`}>
          <Icon size={24} />
        </div>
      </div>
    </div>
  )
}

export function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white rounded-lg shadow-lg border border-orange-100 px-3 py-2 text-xs">
      <p className="font-semibold text-gray-700 mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }} className="font-medium">
          {p.name}: {typeof p.value === 'number' ? formatCurrency(p.value) : p.value}
        </p>
      ))}
    </div>
  )
}

// Recuadro de lectura al pie de cada gráfica (storytelling desde los datos)
// Lectura del gráfico. En el celular los textos largos se pliegan a tres
// líneas con "Ver análisis"; en pantallas grandes se ven completos.
const LARGO_PLEGABLE = 180

export function ChartInsight({ text }) {
  const [abierto, setAbierto] = useState(false)
  if (!text) return null
  const plegable = text.length > LARGO_PLEGABLE
  return (
    <div className="mt-3 flex gap-2.5 bg-orange-50/70 border border-orange-100 rounded-lg px-3.5 py-2.5">
      <Lightbulb size={16} className="text-orange-500 flex-shrink-0 mt-0.5" />
      <div className="min-w-0">
        <p className={cn('text-sm text-gray-600 leading-relaxed', plegable && !abierto && 'line-clamp-3 sm:line-clamp-none')}>
          {text.split('**').map((chunk, j) => (j % 2 === 1 ? <strong key={j} className="text-gray-800">{chunk}</strong> : chunk))}
        </p>
        {plegable && (
          <button type="button" onClick={() => setAbierto(a => !a)} aria-expanded={abierto}
            className="sm:hidden mt-1 min-h-[32px] text-sm font-semibold text-orange-600">
            {abierto ? 'Ver menos' : 'Ver análisis'}
          </button>
        )}
      </div>
    </div>
  )
}

// ─── Tags inteligentes de los KPIs de rentabilidad ───────────────────────────

// ─── Narrativas de las gráficas movidas fuera del Dashboard ─────────────────

export function narrarMrr(bi) {
  if (!bi) return null
  const { kpis, mrrPorTipoPlan, porMes } = bi
  if (!kpis?.mrrActual) return null
  const principal = mrrPorTipoPlan?.[0]
  // Excluye el mes en curso: con pocos días de datos, el ratio ingresos/MRR
  // puede dispararse sin que eso refleje una concentración real en planes largos.
  const mesAnual = porMes.filter(m => m.mrr > 0 && m.ingresos > 0 && !m.parcial)
    .reduce((worst, m) => {
      const ratio = m.ingresos / m.mrr
      return (!worst || ratio > worst.ratio) ? { label: m.label, ratio } : worst
    }, null)
  return [
    `El **MRR normalizado de ${kpis.mrrMesLabel || 'último mes'} es ${formatCurrency(kpis.mrrActual)}**, equivalente a un ARR de **${formatCurrency(kpis.arrActual)}**. `,
    `Este valor corrige el efecto "lump-sum" de los planes no-mensuales: cuando un cliente paga un plan anual de ~${formatCurrency(190000)}, ese monto aparece como ingreso bruto en el mes de la venta, aunque corresponde a 12 meses de servicio. Al dividir cada venta por la duración de su plan, el MRR muestra el ingreso recurrente real por mes — la métrica adecuada para evaluar crecimiento sostenible. `,
    mesAnual ? `El mes con mayor distorsión reciente fue **${mesAnual.label}**, donde el ingreso bruto fue **${mesAnual.ratio.toFixed(1)}× mayor** al MRR normalizado, señal de ventas concentradas en planes largos ese período. ` : '',
    principal ? `La estructura del ingreso recurrente histórico está dominada por **${principal.plan}** (${principal.pct}% del MRR total) — ` : '',
    principal?.plan === 'Plan Mensual'
      ? `lo que da **alta predictibilidad mensual** pero también mayor exposición al churn, ya que cada mes el cliente decide si renueva.`
      : principal?.plan === 'Plan Semestral'
      ? `un buen balance entre flujo de caja anticipado y flexibilidad para el cliente.`
      : `lo que genera **flujo de caja anticipado** pero puede dificultar detectar churn temprano (el cliente "desaparece" 12 meses después).`,
    kpis.momentumMrrPct != null
      ? ` El **momentum MRR** (variación promedio MoM normalizado) es ${kpis.momentumMrrPct >= 0 ? '+' : ''}${kpis.momentumMrrPct.toFixed(1)}%${Math.abs(kpis.momentumMrrPct) < Math.abs(kpis.momentumVentasPct) ? `, más moderado que el momentum bruto de ${kpis.momentumVentasPct >= 0 ? '+' : ''}${kpis.momentumVentasPct.toFixed(1)}% — la diferencia confirma que parte de la volatilidad del indicador bruto era ruido de planes largos, no señal de crecimiento real` : ''}.`
      : '',
  ].join('')
}

export function narrarLtv(ltv) {
  if (!ltv?.numClientes) return null
  const { ltvPromedio, vidaPromedioMeses, arpuMensualLtv, valorEnRiesgo, clientesEnRiesgoCount, numClientes, percentiles } = ltv
  return `Analizando **${numClientes} clientes** con al menos una activación registrada, el **LTV promedio es ${formatCurrency(ltvPromedio)}**: el ingreso que un cliente típico generó durante su **vida activa de ${vidaPromedioMeses} meses** al ritmo de **${formatCurrency(arpuMensualLtv)}/mes** (ARPU mensual normalizado). Esto establece el techo de lo que vale invertir en retener a un cliente antes de que el costo de retención supere el beneficio — si una campaña de reactivación, un descuento o una llamada de seguimiento cuesta menos de ${formatCurrency(ltvPromedio)}, siempre conviene retener antes que perder. La distribución no es uniforme: el 25% con menor LTV no supera ${formatCurrency(percentiles.p25)}, mientras que el 25% superior genera más de ${formatCurrency(percentiles.p75)} — la **asimetría premia fuertemente la retención del segmento alto**. ${clientesEnRiesgoCount > 0 ? `Hoy hay **${clientesEnRiesgoCount} clientes con pantallas próximas a vencer o ya vencidas**, con un **LTV histórico acumulado de ${formatCurrency(valorEnRiesgo)}** en juego — atender esas cuentas es la acción de mayor ROI inmediato disponible en este momento.` : 'Actualmente no hay clientes con pantallas en estado crítico de vencimiento — buen momento para acciones proactivas de fidelización.'}`
}

export function narrarBajasPorAnio(serie) {
  if (!serie?.length) return null
  const aniosCompletos = serie.slice(0, -1)
  const ultimo = serie[serie.length - 1]
  const penultimo = serie[serie.length - 2]
  if (!aniosCompletos.length) return null
  const pico = aniosCompletos.reduce((a, b) => (b.total > a.total ? b : a))
  const tendenciaTexto = aniosCompletos.length > 1
    ? (aniosCompletos[aniosCompletos.length - 1].total >= aniosCompletos[0].total
        ? `creció de ${aniosCompletos[0].total} bajas en ${aniosCompletos[0].anio} a ${aniosCompletos[aniosCompletos.length - 1].total} en ${aniosCompletos[aniosCompletos.length - 1].anio}`
        : `bajó de ${aniosCompletos[0].total} bajas en ${aniosCompletos[0].anio} a ${aniosCompletos[aniosCompletos.length - 1].total} en ${aniosCompletos[aniosCompletos.length - 1].anio}`)
    : null
  const parcial = penultimo && ultimo.total < penultimo.total
  return `El año con más cancelaciones registradas hasta ahora es **${pico.anio}** (${pico.total} bajas, principalmente de ${pico.tipoPrincipal}).${tendenciaTexto ? ` Mirando los años ya cerrados, el volumen anual de bajas ${tendenciaTexto} — ${aniosCompletos[aniosCompletos.length - 1].total >= aniosCompletos[0].total ? 'una señal de que el churn crece junto con la base de clientes (algo esperable en un negocio en expansión), pero que conviene monitorear como % de la cartera activa, no solo en valor absoluto' : 'una mejora que vale la pena sostener con las prácticas actuales de retención'}.` : ''}${parcial
    ? ` La barra de **${ultimo.anio}** luce más baja porque el año sigue en curso (${ultimo.total} bajas registradas frente a ${penultimo.total} del ${penultimo.anio} ya cerrado) — no es necesariamente una mejora real, es un corte parcial; compárala contra el mismo punto del año anterior antes de sacar conclusiones.`
    : ''}`
}

