import { useEffect, useMemo, useState } from 'react'
import { Loader2, Info, Monitor, Wallet, Banknote, KeyRound, Layers, Landmark, Trophy, PiggyBank, CalendarRange, CreditCard, ListOrdered, Coins, CalendarDays, History, Calculator } from 'lucide-react'
import api from '../../config/api'
import { cn } from '../../utils/cn'
import { todayStr } from '../../utils/dateUtils'
import { useApiResource } from '../../hooks/useApiResource'
import { useEsMovil } from '../../hooks/useEsMovil'
import { DASH_TIPOS } from './dashboard/AlAire'
import { EncabezadoPagina } from '../../components/ui/EncabezadoPagina'
import { FiltrosPagina } from '../../components/ui/FiltrosPagina'
import { PanelPestana, Pestanas, usePestana } from '../../components/ui/Pestanas'
import { TarjetaIndicador } from '../../components/ui/TarjetaIndicador'
import { Lectura, Recomendaciones } from '../../components/ui/LecturaAnalisis'
import { Plegable } from '../../components/ui/Plegable'
import { KpiExplainModal } from '../../components/ui/KpiExplainModal'
import { MultiSelect } from '../../components/ui/MultiSelect'
import { Panel, SelectorMedida } from '../../components/ui/Panel'
import { DataTable } from '../../components/ui/DataTable'
import { Columnas, Ranking, Torta } from './inventario/GraficasInventario'
import { fmtPesos, fmtPesosCorto, fmtPct } from './pagos/lecturas'
import { NOMBRES_MES, analizar, coloresDeMedios, escenariosDolar, margenPorPlan, mesesDeMeta, normalizar, recomendaciones, tarjetas, tarjetasCreditos, textoPeriodo, titular, totalesDe, totalesPlanes } from './costoPantalla/lecturas'
import { COLOR, IngresoVsCosto, LineaDolar, MesAMes, MetaDelAnio } from './costoPantalla/GraficasCosto'
import { alternar, filtrosIniciales } from '../../utils/filtrosGuardados'
import { alternarMes } from '../../utils/referencias'

// Análisis Costo Pantalla: "¿cuánto cuesta cada pantalla y vamos bajando ese costo?".
// Los filtros se aplican en el navegador sobre las recargas; margen por plan y
// escenarios del dólar vienen de /admin/plans/performance y hablan de hoy.

const VACIOS = { anios: [], meses: [], medios: [], acciones: [] }
const ICONOS = {
  pantalla: Monitor, gasto: Wallet, dolar: Banknote, cuenta: KeyRound,
  cuentas: Layers, impuesto: Landmark, mejorMes: Trophy, ahorro: PiggyBank,
  creditos: Coins, creditosMes: CalendarDays, creditosUltima: History, creditosCuentas: Calculator,
}
const opcion = (v) => ({ value: v, label: v })

