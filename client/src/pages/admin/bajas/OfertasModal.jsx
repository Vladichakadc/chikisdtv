// Historial de ofertas hechas a un cliente dado de baja: qué respondió, y
// anotar las que se hicieron por fuera (llamada, en persona…).
import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import api from '../../../config/api'
import { useUi } from '../../../context/UiContext'
import { cn } from '../../../utils/cn'
import { formatDate } from '../../../utils/excelUtils'
import { todayStr } from '../../../utils/dateUtils'
import { Button } from '../../../components/ui/Button'
import { CurrencyInput } from '../../../components/ui/CurrencyInput'
import { Input, Select } from '../../../components/ui/Input'
import { Ventana } from '../gastos/GastoModal'
import { ESTADOS_OFERTA, textoOferta } from './lecturas'

const MEDIOS = ['Llamada', 'WhatsApp', 'En persona', 'Otro']

export function OfertasModal({ candidato, onClose, onCambio }) {
  const { showToast } = useUi()
  const [anotar, setAnotar] = useState(!candidato.ofertas.length)
  const [f, setF] = useState({ fecha: todayStr(), medio: 'Llamada', descuento: '', valor: '', nota: '' })
  const [error, setError] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const poner = (k) => (e) => { const { value } = e.target; setF(x => ({ ...x, [k]: value })) }

  const hacer = async (accion, exito) => {
    setOcupado(true); setError(null)
    try { await accion(); await onCambio(); showToast(exito, 'success'); return true }
    catch (e) { setError(e.response?.data?.error || 'No se pudo guardar el cambio.'); return false }
    finally { setOcupado(false) }
  }
  const guardar = async (e) => {
    e.preventDefault()
    if (await hacer(() => api.post('/admin/ofertas-regreso', { ...f, idBaja: candidato.idBaja }), 'Oferta anotada.')) setAnotar(false)
  }
  const borrar = (o) => {
    if (confirm(`¿Borrar la oferta del ${formatDate(o.fecha)}?`)) hacer(() => api.delete(`/admin/ofertas-regreso/${o.id}`), 'Oferta borrada.')
  }

  return (
    <Ventana titulo={`Ofertas a ${candidato.nombre || candidato.nickname}`} onClose={onClose}>
      {candidato.ofertas.length > 0 && (
        <ul className="space-y-2 max-h-[45dvh] overflow-y-auto p-px">
          {candidato.ofertas.map(o => (
            <li key={o.id} className="rounded-xl ring-1 ring-slate-200 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800">{formatDate(o.fecha)} · {o.medio}</p>
                  <p className="text-xs text-slate-600">{textoOferta(o)}</p>
                  {o.nota && <p className="text-xs text-slate-500 mt-0.5 break-words">{o.nota}</p>}
                </div>
                <button type="button" onClick={() => borrar(o)} disabled={ocupado} aria-label={`Borrar la oferta del ${formatDate(o.fecha)}`} className="p-2 -mr-1 -mt-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>
              </div>
              {o.estado === 'volvio'
                ? <span className={cn('inline-block mt-2 text-xs font-semibold px-2 py-0.5 rounded-full', ESTADOS_OFERTA.volvio.cls)}>Volvió el {formatDate(candidato.fechaRegreso)}</span>
                : o.estado === 'ya_habia_vuelto' ? <p className="mt-2 text-xs text-slate-600">Ya había vuelto el {formatDate(candidato.fechaRegreso)}: no cuenta en el resultado.</p> : (
                  <Select aria-label={`Respuesta a la oferta del ${formatDate(o.fecha)}`} className="mt-2" value={o.respuesta || ''} disabled={ocupado}
                    onChange={(e) => hacer(() => api.patch(`/admin/ofertas-regreso/${o.id}`, { respuesta: e.target.value }), 'Respuesta guardada.')}>
                    <option value="">No ha respondido</option>
                    <option value="interesado">Está interesado</option>
                    <option value="no">No quiere volver</option>
                  </Select>
                )}
            </li>
          ))}
        </ul>
      )}

      {anotar ? (
        <form onSubmit={guardar} className={cn('space-y-3', candidato.ofertas.length && 'mt-4 pt-4 border-t border-slate-200')}>
          <p className="text-sm font-semibold text-slate-700">Anotar una oferta que ya hiciste</p>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Fecha" aria-label="Fecha de la oferta" type="date" max={todayStr()} value={f.fecha} onChange={poner('fecha')} required />
            <Select label="¿Cómo fue?" aria-label="¿Cómo fue?" value={f.medio} onChange={poner('medio')}>{MEDIOS.map(m => <option key={m}>{m}</option>)}</Select>
            <Input label="Descuento %" aria-label="Descuento" type="number" min="0" max="100" value={f.descuento} onChange={poner('descuento')} placeholder="Opcional" />
            <CurrencyInput label="Valor ofrecido" aria-label="Valor ofrecido" value={f.valor} onChange={poner('valor')} className="text-base md:text-sm" placeholder="Opcional" />
          </div>
          <Input label="¿Qué le ofreciste?" aria-label="¿Qué le ofreciste?" value={f.nota} onChange={poner('nota')} maxLength={200} placeholder="Ej.: un mes gratis si paga el semestre" />
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <Button type="submit" disabled={ocupado} className="w-full">{ocupado ? 'Guardando…' : 'Anotar oferta'}</Button>
        </form>
      ) : (
        <>
          {error && <p role="alert" className="text-sm text-red-600 mt-2">{error}</p>}
          <Button type="button" variant="secondary" className="w-full mt-3" onClick={() => setAnotar(true)}>Anotar otra oferta</Button>
        </>
      )}
      <p className="text-xs text-slate-500 mt-3">Que volvió se marca solo cuando registras su pago en Pagos.</p>
    </Ventana>
  )
}
