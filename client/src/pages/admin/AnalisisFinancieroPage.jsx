import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Loader2, ChevronDown, Info, Lightbulb, DollarSign, Wallet, PiggyBank, Percent, CalendarDays, Trophy, TrendingUp, Banknote, Users } from 'lucide-react'
import api from '../../config/api'
import { cn } from '../../utils/cn'
import { useEsMovil } from '../../hooks/useEsMovil'
import { DASH_TIPOS } from './dashboard/AlAire'
import { IngresoPorClientePanel } from './dashboard/IngresoPorClientePanel'
import { TarjetaIndicador } from '../../components/ui/TarjetaIndicador'
import { EncabezadoPagina } from '../../components/ui/EncabezadoPagina'
import { KpiExplainModal } from '../../components/ui/KpiExplainModal'
import { MultiSelect } from '../../components/ui/MultiSelect'
import { Panel, SelectorMedida } from '../../components/ui/Panel'
import { DataTable } from '../../components/ui/DataTable'
import { Ranking, Torta } from './inventario/GraficasInventario'
import { fmtPesos, fmtPesosCorto, fmtPct, nombreMes } from './pagos/lecturas'
import { COLOR, NOMBRES_MES, porPlan, recomendaciones, repartoDelIngreso, tarjetas, textoPeriodo, titular } from './financiero/lecturas'
import { Concentracion, LineaMensual, MesAMes, PorAnio } from './financiero/GraficasFinanciero'
import { RepartoMensual } from './financiero/RepartoMensual'
import { ValorClientes } from './financiero/ValorClientes'
import { PanelPestana, Pestanas, usePestana } from '../../components/ui/Pestanas'
import { GuardarFiltros } from '../../components/ui/GuardarFiltros'
import { filtrosIniciales } from '../../utils/filtrosGuardados'

// Análisis Financiero: "¿cuánto entra, cuánto cuesta y cuánto queda?".
// Datos y reglas: GET /admin/dashboard-bi/finanzas (server/services/finanzas.js).

const VACIOS = { lineas: [], anios: [], meses: [] }
const ICONOS = {
  ingresos: [DollarSign, 'orange'], costos: [Wallet, 'purple'], ganancia: [PiggyBank, 'emerald'], margen: [Percent, 'teal'],
  promedio: [CalendarDays, 'indigo'], mejorMes: [Trophy, 'amber'], retorno: [TrendingUp, 'pink'], dolar: [Banknote, 'sky'],
}
const pct1 = (v) => fmtPct(v, 1)

