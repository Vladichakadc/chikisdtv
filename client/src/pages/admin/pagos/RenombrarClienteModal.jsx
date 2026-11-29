// Editar nombre y apellido de un cliente en todo el sistema (Clientes, Pagos,
// Venta de equipos, Bajas y Planificador). Antes de guardar muestra cuántos
// registros va a cambiar en cada módulo.
import { useEffect, useState } from 'react'
import { X, UserCog, Loader2, Check } from 'lucide-react'
import api from '../../../config/api'
import { useUi } from '../../../context/UiContext'

export function RenombrarClienteModal({ customerId, onClose, onGuardado }) {
  const { showToast } = useUi()
  const [impacto, setImpacto] = useState(null)
  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    let vivo = true
    api.get(`/admin/clients/renombrar/${encodeURIComponent(customerId)}`)
      .then(({ data }) => { if (!vivo) return; setImpacto(data); setNombre(data.nombre || ''); setApellido(data.apellido || '') })
      .catch(e => vivo && setError(e.response?.data?.error || 'No se pudo consultar el cliente.'))
    return () => { vivo = false }
  }, [customerId])

  useEffect(() => {
    const esc = e => { if (e.key === 'Escape' && !guardando) onClose() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose, guardando])

  const sinCambios = impacto && nombre.trim() === (impacto.nombre || '').trim() && apellido.trim() === (impacto.apellido || '').trim()

  const guardar = async (e) => {
    e.preventDefault()
    if (!nombre.trim()) { setError('El nombre no puede quedar vacío.'); return }
    setGuardando(true); setError(null)
    try {
      const { data } = await api.put(`/admin/clients/renombrar/${encodeURIComponent(customerId)}`, { nombre, apellido })
      showToast(`Cliente renombrado a ${data.nombre} ${data.apellido} — ${data.total} registros actualizados.`, 'success')
      onGuardado?.(data)
      onClose()
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo guardar el cambio.')
    } finally { setGuardando(false) }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={() => !guardando && onClose()} />
      <form onSubmit={guardar} role="dialog" aria-modal="true" aria-labelledby="renombrar-titulo"
        className="relative w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[92dvh] flex flex-col">
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-slate-100">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0"><UserCog size={18} /></span>
            <div className="min-w-0">
              <h2 id="renombrar-titulo" className="text-base font-bold text-slate-800">Editar nombre del cliente</h2>
              <p className="text-xs text-slate-500">ID cliente <span className="font-mono font-semibold text-slate-700">{customerId}</span> · se aplica en todos los módulos</p>
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={guardando} aria-label="Cerrar"
            className="p-2 -mr-1 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-full"><X size={18} /></button>
        </div>

        <div className="px-5 py-4 overflow-y-auto space-y-4">
          {!impacto && !error && <div className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={16} className="animate-spin" /> Consultando registros…</div>}
          {impacto && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-sm font-medium text-slate-700 mb-1">Nombre</span>
                  <input autoFocus value={nombre} onChange={e => setNombre(e.target.value)} maxLength={80} required
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500" />
                </label>
                <label className="block">
                  <span className="block text-sm font-medium text-slate-700 mb-1">Apellido</span>
                  <input value={apellido} onChange={e => setApellido(e.target.value)} maxLength={80}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500" />
                </label>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
                <p className="text-xs font-semibold text-slate-600 mb-2">Se actualizarán {impacto.total} registros:</p>
                <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600">
                  {impacto.modulos.map(m => (
                    <li key={m.clave} className="flex justify-between gap-2">
                      <span>{m.etiqueta}</span><span className="font-semibold tabular-nums text-slate-800">{m.registros}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] text-slate-400 mt-2">Los cambios del Planificador quedan en su historial y se pueden deshacer allí.</p>
              </div>
            </>
          )}
          {error && <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</p>}
        </div>

        <div className="flex gap-2 px-5 pb-5 pt-2">
          <button type="button" onClick={onClose} disabled={guardando}
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
          <button type="submit" disabled={!impacto || guardando || sinCambios || !nombre.trim()}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold disabled:opacity-40">
            {guardando ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Guardar en todo
          </button>
        </div>
      </form>
    </div>
  )
}
