import { useState } from 'react'
import { FileSpreadsheet } from 'lucide-react'
import { descargarExcel } from '../../utils/descargarExcel'
import { Button } from '../ui/Button'

// La lista completa de una respuesta. Se manda el contexto y no las filas: el
// servidor la vuelve a consultar (server/bot/aExcel.js)
export default function BajarLista({ filas, contexto }) {
  const [estado, setEstado] = useState(null) // null · 'armando' · 'listo' · 'fallo'
  const bajar = async () => {
    setEstado('armando')
    try { await descargarExcel('/admin/asistente/excel', 'Lista_ChikidsTV', { datos: { contexto } }); setEstado('listo') } catch { setEstado('fallo') }
  }
  return (
    <div>
      <Button size="sm" variant="secondary" disabled={estado === 'armando'} onClick={bajar}>
        <FileSpreadsheet size={15} aria-hidden="true" className="text-emerald-700" /> {estado === 'armando' ? 'Preparando…' : `Descargar en Excel (${filas})`}
      </Button>
      {estado === 'listo' && <p role="status" className="mt-1.5 text-[13px] text-slate-600">Listo, revisa tus descargas.</p>}
      {estado === 'fallo' && <p role="alert" className="mt-1.5 text-[13px] text-red-700">No se pudo generar el Excel. Intenta de nuevo.</p>}
    </div>
  )
}
