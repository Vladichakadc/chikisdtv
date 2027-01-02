import { useState } from 'react'
import { Bookmark, Plus, X } from 'lucide-react'
import { useUi } from '../../context/UiContext'
import { cn } from '../../utils/cn'
import { MAX_VISTAS, guardarVista, mismosFiltros, quitarVista, vistasGuardadas } from '../../utils/filtrosGuardados'

// Juegos de filtros con nombre ("Equipos que deben"): un toque los aplica. “Guardar
// filtros” es otra cosa: con cuáles abre la página.
export function VistasGuardadas({ modulo, valores, vacios, onAplicar }) {
  const { showToast } = useUi()
  const [vistas, setVistas] = useState(() => vistasGuardadas(modulo, vacios))
  const [nombre, setNombre] = useState(null) // null: cerrado
  const sinFiltros = mismosFiltros(vacios, valores)

  const guardar = (e) => {
    e.preventDefault()
    const lista = guardarVista(modulo, nombre, valores, vacios)
    if (!lista) { showToast(vistas.length >= MAX_VISTAS ? `Caben ${MAX_VISTAS} vistas. Quita una para guardar otra.` : 'No se pudo guardar la vista en este navegador.', 'error'); return }
    setVistas(lista); setNombre(null)
    showToast('Vista guardada en este equipo.', 'success')
  }
  const quitar = (v) => { const lista = quitarVista(modulo, v.nombre, vacios); if (lista) setVistas(lista) }

  if (!vistas.length && sinFiltros) return null
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Vistas guardadas">
      {vistas.map(v => {
        const puesta = mismosFiltros(v.valores, valores)
        return (
          <span key={v.nombre} className={cn('inline-flex items-center rounded-full border text-[13px]', puesta ? 'border-brand-primary bg-orange-50 font-semibold text-brand-dark' : 'border-ui-border bg-white text-slate-700')}>
            <button type="button" aria-pressed={puesta} onClick={() => onAplicar(puesta ? vacios : v.valores)} className="inline-flex min-h-[36px] items-center gap-1.5 pl-3 pr-1">
              <Bookmark size={13} aria-hidden="true" fill={puesta ? 'currentColor' : 'none'} /> {v.nombre}
            </button>
            <button type="button" aria-label={`Quitar la vista ${v.nombre}`} onClick={() => quitar(v)} className="grid min-h-[36px] min-w-[32px] place-items-center text-slate-500"><X size={13} /></button>
          </span>
        )
      })}
      {nombre === null ? !sinFiltros && !vistas.some(v => mismosFiltros(v.valores, valores)) && (
        <button type="button" onClick={() => setNombre('')} className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-dashed border-slate-400 px-3 text-[13px] font-semibold text-slate-700"><Plus size={14} aria-hidden="true" /> Guardar como vista</button>
      ) : (
        <form onSubmit={guardar} className="flex w-full max-w-sm items-center gap-2">
          <input autoFocus value={nombre} onChange={e => setNombre(e.target.value)} maxLength={40} aria-label="Nombre de la vista" placeholder="Nombre, ej.: Equipos que deben"
            onKeyDown={e => { if (e.key === 'Escape') setNombre(null) }}
            className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-ui-border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary" />
          <button type="submit" disabled={!nombre.trim()} className="min-h-[40px] rounded-lg bg-brand-accent px-3 text-sm font-semibold text-white disabled:opacity-40">Guardar</button>
          <button type="button" aria-label="Cancelar" onClick={() => setNombre(null)} className="grid h-10 w-9 place-items-center text-slate-500"><X size={16} /></button>
        </form>
      )}
    </div>
  )
}
