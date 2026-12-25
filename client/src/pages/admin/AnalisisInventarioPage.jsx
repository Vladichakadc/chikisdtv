import { useState, useMemo, useEffect } from 'react'
import { Package, TrendingUp, CheckCircle, Wallet, Activity, Banknote, PiggyBank, Percent, Clock, X } from 'lucide-react'
import api from '../../config/api'
import { formatCurrency } from '../../utils/excelUtils'
import { todayStr } from '../../utils/dateUtils'
import { cn } from '../../utils/cn'
import { useEsMovil } from '../../hooks/useEsMovil'
import { KpiCard } from '../../components/ui/KpiCard'
import { MultiSelect } from '../../components/ui/MultiSelect'
import { DataTable } from '../../components/ui/DataTable'
import { fmtPesosCorto, fmtPct, nombreMes } from './pagos/lecturas'
import { resumenInventario } from './inventario/resumenInventario'
import {
  filtrarInventario, opcionesFiltros, porEstado, porReferencia, porProveedor, porMes, antiguedadBodega, composicionCosto, SIN_FECHA,
} from './inventario/analisisInventario'
import {
  Torta, ExistenciasPorReferencia, CapitalYGanancia, Ranking, ComprasYVentas, Antiguedad, Vacio,
} from './inventario/GraficasInventario'

const CSS = `
  @keyframes iv-fade-up { from { opacity:0; transform:translateY(18px) } to { opacity:1; transform:translateY(0) } }
  .iv-a1 { animation: iv-fade-up .45s cubic-bezier(.22,1,.36,1) both }
  @media (prefers-reduced-motion: reduce) { .iv-a1 { animation: none } }
`

const SIN_FILTROS = { estados: [], referencias: [], proveedores: [], meses: [] }
const MAX_REFERENCIAS = 10
const plural = (n, uno, varios) => `${n.toLocaleString('es-CO')} ${n === 1 ? uno : varios}`
const opciones = (lista, etiqueta = (v) => v) => lista.map(v => ({ value: v, label: etiqueta(v) }))

function Panel({ titulo, detalle, accion, className, children }) {
  return (
    <section className={cn('bg-ui-surface rounded-xl shadow-card border border-ui-border p-4 sm:p-5 min-w-0', className)}>
      <header className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <h2 className="text-lg font-semibold text-brand-accent leading-tight">{titulo}</h2>
          {detalle && <p className="text-[13px] text-slate-500 mt-0.5">{detalle}</p>}
        </div>
        {accion}
      </header>
      {children}
    </section>
  )
}

