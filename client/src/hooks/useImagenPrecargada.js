// Genera en segundo plano la imagen (PNG) de un bloque de la pantalla —el
// comprobante o la tarjeta de oferta— para que al tocar "WhatsApp" o "Copiar"
// esté lista al instante. Se vuelve a generar sola, con una pequeña espera,
// cada vez que el contenido del bloque cambia.
//
// Devuelve obtener(): una promesa del Blob (la ya precargada o una nueva).
import { useCallback, useEffect, useRef } from 'react'
import * as htmlToImage from 'html-to-image'

const ESPERA_MS = 350

export function useImagenPrecargada(ref, activo = true) {
  const promesa = useRef(null)

  const generar = useCallback(() => {
    const el = ref.current
    if (!el) return Promise.reject(new Error('La imagen todavía no está lista.'))
    const p = htmlToImage.toBlob(el, { pixelRatio: 2, backgroundColor: '#ffffff' })
      .then(b => { if (!b) throw new Error('No se pudo generar la imagen.'); return b })
    p.catch(() => { if (promesa.current === p) promesa.current = null })
    return p
  }, [ref])

  useEffect(() => {
    promesa.current = null
    if (!activo) return undefined
    let t
    const precargar = () => {
      clearTimeout(t)
      promesa.current = null
      t = setTimeout(() => { if (ref.current) promesa.current = generar() }, ESPERA_MS)
    }
    precargar()
    const el = ref.current
    const obs = el ? new MutationObserver(precargar) : null
    obs?.observe(el, { subtree: true, childList: true, characterData: true, attributes: true })
    return () => { clearTimeout(t); obs?.disconnect() }
  }, [activo, ref, generar])

  return useCallback(() => {
    if (!promesa.current) promesa.current = generar()
    return promesa.current
  }, [generar])
}
