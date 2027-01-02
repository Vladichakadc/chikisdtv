// Genera en segundo plano la imagen (PNG) de un bloque de la pantalla —el
// comprobante o la tarjeta de oferta— para que al tocar "WhatsApp" o "Copiar"
// esté lista al instante. Se vuelve a generar sola, con una pequeña espera,
// cada vez que el contenido del bloque cambia.
//
// Devuelve { obtener, blob, estado }: obtener() es una promesa de la imagen (la ya
// preparada o una nueva); `blob`, la que ya está lista (el celular solo deja
// compartir dentro del toque, sin esperas); estado: 'prepara' | 'lista' | 'error'.
import { useCallback, useEffect, useRef, useState } from 'react'
import { aImagen } from '../utils/imagen'

const ESPERA_MS = 350
const LETRA = ['Plus Jakarta Sans', 'Inter']
const PREPARA = { blob: null, estado: 'prepara' }

// El detalle que sale al pasar o tocar una gráfica no va en la imagen: no hay que repetirla
const DETALLE = '.recharts-tooltip-wrapper, .recharts-tooltip-cursor, .recharts-active-dot'
const esDetalle = (n) => !!(n.closest || n.parentElement) && !!(n.closest ? n : n.parentElement).closest(DETALLE)
const soloDetalle = (c) => esDetalle(c.target) || (c.type === 'childList' && [...c.addedNodes, ...c.removedNodes].every(esDetalle))

export function useImagenPrecargada(ref, activo = true, letra = LETRA) {
  const promesa = useRef(null)
  const [imagen, setImagen] = useState(PREPARA)

  const generar = useCallback(() => {
    const el = ref.current
    if (!el) return Promise.reject(new Error('La imagen todavía no está lista.'))
    const p = aImagen(el, { familias: letra })
    promesa.current = p
    setImagen(PREPARA)
    p.then(blob => { if (promesa.current === p) setImagen({ blob, estado: 'lista' }) },
      () => { if (promesa.current === p) { promesa.current = null; setImagen({ blob: null, estado: 'error' }) } })
    return p
  }, [ref, letra])

  useEffect(() => {
    promesa.current = null
    if (!activo) return undefined
    let t
    const precargar = () => {
      clearTimeout(t)
      promesa.current = null
      setImagen(PREPARA)
      t = setTimeout(() => { if (ref.current) generar().catch(() => {}) }, ESPERA_MS)
    }
    precargar()
    const el = ref.current
    const obs = el ? new MutationObserver(cambios => { if (!cambios.every(soloDetalle)) precargar() }) : null
    obs?.observe(el, { subtree: true, childList: true, characterData: true, attributes: true })
    return () => { clearTimeout(t); obs?.disconnect(); promesa.current = null }
  }, [activo, ref, generar])

  const obtener = useCallback(() => promesa.current || generar(), [generar])
  return { obtener, ...imagen }
}
