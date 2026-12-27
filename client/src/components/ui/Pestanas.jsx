import { useEffect, useRef } from 'react'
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

// opciones: [{ clave, texto, icon, cuenta }]. Flechas, Inicio y Fin mueven entre pestañas.
export function Pestanas({ etiqueta, opciones, activa, onChange }) {
  const botones = useRef({})
  // En celular la pestaña abierta puede quedar fuera de la vista: se corre solo la barra
  useEffect(() => {
    const b = botones.current[activa]
    b?.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 48 })
  }, [activa])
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
      className="flex overflow-x-auto">
      {opciones.map(({ clave, texto, icon: Icon, cuenta }) => {
        const abierta = clave === activa
        return (
          <button key={clave} type="button" role="tab" id={`tab-${clave}`} aria-controls={`panel-${clave}`} aria-selected={abierta} tabIndex={abierta ? 0 : -1}
            ref={el => { botones.current[clave] = el }}
            onClick={() => onChange(clave)}
            className={cn('flex items-center gap-2 min-h-[46px] px-3 sm:px-4 border-b-[3px] text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:bg-slate-100',
              abierta ? 'border-brand-primary text-brand-accent' : 'border-transparent text-slate-500 hover:text-brand-accent')}>
            {Icon && <Icon size={16} aria-hidden className="hidden sm:block" />}{texto}
            {cuenta > 0 && <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11.5px] font-bold tabular-nums text-brand-dark">{cuenta}</span>}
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
