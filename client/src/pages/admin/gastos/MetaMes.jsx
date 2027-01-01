import { useState } from 'react'
import { Pencil } from 'lucide-react'
import api from '../../../config/api'
import { useUi } from '../../../context/UiContext'
import { cn } from '../../../utils/cn'
import { Button } from '../../../components/ui/Button'
import { CurrencyInput } from '../../../components/ui/CurrencyInput'
import { Input } from '../../../components/ui/Input'
import { Panel } from '../../../components/ui/Panel'
import { fmtPesos, nombreMes } from '../pagos/lecturas'
import { avance, lecturaMeta } from './lecturas'

// Metas que se cuentan, además de la de ventas
const CUENTAS = [['activaciones', 'Clientes nuevos'], ['renovaciones', 'Renovaciones'], ['recuperados', 'Clientes recuperados']]
const SIN_CUENTAS = Object.fromEntries(CUENTAS.map(([k]) => [k, '']))

function Barra({ titulo, lleva, meta, formato, dias }) {
  const a = avance(lleva, meta, dias)
  if (!a) return null
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold text-slate-600">{titulo}</span>
        <span className="dash-num text-2xl font-bold tabular-nums text-slate-900">{a.pct}%</span>
      </div>
      <div role="progressbar" aria-label={titulo} aria-valuenow={Math.min(100, a.pct)} aria-valuemin={0} aria-valuemax={100} className="h-3 rounded-full bg-slate-100 overflow-hidden mt-1">
        <div className={cn('h-full rounded-full', a.cumplida ? 'bg-emerald-600' : 'bg-brand-primary')} style={{ width: `${Math.min(100, a.pct)}%` }} />
      </div>
      <p className="text-xs text-slate-500 mt-1">{formato(lleva)} de {formato(meta)}</p>
    </div>
  )
}

export function MetaMes({ data, onCambio }) {
  const { showToast } = useUi()
  const [editando, setEditando] = useState(false)
  const [f, setF] = useState({ ingresos: '', ...SIN_CUENTAS })
  const [guardando, setGuardando] = useState(false)
  const { meta, actual, referencia: r } = data
  const mes = nombreMes(data.mes, { conAnio: false })
  const abrir = () => { setF({ ingresos: meta?.ingresos ?? '', ...Object.fromEntries(CUENTAS.map(([k]) => [k, meta?.[k] ?? ''])) }); setEditando(true) }
  const guardar = async (e) => {
    e.preventDefault()
    setGuardando(true)
    try {
      await api.put(`/admin/metas/${data.mes}`, f)
      showToast(f.ingresos || CUENTAS.some(([k]) => f[k]) ? `Meta de ${mes} guardada.` : `Meta de ${mes} quitada.`, 'success')
      setEditando(false); onCambio()
    } catch (err) { showToast(err.response?.data?.error || 'No se pudo guardar la meta.', 'error') } finally { setGuardando(false) }
  }
  const sugerencias = [[r.promedio3, 'Promedio de los últimos 3 meses'], [r.anioAnterior, 'Mismo mes del año pasado'], [data.equilibrio, 'Para cubrir los gastos']].filter(([v]) => v > 0)

  return (
    <Panel titulo={`Meta de ${mes}`} detalle="Ingresos de licencias y equipos, clientes nuevos, renovaciones y clientes que volvieron"
      accion={!editando && meta && <Button variant="secondary" size="sm" onClick={abrir}><Pencil size={14} /> Cambiar</Button>}>
      {editando ? (
        <form onSubmit={guardar} className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <CurrencyInput label="¿Cuánto quieres vender?" aria-label="¿Cuánto quieres vender?" value={f.ingresos} onChange={e => setF(x => ({ ...x, ingresos: e.target.value }))} className="text-base md:text-sm" autoFocus />
            {CUENTAS.map(([k, nombre]) => (
              <Input key={k} label={`${nombre} (opcional)`} aria-label={nombre} type="number" min="1" value={f[k]} onChange={e => setF(x => ({ ...x, [k]: e.target.value }))}
                placeholder={r[`${k}3`] ? `Promedio: ${r[`${k}3`]}` : ''} />
            ))}
          </div>
          {sugerencias.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {sugerencias.map(([v, t]) => (
                <button key={t} type="button" onClick={() => setF(x => ({ ...x, ingresos: v }))} className="rounded-lg bg-slate-100 hover:bg-slate-200 px-3 py-2 text-left text-xs text-slate-600">
                  {t}<strong className="block text-sm text-slate-900 tabular-nums">{fmtPesos(v)}</strong>
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <Button type="submit" disabled={guardando}>Guardar meta</Button>
            <Button type="button" variant="secondary" onClick={() => setEditando(false)}>Cancelar</Button>
          </div>
        </form>
      ) : meta ? (
        <div className="space-y-4">
          <Barra titulo="Ventas" lleva={actual.ingresos} meta={meta.ingresos} formato={fmtPesos} dias={actual.diasRestantes} />
          {CUENTAS.map(([k, nombre]) => <Barra key={k} titulo={nombre} lleva={actual[k] || 0} meta={meta[k]} formato={(v) => v.toLocaleString('es-CO')} dias={actual.diasRestantes} />)}
          {lecturaMeta(data) && <p className="text-sm text-slate-700 leading-relaxed">{lecturaMeta(data)}</p>}
        </div>
      ) : (
        <div className="py-4">
          <p className="text-sm text-slate-600">Llevas <strong>{fmtPesos(actual.ingresos)}</strong> en {mes}{r.promedio3 ? <>; en los últimos 3 meses el promedio fue <strong>{fmtPesos(r.promedio3)}</strong></> : ''}.</p>
          <Button className="mt-3" onClick={abrir}>Poner la meta de {mes}</Button>
        </div>
      )}
      {data.historialMetas.length > 0 && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-semibold text-emerald-700">Metas anteriores</summary>
          <ul className="mt-2 divide-y divide-slate-100">
            {data.historialMetas.map(h => (
              <li key={h.mes} className="flex flex-wrap justify-between gap-x-3 py-2 text-slate-600">
                <span className="capitalize">{nombreMes(h.mes)}</span>
                <span className="tabular-nums">
                  {[h.meta && `${fmtPesos(h.ingresos)} de ${fmtPesos(h.meta)} (${avance(h.ingresos, h.meta, 1).pct}%)`, h.metaActivaciones && `${h.activaciones} de ${h.metaActivaciones} clientes nuevos`,
                    h.metaRenovaciones && `${h.renovaciones} de ${h.metaRenovaciones} renovaciones`, h.metaRecuperados && `${h.recuperados} de ${h.metaRecuperados} recuperados`].filter(Boolean).join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Panel>
  )
}
