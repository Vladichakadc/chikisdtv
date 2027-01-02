import { useState, useMemo, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Users, UserCheck, CalendarClock, Tv, DollarSign, TrendingUp, Crown, ClipboardCheck, MapPin } from 'lucide-react'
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
import { Torta, Ranking, Apiladas, Vacio } from './inventario/GraficasInventario'
import { GraficaUltimoPago } from './clientes/GraficaUltimoPago'
import { unirConServicio, resumenClientes, ESTADOS, CAMPOS_CLAVE } from './clientes/resumenClientes'
import { prepararClientes, filtrarClientes, opcionesClientes, agrupar, porEstado, porTipo, porUltimoPago, mejoresClientes, quienRefiere, porCanal, SIN_FILTROS, SIN_CIUDAD, TIPOS } from './clientes/analisisClientes'
import { alternar, alternarGrupo, filtrosIniciales } from '../../utils/filtrosGuardados'
import { sumaDe, total } from '../../utils/totales'
import { LINEAS, QUE_SUMA } from '../../config/lineas'

const TOP = 10
// La línea no quita clientes: cambia qué plata se suma
const VACIOS = { ...SIN_FILTROS, linea: 'todas' }
// Ámbar con texto oscuro: el blanco no se lee sobre ese color
const SERIES_ESTADO = Object.entries(ESTADOS).map(([k, e]) => ({ nombre: e.nombre, color: e.color, ...(k === 'por_vencer' || k === 'sin_servicio' ? { texto: '#1e293b' } : {}) }))
const num = (n) => Number(n || 0).toLocaleString('es-CO', { maximumFractionDigits: 1 })
const plural = (n, uno, varios) => `${num(n)} ${n === 1 ? uno : varios}`
const clientes = (n) => plural(n, 'cliente', 'clientes')
const pantallas = (n) => plural(n, 'pantalla', 'pantallas')
const pct = (n, total) => (total ? fmtPct((n / total) * 100) : '—')
// Desde 10 millones el valor completo no cabe junto al ícono; va en "Ver detalle"
const pesosTarjeta = (v) => (Math.abs(v) >= 1e7 ? fmtPesosCorto(v) : formatCurrency(v))

const FILTROS = [
  ['estados', 'Estado del servicio', 'Todos'],
  ['tipos', 'Tipo de cliente', 'Todos'],
  ['paises', 'País', 'Todos'],
  ['ciudades', 'Ciudad', 'Todas'],
  ['generos', 'Género', 'Todos'],
  ['referidos', 'Referido', 'Todos'],
  ['canales', 'Cómo llegó', 'Todos'],
]

