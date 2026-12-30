import { useEffect, useMemo, useRef } from 'react'
import { Download } from 'lucide-react'

// Salida cuando el celular no abre la hoja de compartir: la imagen a la vista,
// para guardarla o compartirla dejando el dedo encima.
export function ImagenLista({ blob, nombre }) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob])
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  const caja = useRef(null)
  useEffect(() => { caja.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }) }, [])
  return (
    <div ref={caja} role="status" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
      <p className="text-sm font-semibold text-amber-900">Tu celular no abrió la opción de compartir.</p>
      <p className="mt-0.5 text-xs text-amber-900">Deja el dedo sobre la imagen y elige “Compartir” o “Guardar”.</p>
      <img src={url} alt="Imagen lista para enviar" className="mt-2 w-full rounded-lg border border-amber-200" />
      <a href={url} download={nombre} className="mt-2 flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-amber-300 bg-white text-sm font-bold text-amber-900"><Download size={15} /> Guardar imagen</a>
    </div>
  )
}
