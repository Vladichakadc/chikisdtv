import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Tv, TrendingUp, DollarSign, PieChart as PieChartIcon, Wallet, PiggyBank, Receipt, AlertTriangle, ShieldCheck, X } from 'lucide-react'
import api from '../../config/api'
import { formatCurrency } from '../../utils/excelUtils'
import { useEsMovil } from '../../hooks/useEsMovil'
import { KpiCard } from '../../components/ui/KpiCard'
import { KpiExplainModal } from '../../components/ui/KpiExplainModal'
import { MultiSelect } from '../../components/ui/MultiSelect'
import { DataTable } from '../../components/ui/DataTable'
import { Panel, SelectorMedida } from '../../components/ui/Panel'
import { fmtPesosCorto, fmtPct } from './pagos/lecturas'
import { Torta, Ranking, Vacio } from './inventario/GraficasInventario'
import { UnidadesPorMes, IngresosYCosto, IngresosPorAnio } from './dispositivos/GraficasDispositivos'
import {
  prepararVentas, filtrarVentas, opcionesVentas, resumenVentas, porTipo, porMedio, porAnio, porMarca, porGarantia, porMes, SIN_FILTROS,
} from './dispositivos/analisisDispositivos'
import { GuardarFiltros } from '../../components/ui/GuardarFiltros'
import { filtrosIniciales } from '../../utils/filtrosGuardados'

const CSS = `
  @keyframes disp-fade-up { from { opacity:0; transform:translateY(18px) } to { opacity:1; transform:translateY(0) } }
  .disp-a1 { animation: disp-fade-up .45s cubic-bezier(.22,1,.36,1) both }
  @media (prefers-reduced-motion: reduce) { .disp-a1 { animation: none } }
`

const MAX_TIPOS = 10
const plural = (n, uno, varios) => `${n.toLocaleString('es-CO')} ${n === 1 ? uno : varios}`
const equipos = (n) => plural(n, 'equipo', 'equipos')
const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1)
// Desde 10 millones el valor completo no cabe junto al ícono; va en "Ver detalle"
const pesosTarjeta = (v) => (Math.abs(v) >= 1e7 ? fmtPesosCorto(v) : formatCurrency(v))
const opciones = (lista) => lista.map(v => ({ value: v, label: mayuscula(v) }))

const FILTROS = [
  ['tipos', 'Dispositivo', 'Todos los dispositivos'],
  ['anios', 'Año', 'Todos los años'],
  ['meses', 'Mes', 'Todos los meses'],
  ['medios', 'Medio de pago', 'Todos los medios'],
  ['estados', 'Estado', 'Todos los estados'],
  ['garantias', 'Garantía', 'Vigente y vencida'],
]

