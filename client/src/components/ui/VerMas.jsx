// Botón de hooks/usePorPartes: trae las siguientes filas de una lista en el celular
export function VerMas({ quedan, paso, onMas }) {
  if (!quedan) return null
  return (
    <div className="border-t border-ui-border bg-white p-3">
      <button type="button" onClick={onMas} className="min-h-[44px] w-full rounded-xl border border-ui-border bg-ui-background text-sm font-semibold text-brand-accent active:bg-slate-200 touch-manipulation">
        Ver {Math.min(paso, quedan)} más <span className="font-normal text-slate-500">· quedan {quedan.toLocaleString('es-CO')}</span>
      </button>
    </div>
  )
}
