import { Valor } from '../../components/ui/Valor'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Gauge, Tv, TriangleAlert, Users, Info, UserPlus, UserMinus, UserCheck, CalendarCheck, Hourglass, Heart, Clock, Search, Tags, CalendarDays } from 'lucide-react'
import { LineChart, Line, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, LabelList } from 'recharts'
import { nombreEje } from '../../components/ui/Referencia'
import { ResponsiveContainer } from '../../components/ui/Lienzo'
import api from '../../config/api'
import { cn } from '../../utils/cn'
import { useEsMovil } from '../../hooks/useEsMovil'
import { DASH_TIPOS } from './dashboard/AlAire'
import { EncabezadoPagina } from '../../components/ui/EncabezadoPagina'
import { FiltrosPagina } from '../../components/ui/FiltrosPagina'
import { PanelPestana, Pestanas, usePestana } from '../../components/ui/Pestanas'
import { TarjetaIndicador } from '../../components/ui/TarjetaIndicador'
import { Lectura, Recomendaciones } from '../../components/ui/LecturaAnalisis'
import { Plegable } from '../../components/ui/Plegable'
import { Panel, SelectorMedida } from '../../components/ui/Panel'
import { KpiExplainModal } from '../../components/ui/KpiExplainModal'
import { MultiSelect } from '../../components/ui/MultiSelect'
import { DataTable } from '../../components/ui/DataTable'
import { Apiladas, Torta, Ranking, Columnas, ColumnasApiladas } from './inventario/GraficasInventario'
import { graficaClientes, SERIES, VISTAS } from './retencion/clientePorCliente'
import { coincide } from '../../utils/equipos'
import { causaDelMes, duracionDeIdos, gruposConfiables, recomendaciones, tarjetas, textoDeDiez, textoMes, titular } from './retencion/lecturas'
import { HALO, etiquetaEnIndices, fmtCorto } from './retencion/etiquetas'
import { AntiguedadActual, COLORES_PLAN, CurvasPorPlan, MovimientoMensual, RetencionPorAnio } from './retencion/GraficasRetencion'
import { CascadaClientes } from './retencion/CascadaClientes'
import { IndicadoresSuscripcion } from './retencion/IndicadoresSuscripcion'
import { PodrianIrse } from './retencion/PodrianIrse'
import { PorQueSeVan } from './retencion/PorQueSeVan'
import { alternar, filtrosIniciales } from '../../utils/filtrosGuardados'
import { sumaDe, total } from '../../utils/totales'

// Análisis de Retención: "de los clientes que activamos, ¿cuántos siguen con
// nosotros y cuándo se van?". Los datos y las reglas vienen de
// GET /admin/dashboard-bi/retencion (server/services/retencion.js).

const fmtPct = (v) => (v == null ? '—' : `${Number(v).toLocaleString('es-CO', { maximumFractionDigits: 1 })}%`)
const nombreMes = (ym) => {
  const [y, m] = ym.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('es-CO', { month: 'short', year: 'numeric' }).replace('.', '')
}

// ─── Titular: diez pantallas, encendidas las de quienes siguen ───────────────
function DiezPantallas({ encendidas }) {
  return (
    <div className="grid grid-cols-10 gap-1 sm:gap-2 max-w-[560px]" role="img" aria-label={`${encendidas} de cada 10 pantallas encendidas`}>
      {Array.from({ length: 10 }, (_, i) => {
        const on = i < encendidas
        return (
          <span key={i} className={cn('aspect-[6/5] rounded-md sm:rounded-lg flex items-center justify-center transition-colors',
            on ? 'bg-orange-100 ring-1 ring-orange-300' : 'bg-slate-50 ring-1 ring-slate-200')}>
            <Tv className={cn('w-[55%] h-[55%]', on ? 'text-brand-dark' : 'text-slate-300')} />
          </span>
        )
      })}
    </div>
  )
}