const COLUMNAS = [
  { key: 'mes', label: 'Mes', render: (r) => <span className="font-medium text-slate-800 whitespace-nowrap capitalize">{nombreMes(r.mes)}{r.parcial ? ' *' : ''}</span> },
  { key: 'ingLicencias', label: 'Licencias' }, { key: 'ingEquipos', label: 'Equipos' }, { key: 'ingresos', label: 'Ingresos' }, { key: 'costos', label: 'Costos' },
  { key: 'ganancia', label: 'Ganancia', render: (r) => <span className={cn('font-semibold', r.ganancia < 0 && 'text-red-700')}>{fmtPesos(r.ganancia)}</span> },
  { key: 'margen', label: 'Margen', render: (r) => pct1(r.margen) },
  { key: 'acumulado', label: 'Acumulado' },
].map((c, i) => (i === 0 ? c : { render: (r) => fmtPesos(r[c.key]), ...c, className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap' }))

// La respuesta en una frase y el reparto de cada peso
function Titular({ data }) {
  const t = titular(data)
  const partes = repartoDelIngreso(data.totales)
  const color = (nombre) => (nombre === 'Ganancia' ? COLOR.ganancia : nombre === 'Recargas' ? COLOR.recargas : COLOR.equipos)
  const pct = (p, d) => fmtPct((p.valor / data.totales.ingresos) * 100, d)
  return (
    <section className="mb-5 rounded-xl border border-ui-border bg-ui-surface p-4 shadow-card sm:p-5">
      <h2 className="dash-num text-[26px] font-bold leading-tight text-brand-accent sm:text-[32px]">{t.titulo}</h2>
      {t.detalle && <p className="mt-1 max-w-3xl text-[15px] text-slate-600">{t.detalle}</p>}
      {partes.length > 0 && (<>
        <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={partes.map(p => `${p.nombre}: ${pct(p)}`).join(', ')}>
          {partes.map(p => <span key={p.nombre} title={`${p.nombre}: ${fmtPesos(p.valor)}`} style={{ width: `${(p.valor / data.totales.ingresos) * 100}%`, background: color(p.nombre) }} />)}
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-slate-600">
          {partes.map(p => <li key={p.nombre} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: color(p.nombre) }} />{p.nombre} <strong className="text-brand-accent">{pct(p, 1)}</strong></li>)}
        </ul>
      </>)}
    </section>
  )
}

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
          <li><strong>Ingresos:</strong> todo lo registrado en Pagos, sin importar el tipo de pago, más las ventas de equipos.</li>
          <li><strong>Costos:</strong> recargas y 4x1000 para las licencias; el costo de cada equipo vendido para los equipos.</li>
          <li><strong>Ganancia (EBITDA):</strong> ingresos menos costos. No descuenta los gastos fijos (internet, publicidad, sueldos): la ganancia después de pagarlos está en Gastos y Metas.</li>
          <li><strong>Por qué no hay filtro por plan:</strong> las recargas no se registran por plan, y el margen saldría falso. El margen estimado por plan está en Análisis Costo Pantalla.</li>
          <li><strong>Ingreso repartido por meses:</strong> solo licencias. Empieza en el mes del pago y no descuenta bajas. Los pagos sin un plan reconocido se dejan completos en su mes.</li>
          <li><strong>Mes en curso:</strong> suma en los totales, pero no entra en promedios, mejor mes ni comparaciones.</li>
        </ul>
      )}
    </section>
  )
}

const PESTANAS = [
  { clave: 'resumen', texto: 'Resumen', icon: PiggyBank },
  { clave: 'ingresos', texto: 'Ingresos', icon: DollarSign },
  { clave: 'costos', texto: 'Costos y margen', icon: Wallet },
  { clave: 'clientes', texto: 'Clientes', icon: Users },
  { clave: 'detalle', texto: 'Detalle por mes', icon: CalendarDays },
]

// Tendencia de los últimos 12 meses cerrados del período en cada tarjeta
const SERIE = { ingresos: 'ingresos', costos: 'costos', ganancia: 'ganancia', margen: 'margen', dolar: 'trm' }

