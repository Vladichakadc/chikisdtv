// Cifra principal de una tarjeta: usa el tamaño de letra que le pongas
// (className o style) y, si no cabe en una línea, la reduce hasta que quepa.
// El ancho se toma de la tarjeta con unidades de contenedor (cqi), sin medir
// en JavaScript: se ajusta sola al cambiar el tamaño de la ventana.
import { cn } from '../../utils/cn'

const LARGO_CIFRA = 18 // más largo que esto es un texto: puede ocupar varias líneas

// Ancho aproximado del texto en "em" (letra negrita): los signos ocupan menos
export function anchoEnEm(texto) {
  let em = 0
  for (const c of String(texto)) em += /[.,:;'|\s]/.test(c) ? 0.32 : /[%MW]/.test(c) ? 0.95 : /[-+/()]/.test(c) ? 0.5 : 0.66
  return Math.max(em, 0.66)
}

export function Valor({ children, className, style, condensada = false }) {
  const texto = Array.isArray(children) ? children.join('') : children
  const plano = typeof texto === 'string' || typeof texto === 'number'
  const cifra = plano && String(texto).length <= LARGO_CIFRA
  const em = plano ? anchoEnEm(texto) * (condensada ? 0.8 : 1) : 0
  return (
    <span className={cn('block w-full min-w-0', className)} style={{ containerType: 'inline-size', ...style }}>
      <span className="block" style={{
        fontSize: cifra ? `min(1em, calc(100cqi / ${em.toFixed(2)}))` : plano ? `max(0.6em, min(1em, calc(100cqi / ${em.toFixed(2)})))` : undefined,
        whiteSpace: cifra ? 'nowrap' : undefined,
        overflowWrap: cifra ? undefined : 'anywhere',
      }}>
        {children}
      </span>
    </span>
  )
}
