import { ArrowDown, ArrowUp } from 'lucide-react'
import { cn } from '../../utils/cn'
import { resumenGrafico } from './conversacion'

// El dibujo que acompaña una respuesta (los datos salen de server/bot/graficos.js).
// Las cifras exactas también van escritas en las filas de la respuesta.

export function Indicador({ x }) {
  const Flecha = x.sube ? ArrowUp : ArrowDown
  return (
    <div className="w-full">
      <p className="text-[13px] text-slate-600 first-letter:uppercase">{x.titulo}</p>
      <p className="flex flex-wrap items-baseline gap-x-2.5">
        <span className="text-2xl font-semibold tabular-nums text-slate-800">{x.valor}</span>
        {x.cambio && (
          <span className={cn('inline-flex items-center gap-1 text-[13px] font-medium', x.buena ? 'text-emerald-700' : 'text-red-700')}>
            <Flecha size={14} aria-hidden="true" className="self-center" /><span className="sr-only">{x.sube ? 'Subió' : 'Bajó'}</span> {x.cambio} <span className="font-normal text-slate-600">frente a {x.frente}</span>
          </span>
        )}
      </p>
    </div>
  )
}

export function Avance({ x }) {
  return (
    <div className="w-full">
      <p className="flex justify-between gap-3 text-[13px] tabular-nums text-slate-700"><span>Meta: {x.meta}</span><span className="text-slate-600">{x.falta ? `faltan ${x.falta}` : 'cumplida'}</span></p>
      <div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200"><div className={cn('h-full rounded-full', x.falta ? 'bg-brand-primary' : 'bg-state-success')} style={{ width: `${x.parte * 100}%` }} /></div>
    </div>
  )
}

// La barra debajo de una fila, para comparar categorías de un vistazo
export const Barra = ({ parte }) => (
  <div aria-hidden="true" className="mt-1.5 h-1.5 rounded-full bg-slate-100"><div className="h-full min-w-[3px] rounded-full bg-brand-primary" style={{ width: `${parte * 100}%` }} /></div>
)

export default function Grafico({ g }) {
  return (
    <figure role="img" aria-label={resumenGrafico(g)} className="w-full rounded-xl border border-ui-border bg-ui-surface px-3 pb-2.5 pt-3">
      <div aria-hidden="true" className="flex items-end gap-1.5">
        {g.datos.map((d, i) => (
          <div key={i} className="flex min-w-0 flex-1 flex-col items-center">
            {d.otro ? <span className="text-center text-[11px] leading-tight tabular-nums text-slate-700">{d.corto}<span className="block text-slate-500">{d.otro.corto}</span></span>
              : <span className={cn('text-[11px] tabular-nums', d.marcado ? 'font-semibold text-slate-800' : 'text-slate-600')}>{d.corto}</span>}
            <div className="mt-1 flex h-24 w-full max-w-[44px] items-end gap-0.5 border-b border-slate-300">
              <div className={cn('w-full rounded-t', d.marcado || d.otro ? 'bg-brand-primary' : 'bg-slate-400', d.parcial && 'opacity-60')} style={{ height: `${d.alto * 100}%`, minHeight: d.alto ? 2 : 0 }} />
              {d.otro && <div className={cn('w-full rounded-t bg-slate-400', d.parcial && 'opacity-60')} style={{ height: `${d.otro.alto * 100}%`, minHeight: d.otro.alto ? 2 : 0 }} />}
            </div>
            <span className="mt-1 whitespace-nowrap text-[11px] text-slate-600">{d.nombre}</span>
          </div>
        ))}
      </div>
      {g.series && <p aria-hidden="true" className="mt-2 flex gap-4 text-[12px] text-slate-600">{g.series.map((s, i) => <span key={s} className="flex items-center gap-1.5"><span className={cn('h-2.5 w-2.5 rounded-sm', i ? 'bg-slate-400' : 'bg-brand-primary')} />{s}</span>)}</p>}
      {g.nota && <figcaption aria-hidden="true" className="mt-1.5 text-[12px] text-slate-600">{g.nota}</figcaption>}
    </figure>
  )
}
