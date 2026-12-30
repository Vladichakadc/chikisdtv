import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react'
import { cn } from '../../../utils/cn'
import { propsOrden } from '../../../utils/tabla'

export function SortTh({ colKey, label, sortConfig, onSort, className, grupo }) {
  const isActive = sortConfig.key === colKey
  return (
    <th
      {...propsOrden(isActive, sortConfig.dir, () => onSort(colKey))}
      data-grupo={grupo}
      className={cn('px-2 py-2 font-semibold whitespace-nowrap cursor-pointer select-none group', className)}
    >
      <div className="flex items-center gap-0.5">
        {label}
        {isActive
          ? sortConfig.dir === 'asc'
            ? <ChevronUp size={10} className="text-brand-primary flex-shrink-0" />
            : <ChevronDown size={10} className="text-brand-primary flex-shrink-0" />
          : <ChevronsUpDown size={10} className="text-gray-300 group-hover:text-gray-400 flex-shrink-0" />}
      </div>
    </th>
  )
}

export function DaysChip({ dias }) {
  if (dias == null) return <span className="text-gray-400">—</span>
  const cls = dias <= 0 ? 'text-red-600 font-bold' : dias <= 8 ? 'text-amber-600 font-semibold' : 'text-green-700'
  return <span className={cls}>{dias}d</span>
}

// MonthsChip — muestra en meses cuando quedan ≥30 días, en días cuando queda
// menos de 1 mes. Así se mantiene la precisión cuando el vencimiento es próximo.
// Ejemplos: 45 días → "1.5m" (verde) | 15 días → "15d" (ámbar) | -2 días → "-2d" (rojo)
export function MonthsChip({ dias }) {
  if (dias == null) return <span className="text-gray-400">—</span>
  if (dias < 30) {
    // Menos de 1 mes: mostrar en días para mayor precisión
    const cls = dias <= 0 ? 'text-red-600 font-bold' : dias <= 8 ? 'text-amber-600 font-semibold' : 'text-amber-500 font-semibold'
    return <span className={cls}>{dias}d</span>
  }
  // 1 mes o más: mostrar en meses con 1 decimal
  const meses = +(dias / 30).toFixed(1)
  return <span className="text-green-700">{meses}m</span>
}
