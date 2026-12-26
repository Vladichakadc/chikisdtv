import { useEffect, useMemo, useState } from 'react'
import { Loader2, ChevronDown, Info, Lightbulb, Monitor, Wallet, Banknote, KeyRound, Layers, Landmark, Trophy, PiggyBank } from 'lucide-react'
import api from '../../config/api'
import { cn } from '../../utils/cn'
import { todayStr } from '../../utils/dateUtils'
import { useApiResource } from '../../hooks/useApiResource'
import { useEsMovil } from '../../hooks/useEsMovil'
import { DASH_TIPOS } from './dashboard/AlAire'
import { KpiCard } from '../../components/ui/KpiCard'
import { KpiExplainModal } from '../../components/ui/KpiExplainModal'
import { MultiSelect } from '../../components/ui/MultiSelect'
import { Panel, SelectorMedida } from '../../components/ui/Panel'
import { DataTable } from '../../components/ui/DataTable'
import { Columnas, Ranking, Torta } from './inventario/GraficasInventario'
import { fmtPesos, fmtPesosCorto, fmtPct } from './pagos/lecturas'
import {
  NOMBRES_MES, analizar, coloresDeMedios, escenariosDolar, margenPorPlan, mesesDeMeta, normalizar, recomendaciones, tarjetas, textoPeriodo, titular,
} from './costoPantalla/lecturas'
import { COLOR, IngresoVsCosto, LineaDolar, MesAMes, MetaDelAnio } from './costoPantalla/GraficasCosto'
import { GuardarFiltros } from '../../components/ui/GuardarFiltros'
import { filtrosIniciales } from '../../utils/filtrosGuardados'

// Análisis Costo Pantalla: "¿cuánto cuesta cada pantalla y vamos bajando ese costo?".
// Los filtros se aplican en el navegador sobre las recargas; margen por plan y
// escenarios del dólar vienen de /admin/plans/performance y hablan de hoy.

const VACIOS = { anios: [], meses: [], medios: [], acciones: [] }
const ICONOS = {
  pantalla: [Monitor, 'orange'], gasto: [Wallet, 'purple'], dolar: [Banknote, 'sky'], cuenta: [KeyRound, 'indigo'],
  cuentas: [Layers, 'violet'], impuesto: [Landmark, 'pink'], mejorMes: [Trophy, 'amber'], ahorro: [PiggyBank, 'emerald'],
}
const opcion = (v) => ({ value: v, label: v })

const COLUMNAS = [
  { key: 'fecha', label: 'Fecha', sortValue: (r) => r.fecha || r.mes, render: (r) => <span className="whitespace-nowrap">{r.fecha || `${NOMBRES_MES[r.m - 1]} ${r.anio}`}</span> },
  { key: 'accion', label: 'Acción' }, { key: 'medio', label: 'Medio de pago' },
  ...[['cuentas', 'Cuentas'], ['creditos', 'Créditos'], ['usd', 'Dólares'], ['trm', 'TRM', fmtPesos], ['gasto', 'Gasto', fmtPesos], ['porCuenta', 'Por cuenta', fmtPesos], ['porPantalla', 'Por pantalla', fmtPesos]]
    .map(([key, label, f]) => ({ key, label, className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap', render: (r) => (r[key] ? (f ? f(r[key]) : r[key].toLocaleString('es-CO')) : '—') })),
]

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
          <li><strong>Costo por pantalla:</strong> promedio de las recargas; pesa más la que cubre más cuentas, igual que en Planes.</li>
          <li><strong>Meta del año:</strong> compara meses cerrados con los mismos del año anterior. El mes en curso no cuenta.</li>
          <li><strong>Dólar y proveedor:</strong> el efecto del dólar es lo que habría cambiado el costo si el precio en dólares siguiera igual; el resto se atribuye al proveedor.</li>
          <li><strong>Margen por plan:</strong> estimado. Cada venta se costea por sus meses y pantallas con el costo del año en que se vendió.</li>
          <li><strong>Escenarios del dólar:</strong> costo por pantalla vigente × pantallas vigentes hoy, moviendo solo la TRM.</li>
        </ul>
      )}
    </section>
  )
}

