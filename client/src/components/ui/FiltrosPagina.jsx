import { useState } from 'react'
import { ChevronDown, Loader2, SlidersHorizontal, X } from 'lucide-react'
import { cn } from '../../utils/cn'
import { GuardarFiltros } from './GuardarFiltros'
import { VistasGuardadas } from './VistasGuardadas'

const COLUMNAS = { 3: 'md:grid-cols-3', 4: 'md:grid-cols-4', 6: 'md:grid-cols-3 xl:grid-cols-6', 7: 'md:grid-cols-4 xl:grid-cols-7' }

// Filtros dentro del encabezado de una página de análisis: los campos (children),
// qué se está analizando y guardar o limpiar. En celular se abren con un botón.
// `busqueda`: hay algo escrito en el buscador de la página, que “Limpiar filtros” también quita.
// Con `onAplicar` (recibe los filtros completos) salen lo elegido, con su X, y las vistas
// con nombre; `nombreDe(campo, valor)` da el texto de un valor que se guarda como clave.
export function FiltrosPagina({ modulo, valores, vacios, onLimpiar, columnas = 4, antes, estado, cargando, error, busqueda = false, onAplicar, nombreDe = (_campo, v) => String(v), children }) {
  const [abiertos, setAbiertos] = useState(false)
  const activos = Object.keys(vacios).filter(k => JSON.stringify(valores[k]) !== JSON.stringify(vacios[k])).length
  const elegidos = onAplicar ? Object.keys(vacios).filter(k => Array.isArray(vacios[k])).flatMap(k => valores[k].map(v => [k, v])) : []
  return (
    <div role="group" aria-label="Filtros" aria-busy={!!cargando}>
      {antes && <div className="mb-3 sm:flex">{antes}</div>}
      <button type="button" onClick={() => setAbiertos(a => !a)} aria-expanded={abiertos}
        className="flex min-h-[44px] w-full items-center gap-2 rounded-lg border border-ui-border px-3 text-sm font-semibold text-brand-accent md:hidden">
        <SlidersHorizontal size={16} className="text-slate-500" /> Filtros
        {activos > 0 && <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11.5px] font-bold text-brand-dark">{activos}</span>}
        <ChevronDown size={16} className={cn('ml-auto text-slate-500 transition-transform', abiertos && 'rotate-180')} />
      </button>
      <div className={cn('mt-3 grid-cols-2 gap-3 md:mt-0 md:grid', COLUMNAS[columnas], abiertos ? 'grid' : 'hidden')}>{children}</div>
      {elegidos.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Filtros elegidos">
          {elegidos.map(([k, v]) => (
            <li key={`${k}-${v}`}>
              <button type="button" onClick={() => onAplicar({ ...valores, [k]: valores[k].filter(x => x !== v) })}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-orange-50 px-2.5 text-[13px] font-semibold text-brand-dark ring-1 ring-orange-200">
                <span className="first-letter:uppercase">{nombreDe(k, v)}</span> <X size={13} aria-label="quitar" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p role="status" className="text-[13px] text-slate-600">
          {estado}
          {cargando && <Loader2 size={13} className="ml-1.5 inline animate-spin text-slate-500" aria-label="Actualizando" />}
          {error && <span className="block text-red-700">{error} Se muestran las cifras anteriores.</span>}
        </p>
        <div className={cn('flex-wrap items-center gap-3 md:flex', abiertos || activos > 0 || busqueda ? 'flex' : 'hidden')}>
          {(activos > 0 || busqueda) && <button type="button" onClick={onLimpiar} className="text-sm font-semibold text-brand-dark hover:underline">Limpiar filtros</button>}
          <GuardarFiltros modulo={modulo} valores={valores} vacios={vacios} />
        </div>
      </div>
      {onAplicar && <VistasGuardadas modulo={modulo} valores={valores} vacios={vacios} onAplicar={onAplicar} />}
    </div>
  )
}
