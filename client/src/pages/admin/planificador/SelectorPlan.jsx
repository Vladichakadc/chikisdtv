// Qué planes se ofrecen en el mensaje de renovación: uno o varios, de los que el
// Catálogo de venta tiene para las pantallas de la cuenta.
import { Check } from 'lucide-react'
import { cn } from '../../../utils/cn'
import { formatCurrency } from '../../../utils/excelUtils'
import { alternarPlan } from './renovacion'

const nMeses = (n) => `${n} ${n === 1 ? 'mes' : 'meses'}`

export function SelectorPlan({ ofertas, meses, onElegir, className }) {
  if (ofertas.length < 2) return null
  return (
    <fieldset className={className}>
      <legend className="mb-1 text-xs font-semibold text-slate-600">Planes que le ofreces <span className="font-normal text-slate-500">· marca uno o varios</span></legend>
      <div className="grid grid-cols-3 gap-1.5">
        {ofertas.map(({ mesesPago, precio, mesesGratis }) => {
          const va = meses.includes(mesesPago), unico = va && meses.length === 1
          return (
            <label key={mesesPago} title={unico ? 'Debe quedar al menos un plan' : undefined} className={cn('flex min-h-[60px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1.5 text-center transition-colors touch-manipulation focus-within:ring-2 focus-within:ring-emerald-400',
              unico ? 'cursor-default' : 'cursor-pointer', va ? 'border-emerald-600 bg-emerald-50 text-emerald-950' : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-300')}>
              <input type="checkbox" className="sr-only" checked={va} aria-disabled={unico} onChange={() => onElegir(alternarPlan(meses, mesesPago))} />
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className={cn('flex h-4 w-4 shrink-0 items-center justify-center rounded border', va ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 bg-white')}>{va && <Check size={11} strokeWidth={3.5} />}</span>
                <span className="text-[13px] font-bold leading-tight">{nMeses(mesesPago)}</span>
              </span>
              <span className="text-xs leading-tight tabular-nums">{formatCurrency(precio)}</span>
              {mesesGratis > 0 && <span className="text-xs font-semibold leading-tight text-emerald-700">+{mesesGratis} gratis</span>}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