export default function AnalisisFinancieroPage() {
  const [pestana, abrirPestana] = usePestana(PESTANAS)
  const movil = useEsMovil()
  const { state } = useLocation() // el Dashboard abre esta página con sus mismos filtros
  const [filtros, setFiltros] = useState(() => (state?.filtros ? { ...VACIOS, ...state.filtros } : filtrosIniciales('analisis-financiero', VACIOS)))
  const [data, setData] = useState(null)
  const [bi, setBi] = useState(null)
  const [error, setError] = useState(null)
  const [errorBi, setErrorBi] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [medida, setMedida] = useState('ganancia')
  const [explicar, setExplicar] = useState(null)
  const [porCliente, setPorCliente] = useState(false)
  const pedido = useRef(0)

  useEffect(() => {
    const n = ++pedido.current
    setCargando(true)
    const t = setTimeout(() => {
      api.get('/admin/dashboard-bi/finanzas', { params: { filtros: JSON.stringify(filtros) } })
        .then(r => { if (n === pedido.current) { setData(r.data); setError(null) } })
        .catch(e => { if (n === pedido.current) setError(e.response?.data?.error || 'No se pudo cargar el análisis financiero.') })
        .finally(() => { if (n === pedido.current) setCargando(false) })
    }, 150)
    return () => clearTimeout(t)
  }, [filtros])
  useEffect(() => { api.get('/admin/dashboard-bi').then(r => setBi(r.data)).catch(() => setErrorBi(true)) }, [])

  const cards = useMemo(() => (data ? tarjetas(data) : []), [data])
  const recos = useMemo(() => (data ? recomendaciones(data) : []), [data])

  if (error && !data) return <div className="p-6 text-sm text-red-600">{error}</div>
  if (!data) return <div className="p-16 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>

  const poner = (k) => (v) => setFiltros(f => ({ ...f, [k]: v }))
  const activos = Object.values(filtros).some(v => v.length)
  const periodo = textoPeriodo(filtros)
  const t = data.totales
  const c = data.comparacion
  const reparto = repartoDelIngreso(t)
  const lineas = [{ nombre: 'Licencias TV', color: COLOR.licencias, valor: t.ingLicencias }, { nombre: 'Equipos', color: COLOR.equipos, valor: t.ingEquipos }].filter(l => l.valor > 0)
  const top20 = data.concentracion.curva.find(p => p.pctClientes === 20)
  const soloEquipos = filtros.lineas.length === 1 && filtros.lineas[0] === 'Equipos'

  const sinDatos = !data.serie.length && (
    <Panel titulo="Sin movimientos para analizar">
      <p className="py-8 text-center text-sm text-slate-600">No hay ventas ni costos con estos filtros.</p>
    </Panel>
  )

  return (
    <div className="dash-txt max-w-7xl mx-auto">
      <style>{DASH_TIPOS}</style>
      <KpiExplainModal info={explicar} onClose={() => setExplicar(null)} />
      {porCliente && <IngresoPorClientePanel onClose={() => setPorCliente(false)} />}
      <EncabezadoPagina titulo="Análisis Financiero"
        pestanas={<Pestanas etiqueta="Secciones del análisis financiero" opciones={PESTANAS} activa={pestana} onChange={abrirPestana} />}>
        <div role="group" aria-label="Filtros" className="grid grid-cols-2 gap-3 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end">
          <MultiSelect label="Línea de negocio" placeholder="Todas" selected={filtros.lineas} onChange={poner('lineas')} options={data.opciones.lineas.map(v => ({ value: v, label: v }))} />
          <MultiSelect label="Año" placeholder="Todos" selected={filtros.anios} onChange={poner('anios')} options={data.opciones.anios.map(v => ({ value: v, label: v }))} />
          <MultiSelect label="Mes" placeholder="Todos" selected={filtros.meses} onChange={poner('meses')} options={NOMBRES_MES.map((m, i) => ({ value: String(i + 1), label: m }))} />
          <div className="flex flex-wrap items-center gap-3">
            <GuardarFiltros modulo="analisis-financiero" valores={filtros} vacios={VACIOS} />
            {activos && <button type="button" onClick={() => setFiltros(VACIOS)} className="text-sm font-semibold text-brand-dark hover:underline">Limpiar filtros</button>}
          </div>
        </div>
        <p role="status" className="mt-2 text-[13px] text-slate-600">
          Analizando <strong>{data.serie.length} {data.serie.length === 1 ? 'mes' : 'meses'}</strong> · {periodo}{filtros.lineas.length === 1 ? ` · solo ${filtros.lineas[0]}` : ''}.
          {c ? ` Los cambios comparan ${c.meses} ${c.meses === 1 ? 'mes cerrado' : 'meses cerrados'} con los mismos de ${c.anio}.` : filtros.anios.length !== 1 ? ' Elige un solo año para compararlo con el anterior.' : ' No hay datos del año anterior para comparar.'}
          {error && <span className="block text-red-600">{error} Se muestran las cifras anteriores.</span>}
        </p>
      </EncabezadoPagina>

      <PanelPestana clave="resumen" activa={pestana}>
      <Titular data={data} />
      <div className={cn('grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-5 transition-opacity', cargando && 'opacity-60')}>
        {cards.map(k => {
          const [icon] = ICONOS[k.clave]
          return (
            <TarjetaIndicador key={k.clave} titulo={k.titulo} valor={k.valor} detalle={k.alerta ? `${k.nota ? `${k.nota} · ` : ''}${k.alerta}` : k.nota}
              tono={k.alerta || (k.clave === 'ganancia' && t.ganancia < 0) ? 'alerta' : undefined}
              cambio={{ valor: k.cambio, invertido: k.clave === 'costos', texto: c ? `vs ${c.anio}` : '' }}
              serie={SERIE[k.clave] && data.serie.filter(m => !m.parcial && m[SERIE[k.clave]] != null).slice(-12).map(m => m[SERIE[k.clave]])}
              onClick={() => setExplicar({ title: k.titulo, value: k.completo || k.valor, icon, queEs: k.queEs, comoSeCalcula: k.comoSeCalcula, origen: `Pagos, Venta de Equipos y Costo Pantalla · ${periodo}.` })} />
          )
        })}
      </div>

      {recos.length > 0 && (
        <Panel titulo="Qué hacer con estas cifras" className="mb-5">
          <ul className={cn('grid gap-x-8 divide-y divide-slate-100', recos.length > 1 && 'md:grid-cols-2 md:divide-y-0 md:gap-y-3')}>
            {recos.map((r, i) => (
              <li key={i} className="flex gap-2.5 py-1.5 text-sm leading-relaxed text-slate-700">
                <span aria-hidden className={cn('mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full', { mal: 'bg-red-500', bien: 'bg-emerald-500', alerta: 'bg-amber-500' }[r.tono] || 'bg-slate-300')} />
                <span>{r.texto.split('**').map((x, j) => (j % 2 ? <strong key={j} className="text-brand-accent">{x}</strong> : x))}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

        {sinDatos || (
        <div className={cn('grid gap-5 lg:grid-cols-2 transition-opacity', cargando && 'opacity-60')}>
          <Panel titulo={{ ganancia: '¿Cuánto queda cada mes?', ingresos: '¿Cuánto entra cada mes?', costos: '¿Cuánto cuesta cada mes?' }[medida]} detalle={`Pesos por mes · ${periodo}`} className="lg:col-span-2"
            accion={<SelectorMedida opciones={[['ganancia', 'Ganancia'], ['ingresos', 'Ingresos'], ['costos', 'Costos']]} valor={medida} onChange={setMedida} />}>
            <MesAMes serie={data.serie} medida={medida} movil={movil} />
          </Panel>
          {data.anual.length > 1 && (
            <Panel titulo="Año por año" detalle="Ingresos, costos y ganancia del período elegido" className="lg:col-span-2">
              <PorAnio anual={data.anual} movil={movil} />
            </Panel>
          )}
        </div>
        )}
      </PanelPestana>

      <PanelPestana clave="ingresos" activa={pestana}>
        {sinDatos || (
        <div className={cn('grid gap-5 lg:grid-cols-2 lg:[&>:last-child:nth-child(even)]:col-span-2 lg:[&>:only-child]:col-span-2 transition-opacity', cargando && 'opacity-60')}>
          {!soloEquipos && <RepartoMensual datos={data.distribuido} filtros={filtros} movil={movil} />}
          {lineas.length > 1 ? (
            <Panel titulo="¿Licencias o equipos?" detalle={`Ingresos por línea de negocio · ${periodo}`}>
              <Torta movil={movil} datos={lineas} formato={fmtPesos} centro={{ valor: fmtPct((t.ingLicencias / t.ingresos) * 100), texto: 'licencias' }} />
            </Panel>
          ) : null}
          {data.planes.length > 0 && (
            <Panel titulo="¿Qué planes traen el ingreso?" detalle={`Ingresos de licencias por plan · ${periodo}`}>
              <Torta movil={movil} datos={porPlan(data.planes, 'ingresos')} formato={fmtPesos} centro={{ valor: fmtPesosCorto(t.ingLicencias), texto: 'licencias' }} />
            </Panel>
          )}
          {data.tiposEquipo.length > 0 && (
            <Panel titulo="¿Qué equipos venden más?" detalle={`Ingresos por tipo de equipo · ${periodo}`}>
              <Ranking datos={data.tiposEquipo.slice(0, 8)} campo="nombre" valor="ingresos" formato={fmtPesosCorto} color={COLOR.equipos} movil={movil} vacio="Sin ventas de equipos."
                detalle={(e) => [`Ingresos: ${fmtPesos(e.ingresos)}`, `Costo: ${fmtPesos(e.costo)}`, `Ganancia: ${fmtPesos(e.ganancia)} (${pct1(e.margen)})`, `${e.unidades} unidades`, ...(e.sinCosto ? [`${e.sinCosto} ventas sin costo registrado`] : [])]} />
            </Panel>
          )}
        </div>
        )}
      </PanelPestana>

      <PanelPestana clave="costos" activa={pestana}>
        {sinDatos || (
        <div className={cn('grid gap-5 lg:grid-cols-2 transition-opacity', cargando && 'opacity-60')}>
          <Panel titulo="¿A dónde se va cada peso?" detalle={`Reparto de lo que entró · ${periodo}`}>
            {reparto.length ? <Torta movil={movil} datos={reparto} formato={fmtPesos} centro={{ valor: fmtPesosCorto(t.ingresos), texto: 'entraron' }} />
              : <p className="py-16 text-center text-sm text-slate-600">En este período los costos superaron los ingresos: no hay ganancia para repartir.</p>}
          </Panel>
          <Panel titulo="¿El margen mejora?" detalle="Porcentaje de cada venta que queda como ganancia, por mes">
            <LineaMensual datos={data.serie.filter(m => !m.parcial)} campo="margen" formato={(v) => fmtPct(v)} color={COLOR.ganancia} desdeCero movil={movil} vacio="Se necesitan al menos dos meses cerrados con ingresos." />
          </Panel>
          <Panel titulo="Ganancia acumulada" detalle="Suma de la ganancia desde el primer mes del período" className={soloEquipos ? 'lg:col-span-2' : undefined}>
            <LineaMensual datos={data.serie} campo="acumulado" formato={fmtPesosCorto} color={COLOR.ganancia} area desdeCero movil={movil} vacio="Se necesitan al menos dos meses." />
          </Panel>
          {!soloEquipos && (
            <Panel titulo="¿A cuánto pagamos el dólar?" detalle="TRM promedio de las recargas de cada mes. El eje no arranca en cero para que se vea el cambio.">
              <LineaMensual datos={data.serie} campo="trm" formato={fmtPesos} color={COLOR.equipos} movil={movil} vacio="Se necesitan recargas con TRM en al menos dos meses." />
            </Panel>
          )}
        </div>
        )}
      </PanelPestana>

      <PanelPestana clave="clientes" activa={pestana}>
        {sinDatos || (
        <div className={cn('grid gap-5 lg:grid-cols-2 transition-opacity', cargando && 'opacity-60')}>
          <Panel titulo="¿De cuántos clientes depende?" detalle={top20 ? `El 20% de los clientes (${top20.clientes} de ${data.concentracion.clientes}) aporta el ${fmtPct(top20.pctIngresos)} del ingreso · ${fmtPesos(data.concentracion.porCliente)} por cliente en promedio` : periodo}
            className="lg:col-span-2"
            accion={<button type="button" onClick={() => setPorCliente(true)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"><Users size={14} /> Ver por cliente (licencias, todo el historial)</button>}>
            <Concentracion curva={data.concentracion.curva} />
          </Panel>
        </div>
        )}
        {!soloEquipos && (bi ? <ValorClientes bi={bi} movil={movil} /> : errorBi && <p className="mt-6 text-sm text-red-600">No se pudo cargar el ingreso recurrente ni el valor de los clientes. Recarga la página para intentarlo de nuevo.</p>)}
      </PanelPestana>

      <PanelPestana clave="detalle" activa={pestana}>
        {sinDatos || (
        <div className={cn('grid gap-5 lg:grid-cols-2 transition-opacity', cargando && 'opacity-60')}>
          <Panel titulo="Detalle por mes" detalle={`Toca un encabezado para ordenar${data.serie.some(m => m.parcial) ? '. * Mes en curso, incompleto' : ''}`} className="lg:col-span-2">
            <DataTable columns={COLUMNAS} data={data.serie.map(m => ({ ...m, id: m.mes }))} defaultSortKey="mes" defaultSortDir="desc" />
          </Panel>
        </div>
        )}
      </PanelPestana>

      <Metodologia />
    </div>
  )
}
