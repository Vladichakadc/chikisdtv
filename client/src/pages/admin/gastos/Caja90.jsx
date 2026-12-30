import { Valor } from '../../../components/ui/Valor'
import { useState } from 'react'
import api from '../../../config/api'
import { useUi } from '../../../context/UiContext'
import { cn } from '../../../utils/cn'
import { Button } from '../../../components/ui/Button'
import { CurrencyInput } from '../../../components/ui/CurrencyInput'
import { DataTable } from '../../../components/ui/DataTable'
import { Panel, SelectorMedida } from '../../../components/ui/Panel'
import { fmtPesos } from '../pagos/lecturas'
import { CajaSemanal } from './GraficasGastos'
import { fechaCorta, lecturaCaja } from './lecturas'

const dinero = (key, label) => ({ key, label, className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap', render: (r) => <span className={cn(r[key] < 0 && 'text-red-700 font-semibold')}>{fmtPesos(r[key])}</span> })

export function Caja90({ caja, movil, onCambio }) {
  const { showToast } = useUi()
  const [vista, setVista] = useState('semanas')
  const [tabla, setTabla] = useState(false)
  const [saldo, setSaldo] = useState(caja.saldo?.monto ?? '')
  const [guardando, setGuardando] = useState(false)
  const t = caja.totales, { renovacion: rn, fuera, recargas } = caja
  const conSaldo = !!caja.saldo
  const guardar = async (e) => {
    e.preventDefault()
    setGuardando(true)
    try { await api.put('/admin/caja-saldo', { monto: saldo }); showToast('Saldo guardado.', 'success'); onCambio() } catch (err) { showToast(err.response?.data?.error || 'No se pudo guardar el saldo.', 'error') } finally { setGuardando(false) }
  }
  const cifras = [
    ['Debería entrar', t.entra, rn.tasa == null ? 'renovaciones, si todos renuevan' : `renovaciones; si todos renovaran serían ${fmtPesos(t.posible)}`],
    ['Tienes que pagar', t.sale, `${fmtPesos(t.gastos)} de gastos y ${fmtPesos(t.recargas)} de recargas`],
    [conSaldo ? 'Te quedaría al final' : 'Diferencia', t.queda, conSaldo ? `contando los ${fmtPesos(caja.saldo.monto)} que tenías el ${fechaCorta(caja.saldo.fecha)}` : 'sin contar el dinero que ya tienes'],
  ]
  const columnas = [
    { key: 'desde', label: 'Semana', render: (r) => <span className="whitespace-nowrap font-medium text-slate-800">{fechaCorta(r.desde)} al {fechaCorta(r.hasta)}</span> },
    dinero('entra', 'Entra'), dinero('gastos', 'Gastos'), dinero('recargas', 'Recargas'), dinero('saldo', conSaldo ? 'Quedaría' : 'Acumulado'),
  ]
  return (
    <Panel titulo="Dinero de los próximos 90 días" detalle={`Estimado del ${fechaCorta(caja.desde)} al ${fechaCorta(caja.hasta)}`} className="lg:col-span-2"
      accion={<SelectorMedida opciones={[['semanas', 'Entra y sale'], ['saldo', conSaldo ? 'Lo que queda' : 'Acumulado']]} valor={vista} onChange={setVista} />}>
      <form onSubmit={guardar} className="flex flex-wrap items-end gap-2 mb-4">
        <div className="w-full sm:w-80"><CurrencyInput label="¿Cuánto dinero tienes hoy para el negocio?" aria-label="¿Cuánto dinero tienes hoy para el negocio?" value={saldo} onChange={e => setSaldo(e.target.value)} className="text-base md:text-sm" /></div>
        <Button type="submit" variant="secondary" disabled={guardando || String(saldo) === String(caja.saldo?.monto ?? '')}>Guardar</Button>
      </form>
      <p className={cn('text-sm leading-relaxed mb-4 rounded-xl px-4 py-3', conSaldo && caja.primeraEnRojo ? 'bg-red-50 text-red-800' : 'bg-slate-50 text-slate-700')}>{lecturaCaja(caja)}</p>
      <dl className="grid gap-3 sm:grid-cols-3 mb-4">
        {cifras.map(([titulo, valor, nota]) => (
          <div key={titulo} className="rounded-xl bg-slate-50 px-4 py-3">
            <dt className="text-xs font-semibold text-slate-600">{titulo}</dt>
            <dd><Valor className={cn('dash-num text-2xl font-bold tabular-nums', valor < 0 ? 'text-red-700' : 'text-slate-900')}>{fmtPesos(valor)}</Valor></dd>
            <dd className="text-xs text-slate-500">{nota}</dd>
          </div>
        ))}
      </dl>
      <CajaSemanal semanas={caja.semanas} vista={vista} conSaldo={conSaldo} movil={movil} />
      <ul className="mt-3 space-y-1 text-[13px] text-slate-600 list-disc pl-5">
        <li>{rn.tasa == null ? 'Aún no hay suficientes vencimientos en el último año para medir cuántos renuevan: se cuenta a todos.' : `En el último año renovó el ${rn.tasa}% (${rn.casos} vencimientos). Cada renovación se cuenta según su tipo de plan.`}</li>
        <li>No incluye ventas nuevas, equipos ni deudas por cobrar.</li>
        {fuera.vencidas > 0 && <li>Quedan por fuera {fmtPesos(fuera.vencidas)} de clientes ya vencidos: si renuevan, es dinero extra.</li>}
        {fuera.sinPago > 0 && <li>{fuera.sinPago} {fuera.sinPago === 1 ? 'pantalla que vence no tiene' : 'pantallas que vencen no tienen'} un pago con valor registrado y no {fuera.sinPago === 1 ? 'suma' : 'suman'}.</li>}
        {recargas.cuentas > 0 && <li>Vencen {recargas.cuentas} cuentas padre. {recargas.packs ? `Haría falta comprar ${recargas.packs} ${recargas.packs === 1 ? 'pack' : 'packs'} de 100 créditos${recargas.pack ? ` a ${fmtPesos(recargas.pack)}` : ', pero no hay recargas con costo en dólares para calcular su valor'}.` : 'Los créditos que tienes alcanzan.'} El saldo de créditos se cambia en Proyección de Recargas.</li>}
      </ul>
      <button type="button" onClick={() => setTabla(x => !x)} aria-expanded={tabla} className="mt-3 text-sm font-semibold text-emerald-700 hover:underline">{tabla ? 'Ocultar detalle' : 'Ver detalle por semana y próximos pagos'}</button>
      {tabla && (
        <div className="mt-3 grid gap-5 lg:grid-cols-[3fr_2fr]">
          <DataTable columns={columnas} data={caja.semanas.map(s => ({ ...s, id: s.desde }))} tono={s => (s.saldo < 0 ? 'mal' : undefined)} leyenda={[['mal', 'Semana en rojo']]} />
          <div>
            <h3 className="text-sm font-semibold text-slate-700 mb-1">Próximos pagos</h3>
            {caja.salidas.length ? (
              <ul className="divide-y divide-slate-100 text-sm md:max-h-[34rem] overflow-auto">
                {caja.salidas.map((s, i) => <li key={i} className="flex gap-3 py-2"><span className="w-14 shrink-0 text-slate-500">{fechaCorta(s.fecha)}</span><span className="flex-1 min-w-0 truncate text-slate-800">{s.nombre}</span><span className="tabular-nums">{fmtPesos(s.monto)}</span></li>)}
              </ul>
            ) : <p className="text-sm text-slate-500">No hay pagos registrados en estos 90 días.</p>}
          </div>
        </div>
      )}
    </Panel>
  )
}
