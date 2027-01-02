import { Suspense, lazy, useState } from 'react'
import { Maximize2 } from 'lucide-react'
import { cn } from '../../utils/cn'

const GraficaAmpliada = lazy(() => import('./GraficaAmpliada').then(m => ({ default: m.GraficaAmpliada })))

// Botón que abre una gráfica (children) en grande, para verla bien y llevarla como imagen.
// Panel ya lo trae: úsalo suelto solo donde la gráfica no va en un Panel.
export function Ampliar({ titulo, detalle, encabezado, oscuro, className, children }) {
  const [abierta, setAbierta] = useState(false)
  return (
    <>
      <button type="button" aria-label={`Ampliar la gráfica: ${titulo}`} title="Ampliar y descargar" onClick={() => setAbierta(true)}
        className={cn('grid h-9 w-9 flex-shrink-0 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800', className)}>
        <Maximize2 size={16} aria-hidden="true" />
      </button>
      {abierta && <Suspense fallback={null}><GraficaAmpliada titulo={titulo} detalle={detalle} encabezado={encabezado} oscuro={oscuro} onCerrar={() => setAbierta(false)}>{children}</GraficaAmpliada></Suspense>}
    </>
  )
}
