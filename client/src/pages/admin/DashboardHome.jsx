import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  DollarSign, AlertCircle, Clock, TrendingUp, Wallet, PiggyBank, Percent, BarChart3, Lightbulb, Trophy, Hourglass, LifeBuoy, RefreshCw, Upload, ShieldAlert, Gauge, ListChecks, LayoutDashboard,
} from 'lucide-react'
import api from '../../config/api'
import { useUi } from '../../context/UiContext'
import { useEsMovil } from '../../hooks/useEsMovil'
import { Card, CardHeader, CardBody, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { KpiExplainModal } from '../../components/ui/KpiExplainModal'
import { MultiSelect } from '../../components/ui/MultiSelect'
import { Panel, SelectorMedida } from '../../components/ui/Panel'
import { formatCurrency } from '../../utils/excelUtils'
import { Torta } from './inventario/GraficasInventario'
import { LineaMensual, MesAMes, PorAnio } from './financiero/GraficasFinanciero'
import { COLOR, NOMBRES_MES, textoPeriodo } from './financiero/lecturas'
import { fmtPct, fmtPesos, fmtPesosCorto } from './pagos/lecturas'
import { cn } from '../../utils/cn'
import { diasLabel } from './planificador/rowHelpers'
import { AlAire, DASH_TIPOS } from './dashboard/AlAire'
import { Respaldos } from './dashboard/Respaldos'
import { TareasHoy } from './dashboard/TareasHoy'
import { ResumenGerencial } from './dashboard/ResumenGerencial'
import { calcularPulso } from './dashboard/pulso'
import { EncabezadoPagina } from '../../components/ui/EncabezadoPagina'
import { GuiaRenovaciones } from './dashboard/GuiaRenovaciones'
import { IndicadoresClave } from './dashboard/IndicadoresClave'
import { PulsoNegocio } from './dashboard/PulsoNegocio'
import { IngresoPorClientePanel } from './dashboard/IngresoPorClientePanel'
import { FallasBajas } from './dashboard/FallasBajas'
import { paraDashboard } from './fallas/resumen'
import { VentasPorMes } from './dashboard/VentasPorMes'
import { aServidor, composicionIngreso, hayFiltros, hayPeriodo, LINEAS, SIN_FILTROS, TEXTOS } from './dashboard/filtroResultados'
import { narrarIngresosCostosAnio, narrarTendenciaMensual, narrarComposicion, FinancialAnalysis } from './dashboard/narrativas'
import {
  BiCard, GrowthBadge, SmartTag, ChartInsight,
} from './dashboard/biShared'
import { PanelPestana, Pestanas, usePestana } from '../../components/ui/Pestanas'
import { GuardarFiltros } from '../../components/ui/GuardarFiltros'
import { filtrosIniciales } from '../../utils/filtrosGuardados'
import { usePorPartes } from '../../hooks/usePorPartes'
import { VerMas } from '../../components/ui/VerMas'
import { avisoSincronizado, crearCargador } from './dashboard/cifras'

// Al saltar desde el Resumen, lo que se abre empieza desde arriba
const subir = () => document.querySelector('main')?.scrollTo(0, 0)

const CSS = `
  @keyframes dash-fade-up { from { opacity:0; transform:translateY(12px) } to { opacity:1; transform:translateY(0) } }
  @keyframes dash-orb-1   { 0%,100% { transform:translate(0,0) scale(1) } 50% { transform:translate(30px,-20px) scale(1.08) } }
  @keyframes dash-orb-2   { 0%,100% { transform:translate(0,0) scale(1) } 50% { transform:translate(-25px,15px) scale(1.05) } }
  @keyframes dash-glow   { 0%,100% { box-shadow: 0 0 0 0 rgba(249,115,22,.4) } 50% { box-shadow: 0 0 0 8px rgba(249,115,22,0) } }
  @keyframes dash-pulse  { 0%,100% { opacity: 1 } 50% { opacity: 0.8 } }
  .dash-a1 { animation: dash-fade-up .45s cubic-bezier(.22,1,.36,1) both }
  .dash-a2 { animation: dash-fade-up .45s cubic-bezier(.22,1,.36,1) .06s both }
  .dash-a3 { animation: dash-fade-up .45s cubic-bezier(.22,1,.36,1) .12s both }
  .dash-orb-1 { animation: dash-orb-1 8s ease-in-out infinite }
  .dash-orb-2 { animation: dash-orb-2 11s ease-in-out infinite }
  .dash-cta {
    background: linear-gradient(135deg, #f97316, #fb923c);
    box-shadow: 0 4px 18px rgba(249,115,22,.4);
    transition: all .22s cubic-bezier(.22,1,.36,1);
    border: none;
    color: white;
    font-weight: 600;
  }
  .dash-cta:hover {
    box-shadow: 0 12px 32px rgba(249,115,22,.5);
    transform: translateY(-3px);
    background: linear-gradient(135deg, #fb923c, #fdba74);
  }
  .dash-card {
    transition: all .3s cubic-bezier(.22,1,.36,1);
    border: 1px solid rgba(255,255,255,.1);
    background: linear-gradient(135deg, rgba(255,255,255,.02), rgba(255,255,255,.01));
  }
  .dash-card:hover {
    transform: translateY(-4px);
    box-shadow: 0 16px 40px rgba(0,0,0,.15);
    border-color: rgba(249,115,22,.3);
    background: linear-gradient(135deg, rgba(255,255,255,.05), rgba(255,255,255,.02));
  }
  .dash-kpi {
    transition: all .25s cubic-bezier(.22,1,.36,1);
    position: relative;
  }
  .dash-kpi:hover {
    transform: translateY(-4px);
    box-shadow: 0 16px 40px rgba(0,0,0,.15), 0 0 20px rgba(249,115,22,.2);
  }
  .dash-kpi::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: linear-gradient(135deg, rgba(249,115,22,.1), transparent);
    border-radius: inherit;
    opacity: 0;
    transition: opacity .25s ease;
    pointer-events: none;
  }
  .dash-kpi:hover::before {
    opacity: 1;
  }
  .dash-chart-card {
    transition: all .3s ease;
  }
  .dash-chart-card:hover {
    box-shadow: 0 12px 32px rgba(0,0,0,.12);
  }
  @media (prefers-reduced-motion: reduce) {
    .dash-a1, .dash-a2, .dash-a3, .dash-orb-1, .dash-orb-2, .dash-card, .dash-kpi { animation: none !important; transition: none !important }
    .dash-kpi::before { display: none !important }
  }
`

// ─── Página principal ─────────────────────────────────────────────────────────

// Crecimiento frente a los mismos meses del año anterior, bajo la cifra
function Crece({ c, campo, invertido }) {
  if (c?.[campo] == null) return null
  return (
    <span className="mt-1 flex flex-col items-end gap-0.5 font-normal">
      <GrowthBadge pct={c[campo]} invertido={invertido} />
      <span className="text-[11px] text-gray-500">{c.todos ? '' : `${c.etiqueta} `}vs. {c.anioAnterior}</span>
    </span>
  )
}

const PESTANAS = [
  { clave: 'resumen', texto: 'Resumen', icon: LayoutDashboard },
  { clave: 'operacion', texto: 'Operación de hoy', icon: ListChecks },
  { clave: 'fallas', texto: 'Fallas y bajas', icon: LifeBuoy },
  { clave: 'indicadores', texto: 'Indicadores', icon: Gauge },
  { clave: 'resultados', texto: 'Resultados', icon: BarChart3 },
  { clave: 'analisis', texto: 'Análisis', icon: Lightbulb },
]

export default function DashboardHome() {
  const [pestana, abrirPestana] = usePestana(PESTANAS)
  const navigate = useNavigate()
  const { showToast } = useUi()
  const [stats, setStats] = useState(null)
  const [bi, setBi] = useState(null)
  // Indicadores operativos (vencidas, por vencer, deuda, capacidad, equipos):
  // GET /dashboard/operacion — reemplaza la descarga del Planificador completo
  const [operacion, setOperacion] = useState(null)
  // Movimiento de clientes para el Pulso del negocio (crecimiento neto, abandono)
  const [retencion, setRetencion] = useState(null)
  // Celular: gráficos más bajos, sin etiquetas que se montan
  const esMovil = useEsMovil()
  const [tareas, setTareas] = useState(null)
  const [soporte, setSoporte] = useState(null) // lo mismo que usa Fallas y Soporte
  const [bajas, setBajas] = useState(null) // Análisis de Bajas
  const [plan, setPlan] = useState(null) // meta del mes y gastos
  const [actualizado, setActualizado] = useState(null) // hora de las cifras en pantalla
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [vueltas, setVueltas] = useState(0) // veces que se sincronizó: también refresca el botón Respaldo
  const [restoringBackup, setRestoringBackup] = useState(false)
  // Filtros de "Resultados del negocio". `resultado` guarda las cifras junto con
  // los filtros que las produjeron: los textos nunca describen otra selección.
  const [filtros, setFiltros] = useState(() => filtrosIniciales('dashboard', SIN_FILTROS))
  const [resultado, setResultado] = useState(null)
  const [errorFiltros, setErrorFiltros] = useState(null)
  const pedido = useRef(0)
  const [medidaMes, setMedidaMes] = useState('ganancia')
  const [showArpuPanel, setShowArpuPanel] = useState(false)
  const [explain, setExplain] = useState(null)

  // `silent`: en las recargas de fondo (auto-refresh cada 60s y al recuperar el
  // foco de la pestaña) no queremos que un token vencido/ausente en ese instante
  // dispare el cierre de sesión — eso cerraba de golpe cualquier modal abierto
  // mientras el usuario estaba en otra pestaña. Ver client/src/config/api.js.
  // Los nombres salen en el aviso de "Sincronizar" si algo no se pudo actualizar.
  const cargador = useRef(null)
  cargador.current ??= crearCargador()
  const filtrosVivos = useRef(filtros) // el reloj de cada minuto se creó con los primeros
  filtrosVivos.current = filtros
  const fuente = (silent) => (nombre, ruta, guardar) => ({ nombre, pedir: () => api.get(ruta, { silent }).then(r => r.data), guardar })
  const deTareas = (silent) => fuente(silent)('las tareas', '/admin/dashboard/tareas', setTareas)
  const fuentes = (silent) => {
    const de = fuente(silent)
    return [
      de('los clientes y equipos', '/admin/dashboard-stats', setStats),
      de('los resultados y análisis', '/admin/dashboard-bi', setBi),
      de('la operación de hoy', '/admin/dashboard/operacion', setOperacion),
      deTareas(silent),
      de('las fallas', '/admin/fallas-cuenta', setSoporte),
      de('las bajas', '/admin/bajas/analisis', setBajas),
      de('la meta y los gastos', '/admin/plan-financiero', setPlan),
      de('el movimiento de clientes', '/admin/dashboard-bi/retencion', setRetencion),
      ...(hayFiltros(filtrosVivos.current) ? [filtradas(filtrosVivos.current)] : []),
    ]
  }
  // Las cifras de Resultados y Análisis con los filtros elegidos
  const filtradas = (elegidos) => {
    const n = ++pedido.current, vigente = () => n === pedido.current
    return {
      nombre: 'las cifras con filtros',
      pedir: () => api.get('/admin/dashboard-bi/resultados', { params: { filtros: JSON.stringify(aServidor(elegidos)) }, silent: true })
        .then(r => r.data)
        .catch((e) => {
          if (!vigente()) return null // ya se pidió otra: esta no cuenta
          setErrorFiltros('No se pudo aplicar el filtro. Se muestran las cifras anteriores.')
          throw e
        }),
      guardar: (data) => { if (data && vigente()) { setResultado({ filtros: elegidos, data }); setErrorFiltros(null) } },
    }
  }
  // Devuelve lo que falló. La hora del encabezado solo avanza si llegó todo.
  const load = async ({ silent = false } = {}) => {
    const l = fuentes(silent), fallaron = await cargador.current(l)
    if (!fallaron.length) setActualizado(new Date())
    return { fallaron, total: l.length }
  }

  // Al cobrar o recordar desde aquí: la lista enseguida y lo demás sin hacer esperar
  const alCambiarTareas = async () => { await cargador.current([deTareas(true)]); load({ silent: true }) }

  useEffect(() => {
    load().finally(() => setLoading(false))

    // En el celular, volver a la aplicación no siempre da el foco: se mira también
    // si la página está a la vista. Las dos señales llegan juntas: basta una.
    let ultima = 0
    const alVolver = () => {
      if (document.visibilityState === 'hidden' || Date.now() - ultima < 2000) return
      ultima = Date.now()
      load({ silent: true })
    }
    window.addEventListener('focus', alVolver)
    document.addEventListener('visibilitychange', alVolver)
    const interval = setInterval(() => load({ silent: true }), 60000)

    return () => {
      window.removeEventListener('focus', alVolver)
      document.removeEventListener('visibilitychange', alVolver)
      clearInterval(interval)
    }
  }, [])

  // Al cambiar los filtros; las recargas (cada minuto o al sincronizar) ya las
  // incluyen en `fuentes`, para que no se queden viejas.
  const hayBi = !!bi
  useEffect(() => {
    if (!hayFiltros(filtros)) { pedido.current++; setResultado(null); setErrorFiltros(null); return }
    if (hayBi) cargador.current([filtradas(filtros)])
  }, [filtros, hayBi])

  const handleSync = async () => {
    setSyncing(true)
    setVueltas(v => v + 1)
    try {
      // Los datos de cuenta ya se leen directo de Cuentas Padre: no hay nada que
      // copiar, solo recargar las cifras.
      const { fallaron, total } = await load()
      const { texto, tipo } = avisoSincronizado(fallaron, total)
      showToast(texto, tipo)
    } finally {
      setSyncing(false)
    }
  }

  const handleRestoreLocalBackup = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setRestoringBackup(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const r = await api.post('/admin/backup/restore', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      showToast(r.data.message, 'success')
      setTimeout(() => window.location.reload(), 800)
    } catch (e2) {
      showToast(e2.response?.data?.error || e2.message, 'error')
      setRestoringBackup(false)
    }
  }

  const fallas = useMemo(() => (soporte ? paraDashboard(soporte) : null), [soporte])

  const diasAlerta = operacion?.diasAlerta ?? 8

  const valorEnRiesgo = bi?.ltv?.valorEnRiesgo || 0

  // "Hoy al aire": cada segmento abre su lista en el Planificador, donde están
  // las acciones completas (WhatsApp, Renovar, Editar)
  const CATEGORIA_AIRE = { vencido: 'vencido', alerta: 'alerta', deuda: 'debe', libres: 'libre' }
  const abrirEnPlanificador = (clave) => navigate('/admin/planificador', { state: { abrirCategoria: CATEGORIA_AIRE[clave] } })
  const verClienteEnPlanificador = (c) => navigate('/admin/planificador', { state: { buscar: c.nicknames[0] || c.nombre } })

  const porCuenta = usePorPartes(bi?.ocupacion?.detalle, 10), enRiesgo = usePorPartes(bi?.clientesEnRiesgo, 10)

  if (loading) return <p className="text-gray-500">Cargando estadísticas…</p>
  if (!stats) return <p className="text-red-500">Error al cargar datos</p>

  // Cifras y filtros que se están mostrando (los nuevos entran cuando llegan sus datos)
  const aplicado = hayFiltros(filtros) && resultado ? resultado : { filtros: SIN_FILTROS, data: bi }
  const vista = bi && { ...bi, ...aplicado.data, kpis: { ...bi.kpis, ...aplicado.data.kpis } }
  const f = aplicado.filtros
  const actualizando = JSON.stringify(f) !== JSON.stringify(filtros) && !errorFiltros
  const atenuar = cn('transition-opacity', actualizando && 'opacity-60')
  const t = TEXTOS[f.linea]
  const conPeriodo = hayPeriodo(f)
  const periodo = textoPeriodo(f)
  const k = vista?.kpis
  const partes = vista ? composicionIngreso(vista, f.linea) : []
  const medida = f.linea === 'equipos' && medidaMes === 'mrr' ? 'ganancia' : medidaMes // los equipos no son recurrentes
  // Con año o mes elegidos se compara ese período; sin ellos, los dos últimos años completos
  const y = vista?.comparativoYTD
  const cambios = conPeriodo
    ? { ingresos: y?.crecimientoIngresosPct, costos: y?.crecimientoCostosPct, ganancia: y?.crecimientoGananciaPct, texto: y && `${y.etiqueta} ${y.anioActual} vs. ${y.anioAnterior}`, falta: 'sin año anterior para comparar', antes: y?.anioAnterior }
    : { ingresos: k?.crecimientoIngresosUltimo, costos: k?.crecimientoCostosUltimo, ganancia: k?.crecimientoGananciaUltimo, texto: k && `${k.anioActual} vs. ${k.anioAnterior}`, falta: 'falta un segundo año completo para comparar', antes: k?.anioAnterior }
  const contra = (clave) => (cambios[clave] != null ? cambios.texto : cambios.ingresos != null ? `sin ${clave} en ${cambios.antes} para comparar` : cambios.falta)
  const nombreKpi = (n) => (conPeriodo ? n : `${n} históric${n === 'Ganancia' ? 'a' : 'os'}`)
  const verFinanciero = () => navigate('/admin/analisis-financiero', { state: { filtros: aServidor(f) } })
  const irFinanciero = { label: 'Ver Análisis Financiero', onClick: verFinanciero }
  const poner = (clave) => (v) => setFiltros(x => ({ ...x, [clave]: v }))

  return (
    <div className="dash-txt space-y-5">
      <KpiExplainModal info={explain} onClose={() => setExplain(null)} />

      {showArpuPanel && (
        <IngresoPorClientePanel lineaInicial={filtros.linea} onClose={() => setShowArpuPanel(false)} />
      )}

      <style hidden>{CSS}</style>

      <style hidden>{DASH_TIPOS}</style>

      <EncabezadoPagina titulo="Dashboard"
        detalle={<><span className="inline-block first-letter:uppercase">{new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}</span>{actualizado && ` · Cifras de las ${actualizado.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })}`}</>}
        acciones={<>
          {import.meta.env.DEV && (
            <>
              <input type="file" accept=".sqlite" id="restore-db-input" className="hidden" onChange={handleRestoreLocalBackup} />
              <Button variant="secondary" onClick={() => document.getElementById('restore-db-input').click()} disabled={restoringBackup}>
                <Upload size={15} /> {restoringBackup ? 'Cargando…' : 'BD Local'}
              </Button>
            </>
          )}
          <Respaldos vueltas={vueltas} />
          <Button onClick={handleSync} disabled={syncing}><RefreshCw size={15} className={cn(syncing && 'animate-spin')} /> {syncing ? 'Sincronizando…' : 'Sincronizar'}</Button>
        </>}
        pestanas={<Pestanas etiqueta="Secciones del Dashboard" activa={pestana} onChange={abrirPestana}
          opciones={PESTANAS.map(o => (o.clave === 'operacion' ? { ...o, cuenta: tareas?.pendientes.length } : o.clave === 'fallas' ? { ...o, cuenta: fallas?.abiertas.length } : o))} />}
      />

      <PanelPestana clave="resumen" activa={pestana}>
        <ResumenGerencial bi={bi} operacion={operacion} retencion={retencion} stats={stats} plan={plan} fallas={fallas} bajas={bajas} movil={esMovil}
          pulso={calcularPulso({ bi, operacion, retencion, stats })}
          onExplicar={setExplain} onVista={(v) => { abrirPestana(v); subir() }} onIr={(ruta) => { navigate(ruta); subir() }}
          onCategoria={(c) => { navigate('/admin/planificador', { state: { abrirCategoria: c } }); subir() }} />
      </PanelPestana>

      <PanelPestana clave="operacion" activa={pestana} className="space-y-6">
      <AlAire operacion={operacion} stats={stats} valorEnRiesgo={valorEnRiesgo} onAbrir={abrirEnPlanificador} />

      <TareasHoy tareas={tareas} onCambio={alCambiarTareas}
        onCliente={(t) => verClienteEnPlanificador({ nombre: t.nombre, nicknames: t.motivos.map(m => m.nickname).filter(Boolean) })} />

      <GuiaRenovaciones guia={operacion?.guia} onCliente={verClienteEnPlanificador} />

          {/* ─── Operaciones · Panel de control ────────────────────────────── */}
          {bi && <div>
            <div className="mb-4">
              <div>
                <h2 className="text-xl font-bold text-brand-accent">Operaciones · Panel de control</h2>
                <p className="text-sm text-gray-500">Ocupación de capacidad instalada y clientes que requieren atención inmediata.</p>
              </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

              {/* Ocupación de Cuentas Padre */}
              {bi.ocupacion && (
                <Card className="border-slate-200">
                  <CardHeader className="border-slate-100">
                    <div className="flex items-center justify-between">
                      <CardTitle>Ocupación de Cuentas Padre</CardTitle>
                      <span className={cn(
                        'text-2xl font-bold tabular-nums',
                        bi.ocupacion.pctOcupacionGlobal >= 90 ? 'text-red-600' :
                        bi.ocupacion.pctOcupacionGlobal >= 75 ? 'text-amber-600' : 'text-green-600'
                      )}>{bi.ocupacion.pctOcupacionGlobal}%</span>
                    </div>
                    <div className="w-full h-2 bg-gray-100 rounded-full mt-2 overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-[width]',
                          bi.ocupacion.pctOcupacionGlobal >= 90 ? 'bg-red-500' :
                          bi.ocupacion.pctOcupacionGlobal >= 75 ? 'bg-amber-400' : 'bg-green-500'
                        )}
                        style={{ width: `${bi.ocupacion.pctOcupacionGlobal}%` }}
                      />
                    </div>
                    <div className="flex gap-4 mt-2 text-xs text-gray-500">
                      <span><span className="font-semibold text-brand-accent">{bi.ocupacion.totalOcupadas}</span> ocupadas</span>
                      <span><span className="font-semibold text-green-600">{bi.ocupacion.totalLibres}</span> libres</span>
                      <span><span className="font-semibold text-gray-400">{bi.ocupacion.totalCapacidad}</span> capacidad total</span>
                    </div>
                  </CardHeader>
                  <CardBody className="p-0">
                    <div className="overflow-auto md:max-h-64">
                      <table className="tabla w-full text-xs">
                        <thead>
                          <tr className="sticky top-0 bg-slate-50 text-gray-500">
                            <th className="px-4 py-2 text-left font-semibold">Cuenta</th>
                            <th className="px-4 py-2 text-center font-semibold">Cap.</th>
                            <th className="px-4 py-2 text-center font-semibold">Ocup.</th>
                            <th className="px-4 py-2 text-left font-semibold w-28">Uso</th>
                          </tr>
                        </thead>
                        <tbody>
                          {porCuenta.filas.map((c, i) => (
                            <tr key={c.cuentaId} className={cn('border-t border-gray-50', i % 2 === 1 && 'bg-gray-50/50')}>
                              <td className="px-4 py-2 font-mono text-brand-accent font-medium">{c.cuentaId}</td>
                              <td className="px-4 py-2 text-center text-gray-500">{c.capacidad}</td>
                              <td className="px-4 py-2 text-center font-semibold text-brand-accent">{c.ocupadas}</td>
                              <td className="px-4 py-2">
                                <div className="flex items-center gap-1.5">
                                  <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                    <div
                                      className={cn('h-full rounded-full',
                                        c.pctOcupacion >= 100 ? 'bg-red-500' :
                                        c.pctOcupacion >= 80  ? 'bg-amber-400' : 'bg-brand-primary'
                                      )}
                                      style={{ width: `${Math.min(c.pctOcupacion, 100)}%` }}
                                    />
                                  </div>
                                  <span className={cn('text-xs tabular-nums',
                                    c.pctOcupacion >= 100 ? 'text-red-600' :
                                    c.pctOcupacion >= 80  ? 'text-amber-600' : 'text-gray-500'
                                  )}>{c.pctOcupacion}%</span>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <VerMas {...porCuenta} />
                    {bi.ocupacion.totalLibres > 0 && (
                      <div className="px-4 py-2.5 border-t border-gray-100 bg-green-50 text-xs text-green-700 font-medium flex items-center gap-1.5">
                        <TrendingUp size={12} />
                        {bi.ocupacion.totalLibres} pantalla{bi.ocupacion.totalLibres !== 1 ? 's' : ''} disponible{bi.ocupacion.totalLibres !== 1 ? 's' : ''} para vender sin costo adicional
                      </div>
                    )}
                  </CardBody>
                </Card>
              )}

              {/* Clientes en riesgo de churn */}
              {bi.clientesEnRiesgo?.length > 0 && (
                <Card className="border-red-100">
                  <CardHeader className="border-red-50">
                    <div className="flex items-center justify-between">
                      <CardTitle>Clientes que podrían irse</CardTitle>
                      <div className="flex gap-1.5">
                        {(bi.clientesEnRiesgoResumen?.vencidos ?? 0) > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-xs font-semibold">
                            {bi.clientesEnRiesgoResumen.vencidos} vencidos
                          </span>
                        )}
                        {(bi.clientesEnRiesgoResumen?.porVencer ?? 0) > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-xs font-semibold">
                            {bi.clientesEnRiesgoResumen.porVencer} por vencer
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Clientes con pantallas vencidas o a ≤ {diasAlerta} días de vencer
                      {bi.clientesEnRiesgoResumen?.total > bi.clientesEnRiesgo.length ? ` — se muestran los ${bi.clientesEnRiesgo.length} que más han pagado` : ' — ordenados por lo que han pagado'}
                    </p>
                  </CardHeader>
                  <CardBody className="p-0">
                    <div className="overflow-auto md:max-h-72">
                      <table className="tabla w-full text-xs">
                        <thead>
                          <tr className="sticky top-0 bg-red-50 text-gray-500">
                            <th className="px-2.5 py-2 text-left font-semibold">Cliente</th>
                            <th className="px-2.5 py-2 text-left font-semibold">Nickname</th>
                            <th className="px-2.5 py-2 text-right font-semibold">Ha pagado</th>
                            <th className="px-2.5 py-2 text-center font-semibold">Vence</th>
                            <th className="px-2.5 py-2 text-center font-semibold">Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {enRiesgo.filas.map((c, i) => (
                            <tr key={c.customerId || i} className={cn('border-t border-gray-50', i % 2 === 1 && 'bg-gray-50/50')}>
                              <td className="px-2.5 py-2 font-medium text-brand-accent">{c.nombre}</td>
                              <td className="px-2.5 py-2 font-mono text-gray-500">{c.nickname || '—'}</td>
                              <td className="px-2.5 py-2 text-right font-semibold text-brand-accent tabular-nums">
                                {c.ltvHistorico > 0 ? formatCurrency(c.ltvHistorico) : <span className="text-gray-300">—</span>}
                              </td>
                              <td className="px-2.5 py-2 text-center whitespace-nowrap tabular-nums">
                                {c.venceEl ? (
                                  <>
                                    <span className="text-gray-600">{c.venceEl}</span>
                                    <span className={cn('block text-[10px] font-semibold', c.diasRestantes <= 0 ? 'text-red-600' : 'text-amber-600')}>
                                      {diasLabel(c.diasRestantes)}
                                    </span>
                                  </>
                                ) : <span className="text-gray-300">—</span>}
                              </td>
                              <td className="px-2.5 py-2 text-center">
                                {c.alerta === 'VENCIDO'
                                  ? <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-semibold whitespace-nowrap"><AlertCircle size={9} /> Vencido</span>
                                  : <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold whitespace-nowrap"><Clock size={9} /> Por vencer</span>
                                }
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <VerMas {...enRiesgo} />
                    <div className="px-4 py-2.5 border-t border-gray-100 bg-red-50/50 text-xs text-red-600 font-medium flex items-center gap-1.5">
                      <ShieldAlert size={12} />
                      Valor total en riesgo: <span className="font-bold ml-1">{formatCurrency(bi.ltv?.valorEnRiesgo || 0)}</span>
                    </div>
                  </CardBody>
                </Card>
              )}
            </div>
          </div>}

      </PanelPestana>

      <PanelPestana clave="fallas" activa={pestana}>
        <FallasBajas fallas={fallas} bajas={bajas} movil={esMovil} onExplicar={setExplain} onIr={(ruta) => { navigate(ruta); subir() }} />
      </PanelPestana>

      <PanelPestana clave="indicadores" activa={pestana} className="space-y-6">
      <IndicadoresClave bi={bi} stats={stats} operacion={operacion} onExplicar={setExplain} onIr={navigate} />

      {bi && <PulsoNegocio bi={bi} operacion={operacion} retencion={retencion} stats={stats} onExplicar={setExplain} onIr={navigate} />}

      </PanelPestana>

      {/* Resultados y Análisis comparten los filtros */}
      {['resultados', 'analisis'].includes(pestana) && (bi ? (
        <>
          {/* ─── Resultados del negocio, con filtros ───────────────────────── */}
          <section aria-label="Filtros de resultados" className="rounded-xl border border-ui-border bg-ui-surface px-4 py-3 shadow-card">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {/* Con las dos líneas marcadas se ve el total, igual que sin marcar ninguna */}
              <MultiSelect label="Línea de negocio" placeholder="Licencias y equipos" selected={filtros.linea === 'todas' ? [] : [filtros.linea]}
                onChange={v => poner('linea')(v.length === 1 ? v[0] : 'todas')} options={LINEAS.filter(([c]) => c !== 'todas').map(([value, label]) => ({ value, label }))} />
              <MultiSelect label="Año" placeholder="Todos" selected={filtros.anios} onChange={poner('anios')} options={(bi.opciones?.anios || []).map(v => ({ value: v, label: v }))} />
              <MultiSelect label="Mes" placeholder="Todos" selected={filtros.meses} onChange={poner('meses')} options={NOMBRES_MES.map((m, i) => ({ value: String(i + 1), label: m }))} />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
              <p role="status" className="text-slate-600">
                {actualizando ? 'Actualizando…' : <>Mostrando <strong>{t.de}</strong> · {periodo}. Cambian Resultados y Análisis.</>}
                {errorFiltros && <span className="block text-red-600">{errorFiltros}</span>}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {hayFiltros(filtros) && <button type="button" onClick={() => setFiltros(SIN_FILTROS)} className="font-semibold text-orange-700 hover:underline">Limpiar filtros</button>}
                <button type="button" onClick={verFinanciero} className="font-semibold text-brand-dark hover:underline">Ver Análisis Financiero</button>
                <GuardarFiltros modulo="dashboard" valores={filtros} vacios={SIN_FILTROS} />
              </div>
            </div>
          </section>

        </>
      ) : <p role="alert" className="text-sm text-red-600">No se pudieron cargar los resultados. Recarga la página para intentarlo de nuevo.</p>)}

      <PanelPestana clave="resultados" activa={pestana} className="space-y-6">
      {bi && (
        <>
          {/* ─── Tarjetas ──────────────────────────────────────────────────── */}
          <div className={cn('grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 dash-a3', atenuar)}>
            <BiCard
              label={nombreKpi('Ingresos')}
              value={formatCurrency(k.ingresosTotales)}
              growth={cambios.ingresos} growthLabel={contra('ingresos')}
              onClick={() => setExplain({
                title: nombreKpi('Ingresos'), value: formatCurrency(k.ingresosTotales), icon: Wallet,
                queEs: `Todo lo que ha entrado por ${t.de} · ${periodo}.`,
                comoSeCalcula: `${f.linea === 'todas' ? `Licencias **${formatCurrency(k.ingresosLicencias)}** + equipos **${formatCurrency(k.ingresosEquipos)}**.` : f.linea === 'licencias' ? `Suma de **${k.numPagos}** pagos de licencias.` : `Suma de **${k.unidadesEquipos}** equipos vendidos.`} ${conPeriodo ? 'El porcentaje compara los mismos meses, ya cerrados, del año anterior.' : 'El porcentaje compara los dos últimos años completos.'}`,
                origen: t.origenIngreso, action: irFinanciero,
              })}
            />
            <BiCard
              label={nombreKpi('Costos')}
              value={formatCurrency(k.costosTotales)}
              growth={cambios.costos} growthInvertido growthLabel={contra('costos')}
              onClick={() => setExplain({
                title: nombreKpi('Costos'), value: formatCurrency(k.costosTotales), icon: PiggyBank,
                queEs: `Lo que han costado: ${t.costos} · ${periodo}.`,
                comoSeCalcula: `${[f.linea !== 'equipos' && `Recargas con su 4x1000 **${formatCurrency(k.costosLicencias)}**`, f.linea !== 'licencias' && `Equipos vendidos **${formatCurrency(k.costosEquipos)}**`].filter(Boolean).join(' + ')}. No incluye gastos fijos como internet o publicidad: esos están en Gastos y metas.`,
                origen: t.origenCosto, action: irFinanciero,
              })}
            />
            <BiCard
              label={nombreKpi('Ganancia')}
              value={formatCurrency(k.gananciaTotal)}
              growth={cambios.ganancia} growthLabel={contra('ganancia')}
              onClick={() => setExplain({
                title: nombreKpi('Ganancia'), value: formatCurrency(k.gananciaTotal), icon: TrendingUp,
                queEs: `Lo que queda después de pagar ${t.costos}, antes de los gastos fijos · ${periodo}.`,
                comoSeCalcula: `**${formatCurrency(k.ingresosTotales)}** de ingresos − **${formatCurrency(k.costosTotales)}** de costos.`,
                origen: t.origen, action: irFinanciero,
              })}
            />
            <BiCard
              label="Margen bruto"
              value={fmtPct(k.margenPctTotal, 1)}
              sub={!conPeriodo && k.margenPctUltimo != null ? `${fmtPct(k.margenPctUltimo, 1)} en ${k.anioActual}, último año cerrado` : 'de lo que entra queda como ganancia'}
              onClick={() => setExplain({
                title: 'Margen bruto', value: fmtPct(k.margenPctTotal, 1), icon: Percent,
                queEs: `De cada $100 que entran, cuántos quedan después de pagar ${t.costos} · ${periodo}.`,
                comoSeCalcula: '**Ganancia ÷ ingresos × 100**.',
                origen: t.origen, action: irFinanciero,
              })}
            />
          </div>

          {y && (
            <Card className={cn('border-ui-border', atenuar)}>
              <CardBody className="flex flex-wrap items-center gap-x-8 gap-y-3">
                <div>
                  <p className="text-xs uppercase tracking-wide text-gray-400 font-semibold">{conPeriodo ? 'Contra el año anterior' : 'Año corrido'}</p>
                  <p className="text-sm text-gray-600">{y.etiqueta} {y.anioActual} vs. {y.anioAnterior}{y.hastaHoy ? ', al mismo día' : ''}</p>
                </div>
                <div className="flex items-center gap-2">
                  <DollarSign size={16} className="text-orange-500" />
                  <span className="text-sm text-gray-500">Ingresos:</span>
                  <span className="font-bold text-brand-accent">{formatCurrency(y.ingresosActual)}</span>
                  <GrowthBadge pct={y.crecimientoIngresosPct} />
                </div>
                <div className="flex items-center gap-2">
                  <PiggyBank size={16} className="text-orange-500" />
                  <span className="text-sm text-gray-500">Costos:</span>
                  <span className="font-bold text-brand-accent">{formatCurrency(y.costosActual)}</span>
                  <GrowthBadge pct={y.crecimientoCostosPct} invertido />
                </div>
                <div className="flex items-center gap-2">
                  <TrendingUp size={16} className="text-orange-500" />
                  <span className="text-sm text-gray-500">Ganancia:</span>
                  <span className="font-bold text-brand-accent">{formatCurrency(y.gananciaActual)}</span>
                  <GrowthBadge pct={y.crecimientoGananciaPct} />
                </div>
              </CardBody>
            </Card>
          )}

          {!vista.porMes.length && <Panel titulo="Sin movimientos con estos filtros"><p className="py-6 text-center text-sm text-slate-600">No hay ventas ni costos de {t.de} en el período elegido.</p></Panel>}

          {vista.porMes.length > 0 && (<>
          {/* Los mismos gráficos de Análisis Financiero */}
          {vista.porAnio.length > 1 && (
            <Panel titulo="Año por año" detalle={`Ingresos, costos y ganancia de ${t.de} · ${periodo}`} className={atenuar}>
              <PorAnio anual={vista.porAnio.map(a => ({ ...a, margen: a.margenPct }))} movil={esMovil} />
              <ChartInsight text={narrarIngresosCostosAnio(vista.porAnio)} />
            </Panel>
          )}

          <Panel className={atenuar}
            titulo={{ ganancia: '¿Cuánto queda cada mes?', ingresos: '¿Cuánto entra cada mes?', costos: '¿Cuánto cuesta cada mes?', mrr: 'Ingreso recurrente (MRR) por mes' }[medida]}
            detalle={medida === 'mrr' ? `Solo licencias: cada pago dividido por los meses de su plan · ${periodo}` : `Pesos por mes de ${t.de} · ${periodo}`}
            accion={<SelectorMedida opciones={[['ganancia', 'Ganancia'], ['ingresos', 'Ingresos'], ['costos', 'Costos'], ...(f.linea === 'equipos' ? [] : [['mrr', 'MRR']])]} valor={medida} onChange={setMedidaMes} />}>
            {medida === 'mrr'
              ? <LineaMensual datos={vista.porMes} campo="mrr" formato={fmtPesosCorto} color={COLOR.recargas} desdeCero movil={esMovil} vacio="Se necesitan al menos dos meses." />
              : <MesAMes serie={vista.porMes.map(m => ({ ...m, margen: m.margenPct }))} medida={medida} movil={esMovil} metas={f.linea === 'todas' ? plan?.metasIngresos : null} />}
            <ChartInsight text={narrarTendenciaMensual(vista.porMes, medida, conPeriodo)} />
          </Panel>

          <div className={atenuar}><VentasPorMes historial={vista.historial} filtros={f} metas={plan?.metasIngresos} movil={esMovil} /></div>

          {/* ─── Composición del ingreso + tabla año a año ─────────────────── */}
          <div className={cn('grid grid-cols-1 lg:grid-cols-5 gap-4', atenuar)}>
            <Panel titulo={{ todas: '¿De dónde viene el ingreso?', licencias: '¿De dónde viene el ingreso de licencias?', equipos: '¿Qué equipos traen el ingreso?' }[f.linea]}
              detalle={`${{ todas: 'Pagos de licencias por tipo, y equipos', licencias: 'Por tipo de pago', equipos: 'Por tipo de equipo' }[f.linea]} · ${periodo}`} className="lg:col-span-2">
              <Torta movil datos={partes} formato={fmtPesos} centro={{ valor: fmtPesosCorto(k.ingresosTotales), texto: 'entraron' }} />
              <ChartInsight text={narrarComposicion(partes)} />
            </Panel>

            <Card className="border-ui-border lg:col-span-3">
              <CardHeader className="border-slate-100">
                <CardTitle>Comparativo año a año</CardTitle>
                <p className="text-sm text-gray-400 mt-0.5">{t.de[0].toUpperCase() + t.de.slice(1)} · {periodo}. Bajo cada cifra, cuánto creció frente a los mismos meses del año anterior; el mes en curso, hasta el mismo día. En costos, verde es que bajaron.</p>
              </CardHeader>
              <CardBody className="p-0 overflow-x-auto">
                <table className="tabla w-full text-[13px]">
                  <thead>
                    <tr className="border-b border-ui-border bg-slate-50 text-left text-slate-600">
                      <th className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap font-semibold">Año</th>
                      <th className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap font-semibold text-right">Ingresos</th>
                      <th className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap font-semibold text-right">Costos</th>
                      <th className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap font-semibold text-right">Ganancia</th>
                      <th className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap font-semibold text-right">Margen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      // El año en curso (parcial) nunca puede ganar "Mejor año histórico"
                      // — compite en desventaja estructural contra años completos.
                      const mejorAnio = vista.porAnio
                        .filter(r => !r.parcial)
                        .reduce((best, r) => (!best || r.ingresos > best.ingresos ? r : best), null)
                      const anioEnCurso = vista.porAnio.find(r => r.parcial)?.anio
                      return vista.porAnio.map((r, i) => (
                        <tr key={r.anio} className={`border-b border-slate-100 ${'bg-white'}`}>
                          <td className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap align-top font-bold text-brand-accent">
                            <span className="flex flex-col items-start gap-1">
                              {r.anio}
                              {mejorAnio && r.anio === mejorAnio.anio && (
                                <SmartTag tone="good" icon={Trophy}>Mejor año</SmartTag>
                              )}
                              {anioEnCurso && Number(r.anio) === Number(anioEnCurso) && (
                                <SmartTag tone="info" icon={Hourglass}>En curso</SmartTag>
                              )}
                            </span>
                          </td>
                        <td className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap align-top text-right">{formatCurrency(r.ingresos)}<Crece c={r.comparacion} campo="crecimientoIngresosPct" /></td>
                        <td className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap align-top text-right text-gray-500">{formatCurrency(r.costos)}<Crece c={r.comparacion} campo="crecimientoCostosPct" invertido /></td>
                        <td className={cn('px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap align-top text-right font-semibold', r.ganancia < 0 && 'text-red-700')}>{formatCurrency(r.ganancia)}<Crece c={r.comparacion} campo="crecimientoGananciaPct" /></td>
                        <td className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap align-top text-right font-semibold text-emerald-700">{fmtPct(r.margenPct, 1)}</td>
                        </tr>
                      ))
                    })()}
                  </tbody>
                </table>
              </CardBody>
            </Card>
          </div>
          </>)}

        </>
      )}
      </PanelPestana>

      <PanelPestana clave="analisis" activa={pestana}>
      {bi && (
        <>
          {/* ─── Análisis económico-financiero ─────────────────────────────── */}
          <div>
            <div className="mb-4">
              <div>
                <h2 className="text-xl font-bold text-brand-accent">Análisis económico-financiero</h2>
                <p className="text-sm text-gray-500">Qué dicen tus cifras de {t.de} y qué conviene hacer · {periodo}</p>
              </div>
            </div>
            <FinancialAnalysis bi={vista} filtros={f} />
          </div>
        </>
      )}
      </PanelPestana>
    </div>
  )
}