export default function AnalisisCostoPantallaPage() {
  const movil = useEsMovil()
  const { data: recargas, loading, error } = useApiResource('/admin/payments/costo-pantalla')
  const [perf, setPerf] = useState(null)
  const [errorPerf, setErrorPerf] = useState(false)
  const [filtros, setFiltros] = useState(() => filtrosIniciales('analisis-costo-pantalla', VACIOS))
  const [medida, setMedida] = useState('porPantalla')
  const [explicar, setExplicar] = useState(null)
  useEffect(() => { api.get('/admin/plans/performance').then(r => setPerf(r.data)).catch(() => setErrorPerf(true)) }, [])

  const filas = useMemo(() => normalizar(recargas), [recargas])
  const opciones = useMemo(() => {
    const unicos = (k) => [...new Set(filas.map(f => f[k]))].sort((a, b) => a.localeCompare(b, 'es'))
    return { anios: unicos('anio').reverse(), medios: unicos('medio'), acciones: unicos('accion') }
  }, [filas])
  const colores = useMemo(() => coloresDeMedios(filas), [filas])
  const d = useMemo(() => analizar(filas, filtros, todayStr()), [filas, filtros])

  if (error) return <div className="p-6 text-sm text-red-600">No se pudieron cargar las recargas: {error}</div>
  if (loading) return <div className="p-16 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>

  const poner = (k) => (v) => setFiltros(f => ({ ...f, [k]: v }))
  const activos = Object.values(filtros).some(v => v.length)
  const periodo = textoPeriodo(filtros)
  const extra = [...filtros.medios, ...filtros.acciones].join(', ')
  const comparaPeriodo = filtros.anios.length === 1
  const { total: t, meta } = d
  const cards = tarjetas(d, { comparaPeriodo, pantallas: perf?.totales?.pantallasVigentes })
  const recos = recomendaciones(d, perf)
  const margenes = margenPorPlan(perf)
  const escenarios = escenariosDolar(perf)
  const cabeza = titular(d)
  const tortaMedios = d.porMedio.map(m => ({ nombre: m.clave, color: colores[m.clave], valor: m.gasto })).filter(m => m.valor > 0)

  return (
    <div className="dash-txt max-w-7xl mx-auto">
      <style>{DASH_TIPOS}</style>
      <KpiExplainModal info={explicar} onClose={() => setExplicar(null)} />

      <section className="rounded-[28px] overflow-hidden text-white mb-5 px-5 sm:px-8 py-6 sm:py-8" style={{ background: 'radial-gradient(120% 150% at 0% 0%, #9a3412 0%, #6b220b 50%, #431407 100%)' }}>
        <p className="text-sm text-orange-100/85">Análisis costo pantalla · {periodo}{extra && ` · ${extra}`}</p>
        <h1 className="dash-num text-[30px] sm:text-[46px] font-bold leading-[1.05] mt-1 max-w-4xl">{cabeza.titulo}</h1>
        {cabeza.detalle && <p className="text-[15px] mt-3 max-w-3xl leading-relaxed text-orange-100/90">{cabeza.detalle}</p>}
      </section>

      <section aria-label="Filtros" className="bg-white rounded-2xl ring-1 ring-slate-200/80 p-4 mb-4">
        <div className={cn('grid grid-cols-1 sm:grid-cols-2 gap-3', opciones.acciones.length > 1 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
          <MultiSelect label="Año" selected={filtros.anios} onChange={poner('anios')} options={opciones.anios.map(opcion)} />
          <MultiSelect label="Mes" selected={filtros.meses} onChange={poner('meses')} options={NOMBRES_MES.map((m, i) => ({ value: String(i + 1), label: m }))} />
          <MultiSelect label="Medio de pago" selected={filtros.medios} onChange={poner('medios')} options={opciones.medios.map(opcion)} />
          {opciones.acciones.length > 1 && <MultiSelect label="Acción" placeholder="Todas" selected={filtros.acciones} onChange={poner('acciones')} options={opciones.acciones.map(opcion)} />}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <GuardarFiltros modulo="analisis-costo-pantalla" valores={filtros} vacios={VACIOS} />
          {activos && <button type="button" onClick={() => setFiltros(VACIOS)} className="text-sm font-semibold text-orange-700 hover:underline">Limpiar filtros</button>}
        </div>
      </section>

      <p role="status" className="mb-4 text-sm text-slate-600">
        Analizando <strong>{t.recargas} de {filas.length} recargas</strong> · {periodo}{extra && ` · ${extra}`}.
        {!comparaPeriodo ? ' Elige un solo año para ver cuánto cambió cada tarjeta.' : meta ? ` Los cambios comparan ${mesesDeMeta(meta, filtros.meses)} de ${meta.anio} con los mismos meses de ${meta.antes}.` : ' No hay datos del año anterior para comparar.'}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        {cards.map(k => {
          const [icon, tone] = ICONOS[k.clave]
          return (
            <KpiCard key={k.clave} icon={icon} tone={k.malo ? 'red' : tone} label={k.titulo} value={k.valor} sub={k.nota} trend={k.cambio} invertTrendColor={k.costo}
              onClick={() => setExplicar({ title: k.titulo, value: k.completo || k.valor, icon, queEs: k.queEs, comoSeCalcula: k.comoSeCalcula, origen: `Costo Pantalla · ${periodo}${extra && ` · ${extra}`}.` })} />
          )
        })}
      </div>

      {recos.length > 0 && (
        <section className="mb-5 rounded-2xl bg-slate-900 text-white p-4 sm:p-5">
          <h2 className="dash-num text-lg font-bold flex items-center gap-2"><Lightbulb size={18} className="text-amber-300" /> Qué hacer con estas cifras</h2>
          <ul className="mt-2 grid gap-2 md:grid-cols-2">
            {recos.map((r, i) => (
              <li key={i} className={cn('rounded-xl bg-white/5 ring-1 p-3 text-sm text-slate-200 leading-snug',
                r.tono === 'mal' ? 'ring-rose-400/40' : r.tono === 'bien' ? 'ring-emerald-400/40' : r.tono === 'alerta' ? 'ring-amber-400/40' : 'ring-white/10')}>
                {r.texto.split('**').map((x, j) => (j % 2 ? <strong key={j} className="text-white">{x}</strong> : x))}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!t.recargas ? (
        <Panel titulo="Sin recargas para analizar"><p className="py-8 text-center text-sm text-slate-600">No hay recargas con estos filtros.</p></Panel>
      ) : (
        <div className="grid grid-flow-row-dense gap-5 lg:grid-cols-2">
          {meta && (
            <Panel titulo={`Meta ${meta.anio}: bajar el costo por pantalla`} detalle={`${mesesDeMeta(meta, filtros.meses)} de cada año${extra && ` · ${extra}`}`} className="lg:col-span-2"
              accion={<span className={cn('rounded-full px-3 py-1 text-xs font-bold', meta.baja ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800')}>{meta.baja ? 'En camino' : 'En riesgo'}</span>}>
              <MetaDelAnio meta={meta} />
            </Panel>
          )}
          <Panel titulo={{ porPantalla: '¿Cuánto cuesta una pantalla cada mes?', gasto: '¿Cuánto se gasta cada mes?', cuentas: '¿Cuántas cuentas se recargan cada mes?' }[medida]} detalle={periodo} className="lg:col-span-2"
            accion={<SelectorMedida opciones={[['porPantalla', 'Por pantalla'], ['gasto', 'Gasto'], ['cuentas', 'Cuentas']]} valor={medida} onChange={setMedida} />}>
            <MesAMes serie={d.serie} medida={medida} movil={movil} />
          </Panel>
          {d.porAnio.length > 1 && (
            <Panel titulo="Costo por pantalla, año por año" detalle={`Promedio de los meses elegidos${d.porAnio.some(a => a.parcial) ? '. * Año en curso, incompleto' : ''}`}>
              <Columnas datos={d.porAnio} campo="anio" valor="porPantalla" formato={fmtPesos} eje={fmtPesosCorto} anchoEje={60} color={COLOR.costo} etiqueta={(a) => (d.porAnio.find(x => x.anio === a)?.parcial ? `${a}*` : a)}
                detalle={(a) => [a.anio, `Por pantalla: ${fmtPesos(a.porPantalla)}`, `TRM promedio: ${fmtPesos(a.trm)}`, `${a.recargas} recargas`]} vacio="Sin costo por pantalla registrado." />
            </Panel>
          )}
          {d.porAnio.length > 1 && (
            <Panel titulo="Gasto total, año por año" detalle="Recargas más 4x1000">
              <Columnas datos={d.porAnio} campo="anio" valor="gasto" formato={fmtPesosCorto} anchoEje={60} color={COLOR.cuentas} etiqueta={(a) => (d.porAnio.find(x => x.anio === a)?.parcial ? `${a}*` : a)}
                detalle={(a) => [a.anio, `Recargas: ${fmtPesos(a.directo)}`, `4x1000: ${fmtPesos(a.impuesto)}`, `Total: ${fmtPesos(a.gasto)}`]} vacio="Sin gasto registrado." />
            </Panel>
          )}
          <Panel titulo="¿A cuánto pagamos el dólar?" detalle="TRM promedio de las recargas de cada mes. El eje no arranca en cero para que se vea el cambio.">
            <LineaDolar serie={d.serie} movil={movil} />
          </Panel>
          <Panel titulo="¿Con qué se pagan las recargas?" detalle={`Gasto por medio de pago · ${periodo}`}>
            <Torta movil={movil} datos={tortaMedios} formato={fmtPesos} centro={{ valor: fmtPesosCorto(t.gasto), texto: 'gastados' }} />
          </Panel>
          <Panel titulo="¿Qué medio sale más barato?" detalle={`Costo promedio por cuenta · ${periodo}`}>
            <Ranking datos={d.porMedio.filter(m => m.porCuenta).sort((a, b) => a.porCuenta - b.porCuenta)} campo="clave" valor="porCuenta" formato={fmtPesos} eje={fmtPesosCorto} color={COLOR.costo} movil={movil} vacio="Sin costo por cuenta registrado."
              detalle={(m) => [`Por cuenta: ${fmtPesos(m.porCuenta)}`, `${m.recargas} recargas`, `TRM promedio: ${fmtPesos(m.trm)}`]} />
          </Panel>
          <Panel titulo="¿Conviene recargar más cuentas a la vez?" detalle={`Costo por cuenta según las cuentas de cada recarga · ${periodo}`}>
            <Columnas datos={d.porTamano} campo="nombre" valor="porCuenta" formato={fmtPesos} eje={fmtPesosCorto} anchoEje={60} color={COLOR.costo}
              detalle={(x) => [`${x.nombre} cuentas`, `Por cuenta: ${fmtPesos(x.porCuenta)}`, `${x.recargas} recargas`]} vacio="Sin costo por cuenta registrado." />
          </Panel>
          <Panel titulo="Detalle de recargas" detalle="Toca un encabezado para ordenar" className="lg:col-span-2">
            <DataTable columns={COLUMNAS} data={d.filas} defaultSortKey="fecha" defaultSortDir="desc" />
          </Panel>
        </div>
      )}

      {errorPerf && <p className="mt-6 text-sm text-red-600">No se pudo cargar el margen por plan. Recarga la página para intentarlo de nuevo.</p>}
      {perf && (
        <section className="mt-8" aria-labelledby="hoy">
          <h2 id="hoy" className="dash-num text-2xl font-bold text-slate-900">Qué deja cada plan y qué pasa si sube el dólar</h2>
          <p className="text-sm text-slate-600 mt-1 mb-4">Usa todas las ventas y las pantallas vigentes hoy: esta parte <strong>no cambia con los filtros de arriba</strong>.</p>
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel titulo="¿Qué plan deja mejor margen?" detalle="Porcentaje de cada venta que queda después del costo estimado">
              {margenes.some(m => m.margen < 0) && <p className="text-xs text-red-700 mb-1">Hay planes con margen negativo: cuestan más de lo que se cobra.</p>}
              <Ranking datos={margenes} campo="plan" valor="margen" formato={(v) => fmtPct(v, 1)} eje={(v) => `${v}%`} color={COLOR.bien} movil={movil} vacio="Sin planes con costo estimado."
                detalle={(p) => [`Margen: ${fmtPct(p.margen, 1)}`, `Ingresos: ${fmtPesos(p.ingresos)}`, `Costo estimado: ${fmtPesos(p.costo)}`]} />
            </Panel>
            <Panel titulo="Ingresos y costo por plan" detalle="Todas las ventas registradas">
              <IngresoVsCosto planes={margenes} />
            </Panel>
            {escenarios.length > 0 && (
              <Panel titulo="¿Y si se mueve el dólar?" detalle={`Costo mensual de las ${perf.totales.pantallasVigentes} pantallas vigentes. Hoy la TRM es ${fmtPesos(perf.costoPantalla.trmVigente)}`} className="lg:col-span-2">
                <Columnas datos={escenarios} campo="nombre" valor="total" formato={fmtPesosCorto} anchoEje={60} color={COLOR.dolar} etiqueta={(n) => (n === 'Hoy' || movil ? n : `Dólar ${n}`)}
                  detalle={(e) => [e.nombre === 'Hoy' ? 'Dólar de hoy' : `Dólar ${e.nombre}`, `TRM: ${fmtPesos(e.trm)}`, `Por pantalla: ${fmtPesos(e.costo)}`, `Total al mes: ${fmtPesos(e.total)}`]} vacio="" />
              </Panel>
            )}
          </div>
        </section>
      )}
      <Metodologia />
    </div>
  )
}
