import { useEffect, useRef, useState } from 'react'
import { cn } from '../../utils/cn'
import { esTactil } from '../../utils/toque'
import { Ampliar } from './Ampliar'

// Contenedor de una gráfica o tabla de análisis: título, aclaración y acción opcional.
// `totales` ([['Total', '$100']]) es la suma de lo filtrado; lo que no se puede
// sumar (un costo por unidad, el dólar) va como promedio y así se llama.
// Si adentro hay una gráfica sale solo el botón para ampliarla y llevarla como imagen.
// `filtra`: qué se toca para filtrar la página (“una barra”, “un mes”).
export function Panel({ titulo, detalle, accion, totales, filtra, className, children }) {
  const caja = useRef(null)
  const [grafica, setGrafica] = useState(false)
  // Sin dependencias: la gráfica puede aparecer o irse con los datos y los filtros
  useEffect(() => { setGrafica(!!caja.current?.querySelector('.recharts-responsive-container')) })
  const cifras = totales?.length > 0 && (
    <dl className="mb-3 flex flex-wrap gap-x-6 gap-y-1">
      {totales.map(([nombre, valor]) => (
        <div key={nombre} className="flex items-baseline gap-1.5">
          <dt className="text-[13px] text-slate-600">{nombre}</dt>
          <dd className="dash-num text-xl font-bold leading-tight tabular-nums text-brand-accent">{valor}</dd>
        </div>
      ))}
    </dl>
  )
  return (
    <section ref={caja} className={cn('bg-ui-surface rounded-xl shadow-card border border-ui-border p-4 sm:p-5 min-w-0', className)}>
      <header className="relative flex flex-wrap items-start justify-between gap-2 mb-3">
        <div className={cn('min-w-0', grafica && 'max-sm:pr-9 sm:flex-1')}>
          <h2 className="text-lg font-semibold text-brand-accent leading-tight">{titulo}</h2>
          {detalle && <p className="text-[13px] text-slate-500 mt-0.5">{detalle}</p>}
          {filtra && grafica && <p className="mt-0.5 text-[13px] text-slate-500">{esTactil() ? `Toca ${filtra} para ver su detalle y otra vez para filtrar la página.` : `Haz clic en ${filtra} para filtrar la página.`}</p>}
        </div>
        {accion}
        {grafica && (
          <Ampliar titulo={titulo} detalle={detalle} encabezado={cifras} className="-mr-1.5 -mt-1.5 max-sm:absolute max-sm:right-0 max-sm:top-0">{children}</Ampliar>
        )}
      </header>
      {cifras}
      {children}
    </section>
  )
}

export function SelectorMedida({ opciones, valor, onChange, etiqueta = 'Medida' }) {
  return (
    <div role="group" aria-label={etiqueta} className="flex max-w-full overflow-x-auto rounded-lg bg-slate-100 p-1 text-[13px] font-semibold md:text-xs">
      {opciones.map(([k, t]) => (
        <button key={k} type="button" aria-pressed={valor === k} onClick={() => onChange(k)}
          className={cn('flex-shrink-0 whitespace-nowrap px-3 py-1.5 rounded-md', valor === k ? 'bg-white text-brand-accent shadow-sm' : 'text-slate-500 hover:text-slate-700')}>{t}</button>
      ))}
    </div>
  )
}
