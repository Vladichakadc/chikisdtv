import { useEffect, useMemo, useRef, useState } from 'react'
import { Loader2, ChevronDown, Info, Lightbulb, CalendarClock, DollarSign, Receipt, Repeat, MonitorUp, Users, Landmark, Crown } from 'lucide-react'
import api from '../../config/api'
import { cn } from '../../utils/cn'
import { useEsMovil } from '../../hooks/useEsMovil'
import { DASH_TIPOS } from './dashboard/AlAire'
import { KpiCard } from '../../components/ui/KpiCard'
import { KpiExplainModal } from '../../components/ui/KpiExplainModal'
import { SelectorMedida } from '../../components/ui/Panel'
import { DataTable } from '../../components/ui/DataTable'
import { Torta, Ranking, Columnas } from './inventario/GraficasInventario'
import { titular, tarjetas, recomendaciones, fmtPesos, fmtPesosCorto, fmtCompacto, fmtPct, nombreMes, NOMBRE_TIPO } from './pagos/lecturas'
import {
  EvolucionMensual, AnioContraAnio, MediosDePago, MixDePlanes, DiasDePago, MapaEstacionalidad, ConcentracionClientes,
} from './pagos/GraficasPagos'
import { FiltrosPagos, FILTROS_VACIOS, aParametros, textoPeriodo, alternar, filtrosActivos } from './pagos/FiltrosPagos'
import { filtrosIniciales } from '../../utils/filtrosGuardados'

// Análisis de Pagos: "¿cuánto entra, cuándo, por qué canal, de qué planes y de
// quién?". Datos y reglas: GET /admin/payments/analisis
// (server/services/analisisPagos.js). Todo por fecha del pago y en pesos.

function Panel({ titulo, pregunta, children, className, accion }) {
  return (
    <section className={cn('bg-white rounded-2xl ring-1 ring-slate-200/80 p-4 sm:p-5 min-w-0', className)}>
      <header className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <h2 className="dash-num text-lg font-bold text-slate-900 leading-tight">{titulo}</h2>
          {pregunta && <p className="dash-txt text-[13px] text-slate-500 mt-0.5">{pregunta}</p>}
        </div>
        {accion}
      </header>
      {children}
    </section>
  )
}

const ICONOS = {
  enCurso: [CalendarClock, 'sky'], recaudo: [DollarSign, 'emerald'], ticket: [Receipt, 'indigo'], renovacion: [Repeat, 'teal'],
  activaciones: [MonitorUp, 'orange'], clientes: [Users, 'purple'], medio: [Landmark, 'amber'], concentracion: [Crown, 'pink'],
}
const ALERTA = { color: '#fbbf24', bg: 'rgba(251,191,36,.12)' }

// Colores validados para daltonismo; fijos para que no cambien al filtrar
const COLORES_TORTA = { renovacion: '#0b7a55', activacion: '#c2500a', otros: '#94a3b8' }
const pagosTxt = (n) => `${n.toLocaleString('es-CO')} ${n === 1 ? 'pago' : 'pagos'}`