const COLUMNAS = [
  { key: 'fecha', label: 'Fecha', sortValue: (r) => r.fecha || r.mes, render: (r) => <span className="whitespace-nowrap">{r.fecha || `${NOMBRES_MES[r.m - 1]} ${r.anio}`}</span> },
  { key: 'accion', label: 'Acción' }, { key: 'medio', label: 'Medio de pago' },
  ...[['cuentas', 'Cuentas'], ['creditos', 'Créditos'], ['usd', 'Dólares'], ['trm', 'TRM', fmtPesos], ['gasto', 'Gasto', fmtPesos], ['porCuenta', 'Por cuenta', fmtPesos], ['porPantalla', 'Por pantalla', fmtPesos]]
    .map(([key, label, f]) => ({ key, label, suma: ['cuentas', 'creditos', 'usd', 'gasto'].includes(key), barra: key === 'gasto', className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap', render: (r) => (r[key] ? (f ? f(r[key]) : r[key].toLocaleString('es-CO')) : '—') })),
]

const METODOLOGIA = (
  <Plegable titulo="Cómo se calcula" icon={Info} className="mt-5">
    <ul className="list-disc space-y-1.5 pl-5">
      <li><strong>Costo por pantalla:</strong> promedio de las recargas; pesa más la que cubre más cuentas, igual que en Planes.</li>
      <li><strong>Total de cada gráfica:</strong> la suma de lo que elijas en los filtros. El costo por pantalla, por cuenta y el dólar no se suman: ahí va el promedio.</li>
      <li><strong>Créditos recargados:</strong> los que se compraron, no el saldo. Una cuenta gasta 6 por recarga, igual que en Proyección de Recargas.</li>
      <li><strong>Meta del año:</strong> compara los mismos meses del año anterior. El mes en curso cuenta, contra ese mes hasta el mismo día.</li>
      <li><strong>Dólar y proveedor:</strong> el efecto del dólar es lo que habría cambiado el costo si el precio en dólares siguiera igual; el resto se atribuye al proveedor.</li>
      <li><strong>Margen por plan:</strong> estimado. Cada venta se costea por sus meses y pantallas con el costo del año en que se vendió.</li>
      <li><strong>Escenarios del dólar:</strong> costo por pantalla vigente × pantallas vigentes hoy, moviendo solo la TRM.</li>
    </ul>
  </Plegable>
)

const PESTANAS = [
  { clave: 'resumen', texto: 'Resumen', icon: Monitor },
  { clave: 'anios', texto: 'Por año y dólar', icon: CalendarRange },
  { clave: 'medios', texto: 'Medios de pago', icon: CreditCard },
  { clave: 'planes', texto: 'Planes y dólar', icon: Banknote },
  { clave: 'detalle', texto: 'Recargas', icon: ListOrdered },
]

// Tendencia por mes en estas tarjetas
const SERIE = { pantalla: 'porPantalla', gasto: 'gasto', dolar: 'trm', creditos: 'creditos' }

export default function AnalisisCostoPantallaPage() {
  const [pestana, abrirPestana] = usePestana(PESTANAS)
  const movil = useEsMovil()
  const { data: recargas, loading, error } = useApiResource('/admin/payments/costo-pantalla')
  const [perf, setPerf] = useState(null)
  const [errorPerf, setErrorPerf] = useState(false)
  const [filtros, setFiltros] = useState(() => filtrosIniciales('analisis-costo-pantalla', VACIOS))
  const [medida, setMedida] = useState('porPantalla')
  const [explicar, setExplicar] = useState(null)
  useEffect(() => { api.get('/admin/plans/performance').then(r => setPerf(r.data)).catch(() => setErrorPerf(true)) }, [])

  const filas = useMemo(() => normalizar(recargas), [recargas])
  const opciones = useMemo(() => {
    const unicos = (k) => [...new Set(filas.map(f => f[k]))].sort((a, b) => a.localeCompare(b, 'es'))
    return { anios: unicos('anio').reverse(), medios: unicos('medio'), acciones: unicos('accion') }
  }, [filas])
  const colores = useMemo(() => coloresDeMedios(filas), [filas])
  const d = useMemo(() => analizar(filas, filtros, todayStr()), [filas, filtros])

  if (error) return <div className="p-6 text-sm text-red-600">No se pudieron cargar las recargas: {error}</div>
  if (loading) return <div className="p-16 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>

  const poner = (k) => (v) => setFiltros(f => ({ ...f, [k]: v }))
  // Filtrar tocando las gráficas
  const elegir = (k) => (v) => setFiltros(f => ({ ...f, [k]: alternar(f[k], v) }))
  const elegirMes = (ym) => setFiltros(f => alternarMes(f, ym, String))
  const periodo = textoPeriodo(filtros)
  const extra = [...filtros.medios, ...filtros.acciones].join(', ')
  const comparaPeriodo = filtros.anios.length === 1
  const { total: t, meta } = d
  const cards = tarjetas(d, { comparaPeriodo, pantallas: perf?.totales?.pantallasVigentes })
  const cardsCreditos = tarjetasCreditos(d, { comparaPeriodo, hoy: todayStr() })
  const recos = recomendaciones(d, perf)
  const margenes = margenPorPlan(perf)
  const totales = totalesDe(t), deTodos = totalesPlanes(margenes)
  const escenarios = escenariosDolar(perf)
  const cabeza = titular(d)
  const tortaMedios = d.porMedio.map(m => ({ nombre: m.clave, color: colores[m.clave], valor: m.gasto })).filter(m => m.valor > 0)

  const pintar = (k) => {
    const icon = ICONOS[k.clave]
    return (
      <TarjetaIndicador key={k.clave} titulo={k.titulo} valor={k.valor} detalle={k.nota} tono={k.malo ? 'alerta' : undefined}
        cambio={{ valor: k.cambio, invertido: k.costo, texto: meta ? `vs ${meta.antes}` : '' }}
        serie={SERIE[k.clave] && d.serie.filter(m => m[SERIE[k.clave]] > 0).slice(-12).map(m => m[SERIE[k.clave]])}
        onClick={() => setExplicar({ title: k.titulo, value: k.completo || k.valor, icon, queEs: k.queEs, comoSeCalcula: k.comoSeCalcula, origen: `Costo Pantalla · ${periodo}${extra && ` · ${extra}`}.` })} />
    )
  }

  const sinDatos = !t.recargas && (
    <Panel titulo="Sin recargas para analizar"><p className="py-8 text-center text-sm text-slate-600">No hay recargas con estos filtros.</p></Panel>
  )

  return (
    <div className="dash-txt max-w-7xl mx-auto">
      <style>{DASH_TIPOS}</style>
      <KpiExplainModal info={explicar} onClose={() => setExplicar(null)} />

      <EncabezadoPagina titulo="Análisis Costo Pantalla"
        pestanas={<Pestanas etiqueta="Secciones del análisis" opciones={PESTANAS} activa={pestana} onChange={abrirPestana} />}>
        <FiltrosPagina modulo="analisis-costo-pantalla" valores={filtros} vacios={VACIOS} onLimpiar={() => setFiltros(VACIOS)} onAplicar={setFiltros} nombreDe={(k, v) => (k === 'meses' ? NOMBRES_MES[v - 1] : v)} columnas={opciones.acciones.length > 1 ? 4 : 3}
          estado={<>
            Analizando <strong>{t.recargas} de {filas.length} recargas</strong> · {periodo}{extra && ` · ${extra}`}.
            {!comparaPeriodo ? ' Elige un solo año para ver cuánto cambió cada tarjeta.' : meta ? ` Los cambios comparan ${mesesDeMeta(meta, filtros.meses)} de ${meta.anio} con los mismos meses de ${meta.antes}.` : ' No hay datos del año anterior para comparar.'}
          </>}>
          <MultiSelect label="Año" selected={filtros.anios} onChange={poner('anios')} options={opciones.anios.map(opcion)} />
          <MultiSelect label="Mes" selected={filtros.meses} onChange={poner('meses')} options={NOMBRES_MES.map((m, i) => ({ value: String(i + 1), label: m }))} />
          <MultiSelect label="Medio de pago" selected={filtros.medios} onChange={poner('medios')} options={opciones.medios.map(opcion)} />
          {opciones.acciones.length > 1 && <MultiSelect label="Acción" placeholder="Todas" selected={filtros.acciones} onChange={poner('acciones')} options={opciones.acciones.map(opcion)} />}
        </FiltrosPagina>
      </EncabezadoPagina>

      <PanelPestana clave="resumen" activa={pestana}>
        <Lectura {...cabeza} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-5">
          {cards.map(pintar)}
        </div>
        <h2 className="dash-num mb-2 text-xl font-bold text-slate-900">Créditos recargados</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-5">
          {cardsCreditos.map(pintar)}
        </div>
        <Recomendaciones titulo="Qué hacer con estas cifras" items={recos} />
        {sinDatos || (
          <div className="grid gap-5 lg:grid-cols-2">
            {meta && (
              <Panel titulo={`Meta ${meta.anio}: bajar el costo por pantalla`} detalle={`${mesesDeMeta(meta, filtros.meses)} de cada año${extra && ` · ${extra}`}`} className="lg:col-span-2"
                accion={<span className={cn('rounded-full px-3 py-1 text-xs font-bold', meta.baja ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800')}>{meta.baja ? 'En camino' : 'En riesgo'}</span>}>
                <MetaDelAnio meta={meta} />
              </Panel>
            )}
            <Panel filtra="un mes" titulo={{ porPantalla: '¿Cuánto cuesta una pantalla cada mes?', gasto: '¿Cuánto se gasta cada mes?', creditos: '¿Cuántos créditos se recargan cada mes?', cuentas: '¿Cuántas cuentas se recargan cada mes?' }[medida]} detalle={periodo} totales={totales[medida]} className="lg:col-span-2"
              accion={<SelectorMedida opciones={[['porPantalla', 'Por pantalla'], ['gasto', 'Gasto'], ['creditos', 'Créditos'], ['cuentas', 'Cuentas']]} valor={medida} onChange={setMedida} />}>
              <MesAMes onElegir={elegirMes} serie={d.serie} medida={medida} movil={movil} />
            </Panel>
          </div>
        )}
      </PanelPestana>

      <PanelPestana clave="anios" activa={pestana}>
        {sinDatos || (
          <div className="grid gap-5 lg:grid-cols-2">
            {d.porAnio.length > 1 && (
              <Panel filtra="un año" titulo="Costo por pantalla, año por año" detalle={`Promedio de los meses elegidos${d.porAnio.some(a => a.parcial) ? '. * Año en curso, incompleto' : ''}`} totales={totales.porPantalla}>
                <Columnas onElegir={elegir('anios')} datos={d.porAnio} campo="anio" valor="porPantalla" formato={fmtPesos} eje={fmtPesosCorto} anchoEje={60} color={COLOR.costo} etiqueta={(a) => (d.porAnio.find(x => x.anio === a)?.parcial ? `${a}*` : a)}
                  detalle={(a) => [a.anio, `Por pantalla: ${fmtPesos(a.porPantalla)}`, `TRM promedio: ${fmtPesos(a.trm)}`, `${a.recargas} recargas`]} vacio="Sin costo por pantalla registrado." />
              </Panel>
            )}
            {d.porAnio.length > 1 && (
              <Panel filtra="un año" titulo="Gasto total, año por año" detalle="Recargas más 4x1000" totales={totales.gasto}>
                <Columnas onElegir={elegir('anios')} datos={d.porAnio} campo="anio" valor="gasto" formato={fmtPesosCorto} anchoEje={60} color={COLOR.cuentas} etiqueta={(a) => (d.porAnio.find(x => x.anio === a)?.parcial ? `${a}*` : a)}
                  detalle={(a) => [a.anio, `Recargas: ${fmtPesos(a.directo)}`, `4x1000: ${fmtPesos(a.impuesto)}`, `Total: ${fmtPesos(a.gasto)}`]} vacio="Sin gasto registrado." />
              </Panel>
            )}
            {d.porAnio.length > 1 && (
              <Panel filtra="un año" titulo="Créditos recargados, año por año" detalle="Suma de los créditos de cada recarga" totales={totales.creditos}>
                <Columnas onElegir={elegir('anios')} datos={d.porAnio} campo="anio" valor="creditos" formato={(v) => Math.round(v).toLocaleString('es-CO')} anchoEje={48} color={COLOR.creditos} etiqueta={(a) => (d.porAnio.find(x => x.anio === a)?.parcial ? `${a}*` : a)}
                  detalle={(a) => [a.anio, `${a.creditos.toLocaleString('es-CO')} créditos`, `${a.recargas} recargas`, `Gasto: ${fmtPesos(a.gasto)}`]} vacio="Sin créditos anotados." />
              </Panel>
            )}
            <Panel className={d.porAnio.length > 1 ? undefined : 'lg:col-span-2'} titulo="¿A cuánto pagamos el dólar?" detalle="TRM promedio de las recargas de cada mes. El eje no arranca en cero para que se vea el cambio." totales={totales.dolar}>
              <LineaDolar serie={d.serie} movil={movil} />
            </Panel>
          </div>
        )}
      </PanelPestana>

      <PanelPestana clave="medios" activa={pestana}>
        {sinDatos || (
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel filtra="un medio" titulo="¿Con qué se pagan las recargas?" detalle={`Gasto por medio de pago · ${periodo}`} totales={totales.gasto}>
              <Torta movil={movil} onElegir={elegir('medios')} datos={tortaMedios} formato={fmtPesos} centro={{ valor: fmtPesosCorto(t.gasto), texto: 'gastados' }} />
            </Panel>
            <Panel filtra="un medio" titulo="¿Qué medio sale más barato?" detalle={`Costo promedio por cuenta · ${periodo}`} totales={totales.porCuenta}>
              <Ranking onElegir={elegir('medios')} datos={d.porMedio.filter(m => m.porCuenta).sort((a, b) => a.porCuenta - b.porCuenta)} campo="clave" valor="porCuenta" formato={fmtPesos} eje={fmtPesosCorto} color={COLOR.costo} movil={movil} vacio="Sin costo por cuenta registrado."
                detalle={(m) => [`Por cuenta: ${fmtPesos(m.porCuenta)}`, `${m.recargas} recargas`, `TRM promedio: ${fmtPesos(m.trm)}`]} />
            </Panel>
            <Panel className="lg:col-span-2" titulo="¿Conviene recargar más cuentas a la vez?" detalle={`Costo por cuenta según las cuentas de cada recarga · ${periodo}`} totales={totales.porCuenta}>
              <Columnas datos={d.porTamano} campo="nombre" valor="porCuenta" formato={fmtPesos} eje={fmtPesosCorto} anchoEje={60} color={COLOR.costo}
                detalle={(x) => [`${x.nombre} cuentas`, `Por cuenta: ${fmtPesos(x.porCuenta)}`, `${x.recargas} recargas`]} vacio="Sin costo por cuenta registrado." />
            </Panel>
          </div>
        )}
      </PanelPestana>

      <PanelPestana clave="planes" activa={pestana}>
        {errorPerf && <p className="text-sm text-red-600">No se pudo cargar el margen por plan. Recarga la página para intentarlo de nuevo.</p>}
        {perf && (
          <section aria-labelledby="hoy">
            <h2 id="hoy" className="dash-num text-2xl font-bold text-slate-900">Qué deja cada plan y qué pasa si sube el dólar</h2>
            <p className="text-sm text-slate-600 mt-1 mb-4">Usa todas las ventas y las pantallas vigentes hoy: esta parte <strong>no cambia con los filtros de arriba</strong>.</p>
            <div className="grid gap-5 lg:grid-cols-2">
              <Panel titulo="¿Qué plan deja mejor margen?" detalle="Porcentaje de cada venta que queda después del costo estimado" totales={deTodos.margen}>
                {margenes.some(m => m.margen < 0) && <p className="text-xs text-red-700 mb-1">Hay planes con margen negativo: cuestan más de lo que se cobra.</p>}
                <Ranking datos={margenes} campo="plan" valor="margen" formato={(v) => fmtPct(v, 1)} eje={(v) => `${v}%`} color={COLOR.bien} movil={movil} vacio="Sin planes con costo estimado."
                  detalle={(p) => [`Margen: ${fmtPct(p.margen, 1)}`, `Ingresos: ${fmtPesos(p.ingresos)}`, `Costo estimado: ${fmtPesos(p.costo)}`]} />
              </Panel>
              <Panel titulo="Ingresos y costo por plan" detalle="Todas las ventas registradas" totales={deTodos.pesos}>
                <IngresoVsCosto planes={margenes} />
              </Panel>
              {escenarios.length > 0 && (
                <Panel titulo="¿Y si se mueve el dólar?" detalle={`Costo mensual de las ${perf.totales.pantallasVigentes} pantallas vigentes. Hoy la TRM es ${fmtPesos(perf.costoPantalla.trmVigente)}`} className="lg:col-span-2">
                  <Columnas datos={escenarios} campo="nombre" valor="total" formato={fmtPesosCorto} anchoEje={60} color={COLOR.dolar} etiqueta={(n) => (n === 'Hoy' || movil ? n : `Dólar ${n}`)}
                    detalle={(e) => [e.nombre === 'Hoy' ? 'Dólar de hoy' : `Dólar ${e.nombre}`, `TRM: ${fmtPesos(e.trm)}`, `Por pantalla: ${fmtPesos(e.costo)}`, `Total al mes: ${fmtPesos(e.total)}`]} vacio="" />
                </Panel>
              )}
            </div>
          </section>
        )}
      </PanelPestana>

      <PanelPestana clave="detalle" activa={pestana}>
        {sinDatos || (
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel titulo="Detalle de recargas" detalle="Toca un encabezado para ordenar" className="lg:col-span-2">
              <DataTable columns={COLUMNAS} data={d.filas} defaultSortKey="fecha" defaultSortDir="desc" />
            </Panel>
          </div>
        )}
      </PanelPestana>

      {METODOLOGIA}
    </div>
  )
}
