// Plan actual del cliente y el siguiente del Catálogo de venta, lado a lado.
// Con onElegir las tarjetas sirven para escoger el plan de la renovación.
import { cn } from '../../../utils/cn'
import { formatCurrency } from '../../../utils/excelUtils'
import { planParaCliente } from './comprobante'

function Tarjeta({ titulo, plan, elegida, onElegir }) {
  const Caja = onElegir ? 'button' : 'div'
  return (
    <Caja {...(onElegir ? { type: 'button', onClick: onElegir, 'aria-pressed': elegida } : {})}
      className={cn('flex flex-col justify-start min-w-0 text-left rounded-xl border px-3 py-2.5', elegida ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white', onElegir && 'hover:border-emerald-400 transition-colors')}>
      <span className="block text-xs text-slate-500">{titulo}</span>
      <span className="block text-sm font-semibold text-slate-800">{planParaCliente(plan.tipoPlan, plan.meses)}</span>
      <span className="block text-lg font-bold text-slate-900 tabular-nums">{plan.precio != null ? formatCurrency(plan.precio) : 'Sin precio'}</span>
      <span className="block text-xs text-slate-500">
        {plan.precio == null ? 'No está en el catálogo' : plan.meses > 1 ? `${formatCurrency(Math.round(plan.precio / plan.meses))} por mes` : 'Mes a mes'}
      </span>
      {plan.pagado != null && <span className="block text-xs text-slate-500">Pagó {formatCurrency(plan.pagado)} la última vez</span>}
    </Caja>
  )
}

// Solo lo que tiene hoy, en una línea: para el mensaje de renovación
export function PlanActual({ plan, className }) {
  if (!plan) return null
  return (
    <div className={cn('flex flex-wrap items-baseline justify-between gap-x-3 rounded-xl border border-slate-200 bg-white px-3 py-2', className)}>
      <span className="text-xs text-slate-500">Plan actual <strong className="ml-1 text-sm font-semibold text-slate-800">{planParaCliente(plan.tipoPlan, plan.meses)}</strong></span>
      <span className="text-xs tabular-nums text-slate-500">{plan.precio != null && <strong className="text-sm text-slate-900">{formatCurrency(plan.precio)}</strong>}{plan.pagado != null && ` · pagó ${formatCurrency(plan.pagado)} la última vez`}</span>
    </div>
  )
}

export function PlanesRenovacion({ planes, elegido, onElegir, className }) {
  const { actual, siguiente } = planes
  if (!actual) return null
  const accion = (p) => (onElegir && p.elegible !== false ? () => onElegir(p.tipoPlan) : undefined)
  return (
    <div className={cn('grid grid-cols-2 gap-2', className)}>
      <Tarjeta titulo="Plan actual" plan={actual} elegida={elegido === actual.tipoPlan} onElegir={accion(actual)} />
      {siguiente
        ? <Tarjeta titulo="Plan siguiente" plan={siguiente} elegida={elegido === siguiente.tipoPlan} onElegir={accion(siguiente)} />
        : <p className="rounded-xl border border-dashed border-slate-200 px-3 py-2.5 text-xs text-slate-500">No hay un plan más largo en el catálogo para esta cantidad de pantallas.</p>}
    </div>
  )
}
