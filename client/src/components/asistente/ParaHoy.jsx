import { useEffect, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import api from '../../config/api'
import { cn } from '../../utils/cn'

// Lo más importante de hoy, sin preguntarlo (server/bot/resumenDia.js). Se
// vuelve a pedir cada vez que se abre el panel. Si no carga, no estorba.
// `onPreguntas`: qué se suele preguntar en la página abierta
export default function ParaHoy({ abierto, ocupado, onPreguntar, onPreguntas }) {
  const [puntos, setPuntos] = useState(null)
  useEffect(() => {
    if (!abierto) return undefined
    let vivo = true
    api.get('/admin/asistente/resumen', { silent: true, params: { ruta: window.location.pathname } }).then(r => { if (vivo) { setPuntos(r.data.puntos); onPreguntas(r.data.preguntas || []) } }).catch(() => {})
    return () => { vivo = false }
  }, [abierto, onPreguntas])

  if (!puntos) return null
  if (!puntos.length) return <p className="text-sm text-slate-600">Todo tranquilo por hoy: nada urgente ni fuera de lo normal.</p>
  return (
    <section aria-label="Para hoy">
      <h3 className="mb-2 text-sm font-semibold text-slate-800">Para hoy</h3>
      <ul className="divide-y divide-ui-border overflow-hidden rounded-xl border border-ui-border bg-ui-surface">
        {puntos.map(p => (
          <li key={p.clave}>
            <button type="button" disabled={ocupado} onClick={() => onPreguntar(p.pregunta)}
              className="flex min-h-[52px] w-full items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-orange-50 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-primary">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-slate-800">{p.titulo}</span>
                <span className={cn('block text-[13px] tabular-nums', p.buena ? 'text-emerald-700' : 'text-slate-600')}>{p.detalle}</span>
              </span>
              <ChevronRight size={16} aria-hidden="true" className="flex-shrink-0 text-slate-400" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
