import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GitBranch, Info, Loader2, Check, UserMinus, Tv, Banknote, Clock, Undo2, Hourglass, ClipboardCheck, PackageCheck, ListChecks, Tags, CalendarDays, TrendingDown } from 'lucide-react'
import api from '../../config/api'
import { useUi } from '../../context/UiContext'
import { useEsMovil } from '../../hooks/useEsMovil'
import { formatDate, formatCurrency } from '../../utils/excelUtils'
import { EncabezadoPagina } from '../../components/ui/EncabezadoPagina'
import { FiltrosPagina } from '../../components/ui/FiltrosPagina'
import { ArbolCasos } from './bajas/ArbolCasos'
import { PanelPestana, Pestanas, usePestana } from '../../components/ui/Pestanas'
import { TarjetaIndicador } from '../../components/ui/TarjetaIndicador'
import { Lectura, Recomendaciones } from '../../components/ui/LecturaAnalisis'
import { Plegable } from '../../components/ui/Plegable'
import { Panel, SelectorMedida } from '../../components/ui/Panel'
import { KpiExplainModal } from '../../components/ui/KpiExplainModal'
import { MultiSelect } from '../../components/ui/MultiSelect'
import { DataTable } from '../../components/ui/DataTable'
import { Torta, Ranking, Columnas } from './inventario/GraficasInventario'
import { fmtCompacto, nombreMes } from './pagos/lecturas'
import { DASH_TIPOS } from './dashboard/AlAire'
import { MOTIVOS_BAJA } from '../../config/motivosBaja'
import { titular, variacion, acciones, conMotivoReal, fmtPesosCorto, COLORES_MOTIVO } from './bajas/lecturas'
import { MotivosRanking, IngresoPorMotivo, BajasPorMes, VidaAntesDeLaBaja, MotivoSegunPlan, RecuperacionPorMotivo } from './bajas/GraficasBajas'
import { RetencionPanel } from './bajas/RetencionPanel'
import { alternar, alternarGrupo, filtrosIniciales } from '../../utils/filtrosGuardados'
import { alternarMes } from '../../utils/referencias'
import { MESES } from '../../config/equipos'
import { sumaDe, total } from '../../utils/totales'
import { usePorPartes } from '../../hooks/usePorPartes'
import { VerMas } from '../../components/ui/VerMas'

// Análisis de Bajas: "¿por qué se van los clientes, cuándo, cuánto nos
// cuesta y cuántos vuelven?". Datos y reglas: GET /admin/bajas/analisis
// (server/services/analisisBajas.js). Las bajas nuevas se registran con su
// motivo desde el Planificador ("Dar de baja") o desde el módulo Bajas.

const fmtNum = (v, d = 0) => Number(v ?? 0).toLocaleString('es-CO', { maximumFractionDigits: d })

