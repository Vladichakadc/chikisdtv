import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle, ChevronDown, Info, Loader2, Check, Lightbulb, UserMinus, X, Tv, Banknote, Clock, Undo2, Hourglass, ClipboardCheck, PackageCheck,
} from 'lucide-react'
import api from '../../config/api'
import { cn } from '../../utils/cn'
import { useUi } from '../../context/UiContext'
import { useEsMovil } from '../../hooks/useEsMovil'
import { formatDate, formatCurrency } from '../../utils/excelUtils'
import { KpiCard } from '../../components/ui/KpiCard'
import { KpiExplainModal } from '../../components/ui/KpiExplainModal'
import { MultiSelect } from '../../components/ui/MultiSelect'
import { DataTable } from '../../components/ui/DataTable'
import { Torta, Ranking, Columnas } from './inventario/GraficasInventario'
import { fmtCompacto, nombreMes } from './pagos/lecturas'
import { DASH_TIPOS } from './dashboard/AlAire'
import { MOTIVOS_BAJA } from '../../config/motivosBaja'
import { titular, variacion, acciones, conMotivoReal, fmtPesosCorto, COLORES_MOTIVO } from './bajas/lecturas'
import {
  MotivosRanking, IngresoPorMotivo, BajasPorMes, VidaAntesDeLaBaja, MotivoSegunPlan, RecuperacionPorMotivo,
} from './bajas/GraficasBajas'
import { RetencionPanel } from './bajas/RetencionPanel'
import { GuardarFiltros } from '../../components/ui/GuardarFiltros'
import { filtrosIniciales } from '../../utils/filtrosGuardados'

// Análisis de Bajas: "¿por qué se van los clientes, cuándo, cuánto nos
// cuesta y cuántos vuelven?". Datos y reglas: GET /admin/bajas/analisis
// (server/services/analisisBajas.js). Las bajas nuevas se registran con su
// motivo desde el Planificador ("Dar de baja") o desde el módulo Bajas.

const fmtNum = (v, d = 0) => Number(v ?? 0).toLocaleString('es-CO', { maximumFractionDigits: d })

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

