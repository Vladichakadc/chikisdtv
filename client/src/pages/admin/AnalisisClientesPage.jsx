import { useState, useMemo, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Users, UserCheck, CalendarClock, Tv, DollarSign, TrendingUp, Crown, ClipboardCheck, Activity, X } from 'lucide-react'
import api from '../../config/api'
import { formatCurrency } from '../../utils/excelUtils'
import { useEsMovil } from '../../hooks/useEsMovil'
import { KpiCard } from '../../components/ui/KpiCard'
import { KpiExplainModal } from '../../components/ui/KpiExplainModal'
import { MultiSelect } from '../../components/ui/MultiSelect'
import { DataTable } from '../../components/ui/DataTable'
import { Panel, SelectorMedida } from '../../components/ui/Panel'
import { fmtPesosCorto, fmtPct } from './pagos/lecturas'
import { Torta, Ranking, Apiladas, Vacio } from './inventario/GraficasInventario'
import { GraficaUltimoPago } from './clientes/GraficaUltimoPago'
import { unirConServicio, resumenClientes, ESTADOS, CAMPOS_CLAVE } from './clientes/resumenClientes'
import {
  prepararClientes, filtrarClientes, opcionesClientes, agrupar, porEstado, porTipo, porUltimoPago, mejoresClientes, quienRefiere, porCanal, SIN_FILTROS, SIN_CIUDAD,
} from './clientes/analisisClientes'
import { GuardarFiltros } from '../../components/ui/GuardarFiltros'
import { filtrosIniciales } from '../../utils/filtrosGuardados'

const CSS = `
  @keyframes cl-fade-up { from { opacity:0; transform:translateY(18px) } to { opacity:1; transform:translateY(0) } }
  .cl-a1 { animation: cl-fade-up .45s cubic-bezier(.22,1,.36,1) both }
  @media (prefers-reduced-motion: reduce) { .cl-a1 { animation: none } }
`

const TOP = 10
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
  ['estados', 'Estado del servicio', 'Todos los estados'],
  ['tipos', 'Tipo de cliente', 'Todos los tipos'],
  ['paises', 'País', 'Todos los países'],
  ['ciudades', 'Ciudad', 'Todas las ciudades'],
  ['generos', 'Género', 'Todos los géneros'],
  ['referidos', 'Referido', 'Con y sin referido'],
  ['canales', 'Cómo llegó', 'Todos los medios'],
]

