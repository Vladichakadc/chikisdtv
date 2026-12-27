import { useRef } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { cn } from '../../utils/cn'

// La pestaña abierta va en la dirección (?vista=…): se conserva al recargar y al
// volver atrás. Una vista desconocida abre la primera.
export function usePestana(opciones) {
  const [params, setParams] = useSearchParams()
  const { state } = useLocation() // no perder los filtros con los que se abrió la página
  const claves = opciones.map(o => o.clave)
  const activa = claves.includes(params.get('vista')) ? params.get('vista') : claves[0]
  const abrir = (clave) => setParams(p => {
    if (clave === claves[0]) p.delete('vista'); else p.set('vista', clave)
    return p
  }, { replace: true, state })
  return [activa, abrir]
}

// opciones: [{ clave, texto, icon }]. Flechas, Inicio y Fin mueven entre pestañas.
export function Pestanas({ etiqueta, opciones, activa, onChange }) {
  const botones = useRef({})
  const mover = (e) => {
    const i = opciones.findIndex(o => o.clave === activa)
    const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: opciones.length - 1 }[e.key]
    if (n === undefined) return
    e.preventDefault()
    const { clave } = opciones[(n + opciones.length) % opciones.length]
    onChange(clave)
    botones.current[clave]?.focus()
  }
  return (
    <div role="tablist" aria-label={etiqueta} onKeyDown={mover}
      className="flex gap-1 overflow-x-auto rounded-xl border border-ui-border bg-ui-surface p-1 shadow-card">
      {opciones.map(({ clave, texto, icon: Icon }) => {
        const abierta = clave === activa
        return (
          <button key={clave} type="button" role="tab" id={`tab-${clave}`} aria-controls={`panel-${clave}`} aria-selected={abierta} tabIndex={abierta ? 0 : -1}
            ref={el => { botones.current[clave] = el }}
            onClick={e => { onChange(clave); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }}
            className={cn('flex flex-1 items-center justify-center gap-2 min-h-[44px] px-3 sm:px-4 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors',
              abierta ? 'bg-brand-accent text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-brand-accent')}>
            {Icon && <Icon size={16} aria-hidden className="hidden sm:block" />}{texto}
          </button>
        )
      })}
    </div>
  )
}

// Se monta al abrirla por primera vez y luego solo se oculta: lo elegido adentro no se pierde
export function PanelPestana({ clave, activa, className, children }) {
  const abierta = clave === activa
  const visitada = useRef(false)
  if (abierta) visitada.current = true
  return (
    <div role="tabpanel" id={`panel-${clave}`} aria-labelledby={`tab-${clave}`} hidden={!abierta} className={className}>
      {visitada.current && children}
    </div>
  )
}
