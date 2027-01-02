import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Tv, TrendingUp, DollarSign, Wallet, PiggyBank, Receipt, AlertTriangle, ShieldCheck, PieChart } from 'lucide-react'
import api from '../../config/api'
import { formatCurrency } from '../../utils/excelUtils'
import { useEsMovil } from '../../hooks/useEsMovil'
import { EncabezadoPagina } from '../../components/ui/EncabezadoPagina'
import { FiltrosPagina } from '../../components/ui/FiltrosPagina'
import { PanelPestana, Pestanas, usePestana } from '../../components/ui/Pestanas'
import { Lectura } from '../../components/ui/LecturaAnalisis'
import { TarjetaIndicador } from '../../components/ui/TarjetaIndicador'
import { DASH_TIPOS } from './dashboard/AlAire'
import { KpiExplainModal } from '../../components/ui/KpiExplainModal'
import { MultiSelect } from '../../components/ui/MultiSelect'
import { DataTable } from '../../components/ui/DataTable'
import { Panel, SelectorMedida } from '../../components/ui/Panel'
import { fmtPesosCorto, fmtPct } from './pagos/lecturas'
import { Torta, Ranking, Vacio } from './inventario/GraficasInventario'
import { UnidadesPorMes, IngresosYCosto, IngresosPorAnio } from './dispositivos/GraficasDispositivos'
import { incluyeMesActual, prepararVentas, filtrarVentas, opcionesVentas, resumenVentas, porTipo, porMedio, porAnio, porMarca, porGarantia, porMes, SIN_FILTROS, nombreMesFiltro } from './dispositivos/analisisDispositivos'
import { todayStr } from '../../utils/dateUtils'
import { alternar, alternarVarios, filtrosIniciales } from '../../utils/filtrosGuardados'
import { alternarMes } from '../../utils/referencias'
import { sumaDe, total } from '../../utils/totales'

const MAX_TIPOS = 10
const plural = (n, uno, varios) => `${n.toLocaleString('es-CO')} ${n === 1 ? uno : varios}`
const equipos = (n) => plural(n, 'equipo', 'equipos')
const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1)
// Desde 10 millones el valor completo no cabe junto al ícono; va en "Ver detalle"
const pesosTarjeta = (v) => (Math.abs(v) >= 1e7 ? fmtPesosCorto(v) : formatCurrency(v))
const opciones = (lista) => lista.map(v => ({ value: v, label: mayuscula(v) }))

const FILTROS = [
  ['tipos', 'Dispositivo', 'Todos'],
  ['anios', 'Año', 'Todos'],
  ['meses', 'Mes', 'Todos'],
  ['medios', 'Medio de pago', 'Todos'],
  ['estados', 'Estado', 'Todos'],
  ['garantias', 'Garantía', 'Todas'],
  ['cobros', 'Cobro', 'Todos'],
]

