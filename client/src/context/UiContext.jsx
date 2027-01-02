import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { CheckCircle2, XCircle, AlertTriangle, Info, X } from 'lucide-react'
import { cn } from '../utils/cn'

const UiContext = createContext(null)

// Look corporativo: tarjeta blanca con barra de acento en los colores de marca/estado,
// icono según el resultado y tipografía en brand-accent — consistente en toda la app.
const TOAST_STYLES = {
  success: { border: 'border-state-success', icon: CheckCircle2, iconClass: 'text-state-success' },
  error:   { border: 'border-state-error',   icon: XCircle,      iconClass: 'text-state-error' },
  warning: { border: 'border-state-warning', icon: AlertTriangle, iconClass: 'text-state-warning' },
  info:    { border: 'border-brand-primary', icon: Info,         iconClass: 'text-brand-primary' },
}

// Lo que se ve el aviso, y lo que tarda en irse (movimiento.css)
const AVISO_MS = 3500, SALE_MS = 250

// El iPhone abre el teclado encima de la página: sin esto taparía el aviso de abajo
const altoTeclado = () => {
  const v = window.visualViewport
  return v ? Math.max(0, Math.round(window.innerHeight - v.height - v.offsetTop)) : 0
}

export function UiProvider({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [toast, setToast] = useState(null)

  const reloj = useRef(0)
  useEffect(() => () => clearTimeout(reloj.current), [])
  const cerrarAviso = () => {
    clearTimeout(reloj.current)
    setToast(t => t && { ...t, cerrando: true })
    reloj.current = setTimeout(setToast, SALE_MS, null)
  }

  const showToast = (message, type = 'info') => {
    // Cada aviso trae su propio tiempo: el reloj del anterior no lo corta
    clearTimeout(reloj.current)
    setToast({ message, type, id: Date.now(), teclado: altoTeclado() })
    // Chiki reacciona: celebra lo que salió bien y se preocupa por los errores
    window.dispatchEvent(new CustomEvent('chikisdtv:aviso', { detail: { tipo: type, texto: message } }))
    reloj.current = setTimeout(cerrarAviso, AVISO_MS)
  }

  const style = toast ? (TOAST_STYLES[toast.type] || TOAST_STYLES.info) : null
  const ToastIcon = style?.icon

  return (
    <UiContext.Provider value={{ sidebarOpen, setSidebarOpen, toast, showToast }}>
      {children}
      {toast && (
        <div
          key={toast.id}
          data-cerrando={toast.cerrando || undefined}
          // En el celular va abajo, sobre los botones de guardar: arriba tapaba el
          // encabezado de la ventana y su X
          style={{ '--teclado': `${toast.teclado}px` }}
          className={cn(
            't-aviso fixed right-4 bottom-[calc(6rem+var(--teclado))] md:bottom-auto md:top-4 z-[9999] flex items-start gap-3 w-[calc(100%-2rem)] max-w-sm rounded-xl border-l-4 bg-white px-4 py-3 shadow-card-hover',
            style.border
          )}
          role="alert"
        >
          <ToastIcon size={20} className={cn('shrink-0 mt-0.5', style.iconClass)} />
          <p className="text-sm font-medium text-brand-accent leading-snug">{toast.message}</p>
          <button
            onClick={cerrarAviso}
            aria-label="Cerrar aviso"
            className="ml-auto shrink-0 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </UiContext.Provider>
  )
}

export const useUi = () => useContext(UiContext)
