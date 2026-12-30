import { useCallback, useEffect, useState } from 'react'
import { ChevronDown, Info, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { BotonExcel } from '../../components/ui/BotonExcel'
import api from '../../config/api'
import { useUi } from '../../context/UiContext'
import { cn } from '../../utils/cn'
import { useEsMovil } from '../../hooks/useEsMovil'
import { DASH_TIPOS } from './dashboard/AlAire'
import { Button } from '../../components/ui/Button'
import { DataTable } from '../../components/ui/DataTable'
import { Panel } from '../../components/ui/Panel'
import { fmtPesos, fmtPct, nombreMes } from './pagos/lecturas'
import { estaVigente, nombreFrecuencia, titular } from './gastos/lecturas'
import { GastoModal, Ventana } from './gastos/GastoModal'
import { MetaMes } from './gastos/MetaMes'
import { Caja90 } from './gastos/Caja90'
import { RealPorMes } from './gastos/GraficasGastos'

// Gastos y Metas: "¿cuánto me queda de verdad, cómo voy y alcanza el dinero?".
// Datos y reglas: GET /admin/plan-financiero (server/services/planFinanciero.js).

const derecha = { className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap' }
const COLUMNAS_MES = [
  { key: 'mes', label: 'Mes', render: (r) => <span className="font-medium text-slate-800 whitespace-nowrap capitalize">{nombreMes(r.mes)}{r.parcial ? ' *' : ''}</span> },
  ...[['ingresos', 'Ingresos'], ['costos', 'Recargas y equipos'], ['gastos', 'Gastos']].map(([key, label]) => ({ key, label, suma: true, barra: key === 'ingresos', ...derecha, render: (r) => fmtPesos(r[key]) })),
  { key: 'real', label: 'Te queda', suma: true, barra: true, ...derecha, render: (r) => <strong className={cn(r.real < 0 && 'text-red-700')}>{fmtPesos(r.real)}</strong> },
]

function ListaGastos({ data, onEditar, onBorrar, onNuevo }) {
  const [anteriores, setAnteriores] = useState(false)
  const vigentes = data.gastos.filter(g => estaVigente(g, data.mes))
  const viejos = data.gastos.filter(g => !estaVigente(g, data.mes))
  const fila = (g) => (
    <li key={g.id} className="flex items-center gap-2 py-2.5">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-800 break-words">{g.nombre}</p>
        <p className="text-xs text-slate-500">
          {g.categoria} · {g.cadaMeses ? `${nombreFrecuencia(g.cadaMeses).toLowerCase()}, el ${g.dia}` : `una vez, en ${nombreMes(g.desde)}`}
          {g.cadaMeses > 0 && g.desde > data.mes ? ` · desde ${nombreMes(g.desde)}` : ''}{g.hasta ? ` · hasta ${nombreMes(g.hasta)}` : ''}
        </p>
      </div>
      <span className="text-sm font-semibold tabular-nums text-slate-900">{fmtPesos(g.monto)}</span>
      <button type="button" onClick={() => onEditar(g)} aria-label={`Editar ${g.nombre}`} className="p-2.5 rounded-lg text-slate-500 hover:bg-slate-100"><Pencil size={15} /></button>
      <button type="button" onClick={() => onBorrar(g)} aria-label={`Eliminar ${g.nombre}`} className="p-2.5 -ml-1 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
    </li>
  )
  return (
    <Panel titulo="Gastos" detalle={data.gastoMensual ? `En promedio ${fmtPesos(data.gastoMensual)} al mes` : 'Lo que pagas además de las recargas y los equipos'}
      accion={<div className="flex flex-wrap gap-2">
        <BotonExcel modulo="gastos" nombre="Gastos" hojas={[data.gastos, data.meses]} className="px-3 py-2 md:py-1.5 rounded-lg text-sm font-medium text-brand-accent bg-white hover:bg-gray-50 border border-ui-border" />
        <Button size="sm" onClick={onNuevo}><Plus size={15} /> Agregar</Button>
      </div>}>
      {vigentes.length ? <ul className="divide-y divide-slate-100">{vigentes.map(fila)}</ul>
        : <p className="py-6 text-sm text-slate-600">Agrega lo que pagas cada mes: internet, publicidad, sueldos, contador. Las recargas y los equipos ya se descuentan solos.</p>}
      {data.equilibrio && (
        <p className="mt-3 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
          Para cubrirlos necesitas vender <strong>{fmtPesos(data.equilibrio)}</strong> al mes: de cada venta te queda el {fmtPct(data.margen, 1)} después de recargas y equipos (últimos 6 meses).
        </p>
      )}
      {viejos.length > 0 && (<>
        <button type="button" onClick={() => setAnteriores(x => !x)} aria-expanded={anteriores} className="mt-3 text-sm font-semibold text-emerald-700 hover:underline">{anteriores ? 'Ocultar anteriores' : `Ver anteriores (${viejos.length})`}</button>
        {anteriores && <ul className="divide-y divide-slate-100 opacity-80">{viejos.map(fila)}</ul>}
      </>)}
    </Panel>
  )
}

function BorrarGasto({ gasto, mes, onClose, onBorrado }) {
  const { showToast } = useUi()
  const [borrando, setBorrando] = useState(false)
  const borrar = async () => {
    setBorrando(true)
    try { await api.delete(`/admin/gastos-fijos/${gasto.id}`); showToast('Gasto eliminado.', 'success'); onBorrado(); onClose() } catch (e) { showToast(e.response?.data?.error || 'No se pudo eliminar.', 'error'); setBorrando(false) }
  }
  return (
    <Ventana titulo={`¿Eliminar "${gasto.nombre}"?`} onClose={onClose}>
      <p className="text-sm text-slate-600">
        {gasto.desde < mes ? 'También se borra de los meses pasados y cambia lo que te quedó en ellos. Si solo dejaste de pagarlo, edítalo y pon el último mes.' : 'Deja de contarse en todos los meses.'}
      </p>
      <div className="grid grid-cols-2 gap-2 mt-4">
        <Button variant="secondary" onClick={onClose}>Cancelar</Button>
        <Button variant="danger" onClick={borrar} disabled={borrando}>Eliminar</Button>
      </div>
    </Ventana>
  )
}

function Metodologia() {
  const [abierta, setAbierta] = useState(false)
  return (
    <section className="bg-white rounded-2xl ring-1 ring-slate-200/80 mt-5">
      <button type="button" onClick={() => setAbierta(a => !a)} aria-expanded={abierta} className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-semibold text-slate-700">
        <span className="inline-flex items-center gap-2"><Info size={15} /> Cómo se calcula</span>
        <ChevronDown size={16} className={cn('transition-transform', abierta && 'rotate-180')} />
      </button>
      {abierta && (
        <ul className="px-5 pb-5 space-y-1.5 text-sm text-slate-600 list-disc pl-9">
          <li><strong>Te queda:</strong> la ganancia de Análisis Financiero (ingresos menos recargas, 4x1000 y costo de equipos) menos los gastos registrados aquí.</li>
          <li><strong>Gastos del mes:</strong> los que se pagan en ese mes, completos. Un pago anual pesa todo en su mes, igual que los ingresos.</li>
          <li><strong>Gasto promedio al mes:</strong> un pago anual cuenta como la doceava parte. Los de una sola vez no entran.</li>
          <li><strong>Dinero que debería entrar:</strong> el último pago de cada pantalla que vence, multiplicado por la parte de clientes que renovó en el último año (pagaron hasta 45 días después de vencer). Las cortesías no cuentan.</li>
          <li><strong>Recargas:</strong> cada cuenta padre que vence usa 6 créditos. Cuando no alcanzan se suma un pack de 100 al dólar de la última recarga, sin 4x1000.</li>
        </ul>
      )}
    </section>
  )
}

export default function GastosMetasPage() {
  const movil = useEsMovil()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [editar, setEditar] = useState(null) // null | 'nuevo' | gasto
  const [borrar, setBorrar] = useState(null)
  const cargar = useCallback(() => api.get('/admin/plan-financiero').then(r => { setData(r.data); setError(null) })
    .catch(e => setError(e.response?.data?.error || 'No se pudieron cargar los gastos y metas.')), [])
  useEffect(() => { cargar() }, [cargar])
  const cerrar = useCallback(() => { setEditar(null); setBorrar(null) }, [])

  if (error && !data) return <div className="p-6 text-sm text-red-600">{error}</div>
  if (!data) return <div className="p-16 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>
  const t = titular(data)

  return (
    <div className="dash-txt max-w-7xl mx-auto">
      <style>{DASH_TIPOS}</style>
      {editar && <GastoModal gasto={editar === 'nuevo' ? null : editar} categorias={data.categorias} mes={data.mes} onClose={cerrar} onGuardado={cargar} />}
      {borrar && <BorrarGasto gasto={borrar} mes={data.mes} onClose={cerrar} onBorrado={cargar} />}

      <section className="rounded-[28px] text-white mb-5 px-5 sm:px-8 py-6 sm:py-8" style={{ background: 'radial-gradient(120% 150% at 0% 0%, #065f46 0%, #053d31 50%, #032620 100%)' }}>
        <p className="dash-txt text-sm text-emerald-100/80">Gastos y metas · <span className="capitalize">{nombreMes(data.mes)}</span></p>
        <h1 className="dash-num text-[30px] sm:text-[46px] font-bold leading-[1.05] mt-1 max-w-4xl">{t.titulo}</h1>
        <p className="dash-txt text-[15px] mt-3 max-w-3xl leading-relaxed text-emerald-100/85">{t.detalle}</p>
      </section>
      {error && <p role="alert" className="mb-4 text-sm text-red-600">{error} Se muestran las cifras anteriores.</p>}

      <div className="grid gap-5 lg:grid-cols-2 items-start">
        <MetaMes data={data} onCambio={cargar} />
        <ListaGastos data={data} onEditar={setEditar} onBorrar={setBorrar} onNuevo={() => setEditar('nuevo')} />
        <Caja90 caja={data.caja} movil={movil} onCambio={cargar} />
        {data.meses.length > 0 && (
          <Panel titulo="¿Cuánto te quedó cada mes?" detalle="Después de recargas, equipos y gastos. Empieza en el primer mes con gastos registrados." className="lg:col-span-2">
            {data.meses.length > 1 && <RealPorMes meses={data.meses} movil={movil} />}
            <div className="mt-3"><DataTable columns={COLUMNAS_MES} data={data.meses.map(m => ({ ...m, id: m.mes }))} defaultSortKey="mes" defaultSortDir="desc" tono={m => (m.real < 0 ? 'mal' : undefined)} leyenda={[['mal', 'Mes en rojo']]} /></div>
            <p className="text-[11px] text-slate-500 mt-1">* Mes en curso: ingresos hasta hoy y gastos del mes completo.</p>
          </Panel>
        )}
      </div>
      <Metodologia />
    </div>
  )
}
