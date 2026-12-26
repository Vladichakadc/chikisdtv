import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Tv, DollarSign, AlertCircle, Clock, TrendingUp,
  Wallet, PiggyBank, Percent, BarChart3, Lightbulb, Activity,
  Trophy, Hourglass, RefreshCw, Calendar, Receipt, Upload, ShieldAlert,
  Filter, GitCompareArrows, Minus,
} from 'lucide-react'
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, Cell, LabelList, ReferenceLine,
} from 'recharts'
import api from '../../config/api'
import { useUi } from '../../context/UiContext'
import { useEsMovil } from '../../hooks/useEsMovil'
import { Card, CardHeader, CardBody, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { KpiExplainModal } from '../../components/ui/KpiExplainModal'
import { Panel, SelectorMedida } from '../../components/ui/Panel'
import { formatCurrency } from '../../utils/excelUtils'
import { Torta } from './inventario/GraficasInventario'
import { LineaMensual, MesAMes, PorAnio } from './financiero/GraficasFinanciero'
import { COLOR } from './financiero/lecturas'
import { fmtPct, fmtPesos, fmtPesosCorto } from './pagos/lecturas'
import { cn } from '../../utils/cn'
import { diasLabel } from './planificador/rowHelpers'
import { AlAire, BotonAire, DASH_TIPOS } from './dashboard/AlAire'
import { Respaldos } from './dashboard/Respaldos'
import { TareasHoy } from './dashboard/TareasHoy'
import { ResumenMeta } from './dashboard/ResumenMeta'
import { GuiaRenovaciones } from './dashboard/GuiaRenovaciones'
import { IndicadoresClave } from './dashboard/IndicadoresClave'
import { PulsoNegocio } from './dashboard/PulsoNegocio'
import { IngresoPorClientePanel } from './dashboard/IngresoPorClientePanel'
import {
  narrarIngresosCostosAnio, narrarTendenciaMensual, narrarVentasLicenciaAnio, narrarVentasLicenciaMes,
  narrarVentasLicenciaComparativo, narrarComposicion, FinancialAnalysis,
} from './dashboard/narrativas'
import {
  BiCard, GrowthBadge, SmartTag, ChartInsight, MES_LABELS, LABEL_STYLE, formatCompactCurrency,
} from './dashboard/biShared'

const CSS = `
  @keyframes dash-fade-up { from { opacity:0; transform:translateY(18px) } to { opacity:1; transform:translateY(0) } }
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
  .dash-chart-controls { display: flex; flex-wrap: wrap; gap: 4px; background: #f1f5f9; border-radius: 10px; padding: 3px; }
  .dash-chart-btn {
    padding: 5px 12px; border-radius: 8px; font-size: 11.5px; font-weight: 700;
    cursor: pointer; transition: all .18s; border: none; background: transparent; color: #64748b;
    white-space: nowrap; display: inline-flex; align-items: center; gap: 5px;
  }
  .dash-chart-btn.active { background: #fff; color: #c2410c; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
  .dash-chart-btn.active.blue { color: #1d4ed8; }
  .dash-chart-btn:not(.active):hover { color: #334155; }
  .dash-filter-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  @media (max-width: 639px) {
    .dash-chart-controls { flex-wrap: nowrap; overflow-x: auto; max-width: 100%; scrollbar-width: none; }
    .dash-chart-controls::-webkit-scrollbar { display: none }
    .dash-chart-btn { padding: 8px 12px; }
    .dash-filter-row { width: 100%; flex-wrap: nowrap; }
  }
  .dash-filter-tag {
    display: inline-flex; align-items: center; gap: 4px;
    font-size: 10px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: .06em;
  }
  @media (prefers-reduced-motion: reduce) {
    .dash-a1, .dash-a2, .dash-a3, .dash-orb-1, .dash-orb-2, .dash-card, .dash-kpi { animation: none !important; transition: none !important }
    .dash-kpi::before { display: none !important }
  }
`

// ─── Página principal ─────────────────────────────────────────────────────────

export default function DashboardHome() {
  const navigate = useNavigate()
  const { showToast } = useUi()
  const [stats, setStats] = useState(null)
  const [bi, setBi] = useState(null)
  // Indicadores operativos (vencidas, por vencer, deuda, capacidad, equipos):
  // GET /dashboard/operacion — reemplaza la descarga del Planificador completo
  const [operacion, setOperacion] = useState(null)
  // Movimiento de clientes para el Pulso del negocio (crecimiento neto, abandono)
  const [retencion, setRetencion] = useState(null)
  // Celular: gráficos más bajos, sin etiquetas que se montan y análisis plegado
  const esMovil = useEsMovil()
  const [verAnalisis, setVerAnalisis] = useState(null) // null = según pantalla
  const [tareas, setTareas] = useState(null)
  const [plan, setPlan] = useState(null) // meta del mes y gastos
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [restoringBackup, setRestoringBackup] = useState(false)
  const [anioVentasLicencia, setAnioVentasLicencia] = useState(null)
  const [mesVentasLicencia, setMesVentasLicencia] = useState(null)
  const [modoVistaVentas, setModoVistaVentas] = useState('mensual') // 'mensual' | 'comparar'
  const [medidaVentas, setMedidaVentas] = useState('ingresos') // 'ingresos' | 'numVentas'
  const [medidaMes, setMedidaMes] = useState('ganancia')
  const [mostrarPromedioVentas, setMostrarPromedioVentas] = useState(false)
  const [showArpuPanel, setShowArpuPanel] = useState(false)
  const [explain, setExplain] = useState(null)

  // `silent`: en las recargas de fondo (auto-refresh cada 60s y al recuperar el
  // foco de la pestaña) no queremos que un token vencido/ausente en ese instante
  // dispare el cierre de sesión — eso cerraba de golpe cualquier modal abierto
  // mientras el usuario estaba en otra pestaña. Ver client/src/config/api.js.
  const cargarTareas = ({ silent = true } = {}) =>
    api.get('/admin/dashboard/tareas', { silent }).then((r) => setTareas(r.data)).catch(() => {})
  const load = ({ silent = false } = {}) => Promise.all([
    api.get('/admin/dashboard-stats', { silent }).then((r) => setStats(r.data)),
    api.get('/admin/dashboard-bi', { silent }).then((r) => setBi(r.data)),
    api.get('/admin/dashboard/operacion', { silent }).then((r) => setOperacion(r.data)),
    cargarTareas({ silent }),
    api.get('/admin/plan-financiero', { silent }).then((r) => setPlan(r.data)).catch(() => {}),
    api.get('/admin/dashboard-bi/retencion', { silent }).then((r) => setRetencion(r.data)).catch(() => {}),
  ])

  useEffect(() => {
    load().catch(() => {}).finally(() => setLoading(false))

    const onFocus = () => load({ silent: true }).catch(() => {})
    window.addEventListener('focus', onFocus)
    const interval = setInterval(() => load({ silent: true }).catch(() => {}), 60000)

    return () => {
      window.removeEventListener('focus', onFocus)
      clearInterval(interval)
    }
  }, [])

  const handleSync = async () => {
    setSyncing(true)
    try {
      // Los datos de cuenta ya se leen directo de Cuentas Padre: no hay nada que
      // copiar, solo recargar las cifras.
      await load()
      showToast('Datos actualizados.', 'success')
    } catch (e) {
      showToast(e.response?.data?.error || e.message, 'error')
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

  // Ingreso de licencias por tipo de pago; cada tipo conserva su color
  const composicion = useMemo(() => {
    const COLORES = { Renovacion: ['Renovaciones', COLOR.licencias], 'Activacion Pantalla': ['Activaciones', COLOR.equipos], 'Cambio de Plan': ['Cambios de plan', COLOR.recargas] }
    const partes = Object.entries(COLORES).map(([tipo, [nombre, color]]) => ({ nombre, color, valor: bi?.tipoPago.find(t => t.tipo === tipo)?.total || 0 }))
    const otros = (bi?.tipoPago || []).filter(t => !COLORES[t.tipo]).reduce((s, t) => s + t.total, 0)
    return [...partes, { nombre: 'Otros', color: COLOR.otros, valor: otros }].filter(p => p.valor > 0)
  }, [bi])

  const diasAlerta = operacion?.diasAlerta ?? 8

  const valorEnRiesgo = bi?.ltv?.valorEnRiesgo || 0

  // "Hoy al aire": cada segmento abre su lista en el Planificador, donde están
  // las acciones completas (WhatsApp, Renovar, Editar)
  const CATEGORIA_AIRE = { vencido: 'vencido', alerta: 'alerta', deuda: 'debe', libres: 'libre' }
  const abrirEnPlanificador = (clave) => navigate('/admin/planificador', { state: { abrirCategoria: CATEGORIA_AIRE[clave] } })
  const verClienteEnPlanificador = (c) => navigate('/admin/planificador', { state: { buscar: c.nicknames[0] || c.nombre } })

  // ─── Ventas de licencias — mes a mes, filtrable por año ────────────────────
  const aniosVentasLicencia = useMemo(() => {
    if (!bi) return []
    return [...new Set(bi.porMes.map(m => Number(m.anio)))].filter(Boolean).sort((a, b) => b - a)
  }, [bi])

  useEffect(() => {
    if (anioVentasLicencia == null && aniosVentasLicencia.length > 0) {
      setAnioVentasLicencia(aniosVentasLicencia[0])
    }
  }, [aniosVentasLicencia, anioVentasLicencia])

  const ventasLicenciaPorMes = useMemo(() => {
    if (!bi || anioVentasLicencia == null) return []
    const porMesMap = {}
    for (const m of bi.porMes) {
      if (Number(m.anio) === anioVentasLicencia) porMesMap[Number(m.key.split('-')[1])] = m
    }
    const hoy = new Date()
    const esAnioActual = anioVentasLicencia === hoy.getFullYear()
    const mesHoy = hoy.getMonth() + 1
    return MES_LABELS.map((label, i) => {
      const m = porMesMap[i + 1]
      return {
        mes: i + 1, label, ingresos: m?.ingLicencias || 0, numVentas: m?.numVentas || 0,
        // Mes en curso: su valor es parcial y no es comparable con un mes cerrado.
        parcial: esAnioActual && (i + 1) === mesHoy,
      }
    })
  }, [bi, anioVentasLicencia])

  // ─── Comparativo mes a mes vs. año anterior (misma escala, para leer si el
  // negocio va mejor o peor que el año pasado, mes por mes) ─────────────────
  const ventasLicenciaComparativo = useMemo(() => {
    if (!bi || anioVentasLicencia == null) return []
    const porMesMapAnt = {}
    for (const m of bi.porMes) {
      if (Number(m.anio) === anioVentasLicencia - 1) porMesMapAnt[Number(m.key.split('-')[1])] = m
    }
    const enCurso = ventasLicenciaPorMes.find(m => m.parcial)?.mes ?? 13
    const primero = bi.porMes[0]?.key || ''
    return ventasLicenciaPorMes.map(m => {
      // Antes del primer registro del negocio no hay dato: no es un mes en cero
      const hayAnterior = `${anioVentasLicencia - 1}-${String(m.mes).padStart(2, '0')}` >= primero
      return { ...m, ingresosAnterior: hayAnterior ? porMesMapAnt[m.mes]?.ingLicencias || 0 : null, comparable: hayAnterior && m.mes < enCurso }
    })
  }, [bi, ventasLicenciaPorMes, anioVentasLicencia])

  const resumenVentasLicencia = useMemo(() => {
    if (!bi || !ventasLicenciaPorMes.length) return null
    // El mes en curso (parcial) queda fuera de "mejor/peor mes" y del promedio
    // mensual: comparado contra meses cerrados siempre "pierde" por incompleto.
    const conDatos = ventasLicenciaPorMes.filter(m => m.numVentas > 0 && !m.parcial)
    const totalIngresos = ventasLicenciaPorMes.reduce((s, m) => s + m.ingresos, 0)
    const totalVentas = ventasLicenciaPorMes.reduce((s, m) => s + m.numVentas, 0)
    const ticketPromedio = totalVentas > 0 ? Math.round(totalIngresos / totalVentas) : 0
    const promedioMensual = conDatos.length > 0
      ? Math.round(conDatos.reduce((s, m) => s + m.ingresos, 0) / conDatos.length) : 0
    const mejorMes = conDatos.length ? conDatos.reduce((a, b) => (b.ingresos > a.ingresos ? b : a)) : null
    const peorMes = conDatos.length ? conDatos.reduce((a, b) => (b.ingresos < a.ingresos ? b : a)) : null

    // Solo se comparan meses cerrados que existen en los dos años
    const comparables = ventasLicenciaComparativo.filter(m => m.comparable)
    const periodo = comparables.length ? `${comparables[0].label} a ${comparables.at(-1).label}` : null
    const anterior = bi.porMes.filter(m => Number(m.anio) === anioVentasLicencia - 1)
    const sumar = (l, k) => l.reduce((s, m) => s + m[k], 0)
    const totalIngresosComparable = sumar(comparables, 'ingresos'), totalVentasComparable = sumar(comparables, 'numVentas')
    const totalIngresosAnterior = sumar(comparables, 'ingresosAnterior')
    const totalVentasAnterior = anterior.filter(m => comparables.some(c => c.mes === Number(m.key.slice(5)))).reduce((s, m) => s + m.numVentas, 0)
    const crecimientoIngresosPct = totalIngresosAnterior > 0
      ? Number((((totalIngresosComparable - totalIngresosAnterior) / totalIngresosAnterior) * 100).toFixed(1)) : null
    const crecimientoVentasPct = totalVentasAnterior > 0
      ? Number((((totalVentasComparable - totalVentasAnterior) / totalVentasAnterior) * 100).toFixed(1)) : null

    let mesDetalle = null
    if (mesVentasLicencia != null) {
      const mesActual = ventasLicenciaPorMes.find(m => m.mes === mesVentasLicencia)
      const mesAnteriorAnio = anterior.find(m => Number(m.key.split('-')[1]) === mesVentasLicencia) || null
      const ticketPromedioMes = mesActual.numVentas > 0 ? Math.round(mesActual.ingresos / mesActual.numVentas) : 0
      const crecimientoIngresosMesPct = !mesActual.parcial && mesAnteriorAnio?.ingLicencias > 0
        ? Number((((mesActual.ingresos - mesAnteriorAnio.ingLicencias) / mesAnteriorAnio.ingLicencias) * 100).toFixed(1)) : null
      const crecimientoVentasMesPct = !mesActual.parcial && mesAnteriorAnio?.numVentas > 0
        ? Number((((mesActual.numVentas - mesAnteriorAnio.numVentas) / mesAnteriorAnio.numVentas) * 100).toFixed(1)) : null
      const pctDelAnio = totalIngresos > 0 ? Number(((mesActual.ingresos / totalIngresos) * 100).toFixed(1)) : 0
      mesDetalle = { mesActual, mesAnteriorAnio, ticketPromedioMes, crecimientoIngresosMesPct, crecimientoVentasMesPct, pctDelAnio }
    }

    return {
      totalIngresos, totalVentas, ticketPromedio, promedioMensual, mejorMes, peorMes,
      crecimientoIngresosPct, crecimientoVentasPct, periodo, mesDetalle,
    }
  }, [bi, ventasLicenciaPorMes, ventasLicenciaComparativo, anioVentasLicencia, mesVentasLicencia])

  if (loading) return <p className="text-gray-500">Cargando estadísticas…</p>
  if (!stats) return <p className="text-red-500">Error al cargar datos</p>

  const enPagos = modoVistaVentas === 'mensual' && medidaVentas === 'numVentas'
  const k = bi?.kpis
  const vsCerrado = k?.crecimientoIngresosUltimo != null ? `${k.anioActual} vs. ${k.anioAnterior}` : 'falta un segundo año completo para comparar'

  return (
    <div className="space-y-8">
      <KpiExplainModal info={explain} onClose={() => setExplain(null)} />

      {showArpuPanel && (
        <IngresoPorClientePanel onClose={() => setShowArpuPanel(false)} />
      )}

      <style>{CSS}</style>

      <style>{DASH_TIPOS}</style>

      <AlAire
        operacion={operacion} stats={stats} valorEnRiesgo={valorEnRiesgo} onAbrir={abrirEnPlanificador}
        acciones={<>
          {import.meta.env.DEV && (
            <>
              <input type="file" accept=".sqlite" id="restore-db-input" className="hidden" onChange={handleRestoreLocalBackup} />
              <BotonAire icon={Upload} onClick={() => document.getElementById('restore-db-input').click()} disabled={restoringBackup}>
                {restoringBackup ? 'Cargando…' : 'BD Local'}
              </BotonAire>
            </>
          )}
          <Respaldos />
          <BotonAire icon={RefreshCw} primario onClick={handleSync} disabled={syncing} className={syncing ? '[&>svg]:animate-spin' : ''}>
            {syncing ? 'Sincronizando…' : 'Sincronizar'}
          </BotonAire>
        </>}
      />

      <TareasHoy tareas={tareas} onCambio={cargarTareas}
        onCliente={(t) => verClienteEnPlanificador({ nombre: t.nombre, nicknames: t.motivos.map(m => m.nickname).filter(Boolean) })} />

      <GuiaRenovaciones guia={operacion?.guia} onCliente={verClienteEnPlanificador} />

      <IndicadoresClave bi={bi} stats={stats} operacion={operacion} onExplicar={setExplain} onIr={navigate} />

      <ResumenMeta plan={plan} />

      {bi && <PulsoNegocio bi={bi} operacion={operacion} retencion={retencion} stats={stats} onExplicar={setExplain} onIr={navigate} />}

      {bi && (
        <>
          {/* ─── Encabezado BI ─────────────────────────────────────────────── */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl p-2.5 shadow-md">
                <BarChart3 size={22} className="text-white" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xl font-bold text-brand-accent">Resultados del negocio</h2>
                <p className="text-sm text-gray-500">Licencias y equipos, todo el historial. Son las mismas cifras de Análisis Financiero.</p>
              </div>
            </div>
            <Button variant="secondary" onClick={() => navigate('/admin/analisis-financiero')}>Ver Análisis Financiero</Button>
          </div>

          {/* ─── KPIs comparativos BI ──────────────────────────────────────── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-6 dash-a3">
            <BiCard
              icon={Wallet} variant="solid" label="Ingresos históricos"
              value={formatCurrency(k.ingresosTotales)}
              growth={k.crecimientoIngresosUltimo} growthLabel={vsCerrado}
              onClick={() => setExplain({
                title: 'Ingresos históricos', value: formatCurrency(k.ingresosTotales), icon: Wallet,
                queEs: 'Todo lo que ha entrado por licencias y venta de equipos desde que hay registros.',
                comoSeCalcula: `Licencias **${formatCurrency(k.ingresosLicencias)}** + equipos **${formatCurrency(k.ingresosEquipos)}**. El porcentaje compara los dos últimos años completos.`,
                origen: 'Pagos y Venta Dispositivos.',
                action: { label: 'Ver Análisis Financiero', onClick: () => navigate('/admin/analisis-financiero') },
              })}
            />
            <BiCard
              icon={PiggyBank} variant="light" label="Costos históricos"
              value={formatCurrency(k.costosTotales)}
              growth={k.crecimientoCostosUltimo} growthInvertido
              growthLabel={k.crecimientoCostosUltimo == null && k.crecimientoIngresosUltimo != null ? `sin costos en ${k.anioAnterior} para comparar` : vsCerrado}
              onClick={() => setExplain({
                title: 'Costos históricos', value: formatCurrency(k.costosTotales), icon: PiggyBank,
                queEs: 'Lo que han costado las recargas de créditos y los equipos vendidos.',
                comoSeCalcula: `Recargas con su 4x1000 **${formatCurrency(k.costosLicencias)}** + equipos vendidos **${formatCurrency(k.costosEquipos)}**. No incluye gastos fijos como internet o publicidad: esos están en Gastos y metas.`,
                origen: 'Costo Pantalla y Venta Dispositivos.',
                action: { label: 'Ver Costo Pantalla', onClick: () => navigate('/admin/costo-pantalla') },
              })}
            />
            <BiCard
              icon={TrendingUp} variant="solid" label="Ganancia histórica"
              value={formatCurrency(k.gananciaTotal)}
              growth={k.crecimientoGananciaUltimo} growthLabel={vsCerrado}
              onClick={() => setExplain({
                title: 'Ganancia histórica', value: formatCurrency(k.gananciaTotal), icon: TrendingUp,
                queEs: 'Lo que queda después de pagar recargas y equipos, antes de los gastos fijos.',
                comoSeCalcula: `**${formatCurrency(k.ingresosTotales)}** de ingresos − **${formatCurrency(k.costosTotales)}** de costos.`,
                origen: 'Pagos, Venta Dispositivos y Costo Pantalla.',
                action: { label: 'Ver Análisis Financiero', onClick: () => navigate('/admin/analisis-financiero') },
              })}
            />
            <BiCard
              icon={Percent} variant="outline" label="Margen bruto"
              value={fmtPct(k.margenPctTotal, 1)}
              sub={k.margenPctUltimo != null ? `${fmtPct(k.margenPctUltimo, 1)} en ${k.anioActual}, último año cerrado` : 'de cada $100 que entran'}
              onClick={() => setExplain({
                title: 'Margen bruto', value: fmtPct(k.margenPctTotal, 1), icon: Percent,
                queEs: 'De cada $100 que entran, cuántos quedan después de pagar recargas y equipos.',
                comoSeCalcula: '**Ganancia ÷ ingresos × 100**.',
                origen: 'Pagos, Venta Dispositivos y Costo Pantalla.',
                action: { label: 'Ver Análisis Financiero', onClick: () => navigate('/admin/analisis-financiero') },
              })}
            />
          </div>

          {bi.comparativoYTD && (
            <Card className="border-orange-100">
              <CardBody className="flex flex-wrap items-center gap-x-8 gap-y-3">
                <div>
                  <p className="text-xs uppercase tracking-wide text-gray-400 font-semibold">Año corrido, meses cerrados</p>
                  <p className="text-sm text-gray-600">{bi.comparativoYTD.etiqueta} {bi.comparativoYTD.anioActual} vs. {bi.comparativoYTD.anioAnterior}</p>
                </div>
                <div className="flex items-center gap-2">
                  <DollarSign size={16} className="text-orange-500" />
                  <span className="text-sm text-gray-500">Ingresos:</span>
                  <span className="font-bold text-brand-accent">{formatCurrency(bi.comparativoYTD.ingresosActual)}</span>
                  <GrowthBadge pct={bi.comparativoYTD.crecimientoIngresosPct} />
                </div>
                <div className="flex items-center gap-2">
                  <PiggyBank size={16} className="text-orange-500" />
                  <span className="text-sm text-gray-500">Costos:</span>
                  <span className="font-bold text-brand-accent">{formatCurrency(bi.comparativoYTD.costosActual)}</span>
                  <GrowthBadge pct={bi.comparativoYTD.crecimientoCostosPct} invertido />
                </div>
                <div className="flex items-center gap-2">
                  <TrendingUp size={16} className="text-orange-500" />
                  <span className="text-sm text-gray-500">Ganancia:</span>
                  <span className="font-bold text-brand-accent">{formatCurrency(bi.comparativoYTD.gananciaActual)}</span>
                  <GrowthBadge pct={bi.comparativoYTD.crecimientoGananciaPct} />
                </div>
              </CardBody>
            </Card>
          )}

          {/* Los mismos gráficos de Análisis Financiero */}
          <Panel titulo="Año por año" detalle="Ingresos, costos y ganancia de licencias y equipos">
            <PorAnio anual={bi.porAnio.map(a => ({ ...a, margen: a.margenPct }))} movil={esMovil} />
            <ChartInsight text={narrarIngresosCostosAnio(bi.porAnio)} />
          </Panel>

          <Panel
            titulo={{ ganancia: '¿Cuánto queda cada mes?', ingresos: '¿Cuánto entra cada mes?', costos: '¿Cuánto cuesta cada mes?', mrr: 'Ingreso recurrente (MRR) por mes' }[medidaMes]}
            detalle={medidaMes === 'mrr' ? 'Solo licencias: cada pago dividido por los meses de su plan' : 'Licencias y equipos, pesos por mes'}
            accion={<SelectorMedida opciones={[['ganancia', 'Ganancia'], ['ingresos', 'Ingresos'], ['costos', 'Costos'], ['mrr', 'MRR']]} valor={medidaMes} onChange={setMedidaMes} />}>
            {medidaMes === 'mrr'
              ? <LineaMensual datos={bi.porMes.filter(m => !m.parcial)} campo="mrr" formato={fmtPesosCorto} color={COLOR.recargas} desdeCero movil={esMovil} vacio="Se necesitan al menos dos meses cerrados." />
              : <MesAMes serie={bi.porMes.map(m => ({ ...m, margen: m.margenPct }))} medida={medidaMes} movil={esMovil} />}
            <ChartInsight text={narrarTendenciaMensual(bi.porMes, medidaMes)} />
          </Panel>

          {/* ─── Ventas de licencias — mes a mes, filtrable por año ────────── */}
          <Card className="border-orange-100">
            <CardHeader className="border-orange-50">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <CardTitle>Ventas de licencias — mes a mes</CardTitle>
                  <p className="text-sm text-gray-400 mt-0.5">
                    {modoVistaVentas === 'mensual'
                      ? medidaVentas === 'ingresos' ? 'Pesos que entraron por licencias. No incluye equipos.' : 'Número de pagos de licencias, sin cortesías.'
                      : <>Barras: {anioVentasLicencia}. Línea punteada: {anioVentasLicencia - 1}. No incluye equipos.</>}
                  </p>
                </div>
                {aniosVentasLicencia.length > 0 && (
                  <div className="flex flex-col items-stretch sm:items-end gap-2 w-full sm:w-auto sm:ml-auto min-w-0">
                    <div className="dash-filter-row">
                      <span className="dash-filter-tag"><Filter size={11} /> Año</span>
                      <div className="dash-chart-controls">
                        {aniosVentasLicencia.map(a => (
                          <button key={a} type="button"
                            className={`dash-chart-btn ${anioVentasLicencia === a ? 'active' : ''}`}
                            onClick={() => setAnioVentasLicencia(a)}
                          >{a}</button>
                        ))}
                      </div>
                    </div>
                    <div className="dash-chart-controls">
                      <button type="button"
                        className={`dash-chart-btn ${modoVistaVentas === 'mensual' ? 'active' : ''}`}
                        onClick={() => setModoVistaVentas('mensual')}
                      ><BarChart3 size={12} /> Mes a mes</button>
                      <button type="button"
                        className={`dash-chart-btn ${modoVistaVentas === 'comparar' ? 'active' : ''}`}
                        onClick={() => { setModoVistaVentas('comparar'); setMesVentasLicencia(null) }}
                      ><GitCompareArrows size={12} /> Comparar vs. año anterior</button>
                      <button type="button"
                        className={`dash-chart-btn ${mostrarPromedioVentas ? 'active' : ''}`}
                        onClick={() => setMostrarPromedioVentas(v => !v)}
                      ><Minus size={12} /> Promedio</button>
                    </div>
                    {modoVistaVentas === 'mensual' && (
                      <div className="dash-chart-controls">
                        {[['ingresos', 'Ingresos'], ['numVentas', 'N.º de pagos']].map(([m, t]) => (
                          <button key={m} type="button" aria-pressed={medidaVentas === m}
                            className={`dash-chart-btn ${medidaVentas === m ? 'active' : ''}`}
                            onClick={() => setMedidaVentas(m)}
                          >{t}</button>
                        ))}
                      </div>
                    )}
                    {modoVistaVentas === 'mensual' && (
                      <div className="dash-chart-controls">
                        <button type="button"
                          className={`dash-chart-btn ${mesVentasLicencia == null ? 'active' : ''}`}
                          onClick={() => setMesVentasLicencia(null)}
                        >Todo el año</button>
                        {MES_LABELS.map((label, i) => (
                          <button key={i} type="button"
                            className={`dash-chart-btn ${mesVentasLicencia === i + 1 ? 'active' : ''}`}
                            onClick={() => setMesVentasLicencia(i + 1)}
                          >{label}</button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </CardHeader>
            <CardBody>
              {resumenVentasLicencia?.totalVentas > 0 ? (
                <>
                  {resumenVentasLicencia.mesDetalle ? (() => {
                    const { mesActual, mesAnteriorAnio, ticketPromedioMes, crecimientoIngresosMesPct, crecimientoVentasMesPct, pctDelAnio } = resumenVentasLicencia.mesDetalle
                    const nombreMes = MES_LABELS[mesVentasLicencia - 1]
                    return (
                      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-4">
                        <BiCard
                          icon={Receipt} variant="solid" label={`Pagos de ${nombreMes} ${anioVentasLicencia}`}
                          value={mesActual.numVentas}
                          growth={crecimientoVentasMesPct}
                          growthLabel={mesActual.parcial ? 'mes en curso, aún no se compara' : crecimientoVentasMesPct != null ? `vs. ${nombreMes} ${anioVentasLicencia - 1}` : `sin ${nombreMes} ${anioVentasLicencia - 1} para comparar`}
                        />
                        <BiCard
                          icon={DollarSign} variant="light" label="Ingresos del mes"
                          value={formatCurrency(mesActual.ingresos)}
                          growth={crecimientoIngresosMesPct}
                          growthLabel={mesActual.parcial ? 'mes en curso, aún no se compara' : crecimientoIngresosMesPct != null ? `vs. ${nombreMes} ${anioVentasLicencia - 1}` : `sin ${nombreMes} ${anioVentasLicencia - 1} para comparar`}
                        />
                        <BiCard
                          icon={Wallet} variant="outline" label="Ticket promedio del mes"
                          value={formatCurrency(ticketPromedioMes)}
                          sub={`${pctDelAnio}% del ingreso de ${anioVentasLicencia}`}
                        />
                        <BiCard
                          icon={Calendar} variant="light" label={`${nombreMes} ${anioVentasLicencia - 1}`}
                          value={mesAnteriorAnio ? formatCurrency(mesAnteriorAnio.ingLicencias) : '—'}
                          sub={mesAnteriorAnio ? `${mesAnteriorAnio.numVentas} ${mesAnteriorAnio.numVentas === 1 ? 'pago' : 'pagos'}` : `Sin datos de ${anioVentasLicencia - 1}`}
                        />
                      </div>
                    )
                  })() : (
                    <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-4">
                      <BiCard
                        icon={Receipt} variant="solid" label={`Pagos de licencias ${anioVentasLicencia}`}
                        value={resumenVentasLicencia.totalVentas}
                        growth={resumenVentasLicencia.crecimientoVentasPct}
                        growthLabel={resumenVentasLicencia.crecimientoVentasPct != null ? `${resumenVentasLicencia.periodo}, vs. ${anioVentasLicencia - 1}` : `sin ${anioVentasLicencia - 1} para comparar`}
                      />
                      <BiCard
                        icon={DollarSign} variant="light" label="Ingreso de licencias"
                        value={formatCurrency(resumenVentasLicencia.totalIngresos)}
                        growth={resumenVentasLicencia.crecimientoIngresosPct}
                        growthLabel={resumenVentasLicencia.crecimientoIngresosPct != null ? `${resumenVentasLicencia.periodo}, vs. ${anioVentasLicencia - 1}` : `sin ${anioVentasLicencia - 1} para comparar`}
                      />
                      <BiCard
                        icon={Wallet} variant="outline" label="Ticket promedio"
                        value={formatCurrency(resumenVentasLicencia.ticketPromedio)}
                        sub={`al mes: ${formatCurrency(resumenVentasLicencia.promedioMensual)}`}
                      />
                      <BiCard
                        icon={Trophy} variant="light" label="Mejor mes"
                        value={resumenVentasLicencia.mejorMes?.label || '—'}
                        sub={resumenVentasLicencia.mejorMes ? `${formatCurrency(resumenVentasLicencia.mejorMes.ingresos)} · ${resumenVentasLicencia.mejorMes.numVentas} pagos` : 'Sin ventas registradas'}
                      />
                    </div>
                  )}

                  <ResponsiveContainer width="100%" height={esMovil ? 250 : 320}>
                    <ComposedChart
                      data={modoVistaVentas === 'comparar' ? ventasLicenciaComparativo : ventasLicenciaPorMes}
                      margin={{ top: 24, right: esMovil ? 0 : 12, left: esMovil ? -14 : 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#fed7aa" opacity={0.4} />
                      <XAxis dataKey="label" tick={{ fontSize: esMovil ? 9 : 12, fill: '#78716c' }} interval={0} />
                      <YAxis
                        yAxisId="left" domain={[0, (dataMax) => Math.ceil(dataMax * 1.15)]} allowDecimals={false} tick={{ fontSize: 11, fill: '#78716c' }}
                        tickFormatter={(v) => v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}K` : v}
                      />
                      <Tooltip
                        formatter={(value, name, p) => (enPagos
                          ? [`${value} · ${formatCurrency(p.payload.ingresos)}`, name]
                          : [`${formatCurrency(value)}${p.dataKey === 'ingresos' ? ` · ${p.payload.numVentas} ${p.payload.numVentas === 1 ? 'pago' : 'pagos'}` : ''}`, name])}
                        labelFormatter={(label) => `${label} ${anioVentasLicencia}`}
                      />
                      {modoVistaVentas === 'comparar' && <Legend wrapperStyle={{ fontSize: 12 }} />}
                      <Bar
                        yAxisId="left" dataKey={enPagos ? 'numVentas' : 'ingresos'} isAnimationActive={false}
                        name={modoVistaVentas === 'comparar' ? `Ingresos ${anioVentasLicencia}` : enPagos ? 'Pagos' : 'Ingresos'}
                        fill="#f97316" radius={[6, 6, 0, 0]} barSize={26}
                      >
                        {(modoVistaVentas === 'comparar' ? ventasLicenciaComparativo : ventasLicenciaPorMes).map((m) => (
                          <Cell
                            key={m.mes}
                            fill={mesVentasLicencia === m.mes ? '#c2410c' : '#f97316'}
                            fillOpacity={m.parcial ? 0.35 : 1}
                            stroke={m.parcial ? '#f97316' : 'none'}
                            strokeDasharray={m.parcial ? '3 2' : undefined}
                          />
                        ))}
                        {!esMovil && <LabelList dataKey={enPagos ? 'numVentas' : 'ingresos'} position="top" formatter={(v) => (enPagos ? v || '' : formatCompactCurrency(v))} style={{ ...LABEL_STYLE, fontSize: 11 }} />}
                      </Bar>
                      {modoVistaVentas === 'comparar' && (
                        <Line
                          yAxisId="left" type="linear" dataKey="ingresosAnterior" name={`Ingresos ${anioVentasLicencia - 1}`}
                          stroke="#64748b" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3, fill: '#64748b' }}
                          isAnimationActive={false}
                        />
                      )}
                      {mostrarPromedioVentas && !enPagos && resumenVentasLicencia.promedioMensual > 0 && (
                        <ReferenceLine
                          yAxisId="left" y={resumenVentasLicencia.promedioMensual} stroke="#059669" strokeDasharray="4 3" strokeWidth={1.5}
                          label={{ value: `Promedio ${formatCompactCurrency(resumenVentasLicencia.promedioMensual)}`, position: 'insideBottomLeft', fill: '#059669', fontSize: 10, fontWeight: 700 }}
                        />
                      )}
                    </ComposedChart>
                  </ResponsiveContainer>
                  <ChartInsight text={modoVistaVentas === 'comparar'
                    ? narrarVentasLicenciaComparativo(ventasLicenciaComparativo, anioVentasLicencia)
                    : resumenVentasLicencia.mesDetalle
                      ? narrarVentasLicenciaMes(resumenVentasLicencia, mesVentasLicencia, anioVentasLicencia)
                      : narrarVentasLicenciaAnio(resumenVentasLicencia, anioVentasLicencia)} />
                </>
              ) : (
                <div className="py-12 text-center text-sm text-gray-400">
                  No hay ventas de licencias registradas para <strong className="text-gray-600">{anioVentasLicencia}</strong>. Selecciona otro año en el filtro o verifica los datos importados en el módulo de Ventas.
                </div>
              )}
            </CardBody>
          </Card>

          {/* ─── Composición del ingreso + tabla año a año ─────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            <Panel titulo="¿De dónde viene el ingreso de licencias?" detalle="Por tipo de pago, todo el historial" className="lg:col-span-2">
              <Torta movil datos={composicion} formato={fmtPesos} centro={{ valor: fmtPesosCorto(k.ingresosLicencias), texto: 'licencias' }} />
              <ChartInsight text={narrarComposicion(bi.tipoPago)} />
            </Panel>

            <Card className="border-orange-100 lg:col-span-3">
              <CardHeader className="border-orange-50">
                <CardTitle>Comparativo año a año</CardTitle>
                <p className="text-sm text-gray-400 mt-0.5">Licencias y equipos. El crecimiento solo compara años completos.</p>
              </CardHeader>
              <CardBody className="p-0 overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="bg-gradient-to-r from-orange-500 to-orange-600 text-white text-left">
                      <th className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap font-semibold">Año</th>
                      <th className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap font-semibold text-right">Ingresos</th>
                      <th className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap font-semibold text-right">Costos</th>
                      <th className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap font-semibold text-right">Ganancia</th>
                      <th className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap font-semibold text-right">Margen</th>
                      <th className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap font-semibold text-right">Crecimiento</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      // El año en curso (parcial) nunca puede ganar "Mejor año histórico"
                      // — compite en desventaja estructural contra años completos.
                      const mejorAnio = bi.porAnio
                        .filter(r => !r.parcial)
                        .reduce((best, r) => (!best || r.ingresos > best.ingresos ? r : best), null)
                      const anioEnCurso = bi.porAnio.find(r => r.parcial)?.anio
                      return bi.porAnio.map((r, i) => (
                        <tr key={r.anio} className={`border-b border-orange-50 ${i % 2 === 0 ? 'bg-white' : 'bg-orange-50/30'}`}>
                          <td className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap font-bold text-orange-700">
                            <span className="inline-flex items-center gap-1.5">
                              {r.anio}
                              {mejorAnio && r.anio === mejorAnio.anio && (
                                <SmartTag tone="good" icon={Trophy}>Mejor año</SmartTag>
                              )}
                              {anioEnCurso && Number(r.anio) === Number(anioEnCurso) && (
                                <SmartTag tone="info" icon={Hourglass}>En curso</SmartTag>
                              )}
                            </span>
                          </td>
                        <td className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap text-right">{formatCurrency(r.ingresos)}</td>
                        <td className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap text-right text-gray-500">{formatCurrency(r.costos)}</td>
                        <td className={cn('px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap text-right font-semibold', r.ganancia < 0 && 'text-red-700')}>{formatCurrency(r.ganancia)}</td>
                        <td className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap text-right font-semibold text-emerald-700">{fmtPct(r.margenPct, 1)}</td>
                        <td className="px-2 first:pl-4 last:pr-4 py-2.5 whitespace-nowrap text-right">
                          {r.crecimientoIngresosPct != null ? <GrowthBadge pct={r.crecimientoIngresosPct} /> : <span className="text-gray-300">—</span>}
                        </td>
                        </tr>
                      ))
                    })()}
                  </tbody>
                </table>
              </CardBody>
            </Card>
          </div>

          {/* ─── Operaciones · Panel de control ────────────────────────────── */}
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="bg-gradient-to-br from-slate-700 to-slate-800 rounded-xl p-2.5 shadow-md">
                <Activity size={22} className="text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-brand-accent">Operaciones · Panel de control</h2>
                <p className="text-sm text-gray-500">Ocupación de capacidad instalada y clientes que requieren atención inmediata</p>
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
                          'h-full rounded-full transition-all',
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
                    <div className="overflow-auto max-h-64">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="sticky top-0 bg-slate-50 text-gray-500">
                            <th className="px-4 py-2 text-left font-semibold">Cuenta</th>
                            <th className="px-4 py-2 text-center font-semibold">Cap.</th>
                            <th className="px-4 py-2 text-center font-semibold">Ocup.</th>
                            <th className="px-4 py-2 text-left font-semibold w-28">Uso</th>
                          </tr>
                        </thead>
                        <tbody>
                          {bi.ocupacion.detalle.map((c, i) => (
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
                    <div className="overflow-auto max-h-72">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="sticky top-0 bg-red-50 text-gray-500">
                            <th className="px-4 py-2 text-left font-semibold">Cliente</th>
                            <th className="px-4 py-2 text-left font-semibold">Nickname</th>
                            <th className="px-4 py-2 text-right font-semibold">Ha pagado</th>
                            <th className="px-4 py-2 text-center font-semibold">Vence</th>
                            <th className="px-4 py-2 text-center font-semibold">Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {bi.clientesEnRiesgo.map((c, i) => (
                            <tr key={c.customerId || i} className={cn('border-t border-gray-50', i % 2 === 1 && 'bg-gray-50/50')}>
                              <td className="px-4 py-2 font-medium text-brand-accent">{c.nombre}</td>
                              <td className="px-4 py-2 font-mono text-gray-500">{c.nickname || '—'}</td>
                              <td className="px-4 py-2 text-right font-semibold text-brand-accent tabular-nums">
                                {c.ltvHistorico > 0 ? formatCurrency(c.ltvHistorico) : <span className="text-gray-300">—</span>}
                              </td>
                              <td className="px-4 py-2 text-center whitespace-nowrap tabular-nums">
                                {c.venceEl ? (
                                  <>
                                    <span className="text-gray-600">{c.venceEl}</span>
                                    <span className={cn('block text-[10px] font-semibold', c.diasRestantes <= 0 ? 'text-red-600' : 'text-amber-600')}>
                                      {diasLabel(c.diasRestantes)}
                                    </span>
                                  </>
                                ) : <span className="text-gray-300">—</span>}
                              </td>
                              <td className="px-4 py-2 text-center">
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
                    <div className="px-4 py-2.5 border-t border-gray-100 bg-red-50/50 text-xs text-red-600 font-medium flex items-center gap-1.5">
                      <ShieldAlert size={12} />
                      Valor total en riesgo: <span className="font-bold ml-1">{formatCurrency(bi.ltv?.valorEnRiesgo || 0)}</span>
                    </div>
                  </CardBody>
                </Card>
              )}
            </div>
          </div>

          {/* ─── Análisis económico-financiero ─────────────────────────────── */}
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl p-2.5 shadow-md">
                <Lightbulb size={22} className="text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-brand-accent">Análisis económico-financiero</h2>
                <p className="text-sm text-gray-500">Qué dicen hoy tus cifras de licencias y equipos y qué conviene hacer</p>
              </div>
            </div>
            {(verAnalisis ?? !esMovil) ? (
              <>
                <FinancialAnalysis bi={bi} />
                {esMovil && (
                  <button type="button" onClick={() => setVerAnalisis(false)} className="mt-3 w-full min-h-[44px] rounded-xl border border-orange-200 text-sm font-semibold text-orange-700">
                    Ocultar análisis
                  </button>
                )}
              </>
            ) : (
              <button type="button" onClick={() => setVerAnalisis(true)}
                className="w-full min-h-[48px] rounded-xl bg-orange-50 border border-orange-200 text-sm font-semibold text-orange-700 flex items-center justify-center gap-2">
                <Lightbulb size={16} /> Ver el análisis completo del negocio
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