function Titular({ data }) {
  const t = titular(data)
  return (
    <Lectura titulo={t ? `De cada 10 clientes que activamos, ${t.deDiez} ${t.deDiez === 1 ? 'sigue' : 'siguen'} con servicio al año` : '¿Cuántos clientes siguen con nosotros?'}
      detalle={<>Hoy siguen con servicio <strong className="text-brand-accent">{data.siguenHoy}</strong> de los <strong className="text-brand-accent">{data.totalClientes}</strong> clientes que han activado una pantalla. Los datos llegan hasta hoy.</>}>
      <div className="mt-4 grid gap-5 lg:grid-cols-2 lg:items-center">
        {t && <DiezPantallas encendidas={t.deDiez} />}
        {/* Línea de tiempo: 1 → 3 → 6 → 12 meses (es una secuencia real) */}
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {data.hitos.map(h => (
            <li key={h.mes} className="min-w-0 border-l-2 border-ui-border pl-3">
              <span className="block text-[13px] text-slate-600 first-letter:uppercase">{textoMes(h.mes)}</span>
              <Valor className="dash-num text-[26px] font-bold leading-tight text-brand-accent">{fmtPct(h.pct)}</Valor>
              <span className="block text-[12.5px] leading-snug text-slate-500">{textoDeDiez(h.pct)}</span>
            </li>
          ))}
        </ol>
      </div>
    </Lectura>
  )
}

function TooltipCurva({ active, payload }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="dash-txt bg-white rounded-xl shadow-lg ring-1 ring-slate-200 px-3 py-2 text-[13px]">
      <p className="font-semibold text-slate-800 first-letter:uppercase">{textoMes(p.mes)}</p>
      <p className="text-slate-600">Siguen <strong className="text-emerald-700">{fmtPct(p.pct)}</strong> de los clientes</p>
      {causaDelMes(p.mes) && <p className="text-slate-400 text-xs mt-0.5 first-letter:uppercase">{causaDelMes(p.mes)}</p>}
    </div>
  )
}

function CurvaSiguen({ curva, esMovil }) {
  const datos = curva.filter(p => p.pct != null)
  // Etiquetas justo antes y después de cada vencimiento de plan, y al final
  const meses = esMovil ? [7, 14] : [1, 6, 7, 13, 14]
  const indices = [...meses.map(m => datos.findIndex(p => p.mes === m)).filter(i => i >= 0), datos.length - 1]
  const conPunto = new Set(indices)
  return (
    <ResponsiveContainer width="100%" height={esMovil ? 240 : 300}>
      <LineChart data={datos} margin={{ top: 30, right: esMovil ? 22 : 30, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#eef2f7" vertical={false} />
        <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#64748b' }} height={42} label={nombreEje('Meses desde que activó')} tickFormatter={(n) => (n === 0 ? 'Inicio' : `${n}`)} interval={esMovil ? 2 : 0} />
        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11, fill: '#64748b' }} width={40} />
        <Tooltip content={<TooltipCurva />} />
        {[7, 14].map(n => (
          <ReferenceLine key={n} x={n} stroke="#cbd5e1" strokeDasharray="4 4"
            label={{ value: esMovil ? (n === 7 ? 'Semestral' : 'Anual') : (n === 7 ? 'Vence semestral' : 'Vence anual'), position: 'insideBottomLeft', offset: 8, fontSize: esMovil ? 10 : 11, fill: '#64748b' }} />
        ))}
        <Line type="stepAfter" dataKey="pct" stroke="#059669" strokeWidth={3} activeDot={{ r: 5 }} isAnimationActive={false}
          dot={({ cx, cy, index }) => (conPunto.has(index) ? <circle key={index} cx={cx} cy={cy} r={3.5} fill="#059669" stroke="#fff" strokeWidth={1.5} /> : <g key={index} />)}
          label={etiquetaEnIndices(indices, '#047857', { dy: -10 })} />
      </LineChart>
    </ResponsiveContainer>
  )
}