const COLUMNAS = [
  { key: 'referencia', label: 'Referencia', render: (r) => <span className="font-medium text-brand-accent whitespace-nowrap">{r.referencia}</span> },
  { key: 'unidades', label: 'Unidades' },
  { key: 'En Bodega', label: 'En bodega' },
  { key: 'Vendido', label: 'Vendidas' },
  { key: 'inversion', label: 'Inversión', render: (r) => formatCurrency(r.inversion) },
  { key: 'capital', label: 'Capital bodega', render: (r) => formatCurrency(r.capital) },
  { key: 'ganancia', label: 'Ganancia', render: (r) => formatCurrency(r.ganancia) },
  { key: 'margenPct', label: 'Utilidad', render: (r) => fmtPct(r.margenPct, 1) },
].map((c, i) => (i === 0 ? c : { ...c, className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap' }))

export default function AnalisisInventarioPage() {
  const [inventario, setInventario] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filtros, setFiltros] = useState(SIN_FILTROS)
  const [medida, setMedida] = useState('unidades')
  const movil = useEsMovil()

  useEffect(() => {
    api.get('/admin/inventario-equipos')
      .then(r => setInventario(r.data))
      .catch(err => setError(err.response?.data?.error || err.message))
      .finally(() => setLoading(false))
  }, [])

  const listas = useMemo(() => opcionesFiltros(inventario), [inventario])
  const filas = useMemo(() => filtrarInventario(inventario, filtros), [inventario, filtros])
  const d = useMemo(() => ({
    resumen: resumenInventario(filas),
    estados: porEstado(filas),
    referencias: porReferencia(filas),
    proveedores: porProveedor(filas),
    meses: porMes(filas),
    antiguedad: antiguedadBodega(filas, todayStr()),
    costo: composicionCosto(filas),
  }), [filas])

  const hayFiltros = Object.values(filtros).some(v => v.length > 0)
  const cambiar = (campo) => (valor) => setFiltros(f => ({ ...f, [campo]: valor }))

  if (error) return <p role="alert" className="p-8 text-center text-red-600">No se pudo cargar el inventario: {error}</p>

  const { resumen: r } = d
  const top = d.referencias.slice(0, MAX_REFERENCIAS)
  const notaTop = d.referencias.length > MAX_REFERENCIAS ? ` Las ${MAX_REFERENCIAS} con más inversión; todas están en la tabla.` : ''
  const conMargen = top.filter(x => x.margenPct != null).sort((a, b) => b.margenPct - a.margenPct)

  return (
    <div className="space-y-5 pb-12">
      <style>{CSS}</style>

      <div className="iv-a1 relative rounded-3xl overflow-hidden px-6 py-7 sm:px-7 sm:py-8" style={{ background: 'linear-gradient(135deg,#1e1b4b 0%,#0f172a 100%)' }}>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/25 mb-4">
          <Activity size={12} className="text-indigo-300" />
          <span className="text-indigo-300 text-xs font-semibold tracking-widest uppercase">Análisis Financiero</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white leading-tight" style={{ fontFamily: "'Plus Jakarta Sans',sans-serif", letterSpacing: '-0.02em' }}>Análisis de Inventario</h1>
        <p className="text-indigo-100/70 text-sm mt-2">Qué tienes, cuánto vale, cuánto lleva guardado y qué deja más ganancia</p>
      </div>

      <section aria-label="Filtros" className="bg-ui-surface rounded-xl shadow-card border border-ui-border p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <MultiSelect label="Estado" placeholder="Todos los estados" options={opciones(listas.estados)} selected={filtros.estados} onChange={cambiar('estados')} />
          <MultiSelect label="Referencia" placeholder="Todas las referencias" options={opciones(listas.referencias)} selected={filtros.referencias} onChange={cambiar('referencias')} />
          <MultiSelect label="Proveedor" placeholder="Todos los proveedores" options={opciones(listas.proveedores)} selected={filtros.proveedores} onChange={cambiar('proveedores')} />
          <MultiSelect label="Mes de compra" placeholder="Todos los meses" options={opciones(listas.meses, m => (m === SIN_FECHA ? m : nombreMes(m)))} selected={filtros.meses} onChange={cambiar('meses')} />
        </div>
        {!loading && (
          <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 text-sm text-slate-600">
            <span>{hayFiltros
              ? <>Analizando <strong>{filas.length}</strong> de <strong>{inventario.length}</strong> registros. Tarjetas, gráficas y tabla usan este filtro.</>
              : <>Analizando los <strong>{inventario.length}</strong> registros del inventario.</>}</span>
            {hayFiltros && <button type="button" onClick={() => setFiltros(SIN_FILTROS)} className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"><X size={14} /> Limpiar filtros</button>}
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard icon={Package} label="Unidades" value={r.unidades} loading={loading} tone="indigo" sub={plural(r.referencias, 'referencia', 'referencias')} />
        <KpiCard icon={CheckCircle} label="En bodega" value={r.enBodega} loading={loading} tone="emerald" sub={`${r.vendidos} vendidas${r.otros > 0 ? ` · ${r.otros} en otro estado` : ''}`} />
        <KpiCard icon={Wallet} label="Inversión total" value={formatCurrency(r.inversion)} loading={loading} tone="amber" sub="Costo total COP" />
        <KpiCard icon={Banknote} label="Capital en bodega" value={formatCurrency(r.capitalBodega)} loading={loading} tone="orange" sub={r.inversion > 0 ? `${fmtPct((r.capitalBodega / r.inversion) * 100)} de la inversión` : 'Sin inversión registrada'} />
        <KpiCard icon={TrendingUp} label="Ganancia potencial" value={formatCurrency(r.gananciaPotencial)} loading={loading} tone="pink" sub="Si se vende lo de bodega a precio sugerido" />
        <KpiCard icon={Clock} label="Tiempo en bodega" value={d.antiguedad.diasPromedio != null ? plural(d.antiguedad.diasPromedio, 'día', 'días') : '—'} loading={loading} tone="sky" sub="Promedio desde la compra, sin vender" />
        <KpiCard icon={PiggyBank} label="Ganancia realizada" value={formatCurrency(r.gananciaRealizada)} loading={loading} tone={r.gananciaRealizada >= 0 ? 'teal' : 'red'} sub={r.unidadesConVenta > 0 ? `${plural(r.unidadesConVenta, 'venta', 'ventas')} a precio real` : 'Aún sin ventas asociadas'} />
        <KpiCard icon={Percent} label="Margen realizado" value={fmtPct(r.margenRealizado, 1)} loading={loading} tone="emerald" sub={r.margenRealizado != null ? `Sobre ${formatCurrency(r.ingresosRealizados)} vendidos` : 'Se calcula con ventas asociadas'} />
      </div>

      {!loading && filas.length === 0 && (
        <Panel titulo="Sin equipos para analizar">
          <Vacio>{hayFiltros ? 'Ningún equipo coincide con los filtros. Quita alguno para ver resultados.' : 'Agrega equipos en Inventario Equipos para ver el análisis.'}</Vacio>
        </Panel>
      )}

      {!loading && filas.length > 0 && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel titulo="¿En qué estado está el inventario?" detalle={medida === 'unidades' ? 'Unidades por estado' : 'Inversión COP por estado'}
              accion={
                <div role="group" aria-label="Medida" className="flex rounded-lg bg-slate-100 p-1 text-xs font-semibold">
                  {[['unidades', 'Unidades'], ['inversion', 'Inversión']].map(([k, t]) => (
                    <button key={k} type="button" aria-pressed={medida === k} onClick={() => setMedida(k)}
                      className={cn('px-3 py-1.5 rounded-md', medida === k ? 'bg-white text-brand-accent shadow-sm' : 'text-slate-500 hover:text-slate-700')}>{t}</button>
                  ))}
                </div>
              }>
              <Torta movil={movil} datos={d.estados.map(e => ({ ...e, valor: e[medida] }))}
                formato={medida === 'unidades' ? (v) => plural(v, 'unidad', 'unidades') : formatCurrency}
                centro={medida === 'unidades' ? { valor: r.unidades.toLocaleString('es-CO'), texto: 'unidades' } : { valor: fmtPesosCorto(r.inversion), texto: 'invertidos' }} />
            </Panel>
            <Panel titulo="¿De qué se compone el costo?" detalle={d.costo.equipos > 0 ? `${plural(d.costo.equipos, 'unidad importada', 'unidades importadas')} con costo en USD y TRM, en pesos` : 'Equipos importados'}>
              {d.costo.partes.length > 0
                ? <Torta movil={movil} datos={d.costo.partes} formato={formatCurrency} centro={{ valor: fmtPesosCorto(d.costo.partes.reduce((s, p) => s + p.valor, 0)), texto: 'costo total' }} />
                : <Vacio>Ningún equipo filtrado tiene costo en USD y TRM registrados.</Vacio>}
            </Panel>
            <Panel titulo="Existencias por referencia" detalle={`Unidades por estado; el total va entre paréntesis.${notaTop}`}>
              <ExistenciasPorReferencia datos={top} movil={movil} />
            </Panel>
            <Panel titulo="Capital y ganancia por referencia" detalle={`Solo equipos en bodega, en pesos.${notaTop}`}>
              <CapitalYGanancia datos={top} movil={movil} />
            </Panel>
            <Panel titulo="¿Qué referencia deja más utilidad?" detalle={`Ganancia sobre el costo, a precio sugerido.${notaTop}`}>
              <Ranking datos={conMargen} campo="referencia" valor="margenPct" formato={(v) => fmtPct(v, 1)} eje={(v) => fmtPct(v)} color="#16a34a" movil={movil}
                detalle={(x) => [`Utilidad: ${fmtPct(x.margenPct, 1)}`, plural(x.unidades, 'unidad', 'unidades')]} vacio="Ningún equipo filtrado tiene costo y precio sugerido." />
            </Panel>
            <Panel titulo="Inversión por proveedor" detalle="Costo total en pesos">
              <Ranking datos={d.proveedores.slice(0, MAX_REFERENCIAS)} campo="proveedor" valor="inversion" formato={fmtPesosCorto} color="#c2500a" movil={movil}
                detalle={(x) => [formatCurrency(x.inversion), plural(x.unidades, 'unidad', 'unidades')]} vacio="Sin proveedores." />
            </Panel>
            <Panel titulo="Compras y ventas por mes" detalle="Unidades. Ventas asociadas por la serie del equipo; máximo los últimos 12 meses">
              <ComprasYVentas datos={d.meses} />
            </Panel>
            <Panel titulo="¿Cuánto lleva guardado?" detalle="Capital en bodega según los días desde la compra">
              {d.antiguedad.hay ? <Antiguedad tramos={d.antiguedad.tramos} /> : <Vacio>No hay equipos en bodega con los filtros actuales.</Vacio>}
            </Panel>
          </div>

          <Panel titulo="Detalle por referencia" detalle="Todas las referencias del filtro. Capital y ganancia son de lo que sigue en bodega.">
            <DataTable columns={COLUMNAS} data={d.referencias.map(x => ({ ...x, id: x.referencia }))} defaultSortKey="inversion" defaultSortDir="desc" />
          </Panel>
        </>
      )}
    </div>
  )
}