const COLUMNAS = [
  { key: 'nombre', label: 'Dispositivo', render: (r) => <span className="font-medium text-brand-accent whitespace-nowrap">{r.nombre}</span> },
  { key: 'unidades', label: 'Vendidos' },
  { key: 'ingresos', label: 'Ingresos', render: (r) => formatCurrency(r.ingresos) },
  { key: 'ticket', label: 'Precio promedio', render: (r) => formatCurrency(r.ticket) },
  { key: 'costo', label: 'Costo', render: (r) => (r.conCosto ? formatCurrency(r.costo) : '—') },
  { key: 'utilidad', label: 'Utilidad', render: (r) => (r.utilidad == null ? '—' : formatCurrency(r.utilidad)) },
  { key: 'margenPct', label: 'Margen', render: (r) => fmtPct(r.margenPct, 1) },
].map((c, i) => (i === 0 ? c : { ...c, className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap' }))

export default function AnalisisDispositivosPage() {
  const [ventas, setVentas] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filtros, setFiltros] = useState(() => filtrosIniciales('analisis-dispositivos', SIN_FILTROS))
  const [medida, setMedida] = useState('unidades')
  const [explain, setExplain] = useState(null)
  const movil = useEsMovil()
  const navigate = useNavigate()

  useEffect(() => {
    api.get('/admin/payments/ventas-equipos')
      .then(r => setVentas(prepararVentas(r.data)))
      .catch(err => setError(err.response?.data?.error || err.message))
      .finally(() => setLoading(false))
  }, [])

  const listas = useMemo(() => opcionesVentas(ventas), [ventas])
  const filas = useMemo(() => filtrarVentas(ventas, filtros), [ventas, filtros])
  const d = useMemo(() => ({
    resumen: resumenVentas(filas), tipos: porTipo(filas), marcas: porMarca(filas), garantia: porGarantia(filas),
    medios: porMedio(filas), anios: porAnio(filas), meses: porMes(filas, movil ? 6 : 12),
  }), [filas, movil])

  if (error) return <p role="alert" className="p-8 text-center text-red-600">No se pudo cargar el análisis: {error}</p>

  const hayFiltros = Object.values(filtros).some(v => v.length > 0)
  const { resumen: r } = d
  const lider = d.tipos[0]
  const nMeses = movil ? 6 : 12
  const notaTop = d.tipos.length > MAX_TIPOS ? ` Los ${MAX_TIPOS} más vendidos; todos están en la tabla.` : ''
  const conUtilidad = d.tipos.filter(t => t.utilidad != null).sort((a, b) => b.utilidad - a.utilidad).slice(0, MAX_TIPOS)

  const irAVentas = { label: 'Ver Venta Dispositivos', onClick: () => navigate('/admin/ventas-dispositivos') }
  const tarjetas = [
    { icon: Tv, tone: 'indigo', label: 'Equipos vendidos', value: r.total.toLocaleString('es-CO'), sub: plural(r.activos, 'activo', 'activos'),
      queEs: 'Cuántos equipos se han vendido y cuántos siguen activos con clientes.', comoSeCalcula: 'Cada registro de venta cuenta como un equipo. **Activos** son los que tienen Estado = Activo.' },
    { icon: DollarSign, tone: 'emerald', label: 'Ingresos', value: pesosTarjeta(r.ingresos), completo: formatCurrency(r.ingresos), sub: 'Suma de precios de venta',
      queEs: 'El dinero vendido en equipos.', comoSeCalcula: 'Suma del **precio de venta**. Incluye lo que aún deben los clientes.' },
    { icon: Wallet, tone: 'amber', label: 'Costo', value: pesosTarjeta(r.costo), completo: formatCurrency(r.costo), sub: r.sinCosto > 0 ? `${plural(r.sinCosto, 'venta', 'ventas')} sin costo registrado` : 'Todas las ventas tienen costo',
      queEs: 'Cuánto costó comprar los equipos vendidos.', comoSeCalcula: 'Suma del campo **costo** de cada venta. Las que no lo tienen suman cero.' },
    { icon: PiggyBank, tone: r.utilidad >= 0 ? 'teal' : 'red', label: 'Utilidad bruta', value: pesosTarjeta(r.utilidad), completo: formatCurrency(r.utilidad), sub: r.margenPct != null ? `Margen ${fmtPct(r.margenPct, 1)} sobre ingresos` : 'Sin ingresos registrados',
      queEs: 'Lo que queda después de pagar los equipos.', comoSeCalcula: `**Ingresos − costo.** No descuenta gastos operativos.${r.sinCosto > 0 ? ` Está por encima de la real: **${equipos(r.sinCosto)}** no tienen costo registrado.` : ''}` },
    { icon: Receipt, tone: 'sky', label: 'Precio promedio', value: formatCurrency(r.ticket), sub: 'Por equipo vendido',
      queEs: 'Cuánto se cobra en promedio por equipo.', comoSeCalcula: 'Ingresos ÷ equipos vendidos.' },
    { icon: TrendingUp, tone: 'orange', label: 'Más vendido', value: lider?.nombre || '—', sub: lider ? `${equipos(lider.unidades)} · ${fmtPct((lider.unidades / r.total) * 100)} del total` : 'Sin ventas',
      queEs: 'La referencia que conviene tener siempre en inventario.', comoSeCalcula: 'El dispositivo con más ventas. Se unen los nombres distintos del mismo equipo, como "Fire TV 4KMAX" y "Fire TV 4K MAX".' },
    { icon: ShieldCheck, tone: 'purple', label: 'En garantía', value: r.enGarantia.toLocaleString('es-CO'), sub: r.total ? `${fmtPct((r.enGarantia / r.total) * 100)} de lo vendido` : 'Sin ventas',
      queEs: 'Equipos por los que todavía podrías tener que responder.', comoSeCalcula: 'Ventas con **menos de un año** desde su fecha.' },
    { icon: AlertTriangle, tone: 'red', label: 'Por cobrar', value: formatCurrency(r.porCobrar), sub: r.conDeuda > 0 ? `${plural(r.conDeuda, 'venta', 'ventas')} con saldo` : 'Sin deudas pendientes',
      queEs: 'Lo que los clientes aún deben por equipos entregados.', comoSeCalcula: 'Suma del saldo de las ventas marcadas con **Debe = SI**.' },
  ]

  return (
    <div className="space-y-5 pb-12">
      <style>{CSS}</style>
      <KpiExplainModal info={explain} onClose={() => setExplain(null)} />

      <div className="disp-a1 relative rounded-3xl overflow-hidden px-6 py-7 sm:px-7 sm:py-8" style={{ background: 'linear-gradient(135deg,#0f172a 0%,#1e1b4b 100%)' }}>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/25 mb-4">
          <PieChartIcon size={12} className="text-indigo-300" />
          <span className="text-indigo-300 text-xs font-semibold tracking-widest uppercase">Análisis</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white leading-tight" style={{ fontFamily: "'Plus Jakarta Sans',sans-serif", letterSpacing: '-0.02em' }}>Análisis de Dispositivos</h1>
        <p className="text-indigo-100/70 text-sm mt-2">Qué equipos vendes, cuánto dejan, cómo te pagan y cuáles siguen en garantía</p>
      </div>

      <section aria-label="Filtros" className="bg-ui-surface rounded-xl shadow-card border border-ui-border p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {FILTROS.map(([campo, label, placeholder]) => (
            <MultiSelect key={campo} label={label} placeholder={placeholder} options={opciones(listas[campo])}
              selected={filtros[campo]} onChange={(valor) => setFiltros(f => ({ ...f, [campo]: valor }))} />
          ))}
        </div>
        {!loading && (
          <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 text-sm text-slate-600">
            <span>{hayFiltros
              ? <>Analizando <strong>{filas.length}</strong> de <strong>{ventas.length}</strong> ventas. Tarjetas, gráficas y tabla usan este filtro.</>
              : <>Analizando las <strong>{ventas.length}</strong> ventas de equipos.</>}</span>
            {hayFiltros && <button type="button" onClick={() => setFiltros(SIN_FILTROS)} className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"><X size={14} /> Limpiar filtros</button>}
            <GuardarFiltros modulo="analisis-dispositivos" valores={filtros} vacios={SIN_FILTROS} className="ml-auto" />
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {tarjetas.map(({ queEs, comoSeCalcula, completo, ...t }) => (
          <KpiCard key={t.label} {...t} loading={loading}
            onClick={() => setExplain({ title: t.label, value: completo || t.value, icon: t.icon, queEs, comoSeCalcula, origen: `Ventas del módulo **Venta Dispositivos**${hayFiltros ? ', con los filtros actuales' : ''}.`, action: irAVentas })} />
        ))}
      </div>

      {!loading && filas.length === 0 && (
        <Panel titulo="Sin ventas para analizar">
          <Vacio>{hayFiltros ? 'Ninguna venta coincide con los filtros. Quita alguno para ver resultados.' : 'Registra ventas en Venta Dispositivos para ver el análisis.'}</Vacio>
        </Panel>
      )}

      {!loading && filas.length > 0 && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel titulo="¿Qué marca se vende más?" detalle={medida === 'unidades' ? 'Equipos vendidos por marca' : 'Ingresos COP por marca'}
              accion={<SelectorMedida opciones={[['unidades', 'Unidades'], ['ingresos', 'Ingresos']]} valor={medida} onChange={setMedida} />}>
              <Torta movil={movil} datos={d.marcas.map(m => ({ ...m, valor: m[medida] })).filter(m => m.valor > 0)}
                formato={medida === 'unidades' ? equipos : formatCurrency}
                centro={medida === 'unidades' ? { valor: r.total.toLocaleString('es-CO'), texto: 'equipos' } : { valor: fmtPesosCorto(r.ingresos), texto: 'ingresos' }} />
            </Panel>
            <Panel titulo="¿Cuántos siguen en garantía?" detalle="La garantía cubre un año desde la venta">
              <Torta movil={movil} datos={d.garantia} formato={equipos} centro={{ valor: r.enGarantia.toLocaleString('es-CO'), texto: 'en garantía' }} />
            </Panel>
            <Panel className="lg:col-span-2" titulo="Ingresos y costo por mes" detalle={`Pesos COP, hasta ${nMeses} meses. En los rótulos, M = millones y k = miles`}>
              <IngresosYCosto datos={d.meses} movil={movil} />
            </Panel>
            <Panel titulo="Equipos vendidos por dispositivo" detalle={`Unidades.${notaTop}`}>
              <Ranking datos={d.tipos.slice(0, MAX_TIPOS)} campo="nombre" valor="unidades" formato={(v) => v.toLocaleString('es-CO')} color="#2a6fd6" movil={movil}
                detalle={(t) => [equipos(t.unidades), `Ingresos: ${formatCurrency(t.ingresos)}`]} vacio="Sin ventas." />
            </Panel>
            <Panel titulo="Utilidad por dispositivo" detalle="Ingresos menos costo, solo ventas con costo registrado">
              <Ranking datos={conUtilidad} campo="nombre" valor="utilidad" formato={fmtPesosCorto} color="#16a34a" movil={movil}
                detalle={(t) => [formatCurrency(t.utilidad), `Margen: ${fmtPct(t.margenPct, 1)}`, `${equipos(t.conCosto)} con costo`]} vacio="Ninguna venta filtrada tiene costo registrado." />
            </Panel>
            <Panel titulo="Equipos vendidos por mes" detalle={`Unidades, hasta ${nMeses} meses`}>
              <UnidadesPorMes datos={d.meses} />
            </Panel>
            <Panel titulo="Ingresos por año" detalle="Pesos COP">
              <IngresosPorAnio datos={d.anios} />
            </Panel>
            <Panel className="lg:col-span-2" titulo="¿Cómo te pagan?" detalle="Ingresos COP por medio de pago">
              <Ranking datos={d.medios.slice(0, MAX_TIPOS)} campo="nombre" valor="ingresos" formato={fmtPesosCorto} color="#7c4ddb" movil={movil}
                detalle={(m) => [formatCurrency(m.ingresos), plural(m.unidades, 'venta', 'ventas')]} vacio="Sin ingresos." />
            </Panel>
          </div>

          <Panel titulo="Detalle por dispositivo" detalle="Utilidad y margen solo con las ventas que tienen costo registrado.">
            <DataTable columns={COLUMNAS} data={d.tipos.map(t => ({ ...t, id: t.nombre }))} defaultSortKey="unidades" defaultSortDir="desc" />
          </Panel>
        </>
      )}
    </div>
  )
}