function CuandoSeVan({ salidas, momentoCritico, esMovil }) {
  const filtradas = salidas.filter(s => s.base >= 10)
  const picos = new Set([...filtradas].sort((a, b) => b.pct - a.pct).slice(0, 2).filter(s => s.pct >= 3).map(s => s.mes))
  // El rótulo viaja en el dato ("valor|esPico") para no depender del índice de la etiqueta
  const datos = filtradas.map(s => ({ ...s, rotulo: `${s.pct ?? ''}|${picos.has(s.mes) ? 1 : 0}` }))
  return (
    <>
      <ResponsiveContainer width="100%" height={esMovil ? 200 : 240}>
        <BarChart data={datos} margin={{ top: 24, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#eef2f7" vertical={false} />
          <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#64748b' }} interval={esMovil ? 1 : 0} height={42} label={nombreEje('Meses desde que activó')} />
          <YAxis tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11, fill: '#64748b' }} width={36} allowDecimals={false} />
          <Tooltip cursor={{ fill: '#f1f5f9' }} formatter={(v, _n, p) => [`${fmtPct(v)} (${p.payload.seVan} de ${p.payload.base})`, 'Se fueron ese mes']} labelFormatter={(n) => `Mes ${n}`} />
          <Bar dataKey="pct" radius={[5, 5, 0, 0]} maxBarSize={34} isAnimationActive={false}>
            {datos.map(s => <Cell key={s.mes} fill={picos.has(s.mes) ? '#dc2626' : '#cbd5e1'} />)}
            <LabelList dataKey="rotulo" position="top" content={({ x, y, width, value }) => {
              const [v, pico] = String(value || '').split('|')
              const num = v === '' ? null : Number(v)
              if (num == null || (pico !== '1' && num < 3)) return null
              return (
                <text x={x + width / 2} y={y - 5} textAnchor="middle" fontSize={esMovil ? 10 : 11} fontWeight={700}
                  fill={pico === '1' ? '#b91c1c' : '#64748b'} {...HALO}>{fmtCorto(num)}</text>
              )
            }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      {momentoCritico && (
        <p className="dash-txt mt-3 text-[15px] text-slate-700 leading-relaxed">
          <strong className="text-red-700">Mes {momentoCritico.mes}</strong>: se van {fmtPct(momentoCritico.pct)} de los clientes que llegan a ese mes
          ({momentoCritico.seVan} de {momentoCritico.base}){causaDelMes(momentoCritico.mes) ? `, ${causaDelMes(momentoCritico.mes)}` : ''}.
          Las barras en rojo son los dos meses con más salidas.
        </p>
      )}
    </>
  )
}

function SegunPlan({ porPlan }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {porPlan.map(p => (
        <div key={p.plan} className="rounded-2xl bg-slate-50 ring-1 ring-slate-200/70 p-4">
          <p className="dash-txt text-[15px] font-semibold text-slate-800">{p.plan}</p>
          <p className="dash-txt text-xs text-slate-500">{p.clientes} clientes entraron con este plan</p>
          <dl className="mt-3 grid grid-cols-3 gap-2">
            {[6, 12, 18].map(h => (
              <div key={h}>
                <dt className="dash-txt text-xs text-slate-500 first-letter:uppercase">{textoMes(h)}</dt>
                <dd className="dash-num text-[24px] sm:text-[26px] font-bold leading-tight text-slate-900">{fmtPct(p.hitos[h])}</dd>
                {/* barra de proporción (empieza en 0) */}
                <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden mt-1" aria-hidden="true">
                  <div className="h-full bg-emerald-600" style={{ width: `${p.hitos[h] ?? 0}%` }} />
                </div>
              </div>
            ))}
          </dl>
          {Object.values(p.hitos).some(v => v == null) && (
            <p className="dash-txt text-[11px] text-slate-400 mt-2">— = menos de 5 clientes medidos</p>
          )}
        </div>
      ))}
    </div>
  )
}

// Color de celda: de rojo (se fueron) a verde (siguen); texto siempre legible
function colorCelda(pct) {
  if (pct == null) return { background: 'transparent', color: '#cbd5e1' }
  const h = Math.round((pct / 100) * 140) // 0 rojo → 140 verde
  return { background: `hsl(${h} 70% ${92 - pct * 0.12}%)`, color: `hsl(${h} 60% 24%)` }
}

