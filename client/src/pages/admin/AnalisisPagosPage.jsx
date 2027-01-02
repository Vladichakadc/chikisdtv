import { useEffect, useMemo, useRef, useState } from 'react'
import { Loader2, Info, CalendarClock, DollarSign, Receipt, Repeat, MonitorUp, Users, Landmark, Crown, CalendarDays, CreditCard, Tv } from 'lucide-react'
import api from '../../config/api'
import { cn } from '../../utils/cn'
import { useEsMovil } from '../../hooks/useEsMovil'
import { DASH_TIPOS } from './dashboard/AlAire'
import { EncabezadoPagina } from '../../components/ui/EncabezadoPagina'
import { PanelPestana, Pestanas, usePestana } from '../../components/ui/Pestanas'
import { TarjetaIndicador } from '../../components/ui/TarjetaIndicador'
import { Lectura, Recomendaciones } from '../../components/ui/LecturaAnalisis'
import { Plegable } from '../../components/ui/Plegable'
import { KpiExplainModal } from '../../components/ui/KpiExplainModal'
import { Panel, SelectorMedida } from '../../components/ui/Panel'
import { DataTable } from '../../components/ui/DataTable'
import { Torta, Ranking, Columnas } from './inventario/GraficasInventario'
import { titular, tarjetas, recomendaciones, fmtPesos, fmtPesosCorto, fmtCompacto, fmtPct, nombreMes, NOMBRE_TIPO } from './pagos/lecturas'
import { EvolucionMensual, AnioContraAnio, MediosDePago, MixDePlanes, DiasDePago, VentasPorDia, MapaEstacionalidad, ConcentracionClientes } from './pagos/GraficasPagos'
import { CalendarioMes } from './pagos/CalendarioMes'
import { FiltrosPagos, FILTROS_VACIOS, aParametros, textoPeriodo, alternar, filtrosActivos, conLinea, conPeriodo } from './pagos/FiltrosPagos'
import { filtrosIniciales } from '../../utils/filtrosGuardados'
import { alternarMes } from '../../utils/referencias'
import { sumaDe, total } from '../../utils/totales'
import { COLOR } from './financiero/lecturas'

// Análisis de Pagos: "¿cuánto entra, cuándo, por qué canal, de qué planes y de
// quién?". Datos y reglas: GET /admin/payments/analisis
// (server/services/analisisPagos.js). Todo por fecha del pago y en pesos.

const ICONOS = {
  enCurso: CalendarClock, recaudo: DollarSign, ticket: Receipt, renovacion: Repeat, activaciones: MonitorUp, unidades: Tv, equipo: Crown, clientes: Users, medio: Landmark, concentracion: Crown,
}

// Colores validados para daltonismo; fijos para que no cambien al filtrar
const COLORES_TORTA = { renovacion: '#0b7a55', activacion: '#c2500a', equipos: '#2a6fd6', otros: '#94a3b8' }
const pagosTxt = (n) => `${n.toLocaleString('es-CO')} ${n === 1 ? 'pago' : 'pagos'}`
const ventasTxt = (n) => `${n.toLocaleString('es-CO')} ${n === 1 ? 'venta' : 'ventas'}`