// ─── Titular ────────────────────────────────────────────────────────────────
function Titular({ data, periodo, onPeriodo, motivosElegidos }) {
  const t = titular(data, periodo, { motivosElegidos })
  const m = data.motivos[periodo]
  const reales = conMotivoReal(m.categorias)
  const total = Math.max(1, m.total)
  return (
    <section className="rounded-[28px] overflow-hidden text-white mb-5"
      style={{ background: 'radial-gradient(120% 150% at 0% 0%, #5b1530 0%, #3a0d22 50%, #23081a 100%)' }}>
      <div className="px-5 sm:px-8 pt-6 sm:pt-8 pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="dash-txt text-sm text-rose-100/70">Análisis de bajas</p>
          <div role="radiogroup" aria-label="Período del análisis" className="inline-flex rounded-lg bg-white/10 p-0.5 text-xs font-semibold">
            {[['ultimos12', 'Últimos 12 meses'], ['historico', 'Todo el historial']].map(([k, l]) => (
              <button key={k} role="radio" aria-checked={periodo === k} onClick={() => onPeriodo(k)}
                className={cn('px-3 py-1.5 rounded-md transition-colors', periodo === k ? 'bg-white text-rose-800' : 'text-rose-100/80 hover:text-white')}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <h1 className="dash-num text-[28px] sm:text-[40px] font-bold leading-[1.08] mt-1 max-w-4xl">{t.titulo}</h1>
        {t.detalle && (
          <p className={cn('dash-txt text-[15px] mt-3 max-w-3xl leading-relaxed', t.tono === 'alerta' ? 'text-amber-200' : 'text-rose-100/85')}>
            {t.tono === 'alerta' && <AlertTriangle size={15} className="inline -mt-0.5 mr-1.5" />}{t.detalle}
          </p>
        )}
        {/* Barra de composición: cada baja del período, por motivo */}
        {m.total > 0 && (
          <div className="mt-6">
            <div className="flex h-4 rounded-full overflow-hidden ring-1 ring-white/10" role="img"
              aria-label={`${m.conMotivo} bajas con motivo y ${m.total - m.conMotivo} sin motivo`}>
              {[...reales, ...m.categorias.filter(c => c.clave === 'cambio_cuenta' && c.bajas), ...m.categorias.filter(c => c.clave === 'sin_motivo' && c.bajas)].map(c => (
                <span key={c.clave} title={`${c.nombre}: ${c.bajas}`} style={{ width: `${(c.bajas / total) * 100}%`, background: c.clave === 'sin_motivo' ? 'rgba(255,255,255,.14)' : COLORES_MOTIVO[c.clave] }} />
              ))}
            </div>
            <ul className="dash-txt flex flex-wrap gap-x-4 gap-y-1 mt-2.5 text-xs text-rose-100/80">
              {reales.slice(0, 4).map(c => (
                <li key={c.clave} className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: COLORES_MOTIVO[c.clave] }} />{c.nombre} · {c.bajas}</li>
              ))}
              {m.total - m.conMotivo > 0 && <li className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-white/25" />Sin motivo · {m.total - m.conMotivo}</li>}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}

// ─── Indicadores ────────────────────────────────────────────────────────────
function Indicadores({ data, periodo, hayFiltros }) {
  const [explain, setExplain] = useState(null)
  const navigate = useNavigate()
  const r = data.porPeriodo[periodo].resumen
  const m = data.motivos[periodo]
  const v = periodo === 'ultimos12' ? variacion(r.bajas, data.bajasAnt12) : null
  const pct = (n, total) => (total ? `${fmtNum((n / total) * 100)}%` : '—')
  const cuando = periodo === 'ultimos12' ? 'en 12 meses' : 'en todo el historial'
  const tarjetas = [
    { icon: UserMinus, tone: 'rose', label: 'Bajas', value: fmtNum(r.bajas), sub: v ? v.texto : cuando,
      queEs: 'Cuántas bajas de clientes hubo en el período.', comoSeCalcula: 'Conteo de bajas con fecha. Los **cambios de cuenta o de pantalla** no cuentan: el cliente sigue.' },
    { icon: Tv, tone: 'orange', label: 'Pantallas perdidas', value: fmtNum(r.pantallas), sub: r.bajas ? `${fmtNum(r.pantallas / r.bajas, 1)} por baja` : 'Sin bajas',
      queEs: 'Cuántas pantallas quedaron libres con esas bajas.', comoSeCalcula: 'Suma de las pantallas de cada baja. Si no tiene el dato, cuenta como una.' },
    { icon: Banknote, tone: 'amber', label: 'Ingreso mensual perdido', value: fmtPesosCorto(r.ingresoPerdido), completo: formatCurrency(r.ingresoPerdido), sub: 'Lo que pagaban al mes',
      queEs: 'Cuánto dejó de entrar cada mes por los clientes que se fueron.', comoSeCalcula: 'Última venta antes de la baja: **precio ÷ meses del plan**. Es un estimado; no descuenta a los que volvieron.' },
    { icon: Clock, tone: 'sky', label: 'Permanencia', value: r.vidaPromedio == null ? '—' : `${fmtNum(r.vidaPromedio, 1)} meses`, sub: 'Promedio antes de irse',
      queEs: 'Cuánto dura un cliente antes de darse de baja.', comoSeCalcula: `Meses entre la primera activación y la baja. Se conoce en **${fmtNum(r.conVida)}** de ${fmtNum(r.bajas)} bajas.` },
    { icon: Hourglass, tone: 'red', label: 'Se van pronto', value: pct(r.tempranas, r.conVida), sub: `${fmtNum(r.tempranas)} antes de 6 meses`,
      queEs: 'Qué parte se va en los primeros seis meses. Si es alta, conviene acompañar más al cliente nuevo.', comoSeCalcula: 'Bajas con permanencia de **6 meses o menos** ÷ bajas con permanencia conocida.' },
    { icon: Undo2, tone: 'emerald', label: 'Volvieron', value: `${fmtNum(r.pctRecuperados)}%`, sub: `${fmtNum(r.recuperados)} de ${fmtNum(r.bajas)}`,
      queEs: 'Cuántos volvieron a comprar después de irse.', comoSeCalcula: 'Bajas cuyo cliente tiene una venta, que no sea cortesía, **después** de la fecha de baja.' },
    { icon: ClipboardCheck, tone: 'indigo', label: 'Con motivo', value: `${fmtNum(m.pctConMotivo)}%`, sub: `${fmtNum(m.total - m.conMotivo)} sin clasificar`,
      queEs: 'Qué tan confiable es la lectura de motivos. Entre más bajas clasificadas, mejor.', comoSeCalcula: 'Bajas con motivo registrado ÷ total de bajas.' },
    { icon: PackageCheck, tone: 'purple', label: 'Devolvieron equipo', value: fmtNum(r.devoluciones), sub: `${pct(r.devoluciones, r.bajas)} de las bajas`,
      queEs: 'Cuántos entregaron el equipo al irse.', comoSeCalcula: 'Bajas con **Devolución = SI**.' },
  ]
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
      <KpiExplainModal info={explain} onClose={() => setExplain(null)} />
      {tarjetas.map(({ queEs, comoSeCalcula, completo, ...t }) => (
        <KpiCard key={t.label} {...t}
          onClick={() => setExplain({ title: t.label, value: completo || t.value, icon: t.icon, queEs, comoSeCalcula,
            origen: `Módulo **Bajas**, cruzado con Pagos, ${cuando}${hayFiltros ? ' y con los filtros actuales' : ''}.`, action: { label: 'Ver Bajas', onClick: () => navigate('/admin/bajas') } })} />
      ))}
    </div>
  )
}

// ─── Clasificar bajas sin motivo ────────────────────────────────────────────
function ClasificarSinMotivo({ lista, onClasificada }) {
  const { showToast } = useUi()
  const [elegidos, setElegidos] = useState({})
  const [guardando, setGuardando] = useState(null)
  const [hechos, setHechos] = useState({})
  if (!lista.length) return null

  const guardar = async (b) => {
    const motivo = elegidos[b.id]
    if (!motivo) return
    setGuardando(b.id)
    try {
      await api.patch(`/admin/bajas/${b.id}/motivo`, { motivo })
      setHechos(h => ({ ...h, [b.id]: motivo }))
      onClasificada?.()
    } catch (e) {
      showToast(e.response?.data?.error || 'No se pudo guardar el motivo.', 'error')
    } finally {
      setGuardando(null)
    }
  }

  return (
    <Panel titulo={`Clasifica las bajas sin motivo (${lista.length})`}
      pregunta="Cada motivo que registres afina todo el análisis."
      className="mb-5 ring-amber-200 bg-amber-50/40">
      <p className="text-xs text-slate-500 mb-1">De la más reciente a la más antigua.</p>
      <ul className="divide-y divide-amber-100 max-h-[60dvh] overflow-y-auto pr-1">
        {lista.map(b => (
          <li key={b.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-800 truncate">{b.nickname || b.nombre || b.idBaja}
                {b.recuperado && <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">Volvió</span>}
              </p>
              <p className="text-xs text-slate-500">{b.idBaja} · {b.fechaBaja ? formatDate(b.fechaBaja) : 'Sin fecha'}{b.tipoPlan ? ` · ${b.tipoPlan}` : ''}{b.observaciones && b.observaciones !== 'Migrado desde Excel' ? ` · ${b.observaciones}` : ''}</p>
            </div>
            {hechos[b.id] ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700"><Check size={14} /> {hechos[b.id]}</span>
            ) : (
              <div className="flex gap-2">
                <select aria-label={`Motivo de la baja de ${b.nickname || b.idBaja}`} value={elegidos[b.id] || ''}
                  onChange={e => setElegidos(s => ({ ...s, [b.id]: e.target.value }))}
                  className="flex-1 sm:w-60 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-rose-300">
                  <option value="">Elegir motivo…</option>
                  {MOTIVOS_BAJA.map(m => <option key={m.clave} value={m.nombre}>{m.nombre}</option>)}
                </select>
                <button onClick={() => guardar(b)} disabled={!elegidos[b.id] || guardando === b.id}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1.5">
                  {guardando === b.id ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Guardar
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  )
}

// ─── Metodología ────────────────────────────────────────────────────────────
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
          <li><strong>Motivo:</strong> el que se registró en la baja, agrupado en el catálogo de motivos. Los textos antiguos se asignan por palabras clave. Las bajas sin motivo se muestran aparte; nunca se reparten entre los demás.</li>
          <li><strong>Ingreso mensual que se fue:</strong> lo que el cliente pagaba al mes según su última venta antes de la baja (precio ÷ meses del plan). Es un estimado.</li>
          <li><strong>Permanencia:</strong> meses entre la primera activación de pantalla del cliente y la fecha de baja.</li>
          <li><strong>Volvieron a comprar:</strong> el cliente tiene una venta (que no sea cortesía) después de la fecha de baja.</li>
          <li><strong>"Cambio de cuenta o de pantalla"</strong> es un movimiento interno: aparece en el registro, pero no cuenta como cliente perdido.</li>
          <li>Las bajas nuevas se registran con su motivo desde el Planificador (botón <strong>Dar de baja</strong>) o desde el módulo Bajas.</li>
        </ul>
      )}
    </section>
  )
}

// El período también se guarda
const GUARDADO_VACIO = { periodo: 'ultimos12', motivos: [], planes: [], tipos: [], anios: [], meses: [], regreso: [] }
const SIN_FILTROS = { motivos: [], planes: [], tipos: [], anios: [], meses: [], regreso: [] }
const FILTROS = [
  ['motivos', 'Motivo', 'Todos los motivos'],
  ['planes', 'Plan', 'Todos los planes'],
  ['tipos', 'Tipo de cliente', 'Todos los tipos'],
  ['anios', 'Año', 'Todos los años'],
  ['meses', 'Mes', 'Todos los meses'],
  ['regreso', '¿Volvió?', 'Volvieron y no volvieron'],
]
// Color fijo por plan; los demás se juntan
const PLANES = [['Plan Mensual', '#2a6fd6'], ['Plan Semestral', '#c2500a'], ['Plan Anual', '#0b7a55']]
const bajasTxt = (n) => `${fmtNum(n)} ${n === 1 ? 'baja' : 'bajas'}`

function tortaPlanes(porPlan) {
  const otros = porPlan.filter(p => !PLANES.some(([n]) => n === p.plan)).reduce((s, p) => s + p.bajas, 0)
  return [...PLANES.map(([nombre, color]) => ({ nombre, color, valor: porPlan.find(p => p.plan === nombre)?.bajas || 0 })), { nombre: 'Otro o sin plan', color: '#94a3b8', valor: otros }].filter(p => p.valor > 0)
}

const COLUMNAS = [
  { key: 'nombre', label: 'Motivo', render: (r) => <span className="inline-flex items-center gap-2 font-medium text-slate-800"><span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: COLORES_MOTIVO[r.clave] }} />{r.nombre}</span> },
  { key: 'bajas', label: 'Bajas' },
  { key: 'pctTotal', label: '% del total', render: (r) => `${fmtNum(r.pctTotal, 1)}%` },
  { key: 'pantallas', label: 'Pantallas' },
  { key: 'ingresoMensual', label: 'Ingreso mensual', render: (r) => formatCurrency(r.ingresoMensual) },
  { key: 'vidaPromedio', label: 'Permanencia', render: (r) => (r.vidaPromedio == null ? '—' : `${fmtNum(r.vidaPromedio, 1)} m`) },
  { key: 'recuperados', label: 'Volvieron' },
].map((c, i) => (i === 0 ? c : { ...c, className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap' }))

export default function AnalisisBajasPage() {
  const movil = useEsMovil()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [{ periodo: periodoInicial, ...filtrosDeEntrada }] = useState(() => filtrosIniciales('analisis-bajas', GUARDADO_VACIO))
  const [periodo, setPeriodo] = useState(periodoInicial)
  const [filtros, setFiltros] = useState(filtrosDeEntrada)
  const [cargando, setCargando] = useState(true)
  const ultima = useRef(0)

  // Solo vale la respuesta más reciente: al filtrar rápido pueden llegar en desorden
  const cargar = useCallback(() => {
    const n = ++ultima.current
    setCargando(true)
    return api.get('/admin/bajas/analisis', { params: { filtros: JSON.stringify(filtros) } })
      .then(r => { if (n === ultima.current) { setData(r.data); setError(null) } })
      .catch(e => { if (n === ultima.current) setError(e.response?.data?.error || 'No se pudo cargar el análisis de bajas.') })
      .finally(() => { if (n === ultima.current) setCargando(false) })
  }, [filtros])
  useEffect(() => { cargar() }, [cargar])

  const m = data?.motivos?.[periodo]
  const reales = useMemo(() => conMotivoReal(m?.categorias), [m])
  const todas = useMemo(() => (m?.categorias || []).filter(c => c.bajas > 0), [m])
  const queHacer = useMemo(() => (data ? acciones(data, periodo) : []), [data, periodo])

  if (!data) return error ? <div role="alert" className="p-6 text-sm text-red-600">{error}</div> : <div className="p-16 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>

  const hayFiltros = Object.values(filtros).some(v => v.length > 0)
  const etiquetaPeriodo = periodo === 'ultimos12' ? 'últimos 12 meses' : 'todo el historial'
  const p = data.porPeriodo[periodo]
  const r = p.resumen
  const mesesVista = data.porMes.slice(movil ? -6 : -12)
  const etiquetaMes = (ym, i) => `${nombreMes(ym, { corto: true, conAnio: false })}${i === 0 || ym.endsWith('-01') ? ` ${ym.slice(2, 4)}` : ''}`

  // Un año elegido puede quedar fuera de los últimos 12 meses: se pasa a todo el historial
  const cambiar = (campo) => (valor) => {
    setFiltros(f => ({ ...f, [campo]: valor }))
    if (campo === 'anios' && valor.length) setPeriodo('historico')
  }
  const cambiarPeriodo = (k) => {
    setPeriodo(k)
    if (k === 'ultimos12' && filtros.anios.length) setFiltros(f => ({ ...f, anios: [] }))
  }

  return (
    <div className="dash-txt max-w-7xl mx-auto">
      <style>{DASH_TIPOS}</style>
      <Titular data={data} periodo={periodo} onPeriodo={cambiarPeriodo} motivosElegidos={filtros.motivos.length > 0} />

      <section aria-label="Filtros" className="bg-white rounded-2xl ring-1 ring-slate-200/80 p-4 mb-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {FILTROS.map(([campo, label, placeholder]) => (
            <MultiSelect key={campo} label={label} placeholder={placeholder} selected={filtros[campo]} onChange={cambiar(campo)}
              options={data.opciones[campo].map(o => (typeof o === 'string' ? { value: o, label: o } : o))} />
          ))}
        </div>
        <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 text-sm text-slate-600">
          <span>Analizando <strong>{fmtNum(r.bajas)}</strong> de <strong>{fmtNum(data.totalSinFiltro)}</strong> bajas · {etiquetaPeriodo}.{hayFiltros && ' Tarjetas, gráficas y tabla usan este filtro.'}</span>
          {hayFiltros && <button type="button" onClick={() => { setFiltros(SIN_FILTROS); setPeriodo('ultimos12') }} className="inline-flex items-center gap-1 font-semibold text-rose-700 hover:underline"><X size={14} /> Limpiar filtros</button>}
          <GuardarFiltros modulo="analisis-bajas" valores={{ periodo, ...filtros }} vacios={GUARDADO_VACIO} className="ml-auto" />
          {cargando && <Loader2 size={14} className="animate-spin text-slate-400" aria-label="Actualizando" />}
        </p>
        {error && <p role="alert" className="mt-2 text-sm text-red-600">{error} Se muestran las cifras anteriores.</p>}
      </section>

      <Indicadores data={data} periodo={periodo} hayFiltros={hayFiltros} />

      {queHacer.length > 0 && (
        <section className="mb-5 rounded-2xl bg-slate-900 text-white p-4 sm:p-5">
          <h2 className="dash-num text-lg font-bold flex items-center gap-2"><Lightbulb size={18} className="text-amber-300" /> Qué hacer con lo que muestran los datos</h2>
          <ul className="mt-2 grid gap-2 sm:grid-cols-3">
            {queHacer.map(a => (
              <li key={a.clave} className="rounded-xl bg-white/5 ring-1 ring-white/10 p-3">
                <p className="text-xs font-semibold" style={{ color: COLORES_MOTIVO[a.clave] === '#334155' ? '#cbd5e1' : COLORES_MOTIVO[a.clave] }}>{a.motivo}</p>
                <p className="text-sm text-slate-200 mt-1 leading-snug">{a.texto}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {r.bajas === 0 ? (
        <Panel titulo="Sin bajas para analizar" className="mb-5">
          <p className="py-10 text-center text-sm text-slate-500">{hayFiltros ? `Ninguna baja coincide con los filtros en ${etiquetaPeriodo}.` : `No hay bajas en ${etiquetaPeriodo}.`}</p>
        </Panel>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2 mb-5">
          <Panel titulo="¿Por qué se van?" pregunta={`Bajas por motivo · cantidad y % de las que tienen motivo · ${etiquetaPeriodo}`}>
            <MotivosRanking categorias={reales} movil={movil} />
            {m.total > m.conMotivo && (
              <p className="text-xs text-slate-500 mt-2">No incluye {m.total - m.conMotivo} baja{m.total - m.conMotivo === 1 ? '' : 's'} sin motivo registrado.</p>
            )}
          </Panel>
          <Panel titulo="¿Cuánto cuesta cada motivo?" pregunta={`Ingreso mensual que dejó de entrar, en pesos · ${etiquetaPeriodo}`}>
            <IngresoPorMotivo categorias={todas} movil={movil} />
          </Panel>
          <Panel titulo="¿Qué plan tenían?" pregunta={`Bajas por plan · ${etiquetaPeriodo}`}>
            <Torta movil={movil} datos={tortaPlanes(p.porPlan)} formato={bajasTxt} centro={{ valor: fmtNum(r.bajas), texto: r.bajas === 1 ? 'baja' : 'bajas' }} />
          </Panel>
          <Panel titulo="¿Volvieron?" pregunta={`Clientes que compraron de nuevo después de la baja · ${etiquetaPeriodo}`}>
            <Torta movil={movil} formato={bajasTxt} centro={{ valor: `${fmtNum(r.pctRecuperados)}%`, texto: 'volvió' }}
              datos={[{ nombre: 'Volvió', color: '#0b7a55', valor: r.recuperados }, { nombre: 'No ha vuelto', color: '#94a3b8', valor: r.bajas - r.recuperados }].filter(x => x.valor > 0)} />
          </Panel>
          <Panel titulo="¿Cuándo se fueron?" pregunta={`Bajas por mes y motivo · ${movil ? 12 : 24} meses`} className="lg:col-span-2">
            <BajasPorMes porMes={data.porMes} top={data.topMotivos} catalogo={data.catalogo} movil={movil} />
          </Panel>
          <Panel titulo="Ingreso mensual perdido por mes" pregunta={`Pesos COP · ${movil ? 6 : 12} meses. M = millones y k = miles`}>
            <Columnas datos={mesesVista} campo="mes" valor="ingresoPerdido" formato={fmtCompacto} color="#be123c" etiqueta={etiquetaMes}
              detalle={(d) => [nombreMes(d.mes), formatCurrency(d.ingresoPerdido), bajasTxt(d.bajas)]} vacio="Sin ingreso perdido en estos meses." />
          </Panel>
          <Panel titulo="Bajas por año" pregunta="Todo el historial">
            <Columnas datos={data.porAnio} campo="nombre" valor="bajas" formato={fmtNum} color="#475569"
              detalle={(d) => [d.nombre, bajasTxt(d.bajas), `${fmtNum(d.recuperados)} volvieron`]} vacio="Sin bajas." />
          </Panel>
          <Panel titulo="¿Cuánto tiempo alcanzaron a estar?" pregunta={`Permanencia antes de la baja · ${etiquetaPeriodo}. En rojo, las que se van en los primeros 6 meses.`}>
            <VidaAntesDeLaBaja vida={p.vida} movil={movil} />
          </Panel>
          <Panel titulo="Bajas por tipo de cliente" pregunta={etiquetaPeriodo.charAt(0).toUpperCase() + etiquetaPeriodo.slice(1)}>
            <Ranking datos={p.porTipo} campo="nombre" valor="bajas" formato={fmtNum} color="#7c4ddb" movil={movil}
              detalle={(t) => [bajasTxt(t.bajas), `${formatCurrency(t.ingresoMensual)} al mes`, `${fmtNum(t.recuperados)} volvieron`]} vacio="Sin bajas." />
          </Panel>
          <Panel titulo="¿El motivo cambia según el plan?" pregunta={`Reparto de motivos por plan · entre paréntesis, bajas con motivo · ${etiquetaPeriodo}`}>
            <MotivoSegunPlan porPlan={p.porPlan} catalogo={data.catalogo} movil={movil} />
          </Panel>
          <Panel titulo="¿Qué motivos se recuperan más?" pregunta={`Clientes que volvieron, por motivo · ${etiquetaPeriodo}`}>
            <RecuperacionPorMotivo categorias={todas} movil={movil} />
          </Panel>
          <Panel titulo="Detalle por motivo" pregunta={`Toca un encabezado para ordenar · ${etiquetaPeriodo}`} className="lg:col-span-2">
            <DataTable columns={COLUMNAS} data={todas.map(c => ({ ...c, id: c.clave }))} defaultSortKey="bajas" defaultSortDir="desc" />
          </Panel>
        </div>
      )}

      <div className="mb-3">
        <h2 className="dash-num text-xl font-bold text-slate-900">Para trabajar ahora</h2>
        <p className="text-sm text-slate-500">Estas listas muestran todas las bajas; no dependen de los filtros de arriba.</p>
      </div>
      <RetencionPanel />
      <ClasificarSinMotivo lista={data.sinMotivo} onClasificada={cargar} />

      <p className="text-xs text-slate-500 mt-4 flex items-center gap-1.5">
        <UserMinus size={13} className="shrink-0" /> <span>Para registrar una baja nueva con su motivo usa <strong>Dar de baja</strong> en el Planificador: la pantalla queda Libre en el mismo paso.</span>
      </p>
      <Metodologia />
    </div>
  )
}
