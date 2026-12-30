// Qué plan se ofrece en el mensaje de renovación: todos o solo el de 1, 6 o 12 meses.
// Salen los que el Catálogo de venta tiene para las pantallas de la cuenta.
import { useId } from 'react'
import { cn } from '../../../utils/cn'
import { formatCurrency } from '../../../utils/excelUtils'

const nMeses = (n) => `${n} ${n === 1 ? 'mes' : 'meses'}`

export function SelectorPlan({ ofertas, meses, onElegir, className }) {
  const id = useId()
  if (ofertas.length < 2) return null
  const opciones = [[null, 'Todos', `${ofertas.length} planes`], ...ofertas.map(o => [o.mesesPago, nMeses(o.mesesPago), formatCurrency(o.precio), o.mesesGratis])]
  return (
    <fieldset className={className}>
      <legend className="mb-1 text-xs font-semibold text-slate-600">Plan que le ofreces</legend>
      <div className="grid grid-cols-4 gap-1.5">
        {opciones.map(([valor, titulo, detalle, gratis]) => (
          <label key={titulo} className={cn('flex min-h-[56px] min-w-0 cursor-pointer flex-col items-center justify-center rounded-xl border px-1 py-1.5 text-center transition-colors touch-manipulation focus-within:ring-2 focus-within:ring-emerald-400',
            meses === valor ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300')}>
            <input type="radio" name={id} className="sr-only" checked={meses === valor} onChange={() => onElegir(valor)} />
            <span className="text-[13px] font-bold leading-tight">{titulo}</span>
            <span className={cn('text-xs leading-tight tabular-nums', meses === valor ? 'text-white' : 'text-slate-500')}>{detalle}</span>
            {gratis > 0 && <span className={cn('text-xs font-semibold leading-tight', meses === valor ? 'text-white' : 'text-emerald-700')}>+{gratis} gratis</span>}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
