import { useState, useMemo } from 'react'
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react'
import { cn } from '../../utils/cn'
import { usePorPartes } from '../../hooks/usePorPartes'
import { VerMas } from './VerMas'
import { mayorDe, parteDe, propsOrden, sumar } from '../../utils/tabla'

const FIJA = 'sticky right-0 z-[5] shadow-[-8px_0_10px_-8px_rgba(15,23,42,0.25)]'
const esFija = (col) => col.key === 'actions' || col.sticky === 'right'
const COLOR_TONO = { mal: 'bg-red-600', ojo: 'bg-amber-600', bien: 'bg-green-600', naranja: 'bg-orange-600', libre: 'bg-slate-400' }

// Los colores están en tabla.css. En una columna: `suma` la totaliza al final y
// `barra` compara cada valor con el mayor. `tono(fila)`: 'mal', 'ojo', 'bien'… para
// pintar la fila; `leyenda`: [[tono, qué quiere decir]].
export function DataTable({ columns, data, emptyMessage = 'Sin datos para mostrar', defaultSortKey = null, defaultSortDir = 'asc', maxHeight = '34rem', tono, leyenda }) {
  const [sortKey, setSortKey] = useState(defaultSortKey)
  const [sortDir, setSortDir] = useState(defaultSortDir)

  const handleSort = (key) => {
    if (sortKey === key) {
      if (sortDir === 'asc') setSortDir('desc')
      else { setSortKey(null); setSortDir('asc') }
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  const sorted = useMemo(() => {
    if (!sortKey || !data) return data
    const col = columns.find(c => c.key === sortKey)
    return [...data].sort((a, b) => {
      const aVal = col?.sortValue ? col.sortValue(a) : a[sortKey]
      const bVal = col?.sortValue ? col.sortValue(b) : b[sortKey]
      if (aVal == null || typeof aVal === 'object') return 1
      if (bVal == null || typeof bVal === 'object') return -1
      const cmp = typeof aVal === 'string'
        ? aVal.localeCompare(bVal, 'es', { sensitivity: 'base' })
        : Number(aVal) - Number(bVal)
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [data, sortKey, sortDir, columns])

  const partes = usePorPartes(sorted)

  if (!data || data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-1 py-16 text-center">
        <p className="text-sm font-medium text-gray-500">{emptyMessage}</p>
        <p className="text-xs text-gray-400">Los registros aparecerán aquí cuando existan</p>
      </div>
    )
  }

  const mayor = Object.fromEntries(columns.filter(c => c.barra).map(c => [c.key, mayorDe(data, c.key)]))
  const conTotal = data.length > 1 && columns.some(c => c.suma)
  // Solo se explican los colores que de verdad salen
  const usados = tono && leyenda ? leyenda.filter(([t]) => data.some(r => tono(r) === t)) : []

  return (
    <div className="flex flex-col">
      <div
        className="overflow-auto md:max-h-[var(--alto)] rounded-t-xl [&::-webkit-scrollbar]:h-2.5 [&::-webkit-scrollbar]:w-2.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-ui-border hover:[&::-webkit-scrollbar-thumb]:bg-brand-light"
        style={{ '--alto': maxHeight }}
      >
        <table className="tabla min-w-full text-sm">
          <thead>
            <tr>
              {columns.map((col) => {
                const noSort = col.key === 'actions' || col.sortable === false, isActive = sortKey === col.key
                const Icono = !isActive ? ChevronsUpDown : sortDir === 'asc' ? ChevronUp : ChevronDown
                return (
                  <th
                    key={col.key}
                    {...(noSort ? { scope: 'col' } : propsOrden(isActive, sortDir, () => handleSort(col.key)))}
                    className={cn(
                      'sticky top-0 z-10 whitespace-nowrap px-2 py-2 md:px-4 md:py-3 text-left text-[13px] font-semibold',
                      !noSort && 'cursor-pointer select-none',
                      esFija(col) && 'right-0 z-20',
                      col.className
                    )}
                  >
                    {noSort ? col.label : (
                      <div className={cn('flex items-center gap-1.5', /text-right/.test(col.className) && 'justify-end', /text-center/.test(col.className) && 'justify-center')}>
                        {col.label}<Icono size={13} className="flex-shrink-0" />
                      </div>
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {partes.filas.map((row, idx) => (
              <tr key={row.id ?? idx} data-tono={tono?.(row) || undefined} className="group">
                {columns.map((col) => (
                  <td key={col.key} className={cn('px-2 py-2 md:px-4 md:py-3 text-sm text-brand-accent', esFija(col) && FIJA, col.cellClassName)}>
                    {col.render ? col.render(row) : row[col.key]}
                    {col.barra && <span aria-hidden="true" className="tabla-barra" data-baja={Number(row[col.key]) < 0 || undefined} style={{ '--parte': parteDe(row[col.key], mayor[col.key]) }} />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {conTotal && (
            <tfoot>
              <tr>
                {columns.map((col, i) => {
                  const total = col.suma ? sumar(data, col.key) : null
                  return <td key={col.key} className={cn('px-2 py-2 md:px-4 md:py-2.5 text-sm', col.cellClassName)}>{i === 0 ? 'Total' : total == null ? '' : col.render ? col.render({ [col.key]: total }) : total.toLocaleString('es-CO')}</td>
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <VerMas {...partes} />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-b-xl border-t border-ui-border bg-ui-background/50 px-4 py-2 text-xs text-slate-500">
        <span>{sorted.length} registro{sorted.length === 1 ? '' : 's'}</span>
        {usados.map(([t, texto]) => <span key={t} className="inline-flex items-center gap-1.5"><span className={cn('h-3 w-1 rounded-sm', COLOR_TONO[t])} />{texto}</span>)}
        <span className="sm:hidden">← Desliza para ver más</span>
        <span className="hidden sm:inline">Haz clic en un encabezado para ordenar</span>
      </div>
    </div>
  )
}
