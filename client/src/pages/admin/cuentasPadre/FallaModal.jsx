import { useState } from 'react'
import api from '../../../config/api'
import { useUi } from '../../../context/UiContext'
import { todayStr } from '../../../utils/dateUtils'
import { Button } from '../../../components/ui/Button'
import { Input, Select } from '../../../components/ui/Input'
import { MultiSelect } from '../../../components/ui/MultiSelect'
import { Ventana } from '../gastos/GastoModal'

// `falla` para editar; `cuentaId` para registrar una nueva desde la tabla
export function FallaModal({ falla, cuentaId, cuentas, tipos, onClose, onGuardado }) {
  const { showToast } = useUi()
  const [ids, setIds] = useState(cuentaId ? [cuentaId] : [])
  const [f, setF] = useState({ fecha: todayStr(), tipo: '', detalle: '', solucionada: '', ...falla, ...(falla && { detalle: falla.detalle || '', solucionada: falla.solucionada || '' }) })
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const poner = (k) => (e) => { const { value } = e.target; setF(x => ({ ...x, [k]: value })) }

  const guardar = async (e) => {
    e.preventDefault()
    setGuardando(true); setError(null)
    const datos = { fecha: f.fecha, tipo: f.tipo, detalle: f.detalle, solucionada: f.solucionada }
    try {
      await (falla ? api.put(`/admin/fallas-cuenta/${falla.id}`, datos) : api.post('/admin/fallas-cuenta', { ...datos, cuentas: ids }))
      showToast(falla ? 'Falla actualizada.' : 'Falla registrada.', 'success')
      onGuardado(); onClose()
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo guardar la falla.')
      setGuardando(false)
    }
  }

  return (
    <Ventana titulo={falla ? `Falla de ${falla.cuentaId}` : 'Registrar falla'} onClose={onClose}>
      <form onSubmit={guardar} className="space-y-3">
        {!falla && <MultiSelect label="Cuentas que fallaron" placeholder="Elige una o varias" options={cuentas.map(c => ({ value: c, label: c }))} selected={ids} onChange={setIds} />}
        <Select label="¿Qué pasó?" aria-label="¿Qué pasó?" value={f.tipo} onChange={poner('tipo')} required>
          <option value="">Elige una opción</option>
          {tipos.map(t => <option key={t}>{t}</option>)}
        </Select>
        <div className="grid grid-cols-2 gap-3">
          <Input label="¿Cuándo empezó?" aria-label="¿Cuándo empezó?" type="date" max={todayStr()} value={f.fecha} onChange={poner('fecha')} required />
          <Input label="¿Cuándo se arregló?" aria-label="¿Cuándo se arregló?" type="date" min={f.fecha} max={todayStr()} value={f.solucionada} onChange={poner('solucionada')} />
        </div>
        <p className="text-xs text-slate-500">Deja la segunda fecha vacía si todavía está fallando.</p>
        <Input label="Detalle (opcional)" aria-label="Detalle" value={f.detalle} onChange={poner('detalle')} maxLength={200} placeholder="Ej.: se cayó en el partido" />
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</Button>
        </div>
      </form>
    </Ventana>
  )
}
