import { Fragment, useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, Check } from 'lucide-react'
import { cn } from '../../utils/cn'

const ALTO = 264 // lo más alta que se abre la lista, en px

// Dropdown de selección múltiple con checkboxes — mismo lenguaje visual que
// Input/Select. `selected` vacío significa "todos" (sin filtro aplicado),
// igual que la opción "todos" de los <select> nativos que reemplaza.
// Con `grupo` en las opciones (ya ordenadas) se muestra un título por grupo.
//
// El panel se renderiza en un portal a document.body con posición `fixed`
// calculada desde el botón: así escapa de cualquier ancestro con scroll o
// stacking context propio (p. ej. el encabezado `sticky` de DataTable, que
// de otro modo lo tapa sin importar el z-index).
export function MultiSelect({ label, options, selected = [], onChange, placeholder = 'Todos', className }) {
  const [open, setOpen] = useState(false)
  const [rect, setRect] = useState(null)
  const wrapperRef = useRef(null)
  const panelRef = useRef(null)

  const cuantas = options.length
  const updateRect = useCallback(() => {
    if (!wrapperRef.current) return
    const r = wrapperRef.current.getBoundingClientRect()
    // Sin espacio debajo (al final de la pantalla del celular) se abre hacia arriba
    const abajo = window.innerHeight - r.bottom, arriba = abajo < Math.min(ALTO, cuantas * 38 + 44) && r.top > abajo
    setRect({ ...(arriba ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }), maxHeight: Math.min(ALTO, (arriba ? r.top : abajo) - 12), left: r.left, width: r.width })
  }, [cuantas])

  useLayoutEffect(() => {
    if (!open) return
    updateRect()
  }, [open, updateRect])

  useEffect(() => {
    if (!open) return
    const onClickOutside = (e) => {
      if (wrapperRef.current?.contains(e.target) || panelRef.current?.contains(e.target)) return
      setOpen(false)
    }
    const onKeyDown = (e) => { if (e.key === 'Escape') setOpen(false) }
    const onReflow = () => updateRect()
    document.addEventListener('mousedown', onClickOutside)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('scroll', onReflow, true)
    window.addEventListener('resize', onReflow)
    return () => {
      document.removeEventListener('mousedown', onClickOutside)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('scroll', onReflow, true)
      window.removeEventListener('resize', onReflow)
    }
  }, [open, updateRect])

  const toggle = (value) => {
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value])
  }

  const summary = selected.length === 0
    ? placeholder
    : selected.length === 1
      ? (options.find((o) => o.value === selected[0])?.label ?? selected[0])
      : `${selected.length} seleccionados`

  return (
    <div className="relative w-full" ref={wrapperRef}>
      {label && <label className="block text-sm font-medium text-brand-accent mb-1">{label}</label>}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="true"
        aria-expanded={open}
        className={cn(
          'w-full px-3 py-2.5 md:py-2 min-h-[44px] md:min-h-0 text-base md:text-sm rounded-lg border border-ui-border bg-white flex items-center justify-between gap-2 shadow-sm transition',
          'focus:outline-none focus:ring-2 focus:ring-brand-primary focus:border-transparent',
          selected.length === 0 ? 'text-gray-400' : 'text-brand-accent font-medium',
          className
        )}
      >
        <span className="truncate">{summary}</span>
        <ChevronDown size={16} className={cn('flex-shrink-0 text-gray-400 transition-transform', open && 'rotate-180')} />
      </button>

      {open && rect && createPortal(
        <div
          ref={panelRef}
          role="group"
          aria-label={label || placeholder}
          style={{ position: 'fixed', ...rect }}
          className="t-menu z-[90] overflow-y-auto rounded-lg border border-ui-border bg-white shadow-lg py-1"
        >
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="w-full text-left px-3 py-1.5 text-xs font-semibold text-brand-primary hover:bg-orange-50 border-b border-ui-border mb-1"
            >
              Limpiar selección
            </button>
          )}
          {options.length === 0 && <p className="px-3 py-2 text-sm text-gray-400">Sin opciones</p>}
          {options.map((opt, i) => {
            const checked = selected.includes(opt.value)
            return (
              <Fragment key={opt.value}>
              {opt.grupo && opt.grupo !== options[i - 1]?.grupo && <p className="px-3 pt-2.5 pb-1 text-xs font-bold text-slate-600">{opt.grupo}</p>}
              <label className="flex items-center gap-2 px-3 py-2 text-sm text-brand-accent hover:bg-slate-50 focus-within:bg-slate-100 cursor-pointer">
                <span
                  className={cn(
                    'flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border',
                    checked ? 'bg-brand-primary border-brand-primary text-white' : 'border-ui-border bg-white'
                  )}
                >
                  {checked && <Check size={12} strokeWidth={3} />}
                </span>
                <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggle(opt.value)} />
                <span className="flex-1">{opt.label}</span>
              </label>
              </Fragment>
            )
          })}
        </div>,
        document.body
      )}
    </div>
  )
}