const COLUMNAS = [
  { key: 'mes', label: 'Mes', render: (r) => <span className="font-medium text-slate-800 whitespace-nowrap capitalize">{nombreMes(r.mes)}{r.parcial ? ' *' : ''}</span> },
  { key: 'ingresos', label: 'Recaudo', render: (r) => fmtPesos(r.ingresos) },
  { key: 'ventas', label: 'Pagos' },
  { key: 'ticket', label: 'Ticket', render: (r) => fmtPesos(r.ticket) },
  { key: 'renovacion', label: 'Renovaciones', render: (r) => fmtPesos(r.renovacion) },
  { key: 'activacion', label: 'Activaciones', render: (r) => fmtPesos(r.activacion) },
].map((c, i) => (i === 0 ? c : { ...c, className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap' }))

function Titular({ data, filtrado }) {
  const t = titular(data)
  const u = data.resumen.ultimoMes
  return (
    <section className="rounded-[28px] overflow-hidden text-white mb-5"
      style={{ background: 'radial-gradient(120% 150% at 0% 0%, #065f46 0%, #053d31 50%, #032620 100%)' }}>
      <div className="px-5 sm:px-8 pt-6 sm:pt-8 pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="dash-txt text-sm text-emerald-100/70">Análisis de pagos · último mes cerrado{filtrado ? ' · con los filtros de medio, tipo, plan o cliente' : ''}</p>
        </div>
        <h1 className="dash-num text-[30px] sm:text-[46px] font-bold leading-[1.05] mt-1 max-w-4xl">{t.titulo}</h1>
        {t.detalle && <p className="dash-txt text-[15px] mt-3 max-w-3xl leading-relaxed text-emerald-100/85">{t.detalle}</p>}
        {/* Composición del mes: renovaciones vs activaciones */}
        {u.ingresos > 0 && (() => {
          const mes = data.serie.find(s => s.mes === u.mes)
          if (!mes) return null
          const partes = [['renovacion', 'Renovaciones', '#34d399'], ['activacion', 'Activaciones', '#fb923c'], ['otros', 'Otros', '#94a3b8']].filter(([k]) => mes[k] > 0)
          return (
            <div className="mt-6">
              <div className="flex h-4 rounded-full overflow-hidden ring-1 ring-white/10" role="img" aria-label="Composición del recaudo del mes">
                {partes.map(([k, n, c]) => <span key={k} title={`${n}: ${fmtPesosCorto(mes[k])}`} style={{ width: `${(mes[k] / mes.ingresos) * 100}%`, background: c }} />)}
              </div>
              <ul className="dash-txt flex flex-wrap gap-x-4 gap-y-1 mt-2.5 text-xs text-emerald-100/80">
                {partes.map(([k, n, c]) => (
                  <li key={k} className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: c }} />{n} · {fmtPesosCorto(mes[k])} ({Math.round((mes[k] / mes.ingresos) * 100)}%)</li>
                ))}
              </ul>
            </div>
          )
        })()}
      </div>
    </section>
  )
}

function Metodologia() {
  const [abierta, setAbierta] = useState(false)
  return (
    <section className="bg-white rounded-2xl ring-1 ring-slate-200/80 mt-5">
      <button onClick={() => setAbierta(a => !a)} aria-expanded={abierta}
        className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-semibold text-slate-700">
        <span className="inline-flex items-center gap-2"><Info size={15} /> Cómo se calcula</span>
        <ChevronDown size={16} className={cn('transition-transform', abierta && 'rotate-180')} />
      </button>
      {abierta && (
        <ul className="dash-txt px-5 pb-5 space-y-1.5 text-sm text-slate-600 list-disc pl-9">
          <li><strong>Fecha:</strong> todo se cuenta por la fecha del pago (cuando la plata entra), no por el mes facturado.</li>
          <li><strong>Ingresos:</strong> suma todo lo registrado en Pagos, sin importar el tipo. Las cortesías en $0 no se cuentan como pago, para no bajar el ticket promedio.</li>
          <li><strong>Meses cerrados:</strong> las comparaciones usan meses completos. El mes en curso va aparte, con una proyección por ritmo diario.</li>
          <li><strong>Pagos en dólares:</strong> USD, PayPal y Western Union ya están en pesos (TRM del día del pago).</li>
          <li><strong>Clientes:</strong> se identifican por Customer ID; los pagos sin ID se cuentan en el recaudo, pero no en clientes ni concentración.</li>
        </ul>
      )}
    </section>
  )
}

export default function AnalisisPagosPage() {
  const movil = useEsMovil()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [filtros, setFiltros] = useState(() => filtrosIniciales('analisis-pagos', FILTROS_VACIOS))
  const [cargando, setCargando] = useState(false)
  const pedido = useRef(0)
  const [explicar, setExplicar] = useState(null)
  const [medida, setMedida] = useState('ingresos')

  useEffect(() => {
    // ?hoy=AAAA-MM-DD en la URL muestra el análisis a esa fecha de corte
    const hoy = new URLSearchParams(window.location.search).get('hoy')
    const n = ++pedido.current
    setCargando(true)
    const t = setTimeout(() => {
      api.get('/admin/payments/analisis', { params: { ...(hoy ? { hoy } : {}), ...aParametros(filtros) } })
        .then(r => { if (n === pedido.current) { setData(r.data); setError(null) } })
        .catch(e => { if (n === pedido.current) setError(e.response?.data?.error || 'No se pudo cargar el análisis de pagos.') })
        .finally(() => { if (n === pedido.current) setCargando(false) })
    }, 150)
    return () => clearTimeout(t)
  }, [filtros])

  const cards = useMemo(() => (data ? tarjetas(data) : []), [data])
  const recos = useMemo(() => (data ? recomendaciones(data) : []), [data])

  if (error && !data) return <div className="p-6 text-sm text-red-600">{error}</div>
  if (!data) return <div className="p-16 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>

  const d = data.distribucion.seleccion
  const sel = data.seleccion
  const etiqueta = textoPeriodo(filtros, `últimos 12 meses (${nombreMes(data.resumen.doceMeses.desde, { corto: true })} – ${nombreMes(data.resumen.doceMeses.hasta, { corto: true })})`)
  const variables = filtros.medios.length || filtros.tipos.length || filtros.planes.length || filtros.clientes.length
  // Con 12 meses la serie trae 24 para comparar: aquí solo los del período
  const { desde, hasta } = data.resumen.doceMeses
  const mesesSel = filtros.periodo === '12m' ? data.serie.filter(s => s.mes >= desde && s.mes <= hasta) : data.serie
  const nMeses = movil ? 6 : 12
  const mesesVista = mesesSel.slice(-nMeses)
  const notaMeses = mesesSel.length > nMeses ? ` Los últimos ${nMeses} meses de la selección.` : ''
  const etiquetaMes = (m, i) => `${nombreMes(m, { corto: true, conAnio: false })}${i === 0 || m.endsWith('-01') ? ` ${m.slice(2, 4)}` : ''}`
  const enPesos = medida === 'ingresos'
  const tortaTipo = Object.keys(COLORES_TORTA).map(t => ({ nombre: NOMBRE_TIPO[t], color: COLORES_TORTA[t], valor: sel.porTipo[t][medida] })).filter(t => t.valor > 0)
  const tortaMoneda = [{ nombre: 'Pesos', color: '#2a6fd6', valor: sel.ingresos - d.usd.ingresos }, { nombre: 'Dólares', color: '#c2500a', valor: d.usd.ingresos }].filter(t => t.valor > 0)
  // Filtrar tocando las gráficas
  const porMedio = (m) => setFiltros(f => ({ ...f, medios: alternar(f.medios, m) }))
  const porPlan = (p) => setFiltros(f => ({ ...f, planes: alternar(f.planes, p) }))
  const porTipo = (t) => setFiltros(f => ({ ...f, tipos: alternar(f.tipos, t) }))
  const porMes = (ym) => setFiltros(f => ({ ...f, periodo: 'personalizado', anios: [ym.slice(0, 4)], meses: [Number(ym.slice(5, 7))] }))

  return (
    <div className="dash-txt max-w-7xl mx-auto">
      <style>{DASH_TIPOS}</style>
      <Titular data={data} filtrado={!!variables} />

      <FiltrosPagos filtros={filtros} opciones={data.opciones} onCambio={setFiltros} cargando={cargando} />

      <p role="status" className="mb-4 text-sm text-slate-600">
        Analizando <strong>{pagosTxt(sel.ventas)}</strong> · {etiqueta}{variables ? ' · con filtros' : ''}.
        {sel.anterior && ` Las flechas comparan con ${sel.anterior.texto}.`}
        {error && <span className="block text-red-600">{error} Se muestran las cifras anteriores.</span>}
      </p>

      <div className={cn('grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5 transition-opacity', cargando && 'opacity-60')}>
        {cards.map(t => {
          const [icon, tone] = ICONOS[t.clave]
          return (
            <KpiCard key={t.clave} icon={icon} tone={tone} label={t.titulo} value={t.valor} sub={t.nota} trend={t.cambio ?? undefined}
              badge={t.alerta ? { text: t.alerta, ...ALERTA } : undefined}
              onClick={() => setExplicar({ title: t.titulo, value: t.completo || t.valor, icon, queEs: t.queEs, comoSeCalcula: t.comoSeCalcula, origen: `Pagos (ventas registradas), por fecha del pago${t.clave === 'enCurso' ? '' : ` · ${etiqueta}`}.` })} />
          )
        })}
      </div>
      <KpiExplainModal info={explicar} onClose={() => setExplicar(null)} />

      {recos.length > 0 && (
        <section className="mb-5 rounded-2xl bg-slate-900 text-white p-4 sm:p-5">
          <h2 className="dash-num text-lg font-bold flex items-center gap-2"><Lightbulb size={18} className="text-amber-300" /> Qué hacer con lo que muestran los pagos</h2>
          <p className="text-xs text-slate-400 mt-0.5">Según el mes en curso y los últimos 12 meses cerrados</p>
          <ul className="mt-2 grid gap-2 md:grid-cols-2">
            {recos.map((r, i) => (
              <li key={i} className={cn('rounded-xl bg-white/5 ring-1 p-3 text-sm text-slate-200 leading-snug',
                r.tono === 'mal' ? 'ring-rose-400/40' : r.tono === 'bien' ? 'ring-emerald-400/40' : r.tono === 'alerta' ? 'ring-amber-400/40' : 'ring-white/10')}>
                {r.texto.split('**').map((c, j) => (j % 2 ? <strong key={j} className="text-white">{c}</strong> : c))}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!sel.ventas ? (
        <Panel titulo="Sin pagos para analizar">
          <p className="py-8 text-center text-sm text-slate-600">No hay pagos con estos filtros. {filtrosActivos(filtros) && <button type="button" className="font-semibold text-emerald-700 underline" onClick={() => setFiltros(FILTROS_VACIOS)}>Limpiar filtros</button>}</p>
        </Panel>
      ) : (
      <div className={cn('grid gap-5 lg:grid-cols-2 transition-opacity', cargando && 'opacity-60')}>
        <Panel titulo="¿Cuánto entra cada mes?" pregunta={`Recaudo por mes y tipo de pago · ${filtros.periodo === '12m' ? `últimos ${movil ? 12 : 24} meses` : etiqueta}. Toca un mes para filtrarlo.`} className="lg:col-span-2">
          <EvolucionMensual serie={data.serie} movil={movil && filtros.periodo === '12m'} compacto={movil} onMes={porMes} tiposActivos={filtros.tipos} onTipo={porTipo} />
        </Panel>
        <Panel titulo="¿Renovaciones o clientes nuevos?" pregunta={`${enPesos ? 'Recaudo' : 'Cantidad de pagos'} por tipo de pago · ${etiqueta}`}
          accion={<SelectorMedida opciones={[['ingresos', 'Recaudo'], ['ventas', 'Pagos']]} valor={medida} onChange={setMedida} />}>
          <Torta movil={movil} datos={tortaTipo} formato={enPesos ? fmtPesos : pagosTxt}
            centro={enPesos ? { valor: fmtPesosCorto(sel.ingresos), texto: 'recaudo' } : { valor: sel.ventas.toLocaleString('es-CO'), texto: 'pagos' }} />
        </Panel>
        <Panel titulo="¿En qué moneda te pagan?" pregunta={`Recaudo en pesos COP · dólares: USD, PayPal y Western Union · ${etiqueta}`}>
          <Torta movil={movil} datos={tortaMoneda} formato={fmtPesos} centro={{ valor: fmtPct(d.usd.pct, 1), texto: 'en dólares' }} />
        </Panel>
        <Panel titulo="¿Vamos mejor que el año pasado?" pregunta={`Recaudo acumulado de enero a cada mes, por año${filtros.meses.length ? ' (solo los meses elegidos)' : ''}`}>
          <AnioContraAnio comparativo={data.comparativo} movil={movil} />
        </Panel>
        <Panel titulo="¿Qué días del mes pagan?" pregunta={`Recaudo según el día del pago · ${etiqueta}`}>
          <DiasDePago dias={d.dias} movil={movil} />
        </Panel>
        <Panel titulo="¿Por dónde entra la plata?" pregunta={`Recaudo por medio de pago · ${etiqueta}. Toca un medio para filtrarlo.`}>
          <MediosDePago medios={d.medios} orden={data.opciones.medios} movil={movil} activos={filtros.medios} onElegir={porMedio} />
        </Panel>
        <Panel titulo="¿Qué planes pagan más?" pregunta={`Recaudo, participación y ticket por tipo de plan · ${etiqueta}. Toca un plan para filtrarlo.`}>
          <MixDePlanes planes={d.planes} movil={movil} activos={filtros.planes} onElegir={porPlan} />
        </Panel>
        <Panel titulo="Ticket promedio por mes" pregunta={`Pesos por pago · M = millones y k = miles.${notaMeses}`}>
          <Columnas datos={mesesVista} campo="mes" valor="ticket" formato={fmtCompacto} color="#2a6fd6" etiqueta={etiquetaMes}
            detalle={(m) => [nombreMes(m.mes), `Ticket: ${fmtPesos(m.ticket)}`, pagosTxt(m.ventas)]} vacio="Sin pagos en estos meses." />
        </Panel>
        <Panel titulo="¿Qué tipo de cliente paga más?" pregunta={`Recaudo por tipo de cliente · ${etiqueta}`}>
          <Ranking datos={d.tiposCliente.filter(t => t.ingresos > 0)} campo="nombre" valor="ingresos" formato={fmtPesosCorto} color="#7c4ddb" movil={movil}
            detalle={(t) => [`${fmtPesos(t.ingresos)} (${fmtPct(t.pct, 1)})`, pagosTxt(t.ventas), `Ticket: ${fmtPesos(t.ticket)}`]} vacio="Sin pagos." />
        </Panel>
        <Panel titulo="¿En qué meses entra más?" pregunta="Recaudo por año y mes (estacionalidad). Toca una celda para ver ese mes." className="lg:col-span-2">
          <MapaEstacionalidad estacionalidad={data.estacionalidad} onMes={porMes} />
        </Panel>
        <Panel titulo="¿De quién depende el recaudo?"
          pregunta={`Clientes que más pagaron · ${etiqueta}. El 80 % lo hacen ${d.clientes.n80} de ${d.clientes.total} clientes; los 10 primeros, el ${Math.round(d.clientes.pctTop10 || 0)} %.`}
          className="lg:col-span-2">
          <ConcentracionClientes clientes={d.clientes} movil={movil} />
        </Panel>
        <Panel titulo="Detalle por mes" pregunta={`Toca un encabezado para ordenar · ${etiqueta}${mesesSel.some(m => m.parcial) ? '. * Mes en curso, incompleto' : ''}`} className="lg:col-span-2">
          <DataTable columns={COLUMNAS} data={mesesSel.map(m => ({ ...m, id: m.mes }))} defaultSortKey="mes" defaultSortDir="desc" />
        </Panel>
      </div>
      )}

      <Metodologia />
    </div>
  )
}