const COLUMNAS = [
  { key: 'mes', label: 'Mes', render: (r) => <span className="font-medium text-slate-800 whitespace-nowrap capitalize">{nombreMes(r.mes)}{r.parcial ? ' *' : ''}</span> },
  { key: 'ingresos', suma: true, barra: true, label: 'Recaudo', render: (r) => fmtPesos(r.ingresos) },
  { key: 'ventas', suma: true, label: 'Pagos' },
  { key: 'ticket', label: 'Ticket', render: (r) => fmtPesos(r.ticket) },
  { key: 'renovacion', suma: true, label: 'Renovaciones', render: (r) => fmtPesos(r.renovacion) },
  { key: 'activacion', suma: true, label: 'Activaciones', render: (r) => fmtPesos(r.activacion) },
  { key: 'equipos', suma: true, label: 'Equipos', render: (r) => fmtPesos(r.equipos) },
].map((c, i) => (i === 0 ? c : { ...c, className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap' }))

// Solo las columnas de la línea elegida: la otra saldría toda en $0
const FUERA = { todas: [], licencias: ['equipos'], equipos: ['renovacion', 'activacion', 'equipos'] }
const columnasDe = (linea) => COLUMNAS.filter(c => !FUERA[linea].includes(c.key)).map(c => (c.key === 'ventas' && linea === 'equipos' ? { ...c, label: 'Ventas' } : c))

function Titular({ data }) {
  const t = titular(data)
  const mes = data.serie.find(s => s.mes === data.resumen.enCurso.mes)
  const partes = !mes?.ingresos ? [] : ['renovacion', 'activacion', 'equipos', 'otros'].filter(k => mes[k] > 0)
    .map(k => ({ nombre: NOMBRE_TIPO[k], valor: mes[k], color: COLORES_TORTA[k], texto: `${fmtPesosCorto(mes[k])} (${Math.round((mes[k] / mes.ingresos) * 100)}%)` }))
  return <Lectura titulo={t.titulo} detalle={t.detalle} partes={partes} etiqueta="Composición del recaudo del mes en curso" />
}

const METODOLOGIA = (
  <Plegable titulo="Cómo se calcula" icon={Info} className="mt-5">
    <ul className="list-disc space-y-1.5 pl-5">
      <li><strong>Fecha:</strong> todo se cuenta por la fecha del pago (cuando la plata entra), no por el mes facturado.</li>
      <li><strong>Ingresos:</strong> suma todo lo registrado en Pagos y en Venta de Equipos. Con el botón de arriba eliges solo licencias o solo equipos. Lo que se da en $0 no cuenta como pago, para no bajar el ticket promedio.</li>
      <li><strong>Equipos:</strong> no tienen plan ni se renuevan, así que los planes y los clientes que repiten se miden solo con licencias.</li>
      <li><strong>Mes en curso:</strong> siempre cuenta. Se compara con el mismo mes del año anterior hasta el mismo día, para no enfrentar un mes a medias con uno completo.</li>
      <li><strong>Pagos en dólares:</strong> USD, PayPal y Western Union ya están en pesos (TRM del día del pago).</li>
      <li><strong>Clientes:</strong> se identifican por Customer ID; los pagos sin ID se cuentan en el recaudo, pero no en clientes ni concentración.</li>
    </ul>
  </Plegable>
)

const PESTANAS = [
  { clave: 'resumen', texto: 'Resumen', icon: DollarSign },
  { clave: 'medios', texto: 'Medios y planes', icon: CreditCard },
  { clave: 'clientes', texto: 'Clientes', icon: Users },
  { clave: 'meses', texto: 'Por fecha', icon: CalendarDays },
  { clave: 'calendario', texto: 'Calendario', icon: CalendarClock },
]

// Tendencia de los últimos 12 meses de la selección en estas tarjetas
const SERIE = { recaudo: 'ingresos', ticket: 'ticket' }

export default function AnalisisPagosPage() {
  const [pestana, abrirPestana] = usePestana(PESTANAS)
  const movil = useEsMovil()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [filtros, setFiltros] = useState(() => filtrosIniciales('analisis-pagos', FILTROS_VACIOS))
  const [cargando, setCargando] = useState(false)
  const pedido = useRef(0)
  const [explicar, setExplicar] = useState(null)
  const [medida, setMedida] = useState('ingresos')

  useEffect(() => {
    // ?hoy=AAAA-MM-DD en la URL muestra el análisis a esa fecha de corte
    const hoy = new URLSearchParams(window.location.search).get('hoy')
    const n = ++pedido.current
    setCargando(true)
    const t = setTimeout(() => {
      api.get('/admin/payments/analisis', { params: { ...(hoy ? { hoy } : {}), ...aParametros(filtros) } })
        .then(r => { if (n === pedido.current) { setData(r.data); setError(null) } })
        .catch(e => { if (n === pedido.current) setError(e.response?.data?.error || 'No se pudo cargar el análisis de pagos.') })
        .finally(() => { if (n === pedido.current) setCargando(false) })
    }, 150)
    return () => clearTimeout(t)
  }, [filtros])

  const cards = useMemo(() => (data ? tarjetas(data) : []), [data])
  const recos = useMemo(() => (data ? recomendaciones(data) : []), [data])

  if (error && !data) return <div className="p-6 text-sm text-red-600">{error}</div>
  if (!data) return <div className="p-16 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>

  const d = data.distribucion.seleccion, diario = data.diario
  const sel = data.seleccion
  // La línea que trajeron estos datos, no la que se acaba de tocar
  const linea = data.filtros.linea, soloEquipos = linea === 'equipos', cuantos = soloEquipos ? ventasTxt : pagosTxt
  const etiqueta = textoPeriodo(filtros, `últimos 12 meses (${nombreMes(data.resumen.doceMeses.desde, { corto: true })} – ${nombreMes(data.resumen.doceMeses.hasta, { corto: true })})`)
  const variables = filtros.medios.length || filtros.tipos.length || filtros.planes.length || filtros.clientes.length
  // Con 12 meses la serie trae 24 para comparar: aquí solo los del período
  const { desde, hasta } = data.resumen.doceMeses
  const mesesSel = filtros.periodo === '12m' ? data.serie.filter(s => s.mes >= desde && s.mes <= hasta) : data.serie
  const nMeses = movil ? 6 : 12
  const mesesVista = mesesSel.slice(-nMeses)
  const notaMeses = mesesSel.length > nMeses ? ` Los últimos ${nMeses} meses de la selección.` : ''
  const etiquetaMes = (m, i) => `${nombreMes(m, { corto: true, conAnio: false })}${i === 0 || m.endsWith('-01') ? ` ${m.slice(2, 4)}` : ''}`
  const enPesos = medida === 'ingresos'
  const tortaTipo = Object.keys(COLORES_TORTA).map(t => ({ nombre: NOMBRE_TIPO[t], color: COLORES_TORTA[t], valor: sel.porTipo[t][medida] })).filter(t => t.valor > 0)
  const tortaLineas = [['licencias', 'Licencias'], ['equipos', 'Equipos']].map(([k, nombre]) => ({ nombre, color: COLOR[k], valor: d.lineas.find(l => l.nombre === k)?.ingresos || 0 })).filter(l => l.valor > 0)
  const ventaEquipos = sumaDe(d.equipos, 'ingresos')
  const tortaMoneda = [{ nombre: 'Pesos', color: '#2a6fd6', valor: sel.ingresos - d.usd.ingresos }, { nombre: 'Dólares', color: '#c2500a', valor: d.usd.ingresos }].filter(t => t.valor > 0)
  // La gráfica por mes trae 24 meses para comparar; el total es solo de lo elegido
  const doce = filtros.periodo === '12m'
  const recaudo = total(sel.ingresos, fmtPesos)
  const acumuladoDe = (c) => c.puntos.filter(p => p != null).at(-1)
  // Filtrar tocando las gráficas
  const porMedio = (m) => setFiltros(f => ({ ...f, medios: alternar(f.medios, m) }))
  const porPlan = (p) => setFiltros(f => ({ ...f, planes: alternar(f.planes, p) }))
  const porTipo = (t) => setFiltros(f => ({ ...f, tipos: alternar(f.tipos, t) }))
  const porMes = (ym) => setFiltros(f => conPeriodo(alternarMes(f, ym, Number), {}))
  const porNombreTipo = (nombre) => porTipo(Object.keys(NOMBRE_TIPO).find(k => NOMBRE_TIPO[k] === nombre))
  const porCliente = (t) => setFiltros(f => ({ ...f, clientes: alternar(f.clientes, t) }))
  const porLinea = (nombre) => setFiltros(f => conLinea(f, nombre.toLowerCase()))

  const sinDatos = !sel.ventas && (
    <Panel titulo="Sin pagos para analizar">
      <p className="py-8 text-center text-sm text-slate-600">No hay pagos con estos filtros. {filtrosActivos(filtros) && <button type="button" className="font-semibold text-brand-dark underline" onClick={() => setFiltros(FILTROS_VACIOS)}>Limpiar filtros</button>}</p>
    </Panel>
  )

  return (
    <div className="dash-txt max-w-7xl mx-auto">
      <style>{DASH_TIPOS}</style>
      <EncabezadoPagina titulo="Análisis de Pagos"
        pestanas={<Pestanas etiqueta="Secciones del análisis" opciones={PESTANAS} activa={pestana} onChange={abrirPestana} />}>
        <FiltrosPagos filtros={filtros} opciones={data.opciones} onCambio={setFiltros} cargando={cargando} error={error}
          estado={<>
            Analizando <strong>{cuantos(sel.ventas)}</strong> de {linea === 'todas' ? 'licencias y equipos' : linea} · {etiqueta}{variables ? ' · con filtros' : ''}.
            {sel.anterior && ` Las flechas comparan con ${sel.anterior.texto}.`}
          </>} />
      </EncabezadoPagina>

      <KpiExplainModal info={explicar} onClose={() => setExplicar(null)} />

      <PanelPestana clave="resumen" activa={pestana}>
        <Titular data={data} />
        <div className={cn('grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-5 transition-opacity', cargando && 'opacity-60')}>
          {cards.map(t => {
            const icon = ICONOS[t.clave]
            return (
              <TarjetaIndicador key={t.clave} titulo={t.titulo} valor={t.valor} detalle={t.alerta ? `${t.nota ? `${t.nota} · ` : ''}${t.alerta}` : t.nota}
                tono={t.alerta ? 'alerta' : undefined} cambio={{ valor: t.cambio }}
                serie={SERIE[t.clave] && mesesSel.slice(-12).map(m => m[SERIE[t.clave]])}
                onClick={() => setExplicar({ title: t.titulo, value: t.completo || t.valor, icon, queEs: t.queEs, comoSeCalcula: t.comoSeCalcula, origen: `${{ todas: 'Pagos y Venta de Equipos', licencias: 'Pagos', equipos: 'Venta de Equipos' }[linea]}, por fecha del pago${t.clave === 'enCurso' ? '' : ` · ${etiqueta}`}.` })} />
            )
          })}
        </div>
        <Recomendaciones titulo={soloEquipos ? 'Qué hacer con las ventas de equipos' : 'Qué hacer con lo que muestran los pagos'} detalle="Según el mes en curso y los últimos 12 meses" items={recos} />
        {sinDatos || (
          <div className={cn('grid gap-5 lg:grid-cols-2 transition-opacity', cargando && 'opacity-60')}>
            <Panel titulo="¿Cuánto entra cada mes?" totales={total(sel.ingresos, fmtPesos, doce ? 'Total de los últimos 12 meses' : 'Total')} detalle={`Recaudo por mes y tipo de pago · ${filtros.periodo === '12m' ? `últimos ${movil ? 12 : 24} meses` : etiqueta}.`} filtra="un mes" className="lg:col-span-2">
              <EvolucionMensual serie={data.serie} movil={movil && filtros.periodo === '12m'} compacto={movil} onMes={porMes} tiposActivos={filtros.tipos} onTipo={porTipo} />
            </Panel>
            {!soloEquipos && <Panel filtra="un tipo" titulo="¿Renovaciones o clientes nuevos?" totales={enPesos ? recaudo : total(sel.ventas, cuantos)} detalle={`${enPesos ? 'Recaudo' : 'Cantidad de pagos'} por tipo de pago · ${etiqueta}`}
              accion={<SelectorMedida opciones={[['ingresos', 'Recaudo'], ['ventas', 'Pagos']]} valor={medida} onChange={setMedida} />}>
              <Torta movil={movil} onElegir={porNombreTipo} datos={tortaTipo} formato={enPesos ? fmtPesos : cuantos}
                centro={enPesos ? { valor: fmtPesosCorto(sel.ingresos), texto: 'recaudo' } : { valor: sel.ventas.toLocaleString('es-CO'), texto: 'pagos' }} />
            </Panel>}
            <Panel className={soloEquipos ? 'lg:col-span-2' : undefined} titulo="¿Vamos mejor que el año pasado?" totales={data.comparativo.flatMap(c => total(acumuladoDe(c), fmtPesos, c.anio))} detalle={`Recaudo acumulado de enero a cada mes, por año${filtros.meses.length ? ' (solo los meses elegidos)' : ''}`}>
              <AnioContraAnio comparativo={data.comparativo} movil={movil} />
            </Panel>
          </div>
        )}
      </PanelPestana>

      <PanelPestana clave="medios" activa={pestana}>
        {sinDatos || (
          <div className={cn('grid gap-5 lg:grid-cols-2 transition-opacity', cargando && 'opacity-60')}>
            <Panel titulo="¿Por dónde entra la plata?" totales={recaudo} filtra="un medio" detalle={`Recaudo por medio de pago · ${etiqueta}.`}>
              <MediosDePago medios={d.medios} orden={data.opciones.medios} movil={movil} activos={filtros.medios} onElegir={porMedio} />
            </Panel>
            <Panel titulo="¿En qué moneda te pagan?" totales={recaudo} detalle={`Recaudo en pesos COP · dólares: USD, PayPal y Western Union · ${etiqueta}`}>
              <Torta movil={movil} datos={tortaMoneda} formato={fmtPesos} centro={{ valor: fmtPct(d.usd.pct, 1), texto: 'en dólares' }} />
            </Panel>
            {tortaLineas.length > 1 && <Panel filtra="una línea" className="lg:col-span-2" titulo="¿Licencias o equipos?" totales={recaudo} detalle={`Recaudo por línea de negocio · ${etiqueta}`}>
              <Torta movil={movil} onElegir={porLinea} datos={tortaLineas} formato={fmtPesos} centro={{ valor: fmtPct((tortaLineas[1].valor / sel.ingresos) * 100), texto: 'en equipos' }} />
            </Panel>}
            {d.planes.length > 0 && <Panel className="lg:col-span-2" titulo="¿Qué planes pagan más?" totales={total(sumaDe(d.planes, 'ingresos'), fmtPesos, linea === 'todas' ? 'Total licencias' : 'Total')} filtra="un plan" detalle={`Recaudo, participación y ticket por tipo de plan · ${etiqueta}.`}>
              <MixDePlanes planes={d.planes} movil={movil} activos={filtros.planes} onElegir={porPlan} />
            </Panel>}
            {d.equipos.length > 0 && <Panel className="lg:col-span-2" titulo="¿Qué equipos venden más?" totales={total(ventaEquipos, fmtPesos, linea === 'todas' ? 'Total equipos' : 'Total')} detalle={`Recaudo por equipo · ${etiqueta}.${d.equipos.length > 8 ? ` Los 8 primeros de ${d.equipos.length}; el total los incluye todos.` : ''}`}>
              <Ranking datos={d.equipos.slice(0, 8)} campo="nombre" valor="ingresos" formato={fmtPesosCorto} color={COLOR.equipos} movil={movil}
                detalle={(e) => [`${fmtPesos(e.ingresos)} (${fmtPct(e.pct, 1)})`, ventasTxt(e.ventas), `Ticket: ${fmtPesos(e.ticket)}`]} vacio="Sin ventas de equipos." />
            </Panel>}
          </div>
        )}
      </PanelPestana>

      <PanelPestana clave="clientes" activa={pestana}>
        {sinDatos || (
          <div className={cn('grid gap-5 lg:grid-cols-2 transition-opacity', cargando && 'opacity-60')}>
            <Panel titulo="¿De quién depende el recaudo?" totales={recaudo}
              detalle={`Clientes que más pagaron · ${etiqueta}. El 80 % lo hacen ${d.clientes.n80} de ${d.clientes.total} clientes; los 10 primeros, el ${Math.round(d.clientes.pctTop10 || 0)} %.`}
              className="lg:col-span-2">
              <ConcentracionClientes clientes={d.clientes} movil={movil} />
            </Panel>
            <Panel className="lg:col-span-2" titulo="¿De qué país entra más?" totales={recaudo} detalle={`Recaudo según el país de la ficha de cada cliente, en pesos · ${etiqueta}`}>
              <Ranking datos={d.paises.filter(p => p.ingresos > 0)} campo="nombre" valor="ingresos" formato={fmtPesosCorto} color="#2a6fd6" movil={movil}
                detalle={(p) => [`${fmtPesos(p.ingresos)} (${fmtPct(p.pct, 1)})`, cuantos(p.ventas), `Ticket: ${fmtPesos(p.ticket)}`]} vacio="Sin pagos." />
            </Panel>
            <Panel filtra="una barra" className="lg:col-span-2" titulo="¿Qué tipo de cliente paga más?" totales={recaudo} detalle={`Recaudo por tipo de cliente · ${etiqueta}`}>
              <Ranking onElegir={porCliente} datos={d.tiposCliente.filter(t => t.ingresos > 0)} campo="nombre" valor="ingresos" formato={fmtPesosCorto} color="#7c4ddb" movil={movil}
                detalle={(t) => [`${fmtPesos(t.ingresos)} (${fmtPct(t.pct, 1)})`, cuantos(t.ventas), `Ticket: ${fmtPesos(t.ticket)}`]} vacio="Sin pagos." />
            </Panel>
          </div>
        )}
      </PanelPestana>

      <PanelPestana clave="meses" activa={pestana}>
        {sinDatos || (
          <div className={cn('grid gap-5 lg:grid-cols-2 transition-opacity', cargando && 'opacity-60')}>
            <Panel titulo="¿Cuánto entra cada día?" className="lg:col-span-2" totales={[...total(sumaDe(diario.dias, 'ingresos'), fmtPesos), ...total(sumaDe(diario.dias, 'ingresos') / (diario.dias.length || 1), fmtPesos, 'Promedio por día')]}
              detalle={`Recaudo de cada día${variables ? ', con los filtros elegidos' : ''} · ${diario.dias.length ? (filtros.periodo === 'personalizado' ? nombreMes(diario.hasta.slice(0, 7)) : `últimos ${diario.dias.length} días`) : 'sin pagos'}. Toca una columna para ver el detalle.`}>
              <VentasPorDia dias={diario.dias} movil={movil} />
            </Panel>
            <Panel titulo="¿Qué días del mes pagan?" totales={recaudo} detalle={`Recaudo según el día del pago · ${etiqueta}`}>
              <DiasDePago dias={d.dias} movil={movil} />
            </Panel>
            <Panel filtra="un mes" titulo="Ticket promedio por mes" totales={total(sel.ticket, fmtPesos, 'Promedio')} detalle={`Pesos por pago · M = millones y k = miles.${notaMeses}${notaMeses && ' El promedio es de todo lo elegido.'}`}>
              <Columnas promedio="abajo" onElegir={porMes} datos={mesesVista} campo="mes" valor="ticket" formato={fmtCompacto} color="#2a6fd6" etiqueta={etiquetaMes}
                detalle={(m) => [nombreMes(m.mes), `Ticket: ${fmtPesos(m.ticket)}`, cuantos(m.ventas)]} vacio="Sin pagos en estos meses." />
            </Panel>
            <Panel titulo="¿En qué meses entra más?" totales={total(sumaDe(data.estacionalidad, 'total'), fmtPesos, doce ? 'Total de todos los años' : 'Total')} detalle="Recaudo por año y mes (estacionalidad). Toca una celda para ver ese mes." className="lg:col-span-2">
              <MapaEstacionalidad estacionalidad={data.estacionalidad} onMes={porMes} />
            </Panel>
            <Panel titulo="Detalle por mes" detalle={`Toca un encabezado para ordenar · ${etiqueta}${mesesSel.some(m => m.parcial) ? '. * Mes en curso, incompleto' : ''}`} className="lg:col-span-2">
              <DataTable columns={columnasDe(linea)} data={mesesSel.map(m => ({ ...m, id: m.mes }))} defaultSortKey="mes" defaultSortDir="desc" />
            </Panel>
          </div>
        )}
      </PanelPestana>

      <PanelPestana clave="calendario" activa={pestana}><CalendarioMes /></PanelPestana>

      {METODOLOGIA}
    </div>
  )
}
