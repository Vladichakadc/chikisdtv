import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Loader2, Info, DollarSign, Wallet, PiggyBank, Percent, CalendarDays, Trophy, TrendingUp, Banknote, Users, Briefcase, GitBranch } from 'lucide-react'
import api from '../../config/api'
import { cn } from '../../utils/cn'
import { useEsMovil } from '../../hooks/useEsMovil'
import { DASH_TIPOS } from './dashboard/AlAire'
import { IngresoPorClientePanel } from './dashboard/IngresoPorClientePanel'
import { TarjetaIndicador } from '../../components/ui/TarjetaIndicador'
import { EncabezadoPagina } from '../../components/ui/EncabezadoPagina'
import { FiltrosPagina } from '../../components/ui/FiltrosPagina'
import { Lectura, Recomendaciones } from '../../components/ui/LecturaAnalisis'
import { Plegable } from '../../components/ui/Plegable'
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
import { ArbolIngresos } from './financiero/ArbolIngresos'
import { Inversionistas } from './financiero/Inversionistas'
import { PorPantalla } from './financiero/GraficasEjecutivas'
import { calcularPulso } from './dashboard/pulso'
import { PanelPestana, Pestanas, usePestana } from '../../components/ui/Pestanas'
import { alternar, filtrosIniciales } from '../../utils/filtrosGuardados'
import { alternarMes } from '../../utils/referencias'
import { notaParte, total } from '../../utils/totales'

// Análisis Financiero: "¿cuánto entra, cuánto cuesta y cuánto queda?".
// Datos y reglas: GET /admin/dashboard-bi/finanzas (server/services/finanzas.js).

const VACIOS = { lineas: [], anios: [], meses: [] }
const ICONOS = {
  ingresos: DollarSign, costos: Wallet, ganancia: PiggyBank, margen: Percent,
  promedio: CalendarDays, mejorMes: Trophy, retorno: TrendingUp, dolar: Banknote,
}
const pct1 = (v) => fmtPct(v, 1)

