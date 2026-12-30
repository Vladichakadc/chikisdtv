import { useEffect, useState } from 'react'
import './fiesta.css'
import { FIESTA_MS } from './gestos'

const COLORES = ['bg-brand-primary', 'bg-amber-400', 'bg-sky-500', 'bg-emerald-500', 'bg-rose-500', 'bg-violet-500']
const GLOBOS = ['fill-brand-primary', 'fill-sky-500', 'fill-rose-500', 'fill-amber-400', 'fill-emerald-500', 'fill-violet-500']
const entre = (a, b) => a + Math.random() * (b - a)
const papeles = () => Array.from({ length: window.innerWidth < 768 ? 46 : 90 }, (_, i) => ({
  clase: `${COLORES[i % COLORES.length]} ${i % 3 ? 'h-3.5 w-2' : 'h-2.5 w-2.5 rounded-full'}`,
  estilo: { left: `${entre(0, 100)}%`, animationDelay: `${entre(0, 2.6)}s`, animationDuration: `${entre(2.4, 4.2)}s`, '--va': `${entre(-90, 90)}px`, '--gira': `${entre(300, 1100)}deg` },
}))
const globos = () => GLOBOS.map((color, i) => ({ color, estilo: { left: `${6 + i * 16 + entre(-3, 3)}%`, animationDelay: `${entre(0, 1.6)}s`, animationDuration: `${entre(4, 5.2)}s` } }))

// La fiesta de Chiki cuando algo supera el año pasado: confeti y globos sobre toda
// la página unos segundos. No tapa nada: los toques pasan a lo que está debajo.
export default function Fiesta() {
  const [f, setF] = useState(null)
  useEffect(() => {
    let t = 0
    const empezar = (e) => {
      if (document.visibilityState !== 'visible') return
      setF({ id: Date.now(), texto: e.detail?.texto, papeles: papeles(), globos: globos() })
      clearTimeout(t)
      t = setTimeout(setF, FIESTA_MS, null)
    }
    window.addEventListener('chikisdtv:fiesta', empezar)
    return () => { clearTimeout(t); window.removeEventListener('chikisdtv:fiesta', empezar) }
  }, [])
  if (!f) return null
  return (
    <div key={f.id} data-fiesta className="pointer-events-none fixed inset-0 z-[70] overflow-hidden print:hidden">
      <div aria-hidden="true">
        {f.globos.map((g, i) => (
          <svg key={i} viewBox="0 0 40 90" className="fiesta-globo absolute top-full h-28 w-12" style={g.estilo}>
            <path d="M20 47q-6 14 0 22t0 20" fill="none" className="stroke-slate-400" strokeWidth="1.5" /><path d="M20 2q17 0 17 20T20 47Q3 42 3 22T20 2zM16 51l4-5 4 5z" className={g.color} /><path d="M11 14q3-6 8-6" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="3" strokeLinecap="round" />
          </svg>
        ))}
        {f.papeles.map((p, i) => <span key={i} className={`fiesta-papel absolute -top-4 block ${p.clase}`} style={p.estilo} />)}
      </div>
      {f.texto && (
        <p role="status" className="fiesta-letrero absolute inset-x-4 top-[max(4.5rem,env(safe-area-inset-top))] mx-auto w-fit max-w-md rounded-2xl bg-brand-accent px-5 py-3 text-center text-white shadow-xl">
          <span className="block text-base font-bold">Superamos el año pasado</span><span className="mt-0.5 block text-sm text-slate-200">{f.texto}</span>
        </p>
      )}
    </div>
  )
}
