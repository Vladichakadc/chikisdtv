import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { Bar, Cell, ComposedChart, Line, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts'
import { ResponsiveContainer } from '../../../components/ui/Lienzo'
import { cn } from '../../../utils/cn'
import { Panel } from '../../../components/ui/Panel'
import { TarjetaIndicador } from '../../../components/ui/TarjetaIndicador'
import { Caja, EJE, Leyenda, cuadricula } from '../inventario/GraficasInventario'
import { fmtPesos, fmtPesosCorto, fmtPct, nombreMes } from '../pagos/lecturas'
import { COLOR, repartoDelIngreso } from '../financiero/lecturas'
import { LineaMensual, PorAnio, tickMes } from '../financiero/GraficasFinanciero'
import { LleganYSeVan, PorPantalla } from '../financiero/GraficasEjecutivas'
import { clientes, doceMeses } from '../financiero/ejecutivo'
import { Torta } from '../inventario/GraficasInventario'
import { composicionIngreso } from './filtroResultados'
import { lecturaMeta } from '../gastos/lecturas'
import { formatear as compacto } from './PulsoNegocio'
import { atencion, ritmoMeta } from './resumen'
import { ResumenFallasBajas } from './FallasBajas'

const PRINCIPALES = ['proyeccion', 'mrr', 'margen', 'neto', 'churn', 'cartera']

// Aquí el dinero va completo: es la cifra que se lee primero
const formatear = (valor, formato, signo) => (formato === 'dinero' && valor != null ? fmtPesos(valor) : compacto(valor, formato, signo))

function Evolucion({ porMes, movil }) {
  const filas = porMes.slice(movil ? -6 : -12)
  if (filas.length < 2) return <p className="py-16 text-center text-sm text-slate-600">Se necesitan al menos dos meses con movimientos.</p>
  const barras = [['ingresos', 'Ingresos', COLOR.licencias], ['costos', 'Costos', COLOR.recargas]]
  return (
    <>
      <ResponsiveContainer width="100%" height={movil ? 220 : 390}>
        <ComposedChart data={filas} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2}>
          {cuadricula({ vertical: false })}
          <XAxis dataKey="mes" tick={EJE} axisLine={false} tickLine={false} tickFormatter={tickMes} minTickGap={6} />
          <YAxis tick={EJE} tickFormatter={fmtPesosCorto} axisLine={false} tickLine={false} width={76} />
          <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => (<>
            <p className="font-bold text-slate-900">{nombreMes(d.mes)}{d.parcial ? ' · en curso' : ''}</p>
            <p>Ingresos: {fmtPesos(d.ingresos)}</p><p>Costos: {fmtPesos(d.costos)}</p><p>Ganancia: {fmtPesos(d.ganancia)}</p>
          </>)} />} />
          <ReferenceLine y={0} stroke="#94a3b8" />
          {barras.map(([k, , color]) => (
            <Bar key={k} dataKey={k} fill={color} maxBarSize={18} radius={[3, 3, 0, 0]} isAnimationActive={false}>
              {filas.map(f => <Cell key={f.mes} fillOpacity={f.parcial ? 0.45 : 1} />)}
            </Bar>
          ))}
          <Line dataKey="ganancia" stroke={COLOR.ganancia} strokeWidth={2.5} dot={{ r: 3, fill: COLOR.ganancia, strokeWidth: 0 }} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
      <Leyenda items={[...barras.map(([, nombre, color]) => ({ nombre, color })), { nombre: 'Ganancia (línea)', color: COLOR.ganancia }]} />
      {filas.some(f => f.parcial) && <p className="mt-1 text-[12px] text-slate-500">El mes en curso, incompleto, va en tono claro.</p>}
    </>
  )
}

