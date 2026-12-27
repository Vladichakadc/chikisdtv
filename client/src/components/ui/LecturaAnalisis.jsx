import { AlertTriangle } from 'lucide-react'
import { cn } from '../../utils/cn'
import { Panel } from './Panel'

// La respuesta del análisis en una frase y, si aplica, cómo se reparte el total.
// partes: [{ nombre, valor, color, texto }]
export function Lectura({ titulo, detalle, alerta, partes = [], etiqueta, children }) {
  const total = partes.reduce((s, p) => s + p.valor, 0)
  return (
    <section className="mb-5 rounded-xl border border-ui-border bg-ui-surface p-4 shadow-card sm:p-5">
      <h2 className="dash-num text-[26px] font-bold leading-tight text-brand-accent sm:text-[32px]">{titulo}</h2>
      {detalle && <p className={cn('mt-1 max-w-3xl text-[15px]', alerta ? 'text-amber-800' : 'text-slate-600')}>{alerta && <AlertTriangle size={15} className="mr-1.5 inline -mt-0.5" />}{detalle}</p>}
      {total > 0 && (<>
        <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={`${etiqueta ? `${etiqueta}. ` : ''}${partes.map(p => `${p.nombre}: ${p.texto}`).join(', ')}`}>
          {partes.map(p => <span key={p.nombre} title={`${p.nombre}: ${p.texto}`} style={{ width: `${(p.valor / total) * 100}%`, background: p.color }} />)}
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-slate-600">
          {partes.map(p => <li key={p.nombre} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />{p.nombre} <strong className="text-brand-accent">{p.texto}</strong></li>)}
        </ul>
      </>)}
      {children}
    </section>
  )
}

const PUNTO = { mal: 'bg-red-500', rojo: 'bg-red-500', bien: 'bg-emerald-500', verde: 'bg-emerald-500', alerta: 'bg-amber-500' }

// "Qué hacer": lista de { tono, titulo, texto }; **así** va en negrita. `color` cambia el punto.
export function Recomendaciones({ titulo, detalle, items }) {
  if (!items.length) return null
  return (
    <Panel titulo={titulo} detalle={detalle} className="mb-5">
      <ul className={cn('grid gap-x-8 divide-y divide-slate-100', items.length > 1 && 'md:grid-cols-2 md:gap-y-3 md:divide-y-0')}>
        {items.map((r, i) => (
          <li key={i} className="flex gap-2.5 py-1.5 text-sm leading-relaxed text-slate-700">
            <span aria-hidden className={cn('mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full', !r.color && (PUNTO[r.tono] || 'bg-slate-300'))} style={r.color && { background: r.color }} />
            <span>
              {r.titulo && <strong className="block text-brand-accent">{r.titulo}</strong>}
              {r.texto.split('**').map((x, j) => (j % 2 ? <strong key={j} className="text-brand-accent">{x}</strong> : x))}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