function DetalleCohortes({ cohortes }) {
  const [todas, setTodas] = useState(false)
  const COLS = [0, 1, 2, 3, 6, 7, 9, 12, 14, 18]
  const lista = todas ? cohortes : cohortes.slice(-12)
  return (
    <>
      <div className="overflow-x-auto -mx-4 sm:mx-0">
        <table className="dash-txt w-full min-w-[640px] text-[13px] border-separate border-spacing-y-1 px-4 sm:px-0">
          <thead>
            <tr className="text-slate-500">
              <th className="sticky left-0 bg-white text-left font-medium py-1 pr-3">Activaron en</th>
              <th className="text-right font-medium pr-3">Clientes</th>
              {COLS.map(n => <th key={n} className="font-medium text-center w-14">{n === 0 ? 'Inicio' : `Mes ${n}`}</th>)}
            </tr>
          </thead>
          <tbody>
            {[...lista].reverse().map(c => (
              <tr key={c.mes}>
                <td className="sticky left-0 bg-white pr-3 py-0.5 font-semibold text-slate-700 whitespace-nowrap first-letter:uppercase">{nombreMes(c.mes)}</td>
                <td className={cn('text-right pr-3', c.clientes < 3 ? 'text-slate-400' : 'text-slate-700')}>{c.clientes}</td>
                {COLS.map(n => (
                  <td key={n} className="text-center rounded-md py-1 font-semibold" style={colorCelda(c.retencion[n])}
                    title={c.retencion[n] == null ? 'Ese mes aún no ha pasado' : `${fmtPct(c.retencion[n])} siguen en el mes ${n}`}>
                    {c.retencion[n] == null ? '·' : Math.round(c.retencion[n])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="dash-txt text-xs text-slate-500">Cada número es el % de ese grupo que sigue con servicio. "·" = ese mes aún no llega. Los grupos de menos de 3 clientes aparecen en gris.</p>
        {cohortes.length > 12 && (
          <button type="button" onClick={() => setTodas(t => !t)} className="dash-txt min-h-[40px] px-3 text-sm font-semibold text-brand-primary">
            {todas ? 'Ver solo los últimos 12 meses' : `Ver los ${cohortes.length} meses`}
          </button>
        )}
      </div>
    </>
  )
}

const SIN_FILTROS = { planes: [], anios: [], tipos: [], paises: [] }
const NOMBRE_FILTRO = { planes: 'Plan de entrada', anios: 'Año de activación', tipos: 'Tipo de cliente', paises: 'País' }
const ICONOS = {
  activados: UserPlus, siguen: UserCheck, anio: CalendarCheck, critico: Hourglass,
  llegan: Users, seVan: UserMinus, fieles: Heart, duracion: Clock,
}
const clientesTxt = (n) => `${n.toLocaleString('es-CO')} ${n === 1 ? 'cliente' : 'clientes'}`

const COLUMNAS_CLIENTES = [
  { key: 'nombre', label: 'Cliente', render: (c) => <span className="font-semibold whitespace-nowrap">{c.nombre}</span> },
  { key: 'sigue', label: 'Estado', sortValue: (c) => (c.sigue ? 1 : 0), render: (c) => <span className={cn('text-xs font-bold px-2 py-0.5 rounded-full whitespace-nowrap', c.sigue ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800')}>{c.sigue ? 'Sigue' : 'Se fue'}</span> },
  { key: 'activo', label: 'Activó', render: (c) => <span className="whitespace-nowrap">{nombreMes(c.activo)}</span> },
  { key: 'hasta', label: 'Cubierto hasta', render: (c) => <span className="whitespace-nowrap">{nombreMes(c.hasta)}</span> },
  { key: 'meses', label: 'Meses', className: 'text-right', cellClassName: 'text-right tabular-nums' },
  { key: 'plan', label: 'Plan de entrada', render: (c) => <span className="whitespace-nowrap">{c.plan}</span> },
  { key: 'tipo', label: 'Tipo' },
  { key: 'pais', label: 'País' },
]

function DetalleClientes({ clientes, hasta, esMovil }) {
  const [ver, setVer] = useState(['idos'])
  const [busca, setBusca] = useState('')
  const [vista, setVista] = useState('mes')
  const lista = useMemo(() => clientes.filter(c => (ver.length !== 1 || c.sigue === (ver[0] === 'siguen')) && coincide([c.nombre, c.id], busca)), [clientes, ver, busca])
  // La gráfica sale de la misma lista que la tabla: siempre cuentan a los mismos
  const grafica = useMemo(() => graficaClientes(lista, vista, ver, hasta), [lista, vista, ver, hasta])
  const siguen = lista.filter(c => c.sigue).length
  const Grafica = grafica.columnas ? ColumnasApiladas : Apiladas
  return (
    <Panel titulo="Cliente por cliente" detalle="Quiénes se fueron y quiénes siguen. Sirve para llamar primero a los que se fueron hace poco."
      totales={[['Total', clientesTxt(lista.length)], ...(ver.length !== 1 ? [['Siguen', siguen.toLocaleString('es-CO')], ['Se fueron', (lista.length - siguen).toLocaleString('es-CO')]] : [])]}>
      <div className="flex flex-wrap gap-2 mb-4">
      <div className="w-full sm:w-44"><MultiSelect placeholder="Todos los clientes" selected={ver} onChange={setVer} options={[{ value: 'idos', label: 'Se fueron' }, { value: 'siguen', label: 'Siguen' }]} /></div>
      <label className="relative block w-full sm:w-72">
        <span className="sr-only">Buscar cliente</span>
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nombre o ID"
          className="dash-txt w-full min-h-[44px] md:min-h-0 pl-9 pr-3 py-2 rounded-lg border border-ui-border text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/40" />
      </label>
      </div>
      {lista.length > 0 && (
        <div className="mb-5">
          <SelectorMedida etiqueta="Agrupar la gráfica" opciones={VISTAS} valor={vista} onChange={setVista} />
          <p className="my-2 text-[13px] text-slate-600">{grafica.nota}</p>
          <Grafica datos={grafica.datos} campo="nombre" total="clientes" series={SERIES} unidad={clientesTxt} movil={esMovil}
            {...(grafica.columnas && { etiqueta: vista === 'mes' ? nombreMes : (t) => `${t} ${esMovil ? '' : 'meses'}`.trim(), vacio: 'Ninguno en los últimos 12 meses.' })} />
        </div>
      )}
      <DataTable key={ver.join()} columns={COLUMNAS_CLIENTES} data={lista} defaultSortKey="hasta" defaultSortDir="desc" emptyMessage="Ningún cliente con estos filtros" />
    </Panel>
  )
}

const PESTANAS = [
  { clave: 'resumen', texto: 'Resumen', icon: Heart },
  { clave: 'indicadores', texto: 'Indicadores', icon: Gauge },
  { clave: 'riesgo', texto: 'Podrían irse', icon: TriangleAlert },
  { clave: 'factores', texto: 'Por qué se van', icon: UserMinus },
  { clave: 'grupos', texto: 'Planes y grupos', icon: Tags },
  { clave: 'clientes', texto: 'Clientes', icon: Users },
  { clave: 'meses', texto: 'Por mes de activación', icon: CalendarDays },
]

export default function AnalisisRetencionPage() {
  const [pestana, abrirPestana] = usePestana(PESTANAS)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [filtros, setFiltros] = useState(() => filtrosIniciales('analisis-retencion', SIN_FILTROS))
  const [cargando, setCargando] = useState(true)
  const [explicar, setExplicar] = useState(null)
  const pedido = useRef(0)
  const esMovil = useEsMovil()

  useEffect(() => {
    const n = ++pedido.current // solo cuenta la última respuesta pedida
    setCargando(true)
    api.get('/admin/dashboard-bi/retencion', { params: { filtros: JSON.stringify(filtros) } })
      .then(r => { if (n === pedido.current) { setData(r.data); setError(null) } })
      .catch(() => { if (n === pedido.current) setError('No se pudo cargar el análisis de retención. Recarga la página para intentarlo de nuevo.') })
      .finally(() => { if (n === pedido.current) setCargando(false) })
  }, [filtros])

  const cards = useMemo(() => (data ? tarjetas(data) : []), [data])
  const hayFiltros = Object.values(filtros).some(l => l.length)
  const recos = useMemo(() => recomendaciones(data), [data])

  const elegir = (campo) => (v) => setFiltros(f => ({ ...f, [campo]: alternar(f[campo], v) })) // tocando una gráfica
  const todos = data ? total(data.totalClientes, clientesTxt) : []
  const siguen = data?.totalClientes ? total((data.siguenHoy / data.totalClientes) * 100, fmtPct, 'Entre todos') : []
  const idos = data ? duracionDeIdos(data.clientes || []) : []

  return (
    <div className="dash-txt max-w-7xl mx-auto">
      <style hidden>{DASH_TIPOS}</style>
      {error && <div className="dash-txt bg-red-50 ring-1 ring-red-200 rounded-2xl p-4 text-red-700 text-sm">{error}</div>}
      {!data && !error && (
        <div className="space-y-4" aria-busy="true">
          {[260, 300, 240].map(h => <div key={h} className="rounded-xl bg-slate-100 animate-pulse" style={{ height: h }} />)}
        </div>
      )}

      {data && data.sinFiltrar === 0 && (
        <div className="dash-txt rounded-xl border border-ui-border bg-ui-surface shadow-card p-6 text-slate-600">
          Todavía no hay activaciones registradas. Cuando registres ventas de tipo "Activación pantalla" en Pagos, aquí verás cuántos clientes siguen con servicio.
        </div>
      )}

      {data && data.sinFiltrar > 0 && (
        <>
          <EncabezadoPagina titulo="Análisis de Retención"
            pestanas={<Pestanas etiqueta="Secciones del análisis" opciones={PESTANAS} activa={pestana} onChange={abrirPestana} />}>
            <FiltrosPagina modulo="analisis-retencion" valores={filtros} vacios={SIN_FILTROS} onLimpiar={() => setFiltros(SIN_FILTROS)} onAplicar={setFiltros} columnas={4} cargando={cargando}
              estado={<>
                Analizando <strong>{clientesTxt(data.totalClientes)}</strong>{hayFiltros ? ` de ${data.sinFiltrar.toLocaleString('es-CO')}, con filtros` : ''} · hasta hoy.
                {data.totalClientes > 0 && data.totalClientes < 20 && ' Son pocos clientes: toma los porcentajes como una guía.'}
              </>}>
              {Object.keys(SIN_FILTROS).map(k => (
                <MultiSelect key={k} label={NOMBRE_FILTRO[k]} placeholder="Todos" selected={filtros[k]}
                  options={data.opciones[k].map(v => ({ value: v, label: v }))} onChange={(v) => setFiltros(f => ({ ...f, [k]: v }))} />
              ))}
            </FiltrosPagina>
          </EncabezadoPagina>
        </>
      )}

      {data && data.sinFiltrar > 0 && data.totalClientes === 0 && (
        <p className="dash-txt rounded-xl border border-ui-border bg-ui-surface shadow-card p-8 text-center text-slate-600">
          Ningún cliente cumple estos filtros. <button type="button" onClick={() => setFiltros(SIN_FILTROS)} className="font-semibold text-brand-dark underline">Limpiar filtros</button>
        </p>
      )}

      {data && data.totalClientes > 0 && (
        <div className={cn('transition-opacity', cargando && 'opacity-60')}>
          <KpiExplainModal info={explicar} onClose={() => setExplicar(null)} />
          <PanelPestana clave="resumen" activa={pestana}>
            <Titular data={data} />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-5">
              {cards.map(t => {
                const icon = ICONOS[t.clave]
                return (
                  <TarjetaIndicador key={t.clave} titulo={t.titulo} valor={t.valor} detalle={t.nota} cambio={{ valor: t.cambio }}
                    onClick={() => setExplicar({ title: t.titulo, value: t.valor, icon, queEs: t.queEs, comoSeCalcula: t.comoSeCalcula, origen: `Ventas de licencias (Pagos), hasta hoy${hayFiltros ? ', con los filtros actuales' : ''}.` })} />
                )
              })}
            </div>
            <Recomendaciones titulo="Qué hacer" items={recos} />
            <div className="space-y-5">
              {data.movimientos?.length > 0 && <MovimientoMensual movimientos={data.movimientos} esMovil={esMovil} />}
              <CascadaClientes filtros={filtros} movil={esMovil} />
              <div className="grid gap-5 lg:grid-cols-2">
                <Panel titulo="¿Cuántos siguen con nosotros mes a mes?" totales={todos}
                  detalle="Parte del 100% de los clientes al activar y baja cada vez que alguien no renueva. Los escalones grandes coinciden con el fin de los planes semestral y anual.">
                  <CurvaSiguen curva={data.curva} esMovil={esMovil} />
                </Panel>
                <Panel titulo="¿En qué mes se van?" totales={todos}
                  detalle="De los clientes que llegan a cada mes, qué porcentaje no renueva ese mes.">
                  <CuandoSeVan salidas={data.salidas} momentoCritico={data.momentoCritico} esMovil={esMovil} />
                </Panel>
              </div>
            </div>
          </PanelPestana>

          <PanelPestana clave="indicadores" activa={pestana}>
            <IndicadoresSuscripcion movil={esMovil} />
          </PanelPestana>

          <PanelPestana clave="riesgo" activa={pestana}>
            <PodrianIrse />
          </PanelPestana>

          <PanelPestana clave="factores" activa={pestana}>
            <PorQueSeVan filtros={filtros} />
          </PanelPestana>

          <PanelPestana clave="grupos" activa={pestana}>
            <div className="grid gap-5 lg:grid-cols-2">
              <Panel filtra="un plan" titulo="¿Con qué plan entran?" totales={todos} detalle="Clientes según el plan de su primera activación.">
                <Torta movil={esMovil} onElegir={elegir('planes')} formato={clientesTxt} centro={{ valor: data.totalClientes.toLocaleString('es-CO'), texto: 'clientes' }}
                  datos={Object.keys(COLORES_PLAN).map(p => ({ nombre: p, color: COLORES_PLAN[p], valor: data.porPlanEntrada.find(g => g.nombre === p)?.clientes || 0 })).filter(p => p.valor)} />
              </Panel>
              <Panel titulo="¿Siguen o se fueron?" totales={todos} detalle={`Todos los clientes activados, según tengan servicio hoy.`}>
                <Torta movil={esMovil} formato={clientesTxt} centro={{ valor: fmtPct((data.siguenHoy / data.totalClientes) * 100), texto: 'siguen' }}
                  datos={[{ nombre: 'Siguen', color: '#0b7a55', valor: data.siguenHoy }, { nombre: 'Se fueron', color: '#c2500a', valor: data.totalClientes - data.siguenHoy }].filter(d => d.valor)} />
              </Panel>
              {data.porPlan?.length > 0 && (
                <Panel className="lg:col-span-2" titulo="Según el plan con el que entran" totales={todos}
                  detalle="Cuántos siguen a los 6, 12 y 18 meses según el plan de su primera activación. Los planes largos se pagan por adelantado: el semestral se pone a prueba en el mes 7 y el anual en el mes 14, por eso su 100% al año no significa que nunca se vayan.">
                  <CurvasPorPlan porPlan={data.porPlan} esMovil={esMovil} />
                  <div className="mt-4"><SegunPlan porPlan={data.porPlan} /></div>
                </Panel>
              )}
              <Panel filtra="una barra" titulo="¿Qué tipo de cliente se queda más?" totales={siguen} detalle="Porcentaje que sigue hoy, en grupos de 5 clientes o más.">
                <Ranking onElegir={elegir('tipos')} datos={gruposConfiables(data.porTipo)} campo="nombre" valor="pct" formato={fmtPct} color="#7c4ddb" movil={esMovil}
                  detalle={(g) => [`Siguen ${g.siguen} de ${clientesTxt(g.clientes)} (${fmtPct(g.pct)})`]} vacio="Ningún tipo de cliente llega a 5 clientes con estos filtros." />
              </Panel>
              <Panel filtra="una barra" titulo="¿En qué país se quedan más?" totales={siguen} detalle="Porcentaje que sigue hoy, en grupos de 5 clientes o más.">
                <Ranking onElegir={elegir('paises')} datos={gruposConfiables(data.porPais).slice(0, 8)} campo="nombre" valor="pct" formato={fmtPct} color="#2a6fd6" movil={esMovil}
                  detalle={(g) => [`Siguen ${g.siguen} de ${clientesTxt(g.clientes)} (${fmtPct(g.pct)})`]} vacio="Ningún país llega a 5 clientes con estos filtros." />
              </Panel>
            </div>
          </PanelPestana>

          <PanelPestana clave="clientes" activa={pestana}>
            <div className="space-y-5">
              <DetalleClientes clientes={data.clientes} hasta={data.hasta} esMovil={esMovil} />
              <Panel titulo="¿Cuánto duraron los que se fueron?" totales={total(sumaDe(idos, 'clientes'), clientesTxt)} detalle="Clientes que ya no siguen, según los meses que tuvieron servicio. El 7 es el fin del plan semestral y el 14, el del anual.">
                <Columnas datos={idos} campo="tramo" valor="clientes" formato={(v) => v.toLocaleString('es-CO')} color="#c2500a"
                  detalle={(t) => [`${t.tramo} meses`, clientesTxt(t.clientes)]} vacio="Ninguno de estos clientes se ha ido." />
              </Panel>
            </div>
          </PanelPestana>

          <PanelPestana clave="meses" activa={pestana}>
            <div className="space-y-5">
              <div className="grid gap-5 lg:grid-cols-2">
                <RetencionPorAnio porAnio={data.porAnio} esMovil={esMovil} />
                {data.antiguedad && <AntiguedadActual antiguedad={data.antiguedad} siguenHoy={data.siguenHoy} />}
              </div>
              <Panel titulo="Detalle por mes de activación">
                <DetalleCohortes cohortes={data.cohortes} />
              </Panel>
            </div>
          </PanelPestana>

          <Plegable titulo="Cómo se calculan estos números" icon={Info} className="mt-5">
            <ul className="dash-txt text-sm text-slate-600 leading-relaxed space-y-2 list-disc pl-5">
              <li>Cada cliente entra en el mes de su <strong>primera venta "Activación pantalla"</strong>, con el plan de esa venta.</li>
              <li>Cada venta (menos las cortesías) cubre los meses de su plan: <strong>mensual 1</strong>, <strong>semestral 7</strong> (6 + 1 gratis) y <strong>anual 14</strong> (12 + 2 gratis). Un cliente <strong>sigue con nosotros</strong> mientras alguna venta lo cubra.</li>
              <li>Si alguien paga tarde y vuelve, cuenta como que siguió: la curva nunca "revive".</li>
              <li>Quién llegó, quién sigue y quién se fue llega <strong>hasta hoy</strong>. En el mes en curso solo cuenta como ido quien ya pasó su día de renovar. Las curvas y los porcentajes por mes de vida van hasta {nombreMes(data.corte)}, porque necesitan el mes completo.</li>
              <li>Los porcentajes combinan a todos los clientes según cuántos vivieron cada mes (curva de supervivencia), así un grupo pequeño no distorsiona el promedio.</li>
            </ul>
            <p className="dash-txt text-xs text-slate-400 mt-3 flex items-center gap-1.5"><Info size={13} /> Fuente: ventas de licencias del módulo Pagos.</p>
          </Plegable>
        </div>
      )}
    </div>
  )
}
