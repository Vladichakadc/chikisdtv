import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import api from '../../../config/api'
import { useUi } from '../../../context/UiContext'
import { Button } from '../../../components/ui/Button'
import { CurrencyInput } from '../../../components/ui/CurrencyInput'
import { Input, Select } from '../../../components/ui/Input'
import { nombreMes } from '../pagos/lecturas'
import { FRECUENCIAS, cambiaHistoria } from './lecturas'

// Ventana sencilla con título, cierre con Escape y clic afuera
export function Ventana({ titulo, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-auto"
      onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-labelledby="ventana-titulo" className="ventana bg-white rounded-2xl shadow-2xl p-5 my-auto w-full max-w-[480px]">
        <div className="ventana-cabecera flex items-center justify-between mb-3">
          <h2 id="ventana-titulo" className="text-base font-bold text-slate-800">{titulo}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 p-2 -mr-2 rounded-lg" aria-label="Cerrar"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function GastoModal({ gasto, categorias, mes, onClose, onGuardado }) {
  const { showToast } = useUi()
  const [f, setF] = useState(() => (gasto ? { ...gasto, hasta: gasto.hasta || '' } : { nombre: '', categoria: '', monto: '', cadaMeses: 1, dia: 1, desde: mes, hasta: '' }))
  const [corregir, setCorregir] = useState(false)
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const poner = (k) => (e) => { const { value } = e.target; setF(x => ({ ...x, [k]: value })) }
  const unaVez = Number(f.cadaMeses) === 0
  const parte = cambiaHistoria(gasto, f, mes)

  const guardar = async (e) => {
    e.preventDefault()
    setGuardando(true); setError(null)
    const datos = { ...f, monto: Number(f.monto), cadaMeses: Number(f.cadaMeses), dia: Number(f.dia), corregir: parte && corregir }
    try {
      await (gasto ? api.put(`/admin/gastos-fijos/${gasto.id}`, datos) : api.post('/admin/gastos-fijos', datos))
      showToast(gasto ? 'Gasto actualizado.' : 'Gasto guardado.', 'success')
      onGuardado(); onClose()
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo guardar el gasto.')
      setGuardando(false)
    }
  }

  return (
    <Ventana titulo={gasto ? 'Editar gasto' : 'Nuevo gasto'} onClose={onClose}>
      <form onSubmit={guardar} className="space-y-3">
        <Input label="¿Qué pagas?" aria-label="¿Qué pagas?" value={f.nombre} onChange={poner('nombre')} placeholder="Internet de la oficina" maxLength={80} required autoFocus />
        <Select label="Categoría" aria-label="Categoría" value={f.categoria} onChange={poner('categoria')} required>
          <option value="">Elige una</option>
          {categorias.map(c => <option key={c} value={c}>{c}</option>)}
        </Select>
        <div className="grid grid-cols-2 gap-3">
          <CurrencyInput label="Valor de cada pago" aria-label="Valor de cada pago" value={f.monto} onChange={poner('monto')} className="text-base md:text-sm" required />
          <Select label="Se paga" aria-label="Se paga" value={f.cadaMeses} onChange={poner('cadaMeses')}>
            {FRECUENCIAS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </Select>
          <Input label={unaVez ? 'Mes del pago' : 'Primer mes que se paga'} aria-label="Primer mes" type="month" value={f.desde} onChange={poner('desde')} required />
          <Input label="Día de pago" aria-label="Día de pago" type="number" min="1" max="31" value={f.dia} onChange={poner('dia')} required />
        </div>
        {!unaVez && (
          <div>
            <Input label="Último mes que se paga (opcional)" aria-label="Último mes que se paga" type="month" min={f.desde} value={f.hasta} onChange={poner('hasta')} />
            <p className="text-xs text-slate-500 mt-1">Llénalo cuando dejes de pagarlo: los meses pasados conservan el gasto.</p>
          </div>
        )}
        {parte && (
          <fieldset className="rounded-xl bg-amber-50 ring-1 ring-amber-200 p-3 text-sm text-slate-700">
            <legend className="sr-only">Desde cuándo aplica el cambio</legend>
            <label className="flex items-start gap-2 py-1"><input type="radio" name="aplica" className="mt-1" checked={!corregir} onChange={() => setCorregir(false)} /> <span>Cambió ahora: los meses anteriores a {nombreMes(mes, { conAnio: false })} quedan como estaban.</span></label>
            <label className="flex items-start gap-2 py-1"><input type="radio" name="aplica" className="mt-1" checked={corregir} onChange={() => setCorregir(true)} /> <span>Estaba mal escrito: corregir también los meses anteriores.</span></label>
          </fieldset>
        )}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</Button>
        </div>
      </form>
    </Ventana>
  )
}