const COLUMNAS = [
  { key: 'mes', label: 'Mes', render: (r) => <span className="font-medium text-slate-800 whitespace-nowrap capitalize">{nombreMes(r.mes)}{r.parcial ? ' *' : ''}</span> },
  { key: 'ingLicencias', suma: true, label: 'Licencias' }, { key: 'ingEquipos', suma: true, label: 'Equipos' }, { key: 'ingresos', suma: true, barra: true, label: 'Ingresos' }, { key: 'costos', suma: true, label: 'Costos' },
  { key: 'ganancia', suma: true, barra: true, label: 'Ganancia', render: (r) => <span className={cn('font-semibold', r.ganancia < 0 && 'text-red-700')}>{fmtPesos(r.ganancia)}</span> },
  { key: 'margen', label: 'Margen', render: (r) => pct1(r.margen) },
  { key: 'acumulado', label: 'Acumulado' },
].map((c, i) => (i === 0 ? c : { render: (r) => fmtPesos(r[c.key]), ...c, className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap' }))

// La respuesta en una frase y el reparto de cada peso
function Titular({ data }) {
  const color = (nombre) => (nombre === 'Ganancia' ? COLOR.ganancia : nombre === 'Recargas' ? COLOR.recargas : COLOR.equipos)
  const partes = repartoDelIngreso(data.totales).map(p => ({ ...p, color: color(p.nombre), texto: pct1((p.valor / data.totales.ingresos) * 100) }))
  return <Lectura {...titular(data)} partes={partes} etiqueta="Reparto del ingreso" />
}

const METODOLOGIA = (
  <Plegable titulo="Cómo se calcula" icon={Info} className="mt-5">
    <ul className="list-disc space-y-1.5 pl-5">
      <li><strong>Ingresos:</strong> todo lo registrado en Pagos, sin importar el tipo de pago, más las ventas de equipos.</li>
      <li><strong>Costos:</strong> recargas y 4x1000 para las licencias; el costo de cada equipo vendido para los equipos.</li>
      <li><strong>Ganancia (EBITDA):</strong> ingresos menos costos. No descuenta los gastos fijos (internet, publicidad, sueldos): la ganancia después de pagarlos está en Gastos y Metas.</li>
      <li><strong>Por qué no hay filtro por plan:</strong> las recargas no se registran por plan, y el margen saldría falso. El margen estimado por plan está en Análisis Costo Pantalla.</li>
      <li><strong>Ingreso repartido por meses:</strong> solo licencias. Empieza en el mes del pago y no descuenta bajas. Los pagos sin un plan reconocido se dejan completos en su mes.</li>
      <li><strong>Mes en curso:</strong> suma en los totales y se compara con los mismos días del año anterior. No entra en los promedios por mes ni en el mes más bajo, porque aún no termina.</li>
    </ul>
  </Plegable>
)

const PESTANAS = [
  { clave: 'resumen', texto: 'Resumen', icon: PiggyBank },
  { clave: 'inversionistas', texto: 'Inversionistas', icon: Briefcase },
  { clave: 'cambio', texto: 'Por qué cambió', icon: GitBranch },
  { clave: 'ingresos', texto: 'Ingresos', icon: DollarSign },
  { clave: 'costos', texto: 'Costos y margen', icon: Wallet },
  { clave: 'clientes', texto: 'Clientes', icon: Users },
  { clave: 'detalle', texto: 'Detalle por mes', icon: CalendarDays },
]

// Tendencia de los últimos 12 meses del período, con el que va en curso, en cada tarjeta
const SERIE = { ingresos: 'ingresos', costos: 'costos', ganancia: 'ganancia', margen: 'margen', dolar: 'trm' }

export default function AnalisisFinancieroPage() {
  const [pestana, abrirPestana] = usePestana(PESTANAS)
  const movil = useEsMovil()
  const { state } = useLocation() // el Dashboard abre esta página con sus mismos filtros
  const [filtros, setFiltros] = useState(() => (state?.filtros ? { ...VACIOS, ...state.filtros } : filtrosIniciales('analisis-financiero', VACIOS)))
  const [data, setData] = useState(null)
  const [bi, setBi] = useState(null)
  const [retencion, setRetencion] = useState(null)
  const [operacion, setOperacion] = useState(null)
  const [todo, setTodo] = useState(null) // sin filtros: para la vista de inversionistas
  const [metas, setMetas] = useState(null) // ingreso esperado de cada mes (Gastos y Metas)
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
  useEffect(() => {
    api.get('/admin/dashboard-bi').then(r => setBi(r.data)).catch(() => setErrorBi(true))
    api.get('/admin/dashboard-bi/retencion').then(r => setRetencion(r.data)).catch(() => {})
    api.get('/admin/dashboard/operacion').then(r => setOperacion(r.data)).catch(() => {})
    api.get('/admin/dashboard-bi/finanzas').then(r => setTodo(r.data)).catch(() => {})
    api.get('/admin/plan-financiero').then(r => setMetas(r.data.metasIngresos)).catch(() => {}) // sin ellas la gráfica sale igual
  }, [])

  const cards = useMemo(() => (data ? tarjetas(data) : []), [data])
  const economia = useMemo(() => calcularPulso({ bi, retencion, operacion })?.economia, [bi, retencion, operacion])
  const recos = useMemo(() => (data ? recomendaciones(data) : []), [data])

  if (error && !data) return <div className="p-6 text-sm text-red-600">{error}</div>
  if (!data) return <div className="p-16 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>

  const poner = (k) => (v) => setFiltros(f => ({ ...f, [k]: v }))
  const elegir = (k) => (v) => setFiltros(f => ({ ...f, [k]: alternar(f[k], v) })) // tocando una gráfica
  const elegirMes = (ym) => setFiltros(f => alternarMes(f, ym, String))
  const periodo = textoPeriodo(filtros)
  const t = data.totales
  const c = data.comparacion
  const reparto = repartoDelIngreso(t)
  const lineas = [{ nombre: 'Licencias TV', color: COLOR.licencias, valor: t.ingLicencias }, { nombre: 'Equipos', color: COLOR.equipos, valor: t.ingEquipos }].filter(l => l.valor > 0)
  const ingresoTotal = total(t.ingresos, fmtPesos)
  const dolar = cards.find(k => k.clave === 'dolar')
  const top20 = data.concentracion.curva.find(p => p.pctClientes === 20)
  const soloEquipos = filtros.lineas.length === 1 && filtros.lineas[0] === 'Equipos'

  const sinDatos = !data.serie.length && (
    <Panel titulo="Sin movimientos para analizar">
      <p className="py-8 text-center text-sm text-slate-600">No hay ventas ni costos con estos filtros.</p>
    </Panel>
  )

  // Van en el Resumen y en la pestaña de su tema
  const margen = (
      <Panel titulo="¿El margen mejora?" totales={total(t.margen, pct1, 'Del período')} detalle="Porcentaje de cada venta que queda como ganancia, por mes">
        <LineaMensual datos={data.serie} campo="margen" formato={(v) => fmtPct(v)} color={COLOR.ganancia} desdeCero movil={movil} vacio="Se necesitan al menos dos meses con ingresos." />
      </Panel>
  )
  const acumulada = <LineaMensual datos={data.serie} campo="acumulado" formato={fmtPesosCorto} color={COLOR.ganancia} area desdeCero movil={movil} vacio="Se necesitan al menos dos meses." />
  const tortaPlanes = <Torta movil={movil} datos={porPlan(data.planes, 'ingresos')} formato={fmtPesos} centro={{ valor: fmtPesosCorto(t.ingLicencias), texto: 'licencias' }} />

  return (
    <div className="dash-txt max-w-7xl mx-auto">
      <style>{DASH_TIPOS}</style>
      <KpiExplainModal info={explicar} onClose={() => setExplicar(null)} />
      {porCliente && <IngresoPorClientePanel lineaInicial={filtros.lineas.length !== 1 ? 'todas' : soloEquipos ? 'equipos' : 'licencias'} onClose={() => setPorCliente(false)} />}
      <EncabezadoPagina titulo="Análisis Financiero"
        pestanas={<Pestanas etiqueta="Secciones del análisis financiero" opciones={PESTANAS} activa={pestana} onChange={abrirPestana} />}>
        <FiltrosPagina modulo="analisis-financiero" valores={filtros} vacios={VACIOS} onLimpiar={() => setFiltros(VACIOS)} onAplicar={setFiltros} nombreDe={(k, v) => (k === 'meses' ? NOMBRES_MES[v - 1] : v)} columnas={3} cargando={cargando} error={error}
          estado={<>
            Analizando <strong>{data.serie.length} {data.serie.length === 1 ? 'mes' : 'meses'}</strong> · {periodo}{filtros.lineas.length === 1 ? ` · solo ${filtros.lineas[0]}` : ''}.
            {c ? ` Los cambios comparan ${c.meses} ${c.meses === 1 ? 'mes' : 'meses'} con los mismos de ${c.anio}${c.hastaHoy ? '; el mes en curso, hasta el mismo día' : ''}.` : filtros.anios.length !== 1 ? ' Elige un solo año para compararlo con el anterior.' : ' No hay datos del año anterior para comparar.'}
          </>}>
          <MultiSelect label="Línea de negocio" placeholder="Todas" selected={filtros.lineas} onChange={poner('lineas')} options={data.opciones.lineas.map(v => ({ value: v, label: v }))} />
          <MultiSelect label="Año" placeholder="Todos" selected={filtros.anios} onChange={poner('anios')} options={data.opciones.anios.map(v => ({ value: v, label: v }))} />
          <MultiSelect label="Mes" placeholder="Todos" selected={filtros.meses} onChange={poner('meses')} options={NOMBRES_MES.map((m, i) => ({ value: String(i + 1), label: m }))} />
        </FiltrosPagina>
      </EncabezadoPagina>

      <PanelPestana clave="resumen" activa={pestana}>
      <Titular data={data} />
      <div className={cn('grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-5 transition-opacity', cargando && 'opacity-60')}>
        {cards.map(k => {
          const icon = ICONOS[k.clave]
          return (
            <TarjetaIndicador key={k.clave} titulo={k.titulo} valor={k.valor} detalle={k.alerta ? `${k.nota ? `${k.nota} · ` : ''}${k.alerta}` : k.nota}
              tono={k.alerta || (k.clave === 'ganancia' && t.ganancia < 0) ? 'alerta' : undefined}
              cambio={{ valor: k.cambio, invertido: k.clave === 'costos', texto: c ? `vs ${c.anio}` : '' }}
              serie={SERIE[k.clave] && data.serie.filter(m => m[SERIE[k.clave]] != null).slice(-12).map(m => m[SERIE[k.clave]])}
              onClick={() => setExplicar({ title: k.titulo, value: k.completo || k.valor, icon, queEs: k.queEs, comoSeCalcula: k.comoSeCalcula, origen: `Pagos, Venta de Equipos y Costo Pantalla · ${periodo}.` })} />
          )
        })}
      </div>

      <Recomendaciones titulo="Qué hacer con estas cifras" items={recos} />

        {sinDatos || (
        <div className={cn('grid gap-5 lg:grid-cols-2 transition-opacity', cargando && 'opacity-60')}>
          <Panel filtra="un mes" titulo={{ ganancia: '¿Cuánto queda cada mes?', ingresos: '¿Cuánto entra cada mes?', costos: '¿Cuánto cuesta cada mes?' }[medida]} detalle={`Pesos por mes · ${periodo}.${movil ? notaParte(12, data.serie.length) : ''}`} totales={total(t[medida], fmtPesos)} className="lg:col-span-2"
            accion={<SelectorMedida opciones={[['ganancia', 'Ganancia'], ['ingresos', 'Ingresos'], ['costos', 'Costos']]} valor={medida} onChange={setMedida} />}>
            <MesAMes serie={data.serie} medida={medida} movil={movil} onElegir={elegirMes} metas={filtros.lineas.length === 1 ? null : metas} />
          </Panel>
          {data.anual.length > 1 && (
            <Panel filtra="un año" titulo="Año por año" totales={[...total(t.ingresos, fmtPesos, 'Ingresos'), ...total(t.costos, fmtPesos, 'Costos'), ...total(t.ganancia, fmtPesos, 'Ganancia')]} detalle="Ingresos, costos y ganancia del período elegido" className="lg:col-span-2">
              <PorAnio anual={data.anual} movil={movil} onElegir={elegir('anios')} />
            </Panel>
          )}
          {margen}
          <Panel titulo="Ganancia acumulada" totales={total(t.ganancia, fmtPesos)} detalle="Suma de la ganancia desde el primer mes del período">{acumulada}</Panel>
          {data.planes.length > 0 && <Panel titulo="¿Qué planes traen el ingreso?" totales={total(t.ingLicencias, fmtPesos)} detalle={`Ingresos de licencias por plan · ${periodo}`}>{tortaPlanes}</Panel>}
          <Panel titulo="¿De cuántos clientes depende?" detalle={top20 ? `El 20% de los clientes aporta el ${fmtPct(top20.pctIngresos)} del ingreso` : periodo} className={data.planes.length ? undefined : 'lg:col-span-2'}>
            <Concentracion curva={data.concentracion.curva} />
          </Panel>
        </div>
        )}
      </PanelPestana>

      <PanelPestana clave="inversionistas" activa={pestana}>
        {bi ? <Inversionistas bi={bi} retencion={retencion} operacion={operacion} concentracion={todo?.concentracion} movil={movil} />
          : errorBi ? <p className="text-sm text-red-600">No se pudo cargar esta vista. Recarga la página para intentarlo de nuevo.</p>
            : <div className="flex justify-center p-16 text-slate-400"><Loader2 className="animate-spin" /></div>}
      </PanelPestana>

      <PanelPestana clave="cambio" activa={pestana}>
        <ArbolIngresos />
      </PanelPestana>

      <PanelPestana clave="ingresos" activa={pestana}>
        {sinDatos || (
        <div className={cn('grid gap-5 lg:grid-cols-2 lg:[&>:last-child:nth-child(even)]:col-span-2 lg:[&>:only-child]:col-span-2 transition-opacity', cargando && 'opacity-60')}>
          {!soloEquipos && <RepartoMensual datos={data.distribuido} filtros={filtros} movil={movil} />}
          {lineas.length > 1 ? (
            <Panel filtra="una línea" titulo="¿Licencias o equipos?" totales={ingresoTotal} detalle={`Ingresos por línea de negocio · ${periodo}`}>
              <Torta movil={movil} onElegir={elegir('lineas')} datos={lineas} formato={fmtPesos} centro={{ valor: fmtPct((t.ingLicencias / t.ingresos) * 100), texto: 'licencias' }} />
            </Panel>
          ) : null}
          {data.planes.length > 0 && (
            <Panel titulo="¿Qué planes traen el ingreso?" totales={total(t.ingLicencias, fmtPesos)} detalle={`Ingresos de licencias por plan · ${periodo}`}>
              {tortaPlanes}
            </Panel>
          )}
          {data.tiposEquipo.length > 0 && (
            <Panel titulo="¿Qué equipos venden más?" totales={total(t.ingEquipos, fmtPesos)} detalle={`Ingresos por tipo de equipo · ${periodo}.${data.tiposEquipo.length > 8 ? ` Los 8 primeros de ${data.tiposEquipo.length}; el total los incluye todos.` : ''}`}>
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
          <Panel titulo="¿A dónde se va cada peso?" totales={ingresoTotal} detalle={`Reparto de lo que entró · ${periodo}`}>
            {reparto.length ? <Torta movil={movil} datos={reparto} formato={fmtPesos} centro={{ valor: fmtPesosCorto(t.ingresos), texto: 'entraron' }} />
              : <p className="py-16 text-center text-sm text-slate-600">En este período los costos superaron los ingresos: no hay ganancia para repartir.</p>}
          </Panel>
          {margen}
          <Panel titulo="Ganancia acumulada" totales={total(t.ganancia, fmtPesos)} detalle="Suma de la ganancia desde el primer mes del período" className={soloEquipos ? 'lg:col-span-2' : undefined}>
            {acumulada}
          </Panel>
          {!soloEquipos && (
            <Panel titulo="¿Cuánto deja cada pantalla al mes?" detalle="Licencias, promedio de los últimos 12 meses. No cambia con los filtros">
              <PorPantalla economia={economia} />
            </Panel>
          )}
          {!soloEquipos && (
            <Panel titulo="¿El dólar encarece las recargas?" totales={[...total(t.recargas, fmtPesos, 'Recargas'), ...(dolar?.valor !== '—' ? [['Dólar promedio', dolar.valor]] : [])]} detalle="Las recargas se pagan en dólares. Compara las dos líneas mes a mes" className="lg:col-span-2">
              <div className="grid gap-5 lg:grid-cols-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-700">Costo de las recargas</h3>
                  <LineaMensual datos={data.serie} campo="recargas" formato={fmtPesosCorto} color={COLOR.recargas} area desdeCero movil={movil} vacio="Se necesitan recargas en al menos dos meses." />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-700">Dólar pagado (TRM). El eje no arranca en cero</h3>
                  <LineaMensual datos={data.serie} campo="trm" formato={fmtPesos} color={COLOR.equipos} movil={movil} vacio="Se necesitan recargas con TRM en al menos dos meses." />
                </div>
              </div>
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
            accion={<button type="button" onClick={() => setPorCliente(true)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"><Users size={14} /> Ver por cliente (todo el historial)</button>}>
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
            <DataTable columns={COLUMNAS} data={data.serie.map(m => ({ ...m, id: m.mes }))} defaultSortKey="mes" defaultSortDir="desc" tono={m => (m.ganancia < 0 ? 'mal' : undefined)} leyenda={[['mal', 'Mes con pérdida']]} />
          </Panel>
        </div>
        )}
      </PanelPestana>

      {METODOLOGIA}
    </div>
  )
}
