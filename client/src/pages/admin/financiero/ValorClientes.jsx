// Ingreso recurrente (MRR) y valor de los clientes (LTV). Datos de
// GET /admin/dashboard-bi: miden la vida completa de cada cliente y el último
// mes hasta hoy, por eso no cambian con los filtros del período.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Repeat, PiggyBank, TrendingUp, Gem, Wallet, Clock, AlertCircle, Tv } from 'lucide-react'
import { TarjetaIndicador } from '../../../components/ui/TarjetaIndicador'
import { KpiExplainModal } from '../../../components/ui/KpiExplainModal'
import { Panel } from '../../../components/ui/Panel'
import { ChartInsight, narrarLtv, narrarMrr } from '../dashboard/biShared'
import { SegmentosLtv } from '../dashboard/SegmentosLtv'
import { Columnas, Torta } from '../inventario/GraficasInventario'
import { fmtPesos, fmtPesosCorto, fmtPct } from '../pagos/lecturas'
import { COLOR, porPlan } from './lecturas'
import { total } from '../../../utils/totales'
import { RitmoVentas } from './RitmoVentas'

const signo = (v) => (v == null ? '—' : `${v > 0 ? '+' : ''}${fmtPct(v, 1)}`)

export function ValorClientes({ bi: datos, movil }) {
  // Esta sección es solo de licencias; porMes.ingresos incluye equipos
  const bi = { ...datos, porMes: datos.porMes.map(m => ({ ...m, ingresos: m.ingLicencias })) }
  const navigate = useNavigate()
  const [explicar, setExplicar] = useState(null)
  const { kpis: k, ltv } = bi
  const cards = [
    { icon: Repeat, titulo: 'Ingreso recurrente (MRR)', valor: fmtPesosCorto(k.mrrActual), completo: fmtPesos(k.mrrActual), nota: k.mrrMesLabel ? `de ${k.mrrMesLabel}, por mes` : 'sin pagos', trend: k.crecimientoMrrMomPct,
      queEs: 'Cuánto entra de verdad cada mes si se reparte cada plan en su duración.', como: 'Cada venta se **divide por los meses de su plan**: un anual de $190.000 aporta $15.833 al mes.' },
    { icon: PiggyBank, titulo: 'Proyección a un año (ARR)', valor: fmtPesosCorto(k.arrActual), completo: fmtPesos(k.arrActual), nota: 'si se mantiene el ritmo',
      queEs: 'Cuánto entraría en 12 meses con el ingreso recurrente actual.', como: '**MRR del último mes, hasta hoy, × 12**.' },
    { icon: TrendingUp, tone: k.momentumMrrPct == null ? 'indigo' : k.momentumMrrPct >= 0 ? 'emerald' : 'red', titulo: 'Ritmo del recurrente', valor: signo(k.momentumMrrPct), nota: k.momentumMrrPct == null ? 'faltan meses para comparar' : 'últimos 3 meses contra los 3 anteriores',
      queEs: 'Si el ingreso recurrente viene creciendo o cayendo.', como: 'Suma del MRR de los **últimos 3 meses, hasta hoy,** frente a la de los 3 anteriores.' },
    { icon: Tv, titulo: 'Ingreso por pantalla', valor: fmtPesosCorto(k.ingresoPorPantalla), completo: fmtPesos(k.ingresoPorPantalla), nota: `costo ${fmtPesosCorto(k.costoPorPantalla)} · ${k.totalPantallas} pantallas`,
      queEs: 'Cuánto ha producido en promedio cada pantalla del Planificador.', como: `Ingresos de todo el historial ÷ **${k.totalPantallas}** pantallas. El costo por pantalla es **${fmtPesos(k.costoPorPantalla)}**.` },
    { icon: Gem, titulo: 'Valor de un cliente (LTV)', valor: fmtPesosCorto(ltv.ltvPromedio), completo: fmtPesos(ltv.ltvPromedio), nota: `promedio de ${ltv.numClientes} clientes`,
      queEs: 'Cuánto deja un cliente durante toda su relación con el negocio.', como: 'Suma de los pagos de cada cliente, promediada.' },
    { icon: Wallet, titulo: 'Pago mensual por cliente', valor: fmtPesos(ltv.arpuMensualLtv), nota: 'por mes activo',
      queEs: 'Cuánto paga en promedio un cliente por cada mes que permanece.', como: 'Lo que pagó cada cliente ÷ sus meses de vida, promediado.' },
    { icon: Clock, titulo: 'Meses que dura un cliente', valor: ltv.vidaPromedioMeses.toLocaleString('es-CO'), nota: 'promedio, del primer al último pago',
      queEs: 'Cuánto dura un cliente con nosotros.', como: 'Meses entre la primera activación y el último pago, promediados.' },
    { icon: AlertCircle, titulo: 'Valor en riesgo', valor: fmtPesosCorto(ltv.valorEnRiesgo), completo: fmtPesos(ltv.valorEnRiesgo), nota: `${ltv.clientesEnRiesgoCount} clientes vencidos o por vencer`,
      queEs: 'Lo que han pagado en su historia los clientes que hoy podrían irse.', como: 'Suma del LTV de quienes tienen pantallas **vencidas o próximas a vencer**.', action: { label: 'Ver Planificador', onClick: () => navigate('/admin/planificador') } },
  ]
  const planes = porPlan(bi.mrrPorTipoPlan.map(p => ({ nombre: p.plan.replace(/^Plan\s+/i, ''), mrr: p.mrr })), 'mrr')
  const totalMrr = planes.reduce((s, p) => s + p.valor, 0)
  const percentiles = [['El 25% paga hasta', 'p25'], ['La mitad paga hasta', 'p50'], ['El 75% paga hasta', 'p75'], ['El 90% paga hasta', 'p90'], ['El que más', 'max']]
    .map(([texto, c]) => ({ texto, nombre: { p25: '25%', p50: '50%', p75: '75%', p90: '90%', max: 'Máximo' }[c], valor: ltv.percentiles[c] }))
  return (
    <section className="mt-8" aria-labelledby="valor-clientes">
      <h2 id="valor-clientes" className="dash-num text-2xl font-bold text-slate-900">Ingreso recurrente y valor de los clientes</h2>
      <p className="text-sm text-slate-600 mt-1 mb-4">Solo licencias y con todo el historial: esta parte <strong>no cambia con los filtros de arriba</strong>, porque mide la vida completa de cada cliente.</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        {cards.map(c => (
          <TarjetaIndicador key={c.titulo} titulo={c.titulo} valor={c.valor} detalle={c.nota} cambio={{ valor: c.trend }}
            onClick={() => setExplicar({ title: c.titulo, value: c.completo || c.valor, icon: c.icon, queEs: c.queEs, comoSeCalcula: c.como, origen: 'Pagos y Planificador · todo el historial.', action: c.action })} />
        ))}
      </div>
      <KpiExplainModal info={explicar} onClose={() => setExplicar(null)} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel titulo="¿Qué plan sostiene el ingreso recurrente?" totales={total(totalMrr, fmtPesos)} detalle="Aporte de cada plan al MRR de todo el historial">
          <Torta movil={movil} datos={planes} formato={fmtPesos} centro={{ valor: fmtPesosCorto(totalMrr), texto: 'MRR acumulado' }} />
          <ChartInsight text={narrarMrr(bi)} />
        </Panel>
        <Panel titulo="¿Cuánto ha pagado cada cliente?" totales={total(ltv.ltvPromedio, fmtPesos, 'Promedio')} detalle="Clientes ordenados de menor a mayor valor">
          <Columnas datos={percentiles} campo="nombre" valor="valor" formato={fmtPesosCorto} color={COLOR.equipos} anchoEje={66}
            detalle={(p) => [p.texto, fmtPesos(p.valor)]} vacio="Aún no hay clientes con pagos." />
        </Panel>
        <Panel titulo="Clientes por segmento de valor" totales={total(ltv.numClientes, (v) => `${v.toLocaleString('es-CO')} clientes`)} detalle="Cinco grupos del mismo tamaño según lo que han pagado" className="lg:col-span-2">
          <SegmentosLtv datos={ltv.segmentos} onVerCliente={(c) => navigate('/admin/planificador', { state: { buscar: c.nickname || c.nombre } })} />
          <ChartInsight text={narrarLtv(ltv)} />
        </Panel>
        <RitmoVentas porMes={datos.porMes} movil={movil} className="lg:col-span-2" />
      </div>
    </section>
  )
}
