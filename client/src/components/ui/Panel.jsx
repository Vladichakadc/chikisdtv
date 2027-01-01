import { cn } from '../../utils/cn'

// Contenedor de una gráfica o tabla de análisis: título, aclaración y acción opcional.
// `totales` ([['Total', '$100']]) es la suma de lo filtrado; lo que no se puede
// sumar (un costo por unidad, el dólar) va como promedio y así se llama.
export function Panel({ titulo, detalle, accion, totales, className, children }) {
  return (
    <section className={cn('bg-ui-surface rounded-xl shadow-card border border-ui-border p-4 sm:p-5 min-w-0', className)}>
      <header className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <h2 className="text-lg font-semibold text-brand-accent leading-tight">{titulo}</h2>
          {detalle && <p className="text-[13px] text-slate-500 mt-0.5">{detalle}</p>}
        </div>
        {accion}
      </header>
      {totales?.length > 0 && (
        <dl className="mb-3 flex flex-wrap gap-x-6 gap-y-1">
          {totales.map(([nombre, valor]) => (
            <div key={nombre} className="flex items-baseline gap-1.5">
              <dt className="text-[13px] text-slate-600">{nombre}</dt>
              <dd className="dash-num text-xl font-bold leading-tight tabular-nums text-brand-accent">{valor}</dd>
            </div>
          ))}
        </dl>
      )}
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