const COLUMNAS = [
  { key: 'nombre', label: 'Dispositivo', render: (r) => <span className="font-medium text-brand-accent whitespace-nowrap">{r.nombre}</span> },
  { key: 'unidades', suma: true, barra: true, label: 'Vendidos' },
  { key: 'ingresos', suma: true, barra: true, label: 'Ingresos', render: (r) => formatCurrency(r.ingresos) },
  { key: 'ticket', label: 'Precio promedio', render: (r) => formatCurrency(r.ticket) },
  { key: 'costo', label: 'Costo', render: (r) => (r.conCosto ? formatCurrency(r.costo) : '—') },
  { key: 'utilidad', label: 'Utilidad', render: (r) => (r.utilidad == null ? '—' : formatCurrency(r.utilidad)) },
  { key: 'margenPct', label: 'Margen', render: (r) => fmtPct(r.margenPct, 1) },
].map((c, i) => (i === 0 ? c : { ...c, className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap' }))

const PESTANAS = [
  { clave: 'resumen', texto: 'Resumen', icon: PieChart },
  { clave: 'equipos', texto: 'Por dispositivo', icon: Tv },
  { clave: 'ventas', texto: 'Ventas y cobro', icon: Wallet },
]

export default function AnalisisDispositivosPage() {
  const [pestana, abrirPestana] = usePestana(PESTANAS)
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
    medios: porMedio(filas), anios: porAnio(filas), meses: porMes(filas, movil ? 6 : 12, incluyeMesActual(filtros) ? todayStr().slice(0, 7) : ''),
  }), [filas, movil, filtros])

  if (error) return <p role="alert" className="p-8 text-center text-red-600">No se pudo cargar el análisis: {error}</p>

  const hayFiltros = Object.values(filtros).some(v => v.length > 0)
  const { resumen: r } = d
  const lider = d.tipos[0]
  const nMeses = movil ? 6 : 12
  const notaTop = d.tipos.length > MAX_TIPOS ? ` Los ${MAX_TIPOS} más vendidos; el total los incluye todos.` : ''
  const conUtilidad = d.tipos.filter(t => t.utilidad != null).sort((a, b) => b.utilidad - a.utilidad).slice(0, MAX_TIPOS)

  // La gráfica por mes muestra los últimos; las ventas sin fecha tampoco caben en ella
  const faltanMeses = sumaDe(d.meses, 'unidades') < r.total ? ' El total incluye todas las ventas de los filtros.' : ''
  const vendidos = total(r.total, equipos), ingresos = total(r.ingresos, formatCurrency)
  // Filtrar tocando las gráficas
  const elegir = (campo) => (v) => setFiltros(f => ({ ...f, [campo]: alternar(f[campo], v) }))
  const elegirMes = (ym) => setFiltros(f => alternarMes(f, ym, nombreMesFiltro))
  const elegirMarca = (marca) => setFiltros(f => ({ ...f, tipos: alternarVarios(f.tipos, [...new Set(ventas.filter(v => v._marca === marca).map(v => v._tipo))]) }))
  const irAVentas = { label: 'Ver Venta de Equipos', onClick: () => navigate('/admin/ventas-dispositivos') }
  const tarjetas = [
    { icon: Tv, label: 'Equipos vendidos', value: r.total.toLocaleString('es-CO'), sub: plural(r.activos, 'activo', 'activos'),
      queEs: 'Cuántos equipos se han vendido y cuántos siguen activos con clientes.', comoSeCalcula: 'Cada registro de venta cuenta como un equipo. **Activos** son los que tienen Estado = Activo.' },
    { icon: DollarSign, label: 'Ingresos', value: pesosTarjeta(r.ingresos), completo: formatCurrency(r.ingresos), sub: 'Suma de precios de venta',
      queEs: 'El dinero vendido en equipos.', comoSeCalcula: 'Suma del **precio de venta**. Incluye lo que aún deben los clientes.' },
    { icon: Wallet, label: 'Costo', value: pesosTarjeta(r.costo), completo: formatCurrency(r.costo), sub: r.sinCosto > 0 ? `${plural(r.sinCosto, 'venta', 'ventas')} sin costo registrado` : 'Todas las ventas tienen costo',
      queEs: 'Cuánto costó comprar los equipos vendidos.', comoSeCalcula: 'Suma del campo **costo** de cada venta. Las que no lo tienen suman cero.' },
    { icon: PiggyBank, tono: r.utilidad < 0 ? 'alerta' : undefined, label: 'Utilidad bruta', value: pesosTarjeta(r.utilidad), completo: formatCurrency(r.utilidad), sub: r.margenPct != null ? `Margen ${fmtPct(r.margenPct, 1)} sobre ingresos` : 'Sin ingresos registrados',
      queEs: 'Lo que queda después de pagar los equipos.', comoSeCalcula: `**Ingresos − costo.** No descuenta gastos operativos.${r.sinCosto > 0 ? ` Está por encima de la real: **${equipos(r.sinCosto)}** no tienen costo registrado.` : ''}` },
    { icon: Receipt, label: 'Precio promedio', value: formatCurrency(r.ticket), sub: 'Por equipo vendido',
      queEs: 'Cuánto se cobra en promedio por equipo.', comoSeCalcula: 'Ingresos ÷ equipos vendidos.' },
    { icon: TrendingUp, label: 'Más vendido', value: lider?.nombre || '—', sub: lider ? `${equipos(lider.unidades)} · ${fmtPct((lider.unidades / r.total) * 100)} del total` : 'Sin ventas',
      queEs: 'La referencia que conviene tener siempre en inventario.', comoSeCalcula: 'El dispositivo con más ventas. Se unen los nombres distintos del mismo equipo, como "Fire TV 4KMAX" y "Fire TV 4K MAX".' },
    { icon: ShieldCheck, label: 'En garantía', value: r.enGarantia.toLocaleString('es-CO'), sub: r.total ? `${fmtPct((r.enGarantia / r.total) * 100)} de lo vendido` : 'Sin ventas',
      queEs: 'Equipos por los que todavía podrías tener que responder.', comoSeCalcula: 'Ventas con **menos de un año** desde su fecha.' },
    { icon: AlertTriangle, tono: r.porCobrar > 0 ? 'atencion' : undefined, label: 'Por cobrar', value: formatCurrency(r.porCobrar), sub: r.conDeuda > 0 ? `${plural(r.conDeuda, 'venta', 'ventas')} con saldo` : 'Sin deudas pendientes',
      queEs: 'Lo que los clientes aún deben por equipos entregados.', comoSeCalcula: 'Suma del saldo de las ventas marcadas con **Debe = SI**.' },
  ]

  const sinDatos = !loading && filas.length === 0 && (
    <Panel titulo="Sin ventas para analizar">
      <Vacio>{hayFiltros ? 'Ninguna venta coincide con los filtros. Quita alguno para ver resultados.' : 'Registra ventas en Venta de Equipos para ver el análisis.'}</Vacio>
    </Panel>
  )
  const listo = !loading && filas.length > 0

  return (
    <div className="dash-txt max-w-7xl mx-auto pb-12">
      <style hidden>{DASH_TIPOS}</style>
      <KpiExplainModal info={explain} onClose={() => setExplain(null)} />
      <EncabezadoPagina titulo="Análisis de Dispositivos"
        pestanas={<Pestanas etiqueta="Secciones del análisis" opciones={PESTANAS} activa={pestana} onChange={abrirPestana} />}>
        <FiltrosPagina modulo="analisis-dispositivos" valores={filtros} vacios={SIN_FILTROS} onLimpiar={() => setFiltros(SIN_FILTROS)} onAplicar={setFiltros} columnas={7}
          estado={loading ? 'Cargando…' : hayFiltros ? <>Analizando <strong>{filas.length}</strong> de <strong>{ventas.length}</strong> ventas. Tarjetas, gráficas y tabla usan este filtro.</> : <>Analizando las <strong>{ventas.length}</strong> ventas de equipos.</>}>
          {FILTROS.map(([campo, label, placeholder]) => (
            <MultiSelect key={campo} label={label} placeholder={placeholder} options={opciones(listas[campo])}
              selected={filtros[campo]} onChange={(valor) => setFiltros(f => ({ ...f, [campo]: valor }))} />
          ))}
        </FiltrosPagina>
      </EncabezadoPagina>

      <PanelPestana clave="resumen" activa={pestana}>
        {listo && (
          <Lectura titulo={`${equipos(r.total)} ${r.total === 1 ? 'vendido' : 'vendidos'} por ${formatCurrency(r.ingresos)}`} alerta={r.utilidad < 0}
            detalle={`${r.utilidad < 0 ? `Se pierden ${formatCurrency(-r.utilidad)}: costaron más de lo que se cobró.` : `Quedan ${formatCurrency(r.utilidad)} después de pagar los equipos${r.margenPct != null ? `, un margen de ${fmtPct(r.margenPct, 1)}` : ''}.`}${r.sinCosto > 0 ? ` ${plural(r.sinCosto, 'venta no tiene', 'ventas no tienen')} costo registrado, así que la utilidad real es menor.` : ''}`}
            partes={r.utilidad > 0 && r.costo > 0 ? [{ nombre: 'Costo', color: '#475569', valor: r.costo, texto: fmtPct((r.costo / r.ingresos) * 100, 1) }, { nombre: 'Utilidad', color: '#16a34a', valor: r.utilidad, texto: fmtPct(r.margenPct, 1) }] : []} etiqueta="Reparto de lo vendido" />
        )}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-5">
          {tarjetas.map(({ queEs, comoSeCalcula, completo, ...t }) => (
            <TarjetaIndicador key={t.label} titulo={t.label} valor={loading ? '…' : t.value} detalle={t.sub} tono={loading ? undefined : t.tono}
              onClick={() => setExplain({ title: t.label, value: completo || t.value, icon: t.icon, queEs, comoSeCalcula, origen: `Ventas del módulo **Venta de Equipos**${hayFiltros ? ', con los filtros actuales' : ''}.`, action: irAVentas })} />
          ))}
        </div>
        {sinDatos}
        {listo && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel filtra="una marca" titulo="¿Qué marca se vende más?" totales={medida === 'unidades' ? vendidos : ingresos} detalle={medida === 'unidades' ? 'Equipos vendidos por marca' : 'Ingresos COP por marca'}
              accion={<SelectorMedida opciones={[['unidades', 'Unidades'], ['ingresos', 'Ingresos']]} valor={medida} onChange={setMedida} />}>
              <Torta movil={movil} onElegir={elegirMarca} datos={d.marcas.map(m => ({ ...m, valor: m[medida] })).filter(m => m.valor > 0)}
                formato={medida === 'unidades' ? equipos : formatCurrency}
                centro={medida === 'unidades' ? { valor: r.total.toLocaleString('es-CO'), texto: 'equipos' } : { valor: fmtPesosCorto(r.ingresos), texto: 'ingresos' }} />
            </Panel>
            <Panel filtra="una parte" titulo="¿Cuántos siguen en garantía?" totales={vendidos} detalle="La garantía cubre un año desde la venta">
              <Torta movil={movil} onElegir={elegir('garantias')} datos={d.garantia} formato={equipos} centro={{ valor: r.enGarantia.toLocaleString('es-CO'), texto: 'en garantía' }} />
            </Panel>
            <Panel filtra="un mes" className="lg:col-span-2" titulo="Ingresos y costo por mes" totales={[...total(r.ingresos, formatCurrency, 'Ingresos'), ...total(r.costo, formatCurrency, 'Costo')]} detalle={`Pesos COP, hasta ${nMeses} meses. En los rótulos, M = millones y k = miles.${faltanMeses}`}>
              <IngresosYCosto datos={d.meses} movil={movil} onElegir={elegirMes} />
            </Panel>
          </div>
        )}
      </PanelPestana>

      <PanelPestana clave="equipos" activa={pestana}>
        {sinDatos}
        {listo && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel filtra="un equipo" titulo="Equipos vendidos por dispositivo" totales={vendidos} detalle={`Unidades.${notaTop}`}>
              <Ranking onElegir={elegir('tipos')} datos={d.tipos.slice(0, MAX_TIPOS)} campo="nombre" valor="unidades" formato={(v) => v.toLocaleString('es-CO')} color="#2a6fd6" movil={movil}
                detalle={(t) => [equipos(t.unidades), `Ingresos: ${formatCurrency(t.ingresos)}`]} vacio="Sin ventas." />
            </Panel>
            <Panel filtra="un equipo" titulo="Utilidad por dispositivo" totales={total(sumaDe(d.tipos, 'utilidad'), formatCurrency)} detalle="Ingresos menos costo, solo ventas con costo registrado">
              <Ranking onElegir={elegir('tipos')} datos={conUtilidad} campo="nombre" valor="utilidad" formato={fmtPesosCorto} color="#16a34a" movil={movil}
                detalle={(t) => [formatCurrency(t.utilidad), `Margen: ${fmtPct(t.margenPct, 1)}`, `${equipos(t.conCosto)} con costo`]} vacio="Ninguna venta filtrada tiene costo registrado." />
            </Panel>
            <Panel className="lg:col-span-2" titulo="Detalle por dispositivo" detalle="Utilidad y margen solo con las ventas que tienen costo registrado.">
              <DataTable columns={COLUMNAS} data={d.tipos.map(t => ({ ...t, id: t.nombre }))} defaultSortKey="unidades" defaultSortDir="desc" />
            </Panel>
          </div>
        )}
      </PanelPestana>

      <PanelPestana clave="ventas" activa={pestana}>
        {sinDatos}
        {listo && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel filtra="un mes" titulo="Equipos vendidos por mes" totales={vendidos} detalle={`Unidades, hasta ${nMeses} meses.${faltanMeses}`}>
              <UnidadesPorMes datos={d.meses} onElegir={elegirMes} />
            </Panel>
            <Panel filtra="un año" titulo="Ingresos por año" totales={total(sumaDe(d.anios, 'ingresos'), formatCurrency)} detalle="Pesos COP">
              <IngresosPorAnio datos={d.anios} onElegir={elegir('anios')} />
            </Panel>
            <Panel filtra="un medio" className="lg:col-span-2" titulo="¿Cómo te pagan?" totales={ingresos} detalle="Ingresos COP por medio de pago">
              <Ranking onElegir={elegir('medios')} datos={d.medios.slice(0, MAX_TIPOS)} campo="nombre" valor="ingresos" formato={fmtPesosCorto} color="#7c4ddb" movil={movil}
                detalle={(m) => [formatCurrency(m.ingresos), plural(m.unidades, 'venta', 'ventas')]} vacio="Sin ingresos." />
            </Panel>
          </div>
        )}
      </PanelPestana>
    </div>
  )
}