const COLUMNAS = [
  { key: 'nombre', label: 'País', render: (r) => <span className="font-medium text-brand-accent whitespace-nowrap">{r.nombre}</span> },
  { key: 'clientes', label: 'Clientes' },
  { key: 'conServicio', label: 'Con servicio' },
  { key: 'Vencidos', label: 'Vencidos' },
  { key: 'pantallas', label: 'Pantallas' },
  { key: 'recaudo', label: 'Recaudo 12 meses', render: (r) => formatCurrency(r.recaudo) },
].map((c, i) => (i === 0 ? c : { ...c, className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap' }))

// Qué mide cada botón de "¿De dónde llegan tus clientes?"
const MEDIDAS_CANAL = {
  clientes: ['Clientes', num, 'Clientes que llegaron por cada medio.'],
  pctServicio: ['Se quedan', (v) => fmtPct(v), 'De los que llegaron por cada medio, qué parte tiene servicio hoy.'],
  porCliente: ['Pagan', fmtPesosCorto, 'Recaudo promedio por cliente en los últimos 12 meses.'],
}

export default function AnalisisClientesPage() {
  const [datos, setDatos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filtros, setFiltros] = useState(() => filtrosIniciales('analisis-clientes', SIN_FILTROS))
  const [medidaEstado, setMedidaEstado] = useState('clientes')
  const [medidaTipo, setMedidaTipo] = useState('clientes')
  const [medidaCanal, setMedidaCanal] = useState('clientes')
  const [explain, setExplain] = useState(null)
  const movil = useEsMovil()
  const navigate = useNavigate()

  useEffect(() => {
    Promise.all([api.get('/admin/clients/tabla-clientes'), api.get('/admin/clients/tabla-clientes/servicio')])
      .then(([c, s]) => setDatos(prepararClientes(unirConServicio(c.data, s.data.clientes))))
      .catch(err => setError(err.response?.data?.error || err.message))
      .finally(() => setLoading(false))
  }, [])

  const listas = useMemo(() => opcionesClientes(datos), [datos])
  const filas = useMemo(() => filtrarClientes(datos, filtros), [datos, filtros])
  const d = useMemo(() => ({
    resumen: resumenClientes(filas), estados: porEstado(filas), tipos: porTipo(filas), tiposDetalle: agrupar(filas, '_tipo'),
    paises: agrupar(filas, '_pais'), ciudades: agrupar(filas.filter(r => r._ciudad !== SIN_CIUDAD), '_ciudad'),
    pagos: porUltimoPago(filas), mejores: mejoresClientes(filas, TOP), refieren: quienRefiere(filas), canales: porCanal(filas),
  }), [filas])

  if (error) return <p role="alert" className="p-8 text-center text-red-600">No se pudo cargar el análisis: {error}</p>

  const hayFiltros = Object.values(filtros).some(v => v.length > 0)
  const { resumen: r } = d
  const porRenovar = r.porEstado.por_vencer + r.porEstado.vencido
  const sinCiudad = r.total - d.ciudades.reduce((s, c) => s + c.clientes, 0)
  const sinCanal = r.total - d.canales.reduce((s, c) => s + c.clientes, 0)
  const faltan = Object.entries(CAMPOS_CLAVE).filter(([k]) => r.datos[k] > 0).map(([k, t]) => `${t.toLowerCase()}: **${num(r.datos[k])}**`).join(' · ')
  const nota = (lista) => (lista.length > TOP ? ` Los ${TOP} primeros de ${num(lista.length)}.` : '')

  const tarjetas = [
    { icon: Users, tone: 'teal', label: 'Clientes', value: num(r.total), sub: `${plural(d.paises.filter(p => p.nombre !== 'Sin país').length, 'país', 'países')} · ${plural(d.ciudades.length, 'ciudad', 'ciudades')}`,
      queEs: 'Cuántas personas hay en la tabla de clientes, tengan o no servicio hoy.', comoSeCalcula: 'Conteo de registros de la tabla. Las formas distintas de escribir una ciudad ("Bogota" y "Bogotá") cuentan como una.' },
    { icon: UserCheck, tone: 'emerald', label: 'Con servicio', value: num(r.conServicio), sub: `${pct(r.conServicio, r.total)} de los clientes`,
      queEs: 'Clientes con al menos una pantalla asignada.', comoSeCalcula: 'Clientes con pantallas en el Planificador, incluidas las **vencidas** que aún no se dan de baja.' },
    { icon: CalendarClock, tone: 'red', label: 'Por renovar', value: num(porRenovar), sub: `${num(r.porEstado.vencido)} vencidos · ${num(r.porEstado.por_vencer)} vencen en 7 días`,
      queEs: 'Clientes a los que conviene escribirles ya.', comoSeCalcula: 'Clientes con alguna pantalla **vencida** o que vence en los próximos **7 días**.' },
    { icon: Tv, tone: 'indigo', label: 'Pantallas', value: num(r.pantallas), sub: r.conServicio ? `${num(r.pantallasPorCliente)} por cliente con servicio` : 'Sin servicio activo',
      queEs: 'Cuántas pantallas usan estos clientes.', comoSeCalcula: 'Suma de las pantallas asignadas en el Planificador. No incluye las libres.' },
    { icon: DollarSign, tone: 'amber', label: 'Recaudo 12 meses', value: pesosTarjeta(r.recaudo12m), completo: formatCurrency(r.recaudo12m), sub: `${clientes(r.pagaron12m)} con pagos`,
      queEs: 'Lo que pagaron estos clientes en el último año.', comoSeCalcula: 'Suma de todos los pagos de licencias de los últimos 12 meses. No incluye la venta de equipos.' },
    { icon: TrendingUp, tone: 'purple', label: 'Valor por cliente', value: formatCurrency(r.ltv), sub: 'Promedio pagado en toda la historia',
      queEs: 'Cuánto deja en promedio un cliente desde que empezó.', comoSeCalcula: 'Total pagado ÷ clientes que han pagado al menos una vez. No incluye equipos.' },
    { icon: Crown, tone: 'orange', label: `Peso de los ${TOP} mejores`, value: fmtPct(d.mejores.pct), sub: d.mejores.top[0] ? `El primero es ${d.mejores.top[0].nombre}` : 'Sin pagos en 12 meses',
      queEs: 'Qué tanto depende el negocio de pocos clientes. Entre más alto, más duele perder a uno.', comoSeCalcula: `Recaudo de 12 meses de los ${TOP} clientes que más pagan ÷ recaudo total.` },
    { icon: ClipboardCheck, tone: 'sky', label: 'Datos completos', value: r.total ? fmtPct(r.pctCompletos) : '—', sub: `${num(r.total - r.completos)} con algún dato pendiente`,
      queEs: 'Clientes con móvil, país, ciudad, apellido y género registrados.', comoSeCalcula: faltan ? `Falta por completar — ${faltan}.` : 'Todos los clientes tienen los cinco datos.' },
  ]

  const opciones = (campo) => listas[campo].map(v => ({ value: v, label: v }))

  return (
    <div className="space-y-5 pb-12">
      <style>{CSS}</style>
      <KpiExplainModal info={explain} onClose={() => setExplain(null)} />

      <div className="cl-a1 relative rounded-3xl overflow-hidden px-6 py-7 sm:px-7 sm:py-8" style={{ background: 'linear-gradient(135deg,#064e3b 0%,#022c22 100%)' }}>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/15 border border-teal-500/25 mb-4">
          <Activity size={12} className="text-teal-400" />
          <span className="text-teal-400 text-xs font-semibold tracking-widest uppercase">Análisis</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white leading-tight" style={{ fontFamily: "'Plus Jakarta Sans',sans-serif", letterSpacing: '-0.02em' }}>Análisis de Clientes</h1>
        <p className="text-teal-100/70 text-sm mt-2">Quiénes son, cuánto pagan, a quién hay que renovar y quién trae clientes nuevos</p>
      </div>

      <section aria-label="Filtros" className="bg-ui-surface rounded-xl shadow-card border border-ui-border p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {FILTROS.map(([campo, label, placeholder]) => (
            <MultiSelect key={campo} label={label} placeholder={placeholder} options={opciones(campo)}
              selected={filtros[campo]} onChange={(v) => setFiltros(f => ({ ...f, [campo]: v }))} />
          ))}
        </div>
        {!loading && (
          <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 text-sm text-slate-600">
            <span>{hayFiltros
              ? <>Analizando <strong>{num(filas.length)}</strong> de <strong>{num(datos.length)}</strong> clientes. Tarjetas, gráficas y tabla usan este filtro.</>
              : <>Analizando los <strong>{num(datos.length)}</strong> clientes.</>}</span>
            {hayFiltros && <button type="button" onClick={() => setFiltros(SIN_FILTROS)} className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"><X size={14} /> Limpiar filtros</button>}
            <GuardarFiltros modulo="analisis-clientes" valores={filtros} vacios={SIN_FILTROS} className="ml-auto" />
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {tarjetas.map(({ queEs, comoSeCalcula, completo, ...t }) => (
          <KpiCard key={t.label} {...t} loading={loading}
            onClick={() => setExplain({ title: t.label, value: completo || t.value, icon: t.icon, queEs, comoSeCalcula,
              origen: `Tabla de **Clientes**, unida con Planificador y Pagos${hayFiltros ? ', con los filtros actuales' : ''}.`, action: { label: 'Ver Clientes', onClick: () => navigate('/admin/clients') } })} />
        ))}
      </div>

      {!loading && filas.length === 0 && (
        <Panel titulo="Sin clientes para analizar">
          <Vacio>{hayFiltros ? 'Ningún cliente coincide con los filtros. Quita alguno para ver resultados.' : 'Agrega clientes en el módulo Clientes para ver el análisis.'}</Vacio>
        </Panel>
      )}

      {!loading && filas.length > 0 && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel titulo="¿Cómo está su servicio?" detalle="Según la pantalla que vence primero"
              accion={<SelectorMedida opciones={[['clientes', 'Clientes'], ['pantallas', 'Pantallas']]} valor={medidaEstado} onChange={setMedidaEstado} />}>
              <Torta movil={movil} datos={d.estados.map(e => ({ ...e, valor: e[medidaEstado] })).filter(e => e.valor > 0)} formato={medidaEstado === 'clientes' ? clientes : pantallas}
                centro={medidaEstado === 'clientes' ? { valor: num(r.total), texto: 'clientes' } : { valor: num(r.pantallas), texto: 'pantallas' }} />
            </Panel>
            <Panel titulo="¿Qué tipo de cliente tienes?" detalle={medidaTipo === 'clientes' ? 'Clientes por tipo' : 'Recaudo COP de los últimos 12 meses por tipo'}
              accion={<SelectorMedida opciones={[['clientes', 'Clientes'], ['recaudo', 'Recaudo']]} valor={medidaTipo} onChange={setMedidaTipo} />}>
              <Torta movil={movil} datos={d.tipos.map(t => ({ ...t, valor: t[medidaTipo] })).filter(t => t.valor > 0)} formato={medidaTipo === 'clientes' ? clientes : formatCurrency}
                centro={medidaTipo === 'clientes' ? { valor: num(r.total), texto: 'clientes' } : { valor: fmtPesosCorto(r.recaudo12m), texto: '12 meses' }} />
            </Panel>
            <Panel titulo="Estado del servicio por tipo" detalle="Clientes; el total va entre paréntesis">
              <Apiladas datos={d.tiposDetalle.slice(0, TOP)} campo="nombre" total="clientes" series={SERIES_ESTADO} unidad={clientes} movil={movil} />
            </Panel>
            <Panel titulo="¿Hace cuánto pagaron?" detalle="Clientes según los días desde su último pago de licencia">
              <GraficaUltimoPago datos={d.pagos} />
            </Panel>
            <Panel titulo="Clientes que más pagan" detalle={`Los ${TOP} primeros, en pesos de los últimos 12 meses`}>
              <Ranking datos={d.mejores.top} campo="nombre" valor="recaudo" formato={fmtPesosCorto} color="#16a34a" movil={movil}
                detalle={(c) => [formatCurrency(c.recaudo), `${fmtPct(c.pct, 1)} del recaudo`, pantallas(c.pantallas)]} vacio="Sin pagos en los últimos 12 meses." />
            </Panel>
            <Panel titulo="¿Quién trae más clientes?" detalle={`Clientes referidos por cada persona.${nota(d.refieren)}`}>
              <Ranking datos={d.refieren.slice(0, TOP)} campo="nombre" valor="clientes" formato={num} color="#7c4ddb" movil={movil}
                detalle={(x) => [`Refirió ${clientes(x.clientes)}`, `${num(x.conServicio)} con servicio`, `${formatCurrency(x.recaudo)} en 12 meses`]} vacio="Ningún cliente filtrado tiene referido." />
            </Panel>
            <Panel titulo="¿De dónde llegan tus clientes?"
              detalle={`${MEDIDAS_CANAL[medidaCanal][2]}${sinCanal > 0 && d.canales.length ? ` ${plural(sinCanal, 'cliente no tiene', 'clientes no tienen')} este dato y no se cuentan.` : ''}`}
              accion={<SelectorMedida opciones={Object.entries(MEDIDAS_CANAL).map(([k, [t]]) => [k, t])} valor={medidaCanal} onChange={setMedidaCanal} />}>
              <Ranking datos={[...d.canales].sort((a, b) => b[medidaCanal] - a[medidaCanal])} campo="nombre" valor={medidaCanal} formato={MEDIDAS_CANAL[medidaCanal][1]} color="#0e7490" movil={movil}
                detalle={(c) => [clientes(c.clientes), `${num(c.conServicio)} con servicio (${fmtPct(c.pctServicio)})`, `${formatCurrency(c.recaudo)} en 12 meses`]} vacio="Aún no has anotado cómo llegaron estos clientes. Hazlo al crear o editar un cliente." />
            </Panel>
            <Panel titulo="Clientes por país" detalle={`Cantidad de clientes.${nota(d.paises)}`}>
              <Ranking datos={d.paises.slice(0, TOP)} campo="nombre" valor="clientes" formato={num} color="#2a6fd6" movil={movil}
                detalle={(p) => [`${clientes(p.clientes)} (${pct(p.clientes, r.total)})`, `${num(p.conServicio)} con servicio`]} vacio="Sin países." />
            </Panel>
            <Panel titulo="Clientes por ciudad" detalle={`Cantidad de clientes.${nota(d.ciudades)}${sinCiudad > 0 ? ` ${plural(sinCiudad, 'cliente no tiene', 'clientes no tienen')} ciudad.` : ''}`}>
              <Ranking datos={d.ciudades.slice(0, TOP)} campo="nombre" valor="clientes" formato={num} color="#c2500a" movil={movil}
                detalle={(c) => [clientes(c.clientes), `${num(c.conServicio)} con servicio`]} vacio="Ningún cliente filtrado tiene ciudad registrada." />
            </Panel>
          </div>

          <Panel titulo="Detalle por país" detalle="Todos los países del filtro. Toca un encabezado para ordenar.">
            <DataTable columns={COLUMNAS} data={d.paises.map(p => ({ ...p, id: p.nombre }))} defaultSortKey="clientes" defaultSortDir="desc" />
          </Panel>
        </>
      )}
    </div>
  )
}