// ─── Titular ────────────────────────────────────────────────────────────────
function Titular({ data, periodo, motivosElegidos }) {
  const t = titular(data, periodo, { motivosElegidos })
  const m = data.motivos[periodo]
  const parte = (c, color = COLORES_MOTIVO[c.clave]) => ({ nombre: c.nombre, valor: c.bajas, texto: fmtNum(c.bajas), color })
  const partes = [...conMotivoReal(m.categorias).map(c => parte(c)), ...m.categorias.filter(c => c.clave === 'cambio_cuenta' && c.bajas).map(c => parte(c)),
    ...m.categorias.filter(c => c.clave === 'sin_motivo' && c.bajas).map(c => parte(c, '#cbd5e1'))]
  return <Lectura titulo={t.titulo} detalle={t.detalle} alerta={t.tono === 'alerta'} partes={partes} etiqueta="Bajas por motivo" />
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
    { icon: UserMinus, label: 'Bajas', value: fmtNum(r.bajas), sub: v ? v.texto : cuando,
      queEs: 'Cuántas bajas de clientes hubo en el período.', comoSeCalcula: 'Conteo de bajas con fecha. Los **cambios de cuenta o de pantalla** no cuentan: el cliente sigue.' },
    { icon: Tv, label: 'Pantallas perdidas', value: fmtNum(r.pantallas), sub: r.bajas ? `${fmtNum(r.pantallas / r.bajas, 1)} por baja` : 'Sin bajas',
      queEs: 'Cuántas pantallas quedaron libres con esas bajas.', comoSeCalcula: 'Suma de las pantallas de cada baja. Si no tiene el dato, cuenta como una.' },
    { icon: Banknote, label: 'Ingreso mensual perdido', value: fmtPesosCorto(r.ingresoPerdido), completo: formatCurrency(r.ingresoPerdido), sub: 'Lo que pagaban al mes',
      queEs: 'Cuánto dejó de entrar cada mes por los clientes que se fueron.', comoSeCalcula: 'Última venta antes de la baja: **precio ÷ meses del plan**. Es un estimado; no descuenta a los que volvieron.' },
    { icon: Clock, label: 'Permanencia', value: r.vidaPromedio == null ? '—' : `${fmtNum(r.vidaPromedio, 1)} meses`, sub: 'Promedio antes de irse',
      queEs: 'Cuánto dura un cliente antes de darse de baja.', comoSeCalcula: `Meses entre la primera activación y la baja. Se conoce en **${fmtNum(r.conVida)}** de ${fmtNum(r.bajas)} bajas.` },
    { icon: Hourglass, label: 'Se van pronto', value: pct(r.tempranas, r.conVida), sub: `${fmtNum(r.tempranas)} antes de 6 meses`,
      queEs: 'Qué parte se va en los primeros seis meses. Si es alta, conviene acompañar más al cliente nuevo.', comoSeCalcula: 'Bajas con permanencia de **6 meses o menos** ÷ bajas con permanencia conocida.' },
    { icon: Undo2, label: 'Volvieron', value: `${fmtNum(r.pctRecuperados)}%`, sub: `${fmtNum(r.recuperados)} de ${fmtNum(r.bajas)}`,
      queEs: 'Cuántos volvieron a comprar después de irse.', comoSeCalcula: 'Bajas cuyo cliente tiene una venta, que no sea cortesía, **después** de la fecha de baja.' },
    { icon: ClipboardCheck, label: 'Con motivo', value: `${fmtNum(m.pctConMotivo)}%`, sub: `${fmtNum(m.total - m.conMotivo)} sin clasificar`,
      queEs: 'Qué tan confiable es la lectura de motivos. Entre más bajas clasificadas, mejor.', comoSeCalcula: 'Bajas con motivo registrado ÷ total de bajas.' },
    { icon: PackageCheck, label: 'Devolvieron equipo', value: fmtNum(r.devoluciones), sub: `${pct(r.devoluciones, r.bajas)} de las bajas`,
      queEs: 'Cuántos entregaron el equipo al irse.', comoSeCalcula: 'Bajas con **Devolución = SI**.' },
  ]
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-5">
      <KpiExplainModal info={explain} onClose={() => setExplain(null)} />
      {tarjetas.map(({ queEs, comoSeCalcula, completo, ...t }) => (
        <TarjetaIndicador key={t.label} titulo={t.label} valor={t.value} detalle={t.sub}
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
  const partes = usePorPartes(lista, 10)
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
      detalle="Cada motivo que registres afina todo el análisis."
      className="mb-5">
      <p className="text-xs text-slate-500 mb-1">De la más reciente a la más antigua.</p>
      <ul className="divide-y divide-amber-100 md:max-h-[60dvh] overflow-y-auto pr-1">
        {partes.filas.map(b => (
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
      <VerMas {...partes} />
    </Panel>
  )
}

// ─── Metodología ────────────────────────────────────────────────────────────
const METODOLOGIA = (
  <Plegable titulo="Cómo se calcula" icon={Info} className="mt-5">
    <ul className="list-disc space-y-1.5 pl-5">
      <li><strong>Motivo:</strong> el que se registró en la baja, agrupado en el catálogo de motivos. Los textos antiguos se asignan por palabras clave. Las bajas sin motivo se muestran aparte; nunca se reparten entre los demás.</li>
      <li><strong>Ingreso mensual que se fue:</strong> lo que el cliente pagaba al mes según su última venta antes de la baja (precio ÷ meses del plan). Es un estimado.</li>
      <li><strong>Permanencia:</strong> meses entre la primera activación de pantalla del cliente y la fecha de baja.</li>
      <li><strong>Volvieron a comprar:</strong> el cliente tiene una venta (que no sea cortesía) después de la fecha de baja.</li>
      <li><strong>"Cambio de cuenta o de pantalla"</strong> es un movimiento interno: aparece en el registro, pero no cuenta como cliente perdido.</li>
      <li>Las bajas nuevas se registran con su motivo desde el Planificador (botón <strong>Dar de baja</strong>) o desde el módulo Bajas.</li>
    </ul>
  </Plegable>
)

// El período también se guarda
const GUARDADO_VACIO = { periodo: 'ultimos12', motivos: [], planes: [], tipos: [], anios: [], meses: [], regreso: [] }
const SIN_FILTROS = { motivos: [], planes: [], tipos: [], anios: [], meses: [], regreso: [] }
const FILTROS = [
  ['motivos', 'Motivo', 'Todos'],
  ['planes', 'Plan', 'Todos'],
  ['tipos', 'Tipo de cliente', 'Todos'],
  ['anios', 'Año', 'Todos'],
  ['meses', 'Mes', 'Todos'],
  ['regreso', '¿Volvió?', 'Todos'],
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
  { key: 'bajas', suma: true, barra: true, label: 'Bajas' },
  { key: 'pctTotal', label: '% del total', render: (r) => `${fmtNum(r.pctTotal, 1)}%` },
  { key: 'pantallas', suma: true, label: 'Pantallas' },
  { key: 'ingresoMensual', suma: true, barra: true, label: 'Ingreso mensual', render: (r) => formatCurrency(r.ingresoMensual) },
  { key: 'vidaPromedio', label: 'Permanencia', render: (r) => (r.vidaPromedio == null ? '—' : `${fmtNum(r.vidaPromedio, 1)} m`) },
  { key: 'recuperados', suma: true, label: 'Volvieron' },
].map((c, i) => (i === 0 ? c : { ...c, className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap' }))

const PESTANAS = [
  { clave: 'resumen', texto: 'Resumen', icon: TrendingDown },
  { clave: 'motivos', texto: 'Motivos y regreso', icon: Tags },
  { clave: 'arbol', texto: 'Árbol', icon: GitBranch },
  { clave: 'tiempo', texto: 'Tiempo y clientes', icon: CalendarDays },
  { clave: 'trabajar', texto: 'Para trabajar ahora', icon: ListChecks },
]

export default function AnalisisBajasPage() {
  const [pestana, abrirPestana] = usePestana(PESTANAS)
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
  // Las gráficas por mes llevan su propia ventana: el total dice de qué período es
  const nombreTotal = periodo === 'ultimos12' ? 'Total de los últimos 12 meses' : filtros.anios.length ? 'Total' : 'Total de todo el historial'
  const todasLasBajas = total(r.bajas, bajasTxt)
  const etiquetaMes = (ym, i) => `${nombreMes(ym, { corto: true, conAnio: false })}${i === 0 || ym.endsWith('-01') ? ` ${ym.slice(2, 4)}` : ''}`

  // Un año elegido puede quedar fuera de los últimos 12 meses: se pasa a todo el historial
  const cambiar = (campo) => (valor) => {
    setFiltros(f => ({ ...f, [campo]: valor }))
    if (campo === 'anios' && valor.length) setPeriodo('historico')
  }
  // Filtrar tocando las gráficas, y aplicar una vista guardada
  const aplicar = ({ periodo: p2, ...f }) => { setFiltros(f); setPeriodo(f.anios.length ? 'historico' : p2 || periodo) }
  const elegir = (campo) => (v) => cambiar(campo)(alternar(filtros[campo], v))
  const elegirPlan = (plan) => cambiar('planes')(alternarGrupo(filtros.planes, plan, data.opciones.planes, PLANES.map(([n]) => n)))
  const elegirMes = (ym) => aplicar(alternarMes(filtros, ym, (n) => MESES[n - 1]))
  const nombreDe = (k, v) => (k === 'motivos' ? data.opciones.motivos.find(o => o.value === v)?.label || v : v)
  const cambiarPeriodo = (k) => {
    setPeriodo(k)
    if (k === 'ultimos12' && filtros.anios.length) setFiltros(f => ({ ...f, anios: [] }))
  }

  const sinDatos = r.bajas === 0 && (
    <Panel titulo="Sin bajas para analizar">
      <p className="py-10 text-center text-sm text-slate-600">{hayFiltros ? `Ninguna baja coincide con los filtros en ${etiquetaPeriodo}.` : `No hay bajas en ${etiquetaPeriodo}.`}</p>
    </Panel>
  )

  return (
    <div className="dash-txt max-w-7xl mx-auto">
      <style>{DASH_TIPOS}</style>
      <EncabezadoPagina titulo="Análisis de Bajas"
        pestanas={<Pestanas etiqueta="Secciones del análisis" opciones={PESTANAS.map(o => (o.clave === 'trabajar' ? { ...o, cuenta: data.sinMotivo.length } : o))} activa={pestana} onChange={abrirPestana} />}>
        <FiltrosPagina modulo="analisis-bajas" valores={{ periodo, ...filtros }} vacios={GUARDADO_VACIO} onLimpiar={() => { setFiltros(SIN_FILTROS); setPeriodo('ultimos12') }} onAplicar={aplicar} nombreDe={nombreDe} columnas={6} cargando={cargando} error={error}
          antes={<SelectorMedida etiqueta="Período" opciones={[['ultimos12', 'Últimos 12 meses'], ['historico', 'Todo el historial']]} valor={periodo} onChange={cambiarPeriodo} />}
          estado={<>Analizando <strong>{fmtNum(r.bajas)}</strong> de <strong>{fmtNum(data.totalSinFiltro)}</strong> bajas · {etiquetaPeriodo}.{hayFiltros && ' Tarjetas, gráficas y tabla usan este filtro.'}</>}>
          {FILTROS.map(([campo, label, placeholder]) => (
            <MultiSelect key={campo} label={label} placeholder={placeholder} selected={filtros[campo]} onChange={cambiar(campo)}
              options={data.opciones[campo].map(o => (typeof o === 'string' ? { value: o, label: o } : o))} />
          ))}
        </FiltrosPagina>
      </EncabezadoPagina>

      <PanelPestana clave="resumen" activa={pestana}>
        <Titular data={data} periodo={periodo} motivosElegidos={filtros.motivos.length > 0} />
        <Indicadores data={data} periodo={periodo} hayFiltros={hayFiltros} />
        <Recomendaciones titulo="Qué hacer con lo que muestran los datos" items={queHacer.map(a => ({ titulo: a.motivo, texto: a.texto, color: COLORES_MOTIVO[a.clave] }))} />
        {sinDatos || (
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel filtra="un motivo" titulo="¿Por qué se van?" totales={total(m.conMotivo, bajasTxt, 'Con motivo')} detalle={`Bajas por motivo · cantidad y % de las que tienen motivo · ${etiquetaPeriodo}`}>
              <MotivosRanking onElegir={elegir('motivos')} categorias={reales} movil={movil} />
              {m.total > m.conMotivo && (
                <p className="text-xs text-slate-500 mt-2">No incluye {m.total - m.conMotivo} baja{m.total - m.conMotivo === 1 ? '' : 's'} sin motivo registrado.</p>
              )}
            </Panel>
            <Panel filtra="un motivo" titulo="¿Cuánto cuesta cada motivo?" totales={total(r.ingresoPerdido, (v) => `${formatCurrency(v)} al mes`)} detalle={`Ingreso mensual que dejó de entrar, en pesos · ${etiquetaPeriodo}`}>
              <IngresoPorMotivo onElegir={elegir('motivos')} categorias={todas} movil={movil} />
            </Panel>
            <Panel filtra="un mes" titulo="¿Cuándo se fueron?" totales={total(r.bajas, bajasTxt, nombreTotal)} detalle={`Bajas por mes y motivo · ${movil ? 12 : 24} meses`} className="lg:col-span-2">
              <BajasPorMes onElegir={elegirMes} porMes={data.porMes} top={data.topMotivos} catalogo={data.catalogo} movil={movil} />
            </Panel>
          </div>
        )}
      </PanelPestana>

      <PanelPestana clave="motivos" activa={pestana}>
        {sinDatos || (
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel filtra="un plan" titulo="¿El motivo cambia según el plan?" totales={total(m.conMotivo, bajasTxt, 'Con motivo')} detalle={`Reparto de motivos por plan · entre paréntesis, bajas con motivo · ${etiquetaPeriodo}`}>
              <MotivoSegunPlan onElegir={elegir('planes')} porPlan={p.porPlan} catalogo={data.catalogo} movil={movil} />
            </Panel>
            <Panel filtra="un motivo" titulo="¿Qué motivos se recuperan más?" totales={[...total(r.recuperados, fmtNum, 'Volvieron'), ...todasLasBajas]} detalle={`Clientes que volvieron, por motivo · ${etiquetaPeriodo}`}>
              <RecuperacionPorMotivo onElegir={elegir('motivos')} categorias={todas} movil={movil} />
            </Panel>
            <Panel filtra="un plan" titulo="¿Qué plan tenían?" totales={todasLasBajas} detalle={`Bajas por plan · ${etiquetaPeriodo}`}>
              <Torta movil={movil} onElegir={elegirPlan} datos={tortaPlanes(p.porPlan)} formato={bajasTxt} centro={{ valor: fmtNum(r.bajas), texto: r.bajas === 1 ? 'baja' : 'bajas' }} />
            </Panel>
            <Panel filtra="una parte" titulo="¿Volvieron?" totales={todasLasBajas} detalle={`Clientes que compraron de nuevo después de la baja · ${etiquetaPeriodo}`}>
              <Torta movil={movil} onElegir={elegir('regreso')} formato={bajasTxt} centro={{ valor: `${fmtNum(r.pctRecuperados)}%`, texto: 'volvió' }}
                datos={[{ nombre: 'Volvió', color: '#0b7a55', valor: r.recuperados }, { nombre: 'No ha vuelto', color: '#94a3b8', valor: r.bajas - r.recuperados }].filter(x => x.valor > 0)} />
            </Panel>
            <Panel titulo="Detalle por motivo" detalle={`Toca un encabezado para ordenar · ${etiquetaPeriodo}`} className="lg:col-span-2">
              <DataTable columns={COLUMNAS} data={todas.map(c => ({ ...c, id: c.clave }))} defaultSortKey="bajas" defaultSortDir="desc" />
            </Panel>
          </div>
        )}
      </PanelPestana>

      <PanelPestana clave="arbol" activa={pestana}><ArbolCasos de="bajas" titulo="¿De dónde salen las bajas?" /></PanelPestana>

      <PanelPestana clave="tiempo" activa={pestana}>
        {sinDatos || (
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel filtra="un mes" titulo="Ingreso mensual perdido por mes" totales={total(r.ingresoPerdido, (v) => `${formatCurrency(v)} al mes`, nombreTotal)} detalle={`Pesos COP · ${movil ? 6 : 12} meses. M = millones y k = miles`}>
              <Columnas promedio="arriba" onElegir={elegirMes} datos={mesesVista} campo="mes" valor="ingresoPerdido" formato={fmtCompacto} color="#be123c" etiqueta={etiquetaMes}
                detalle={(d) => [nombreMes(d.mes), formatCurrency(d.ingresoPerdido), bajasTxt(d.bajas)]} vacio="Sin ingreso perdido en estos meses." />
            </Panel>
            <Panel filtra="un año" titulo="Bajas por año" totales={total(sumaDe(data.porAnio, 'bajas'), bajasTxt)} detalle="Todo el historial">
              <Columnas onElegir={elegir('anios')} datos={data.porAnio} campo="nombre" valor="bajas" formato={fmtNum} color="#475569"
                detalle={(d) => [d.nombre, bajasTxt(d.bajas), `${fmtNum(d.recuperados)} volvieron`]} vacio="Sin bajas." />
            </Panel>
            <Panel titulo="¿Cuánto tiempo alcanzaron a estar?" totales={total(r.vidaPromedio, (v) => `${v.toLocaleString('es-CO')} meses`, 'Promedio')} detalle={`Permanencia antes de la baja · ${etiquetaPeriodo}. En rojo, las que se van en los primeros 6 meses.`}>
              <VidaAntesDeLaBaja vida={p.vida} movil={movil} />
            </Panel>
            <Panel filtra="un tipo" titulo="Bajas por tipo de cliente" totales={todasLasBajas} detalle={etiquetaPeriodo.charAt(0).toUpperCase() + etiquetaPeriodo.slice(1)}>
              <Ranking onElegir={elegir('tipos')} datos={p.porTipo} campo="nombre" valor="bajas" formato={fmtNum} color="#7c4ddb" movil={movil}
                detalle={(t) => [bajasTxt(t.bajas), `${formatCurrency(t.ingresoMensual)} al mes`, `${fmtNum(t.recuperados)} volvieron`]} vacio="Sin bajas." />
            </Panel>
          </div>
        )}
      </PanelPestana>

      <PanelPestana clave="trabajar" activa={pestana}>
        <div className="mb-3">
          <p className="text-sm text-slate-500">Estas listas muestran todas las bajas; no dependen de los filtros de arriba.</p>
        </div>
        <RetencionPanel />
        <ClasificarSinMotivo lista={data.sinMotivo} onClasificada={cargar} />
        <p className="text-xs text-slate-500 mt-4 flex items-center gap-1.5">
          <UserMinus size={13} className="shrink-0" /> <span>Para registrar una baja nueva con su motivo usa <strong>Dar de baja</strong> en el Planificador: la pantalla queda Libre en el mismo paso.</span>
        </p>
      </PanelPestana>

      {METODOLOGIA}
    </div>
  )
}