const COLUMNAS = [
  { key: 'nombre', label: 'País', render: (r) => <span className="font-medium text-brand-accent whitespace-nowrap">{r.nombre}</span> },
  { key: 'clientes', suma: true, barra: true, label: 'Clientes' },
  { key: 'conServicio', suma: true, label: 'Con servicio' },
  { key: 'Vencidos', suma: true, label: 'Vencidos' },
  { key: 'pantallas', suma: true, label: 'Pantallas' },
  { key: 'recaudo', suma: true, barra: true, label: 'Recaudo 12 meses', render: (r) => formatCurrency(r.recaudo) },
].map((c, i) => (i === 0 ? c : { ...c, className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap' }))

// Qué mide cada botón de "¿De dónde llegan tus clientes?"
const MEDIDAS_CANAL = {
  clientes: ['Clientes', num, 'Clientes que llegaron por cada medio.'],
  pctServicio: ['Se quedan', (v) => fmtPct(v), 'De los que llegaron por cada medio, qué parte tiene servicio hoy.'],
  porCliente: ['Pagan', fmtPesosCorto, 'Recaudo promedio por cliente en los últimos 12 meses.'],
}

const PESTANAS = [
  { clave: 'resumen', texto: 'Resumen', icon: Users },
  { clave: 'pagos', texto: 'Pagos y referidos', icon: Crown },
  { clave: 'ubicacion', texto: 'Ubicación', icon: MapPin },
]

export default function AnalisisClientesPage() {
  const [pestana, abrirPestana] = usePestana(PESTANAS)
  const [origen, setOrigen] = useState(null) // como llegó del servidor
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filtros, setFiltros] = useState(() => filtrosIniciales('analisis-clientes', VACIOS))
  const [medidaEstado, setMedidaEstado] = useState('clientes')
  const [medidaTipo, setMedidaTipo] = useState('clientes')
  const [medidaCanal, setMedidaCanal] = useState('clientes')
  const [explain, setExplain] = useState(null)
  const movil = useEsMovil()
  const navigate = useNavigate()

  useEffect(() => {
    Promise.all([api.get('/admin/clients/tabla-clientes'), api.get('/admin/clients/tabla-clientes/servicio')])
      .then(([c, s]) => setOrigen({ filas: c.data, servicio: s.data.clientes }))
      .catch(err => setError(err.response?.data?.error || err.message))
      .finally(() => setLoading(false))
  }, [])

  const { linea } = filtros, suma = QUE_SUMA[linea]
  const datos = useMemo(() => (origen ? prepararClientes(unirConServicio(origen.filas, origen.servicio, linea)) : []), [origen, linea])
  const listas = useMemo(() => opcionesClientes(datos), [datos])
  const filas = useMemo(() => filtrarClientes(datos, filtros), [datos, filtros])
  const d = useMemo(() => ({
    resumen: resumenClientes(filas), estados: porEstado(filas), tipos: porTipo(filas), tiposDetalle: agrupar(filas, '_tipo'),
    paises: agrupar(filas, '_pais'), ciudades: agrupar(filas.filter(r => r._ciudad !== SIN_CIUDAD), '_ciudad'),
    pagos: porUltimoPago(filas), mejores: mejoresClientes(filas, TOP), refieren: quienRefiere(filas), canales: porCanal(filas),
  }), [filas])

  if (error) return <p role="alert" className="p-8 text-center text-red-600">No se pudo cargar el análisis: {error}</p>

  const hayFiltros = Object.keys(SIN_FILTROS).some(k => filtros[k].length > 0)
  const { resumen: r } = d
  const porRenovar = r.porEstado.por_vencer + r.porEstado.vencido
  const sinCiudad = r.total - d.ciudades.reduce((s, c) => s + c.clientes, 0)
  const sinCanal = r.total - d.canales.reduce((s, c) => s + c.clientes, 0)
  const faltan = Object.entries(CAMPOS_CLAVE).filter(([k]) => r.datos[k] > 0).map(([k, t]) => `${t.toLowerCase()}: **${num(r.datos[k])}**`).join(' · ')
  const nota = (lista) => (lista.length > TOP ? ` Los ${TOP} primeros de ${num(lista.length)}; el total los incluye todos.` : '')

  const enCanales = sumaDe(d.canales, 'clientes')
  const totalCanal = { clientes: total(enCanales, clientes),
    pctServicio: total(enCanales && (sumaDe(d.canales, 'conServicio') / enCanales) * 100, (v) => fmtPct(v), 'Entre todos'),
    porCliente: total(enCanales && sumaDe(d.canales, 'recaudo') / enCanales, formatCurrency, 'Promedio') }[medidaCanal]

  const tarjetas = [
    { icon: Users, label: 'Clientes', value: num(r.total), sub: `${plural(d.paises.filter(p => p.nombre !== 'Sin país').length, 'país', 'países')} · ${plural(d.ciudades.length, 'ciudad', 'ciudades')}`,
      queEs: 'Cuántas personas hay en la tabla de clientes, tengan o no servicio hoy.', comoSeCalcula: 'Conteo de registros de la tabla. Las formas distintas de escribir una ciudad ("Bogota" y "Bogotá") cuentan como una.' },
    { icon: UserCheck, label: 'Con servicio', value: num(r.conServicio), sub: `${pct(r.conServicio, r.total)} de los clientes`,
      queEs: 'Clientes con al menos una pantalla asignada.', comoSeCalcula: 'Clientes con pantallas en el Planificador, incluidas las **vencidas** que aún no se dan de baja.' },
    { icon: CalendarClock, tono: porRenovar > 0 ? 'atencion' : undefined, label: 'Por renovar', value: num(porRenovar), sub: `${num(r.porEstado.vencido)} vencidos · ${num(r.porEstado.por_vencer)} vencen en 7 días`,
      queEs: 'Clientes a los que conviene escribirles ya.', comoSeCalcula: 'Clientes con alguna pantalla **vencida** o que vence en los próximos **7 días**.' },
    { icon: Tv, label: 'Pantallas', value: num(r.pantallas), sub: r.conServicio ? `${num(r.pantallasPorCliente)} por cliente con servicio` : 'Sin servicio activo',
      queEs: 'Cuántas pantallas usan estos clientes.', comoSeCalcula: 'Suma de las pantallas asignadas en el Planificador. No incluye las libres.' },
    { icon: DollarSign, label: 'Recaudo 12 meses', value: pesosTarjeta(r.recaudo12m), completo: formatCurrency(r.recaudo12m), sub: `${clientes(r.pagaron12m)} ${linea === 'equipos' ? 'compraron' : 'con pagos'} · ${suma}`,
      queEs: 'Lo que pagaron estos clientes en el último año.', comoSeCalcula: `Suma de los últimos 12 meses: **${suma}**. Cámbialo con el botón de arriba.` },
    { icon: TrendingUp, label: 'Valor por cliente', value: formatCurrency(r.ltv), sub: `Promedio en toda la historia · ${suma}`,
      queEs: 'Cuánto deja en promedio un cliente desde que empezó.', comoSeCalcula: `Total pagado ÷ clientes que han pagado al menos una vez. Suma **${suma}**.` },
    { icon: Crown, label: `Peso de los ${TOP} mejores`, value: fmtPct(d.mejores.pct), sub: d.mejores.top[0] ? `El primero es ${d.mejores.top[0].nombre}` : 'Sin pagos en 12 meses',
      queEs: 'Qué tanto depende el negocio de pocos clientes. Entre más alto, más duele perder a uno.', comoSeCalcula: `Recaudo de 12 meses de los ${TOP} clientes que más pagan ÷ recaudo total.` },
    { icon: ClipboardCheck, label: 'Datos completos', value: r.total ? fmtPct(r.pctCompletos) : '—', sub: `${num(r.total - r.completos)} con algún dato pendiente`,
      queEs: 'Clientes con móvil, país, ciudad, apellido y género registrados.', comoSeCalcula: faltan ? `Falta por completar — ${faltan}.` : 'Todos los clientes tienen los cinco datos.' },
  ]

  // Filtrar tocando las gráficas
  const elegir = (campo) => (v) => setFiltros(f => ({ ...f, [campo]: alternar(f[campo], v) }))
  const elegirTipo = (t) => setFiltros(f => ({ ...f, tipos: alternarGrupo(f.tipos, t, listas.tipos, TIPOS.map(([n]) => n)) }))
  const opciones = (campo) => listas[campo].map(v => ({ value: v, label: v }))

  const sinDatos = !loading && filas.length === 0 && (
    <Panel titulo="Sin clientes para analizar">
      <Vacio>{hayFiltros ? 'Ningún cliente coincide con los filtros. Quita alguno para ver resultados.' : 'Agrega clientes en el módulo Clientes para ver el análisis.'}</Vacio>
    </Panel>
  )
  const listo = !loading && filas.length > 0

  return (
    <div className="dash-txt max-w-7xl mx-auto pb-12">
      <style hidden>{DASH_TIPOS}</style>
      <KpiExplainModal info={explain} onClose={() => setExplain(null)} />
      <EncabezadoPagina titulo="Análisis de Clientes"
        pestanas={<Pestanas etiqueta="Secciones del análisis" opciones={PESTANAS} activa={pestana} onChange={abrirPestana} />}>
        <FiltrosPagina modulo="analisis-clientes" valores={filtros} vacios={VACIOS} onLimpiar={() => setFiltros(VACIOS)} onAplicar={setFiltros} columnas={7}
          antes={<SelectorMedida etiqueta="Línea de negocio" opciones={LINEAS} valor={linea} onChange={(l) => setFiltros(f => ({ ...f, linea: l }))} />}
          estado={loading ? 'Cargando…' : hayFiltros ? <>Analizando <strong>{num(filas.length)}</strong> de <strong>{num(datos.length)}</strong> clientes. Tarjetas, gráficas y tabla usan este filtro. La plata suma {suma}.</> : <>Analizando los <strong>{num(datos.length)}</strong> clientes. La plata suma {suma}.</>}>
          {FILTROS.map(([campo, label, placeholder]) => (
            <MultiSelect key={campo} label={label} placeholder={placeholder} options={opciones(campo)}
              selected={filtros[campo]} onChange={(v) => setFiltros(f => ({ ...f, [campo]: v }))} />
          ))}
        </FiltrosPagina>
      </EncabezadoPagina>

      <PanelPestana clave="resumen" activa={pestana}>
        {listo && (
          <Lectura titulo={r.conServicio ? `${num(r.conServicio)} de ${clientes(r.total)} ${r.conServicio === 1 ? 'tiene' : 'tienen'} servicio hoy` : 'Ninguno de estos clientes tiene servicio hoy'}
            detalle={porRenovar > 0 ? `Hay ${num(porRenovar)} por renovar: ${num(r.porEstado.vencido)} con servicio vencido y ${num(r.porEstado.por_vencer)} que vencen en los próximos 7 días.` : 'Nadie tiene el servicio vencido ni por vencer en los próximos 7 días.'}
            partes={d.estados.filter(e => e.clientes > 0).map(e => ({ nombre: e.nombre, color: e.color, valor: e.clientes, texto: num(e.clientes) }))} etiqueta="Clientes según su servicio" />
        )}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-5">
          {tarjetas.map(({ queEs, comoSeCalcula, completo, ...t }) => (
            <TarjetaIndicador key={t.label} titulo={t.label} valor={loading ? '…' : t.value} detalle={t.sub} tono={loading ? undefined : t.tono}
              onClick={() => setExplain({ title: t.label, value: completo || t.value, icon: t.icon, queEs, comoSeCalcula,
                origen: `Tabla de **Clientes**, unida con Planificador, Pagos y Venta de Equipos${hayFiltros ? ', con los filtros actuales' : ''}.`, action: { label: 'Ver Clientes', onClick: () => navigate('/admin/clients') } })} />
          ))}
        </div>
        {sinDatos}
        {listo && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel filtra="un estado" titulo="¿Cómo está su servicio?" totales={medidaEstado === 'clientes' ? total(r.total, clientes) : total(r.pantallas, pantallas)} detalle="Según la pantalla que vence primero"
              accion={<SelectorMedida opciones={[['clientes', 'Clientes'], ['pantallas', 'Pantallas']]} valor={medidaEstado} onChange={setMedidaEstado} />}>
              <Torta movil={movil} onElegir={elegir('estados')} datos={d.estados.map(e => ({ ...e, valor: e[medidaEstado] })).filter(e => e.valor > 0)} formato={medidaEstado === 'clientes' ? clientes : pantallas}
                centro={medidaEstado === 'clientes' ? { valor: num(r.total), texto: 'clientes' } : { valor: num(r.pantallas), texto: 'pantallas' }} />
            </Panel>
            <Panel filtra="un tipo" titulo="¿Qué tipo de cliente tienes?" totales={medidaTipo === 'clientes' ? total(r.total, clientes) : total(r.recaudo12m, formatCurrency)} detalle={medidaTipo === 'clientes' ? 'Clientes por tipo' : `Recaudo de los últimos 12 meses por tipo: ${suma}`}
              accion={<SelectorMedida opciones={[['clientes', 'Clientes'], ['recaudo', 'Recaudo']]} valor={medidaTipo} onChange={setMedidaTipo} />}>
              <Torta movil={movil} onElegir={elegirTipo} datos={d.tipos.map(t => ({ ...t, valor: t[medidaTipo] })).filter(t => t.valor > 0)} formato={medidaTipo === 'clientes' ? clientes : formatCurrency}
                centro={medidaTipo === 'clientes' ? { valor: num(r.total), texto: 'clientes' } : { valor: fmtPesosCorto(r.recaudo12m), texto: '12 meses' }} />
            </Panel>
            <Panel filtra="una barra" titulo="Estado del servicio por tipo" totales={total(r.total, clientes)} detalle={`Clientes; el total de cada tipo va entre paréntesis.${nota(d.tiposDetalle)}`}>
              <Apiladas onElegir={elegir('tipos')} datos={d.tiposDetalle.slice(0, TOP)} campo="nombre" total="clientes" series={SERIES_ESTADO} unidad={clientes} movil={movil} />
            </Panel>
            <Panel titulo="¿Hace cuánto pagaron?" totales={total(r.total, clientes)} detalle="Clientes según los días desde su último pago de licencia">
              <GraficaUltimoPago datos={d.pagos} />
            </Panel>
          </div>
        )}
      </PanelPestana>

      <PanelPestana clave="pagos" activa={pestana}>
        {sinDatos}
        {listo && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel titulo="Clientes que más pagan" totales={total(r.recaudo12m, formatCurrency)} detalle={`Los ${TOP} primeros, en pesos de los últimos 12 meses: ${suma}. El total es de todos los clientes.`}>
              <Ranking datos={d.mejores.top} campo="nombre" valor="recaudo" formato={fmtPesosCorto} color="#16a34a" movil={movil}
                detalle={(c) => [formatCurrency(c.recaudo), `${fmtPct(c.pct, 1)} del recaudo`, pantallas(c.pantallas)]} vacio="Sin pagos en los últimos 12 meses." />
            </Panel>
            <Panel titulo="¿Quién trae más clientes?" totales={total(sumaDe(d.refieren, 'clientes'), clientes, 'Total referidos')} detalle={`Clientes referidos por cada persona.${nota(d.refieren)}`}>
              <Ranking datos={d.refieren.slice(0, TOP)} campo="nombre" valor="clientes" formato={num} color="#7c4ddb" movil={movil}
                detalle={(x) => [`Refirió ${clientes(x.clientes)}`, `${num(x.conServicio)} con servicio`, `${formatCurrency(x.recaudo)} en 12 meses`]} vacio="Ningún cliente filtrado tiene referido." />
            </Panel>
            <Panel filtra="una barra" className="lg:col-span-2" titulo="¿De dónde llegan tus clientes?" totales={totalCanal}
              detalle={`${MEDIDAS_CANAL[medidaCanal][2]}${sinCanal > 0 && d.canales.length ? ` ${plural(sinCanal, 'cliente no tiene', 'clientes no tienen')} este dato y no se cuentan.` : ''}`}
              accion={<SelectorMedida opciones={Object.entries(MEDIDAS_CANAL).map(([k, [t]]) => [k, t])} valor={medidaCanal} onChange={setMedidaCanal} />}>
              <Ranking onElegir={elegir('canales')} datos={[...d.canales].sort((a, b) => b[medidaCanal] - a[medidaCanal])} campo="nombre" valor={medidaCanal} formato={MEDIDAS_CANAL[medidaCanal][1]} color="#0e7490" movil={movil}
                detalle={(c) => [clientes(c.clientes), `${num(c.conServicio)} con servicio (${fmtPct(c.pctServicio)})`, `${formatCurrency(c.recaudo)} en 12 meses`]} vacio="Aún no has anotado cómo llegaron estos clientes. Hazlo al crear o editar un cliente." />
            </Panel>
          </div>
        )}
      </PanelPestana>

      <PanelPestana clave="ubicacion" activa={pestana}>
        {sinDatos}
        {listo && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel filtra="un país" titulo="Clientes por país" totales={total(sumaDe(d.paises, 'clientes'), clientes)} detalle={`Cantidad de clientes.${nota(d.paises)}`}>
              <Ranking onElegir={elegir('paises')} datos={d.paises.slice(0, TOP)} campo="nombre" valor="clientes" formato={num} color="#2a6fd6" movil={movil}
                detalle={(p) => [`${clientes(p.clientes)} (${pct(p.clientes, r.total)})`, `${num(p.conServicio)} con servicio`]} vacio="Sin países." />
            </Panel>
            <Panel filtra="una ciudad" titulo="Clientes por ciudad" totales={total(sumaDe(d.ciudades, 'clientes'), clientes, 'Total con ciudad')} detalle={`Cantidad de clientes.${nota(d.ciudades)}${sinCiudad > 0 ? ` ${plural(sinCiudad, 'cliente no tiene', 'clientes no tienen')} ciudad.` : ''}`}>
              <Ranking onElegir={elegir('ciudades')} datos={d.ciudades.slice(0, TOP)} campo="nombre" valor="clientes" formato={num} color="#c2500a" movil={movil}
                detalle={(c) => [clientes(c.clientes), `${num(c.conServicio)} con servicio`]} vacio="Ningún cliente filtrado tiene ciudad registrada." />
            </Panel>
            <Panel className="lg:col-span-2" titulo="Detalle por país" detalle="Todos los países del filtro. Toca un encabezado para ordenar.">
              <DataTable columns={COLUMNAS} data={d.paises.map(p => ({ ...p, id: p.nombre }))} defaultSortKey="clientes" defaultSortDir="desc" />
            </Panel>
          </div>
        )}
      </PanelPestana>
    </div>
  )
}