function Atencion({ lista, onAbrir }) {
  if (!lista.length) return <p className="flex items-center gap-2 py-10 text-sm text-slate-700"><CheckCircle2 size={18} className="text-emerald-600" /> Nada urgente por ahora.</p>
  return (
    <ul className="-my-1 divide-y divide-slate-100">
      {lista.map(a => (
        <li key={a.id} className="flex items-center gap-3 py-2.5">
          <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', a.tono === 'alerta' ? 'bg-red-500' : 'bg-amber-500')}><span className="sr-only">{a.tono === 'alerta' ? 'Urgente' : 'Atención'}</span></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold leading-snug text-brand-accent">{a.titulo}</span>
            <span className="block text-[12.5px] leading-snug text-slate-500">{a.detalle}</span>
          </span>
          <button type="button" onClick={() => onAbrir(a)} className="min-h-[40px] shrink-0 rounded-lg px-2.5 text-[13px] font-semibold text-brand-dark hover:bg-orange-50">{a.accion}</button>
        </li>
      ))}
    </ul>
  )
}

function Meta({ plan }) {
  const r = ritmoMeta(plan)
  const enlace = <Link to="/admin/gastos-y-metas" className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-brand-dark hover:underline">{r ? 'Ver gastos y metas' : 'Definir la meta'} <ArrowRight size={14} /></Link>
  if (!r) return <Panel titulo="Meta del mes"><p className="text-sm text-slate-600">Este mes no tiene meta de ventas.</p>{enlace}</Panel>
  const real = plan.actual.real
  return (
    <Panel titulo="Meta del mes" detalle={`${fmtPesos(plan.actual.ingresos)} de ${fmtPesos(plan.meta.ingresos)}`} accion={<span className="dash-num text-2xl font-bold text-brand-accent">{r.pct}%</span>}>
      <div className="relative">
        <div role="progressbar" aria-label="Avance de la meta" aria-valuenow={Math.min(100, r.pct)} aria-valuemin={0} aria-valuemax={100} className="h-2.5 overflow-hidden rounded-full bg-slate-100">
          <div className={cn('h-full rounded-full', r.cumplida ? 'bg-emerald-600' : 'bg-brand-primary')} style={{ width: `${Math.min(100, r.pct)}%` }} />
        </div>
        {!r.cumplida && <span aria-hidden className="absolute -top-1 h-[18px] w-0.5 bg-brand-accent" style={{ left: `${r.esperado}%` }} />}
      </div>
      {!r.cumplida && <p className="mt-2 text-[12.5px] text-slate-500">La marca muestra dónde debería ir hoy: {r.esperado}%.</p>}
      <p className="mt-1 text-[13px] text-slate-700">{lecturaMeta(plan)}</p>
      {plan.gastos.length > 0 && <p className="mt-1 text-[13px] text-slate-700">{real >= 0 ? <>Después de costos y gastos van quedando <strong>{fmtPesos(real)}</strong>.</> : <>Faltan <strong className="text-red-700">{fmtPesos(-real)}</strong> para cubrir costos y gastos.</>}</p>}
      {enlace}
    </Panel>
  )
}

