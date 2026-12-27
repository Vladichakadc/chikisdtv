// Encabezado de página: título, contexto y acciones; debajo, los filtros
// (children) y las pestañas pegadas al borde.
export function EncabezadoPagina({ titulo, detalle, acciones, pestanas, children }) {
  return (
    <header className="mb-5 rounded-xl border border-ui-border bg-ui-surface shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 pt-4 sm:px-5">
        <div className="min-w-0">
          <h1 className="dash-num text-[28px] font-bold leading-none text-brand-accent">{titulo}</h1>
          {detalle && <p className="mt-1.5 text-sm text-slate-500">{detalle}</p>}
        </div>
        {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
      </div>
      {children && <div className="px-4 pt-3 sm:px-5">{children}</div>}
      <div className="mt-3 border-t border-ui-border px-1 sm:px-3">{pestanas}</div>
    </header>
  )
}
