import { useState } from 'react'
import { FileSpreadsheet, Loader2 } from 'lucide-react'
import { useUi } from '../../context/UiContext'
import { cn } from '../../utils/cn'
import { descargarExcel } from '../../utils/descargarExcel'

const OSCURO = 'px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/10 text-sm font-bold text-white'

// Descarga en Excel las filas que se ven: `hojas` = [filas ya filtradas y
// ordenadas]; `total` = cuántas hay sin filtros. Columnas: server/routes/admin/excel.js
export function BotonExcel({ modulo, nombre, hojas, total, className = OSCURO }) {
  const { showToast } = useUi()
  const [generando, setGenerando] = useState(false)
  const descargar = async () => {
    setGenerando(true)
    try {
      await descargarExcel(`/admin/excel/${modulo}`, nombre, { datos: { hojas, total } })
      showToast('Excel descargado.', 'success')
    } catch (e) { showToast(e.message, 'error') }
    finally { setGenerando(false) }
  }
  return (
    <button type="button" onClick={descargar} disabled={generando || !hojas.some(h => h.length)}
      className={cn('shrink-0 inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed', className)}>
      {generando ? <Loader2 size={15} className="animate-spin" /> : <FileSpreadsheet size={15} />}
      {generando ? 'Generando…' : 'Exportar Excel'}
    </button>
  )
}