function Renovaciones({ guia = [], onVer }) {
  const total = guia.reduce((s, d) => s + d.pantallas, 0)
  const valor = guia.reduce((s, d) => s + (d.valor || 0), 0)
  const sinPago = guia.reduce((s, d) => s + (d.sinPago || 0), 0)
  const max = Math.max(1, ...guia.map(d => d.pantallas))
  const dia = (f) => Number(f.slice(8))
  return (
    <Panel titulo="Próximas renovaciones" detalle="Pantallas que terminan su plan, 14 días" accion={<span className="dash-num text-2xl font-bold text-brand-accent">{total}</span>}>
      <div role="img" aria-label={total ? guia.filter(d => d.pantallas).map(d => `${dia(d.fecha)}: ${d.pantallas}`).join(', ') : 'Sin renovaciones'} className="flex h-24 items-end gap-1">
        {guia.map(d => (
          <div key={d.fecha} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
            {d.pantallas > 0 && <span className="text-[11px] font-semibold tabular-nums text-slate-700">{d.pantallas}</span>}
            <div className={cn('w-full max-w-[18px] rounded-t', d.pantallas ? 'bg-brand-primary' : 'bg-slate-200')} style={{ height: d.pantallas ? `${(d.pantallas / max) * 56}px` : '2px' }} />
            <span className="mt-1 text-[11px] tabular-nums text-slate-500">{dia(d.fecha)}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[13px] text-slate-700">{valor > 0 ? <>Si todas renuevan entrarían <strong>{fmtPesos(valor)}</strong>.</> : total ? 'Sin valor estimado.' : 'Nadie termina su plan en estos días.'}{sinPago > 0 && ` ${sinPago} sin pago registrado, no ${sinPago === 1 ? 'suma' : 'suman'}.`}</p>
      <button type="button" onClick={onVer} className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-brand-dark hover:underline">Ver la guía <ArrowRight size={14} /></button>
    </Panel>
  )
}

function Capacidad({ operacion }) {
  const c = operacion?.capacidad ?? { total: 0, ocupadas: 0, libres: 0, pctOcupacion: 0 }
  const filas = [['Pantallas con cliente', c.ocupadas], ['Cupos libres para vender', c.libres], ['Clientes con servicio', operacion?.clientes?.activos ?? 0], ['Cortesías activas', operacion?.pantallas?.cortesias ?? 0]]
  return (
    <Panel titulo="Capacidad del servicio" detalle={`${c.ocupadas} de ${c.total} pantallas ocupadas`} accion={<span className="dash-num text-2xl font-bold text-brand-accent">{fmtPct(c.pctOcupacion)}</span>}>
      <div role="progressbar" aria-label="Ocupación" aria-valuenow={c.pctOcupacion} aria-valuemin={0} aria-valuemax={100} className="h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-brand-accent" style={{ width: `${Math.min(100, c.pctOcupacion)}%` }} />
      </div>
      <dl className="mt-3 divide-y divide-slate-100 text-[13px]">
        {filas.map(([t, v]) => <div key={t} className="flex justify-between py-1.5"><dt className="text-slate-600">{t}</dt><dd className="font-semibold tabular-nums text-brand-accent">{Number(v).toLocaleString('es-CO')}</dd></div>)}
      </dl>
    </Panel>
  )
}

// Crecimiento, clientes y rentabilidad para directivos, sin salir del Resumen
function Direccion({ bi, retencion, economia, movil, onIr }) {
  const d = useMemo(() => doceMeses(bi.porMes), [bi])
  const c = useMemo(() => clientes(retencion?.movimientos), [retencion])
  const fuentes = composicionIngreso(bi, 'todas')
  const reparto = repartoDelIngreso(d.actual)
  return (
    <section aria-labelledby="direccion" className="space-y-4 pt-2">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="direccion" className="dash-num text-2xl font-bold text-brand-accent">Crecimiento y rentabilidad</h2>
        <button type="button" onClick={() => onIr('/admin/analisis-financiero?vista=inversionistas')} className="inline-flex min-h-[40px] items-center gap-1 text-[13px] font-semibold text-brand-dark hover:underline">Ver la vista para inversionistas <ArrowRight size={14} /></button>
      </header>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel titulo="Ingreso recurrente mensual" detalle="MRR de los últimos 12 meses, hasta hoy">
          <LineaMensual datos={d.mrr} campo="mrr" formato={fmtPesosCorto} color={COLOR.licencias} area desdeCero movil={movil} vacio="Se necesitan al menos dos meses." />
        </Panel>
        <Panel titulo="Clientes que llegan y que se van" detalle={c ? `En 12 meses llegaron ${c.llegan} y se fueron ${c.seVan}` : undefined}>
          <LleganYSeVan c={c} movil={movil} />
        </Panel>
        <Panel titulo="Año por año" detalle="Ingresos, costos y ganancia">
          <PorAnio anual={bi.porAnio.slice(-3).map(a => ({ ...a, margen: a.margenPct }))} movil={movil} />
        </Panel>
        <Panel titulo="¿Cuánto deja cada pantalla al mes?" detalle="Licencias, promedio de los últimos 12 meses">
          <PorPantalla economia={economia} />
        </Panel>
        <Panel titulo="¿De dónde viene el ingreso?" detalle="Todo el historial">
          <Torta movil datos={fuentes} formato={fmtPesos} centro={{ valor: fmtPesosCorto(fuentes.reduce((s, p) => s + p.valor, 0)), texto: 'entraron' }} />
        </Panel>
        <Panel titulo="¿A dónde se va cada peso?" detalle={`Últimos 12 meses${d.texto && `: ${d.texto}`}`}>
          {reparto.length ? <Torta movil datos={reparto} formato={fmtPesos} centro={{ valor: fmtPesosCorto(d.actual.ingresos), texto: 'entraron' }} />
            : <p className="py-16 text-center text-sm text-slate-600">En estos meses los costos superaron los ingresos: no hay ganancia para repartir.</p>}
        </Panel>
      </div>
    </section>
  )
}

// Vista gerencial: cómo va el negocio, qué exige atención y qué viene.
export function ResumenGerencial({ bi, operacion, retencion, stats, plan, pulso, fallas, bajas, movil, onExplicar, onVista, onCategoria, onIr }) {
  const tarjetas = PRINCIPALES.map(id => pulso?.tarjetas.find(t => t.id === id)).filter(Boolean)
  const lista = atencion({ operacion, stats, plan, pulso, fallas })
  const abrir = (a) => (a.vista ? onVista(a.vista) : a.categoria ? onCategoria(a.categoria) : onIr(a.ruta))
  const explicar = (t) => onExplicar({
    title: t.titulo, value: formatear(t.valor, t.formato, t.signo), ...t.explicacion,
    action: t.explicacion.action && { label: t.explicacion.action.label, onClick: () => onIr(t.explicacion.action.ruta) },
  })
  return (
    <div className="space-y-5">
      <section aria-label="Indicadores principales" className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 2xl:grid-cols-6">
        {tarjetas.map(t => (
          <TarjetaIndicador key={t.id} titulo={t.titulo} valor={formatear(t.valor, t.formato, t.signo)} tono={t.tono} detalle={t.detalle}
            cambio={{ valor: t.delta, puntos: t.deltaPuntos, invertido: t.invertido, texto: t.deltaTexto.replace(/^pts /, '') }}
            serie={t.serie?.map(p => p.valor)} onClick={() => explicar(t)} />
        ))}
      </section>
      <div className="grid gap-5 lg:grid-cols-3">
        <Panel titulo="Ingresos, costos y ganancia" detalle={`Últimos ${movil ? 6 : 12} meses, licencias y equipos`} className="order-2 lg:order-1 lg:col-span-2"
          accion={<button type="button" onClick={() => onVista('resultados')} className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand-dark hover:underline">Ver resultados <ArrowRight size={14} /></button>}>
          <Evolucion porMes={bi?.porMes || []} movil={movil} />
        </Panel>
        <Panel titulo="Requiere tu atención" detalle={lista.length ? 'Lo más urgente primero' : undefined} className="order-1 lg:order-2"><Atencion lista={lista} onAbrir={abrir} /></Panel>
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Meta plan={plan} />
        <Renovaciones guia={operacion?.guia} onVer={() => onVista('operacion')} />
        <Capacidad operacion={operacion} />
      </div>
      <ResumenFallasBajas fallas={fallas} bajas={bajas} onVer={(id) => { onVista('fallas'); if (id === 'db-bajas') setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 150) }} />
      {bi && <Direccion bi={bi} retencion={retencion} economia={pulso?.economia} movil={movil} onIr={onIr} />}
    </div>
  )
}
