import { useEffect, useMemo, useRef, useState } from 'react'
import { Activity, AlertOctagon, Check, CheckCircle2, Maximize2, MessageCircle, MessageCircleQuestion, Minimize2, TriangleAlert } from 'lucide-react'
import { Area, AreaChart, Bar, CartesianGrid, ComposedChart, Line, Tooltip, XAxis, YAxis } from 'recharts'
import { Ampliar } from '../../../components/ui/Ampliar'
import { ResponsiveContainer } from '../../../components/ui/Lienzo'
import { cn } from '../../../utils/cn'
import { formatDate } from '../../../utils/excelUtils'
import { MUCHAS, VENTANA } from './resumen'
import { DIAS_SERVICIO, ESTADOS, GRAVEDAD, SEMANAS, SEMANAS_MAPA, centro, coloresDeFallas } from './noc'

// Pantalla tipo NOC (centro de operaciones de red): fondo oscuro para dejarla
// abierta en un televisor. El color nunca va solo: siempre con texto o ícono.
// Los cálculos están en noc.js.

const plural = (n, uno, varios) => `${Number(n).toLocaleString('es-CO')} ${n === 1 ? uno : varios}`
const decimal = (v) => (v == null ? '—' : Number(v).toLocaleString('es-CO', { maximumFractionDigits: 2 }))
const hace = (d) => (d <= 0 ? 'hoy' : `hace ${plural(d, 'día', 'días')}`)
const corta = (f) => new Date(`${f}T12:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }).replace('.', '')
const EJE = { fontSize: 11, fill: '#94a3b8' }
const ROJO = '#f87171', AMBAR = '#fbbf24', VERDE = '#34d399', AZUL = '#38bdf8'

const GENERAL = {
  normal: { texto: 'Operación normal', icon: CheckCircle2, clase: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' },
  reportes: { texto: 'Hay reportes abiertos', icon: TriangleAlert, clase: 'border-amber-500/40 bg-amber-500/10 text-amber-300' },
  incidente: { texto: 'Incidente en curso', icon: AlertOctagon, clase: 'border-red-500/50 bg-red-500/15 text-red-300' },
}
// Las que tienen fallas abiertas no van aquí: toman el color de sus fallas
const CASILLA = {
  vigilar: 'border-sky-400/70 bg-sky-500/15 text-sky-200', normal: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200',
}
const NIVEL = { 1: 'bg-red-600 text-white', 2: 'bg-amber-400 text-slate-900', 3: 'bg-slate-600 text-white' }

const Bloque = ({ titulo, detalle, className, accion, ampliar, children }) => (
  <section className={cn('min-w-0 rounded-xl border border-slate-700/70 bg-slate-900/70 p-3.5 sm:p-4', className)}>
    <div className="flex items-start justify-between gap-2">
      <h3 className="text-[15px] font-semibold text-slate-100">{titulo}</h3>
      {ampliar && <Ampliar oscuro titulo={titulo} detalle={detalle} className="-mr-1.5 -mt-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100">{children}</Ampliar>}
    </div>
    {detalle && <p className="mt-0.5 text-[12.5px] text-slate-400">{detalle}</p>}
    {accion && <div className="mt-2.5">{accion}</div>}
    <div className="mt-3">{children}</div>
  </section>
)
const Cifra = ({ nombre, valor, nota, alerta }) => (
  <div className={cn('min-w-0 rounded-xl border bg-slate-900/70 p-3', alerta ? 'border-red-500/50' : 'border-slate-700/70')}>
    <p className="text-[12.5px] text-slate-400">{nombre}</p>
    <p className={cn('mt-0.5 text-2xl font-bold tabular-nums sm:text-3xl', alerta ? 'text-red-300' : 'text-slate-50')}>{valor}</p>
    <p className="text-[12px] leading-snug text-slate-400">{nota}</p>
  </div>
)
const Globo = ({ active, payload, render }) => (active && payload?.length ? <div className="space-y-0.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs text-slate-100 shadow-lg">{render(payload[0].payload)}</div> : null)
const Nada = ({ children }) => <p className="py-8 text-center text-sm text-slate-400">{children}</p>

function Reloj() {
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setAhora(new Date()), 10000); return () => clearInterval(t) }, [])
  return <time className="text-xl font-bold tabular-nums text-slate-100">{ahora.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' })}</time>
}

// La cuenta con fallas abiertas se llena con el color de cada tipo de falla: con
// varios tipos queda partida, una franja por color
const franjas = (colores) => `linear-gradient(90deg, ${colores.map((c, i) => `${c} ${(i / colores.length) * 100}% ${((i + 1) / colores.length) * 100}%`).join(', ')})`
const textoCasilla = (c) => (c.abiertas ? `${c.estado === 'caida' ? 'Caída · ' : ''}${plural(c.abiertas, 'falla', 'fallas')}` : c.estado === 'vigilar' ? 'Vigilar' : `${c.pantallas} pant.`)

function MapaCuentas({ cuentas, tipos, onCuenta }) {
  if (!cuentas.length) return <Nada>No hay cuentas padre registradas.</Nada>
  const fallas = coloresDeFallas(cuentas, tipos), color = new Map(fallas.map(t => [t.nombre, t.color]))
  return (
    <>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-1.5">
        {cuentas.map(c => {
          const suyas = c.tipos.map(t => (t.n > 1 ? `${t.nombre} (${t.n})` : t.nombre)).join(', ')
          return (
            <li key={c.cuentaId}>
              <button type="button" onClick={() => onCuenta(c.cuentaId)} title={suyas || 'Ver sus registros'}
                aria-label={`Cuenta ${c.cuentaId}: ${ESTADOS[c.estado]}, ${plural(c.pantallas, 'pantalla', 'pantallas')}${c.abiertas ? `, ${plural(c.abiertas, 'falla abierta', 'fallas abiertas')}: ${suyas}` : ''}. Ver sus registros`}
                style={c.abiertas ? { background: franjas([...new Set(c.tipos.map(t => color.get(t.nombre)))]) } : undefined}
                className={cn('flex min-h-[54px] w-full flex-col items-center justify-center rounded-lg px-1 py-1.5 leading-tight focus-visible:outline focus-visible:outline-2 focus-visible:outline-white', c.abiertas ? 'text-white' : `border ${CASILLA[c.estado]}`, c.estado === 'caida' && 'ring-2 ring-white ring-offset-2 ring-offset-red-600')}>
                {c.abiertas
                  ? <span className="flex max-w-full flex-col items-center rounded-md bg-slate-950/85 px-1.5 py-1"><span className="max-w-full truncate text-[13px] font-bold">{c.cuentaId}</span><span className="text-[11px]">{textoCasilla(c)}</span></span>
                  : <><span className="max-w-full truncate text-[13px] font-bold">{c.cuentaId}</span><span className="text-[11px]">{textoCasilla(c)}</span></>}
              </button>
            </li>
          )
        })}
      </ul>
      {fallas.length > 0 && (
        <div className="mt-3">
          <p className="text-[12.5px] font-semibold text-slate-200">Fallas abiertas, por color</p>
          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-slate-200">{fallas.map(t => <li key={t.nombre} className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 shrink-0 rounded" style={{ background: t.color }} />{t.nombre} ({t.n})</li>)}</ul>
        </div>
      )}
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-slate-300" aria-label="Estado de las cuentas">
        {Object.entries(ESTADOS).map(([k, t]) => <li key={k} className="flex items-center gap-1.5">{CASILLA[k] && <span aria-hidden="true" className={cn('h-3 w-3 rounded border', CASILLA[k])} />}{t} ({cuentas.filter(c => c.estado === k).length})</li>)}
      </ul>
    </>
  )
}

const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const tonoCalor = (n, max) => (n == null ? 'transparent' : !n ? '#1e293b' : ['#7c2d12', '#c2410c', '#f97316', '#fdba74'][Math.min(3, Math.ceil((n / Math.max(4, max)) * 4) - 1)])
function Calor({ calor }) {
  return (
    <div role="img" aria-label={`Reportes por día en ${SEMANAS_MAPA} semanas. El día con más tuvo ${calor.max}.`}>
      <div aria-hidden="true" className="flex gap-1">
        <div className="flex flex-col gap-1 pr-1 pt-[18px]">{DIAS_SEMANA.map((d, i) => <span key={d} className="flex h-4 items-center text-[11px] text-slate-400 sm:h-5">{i % 2 ? '' : d}</span>)}</div>
        {calor.semanas.map((s, i) => {
          const mes = s[0].fecha.slice(5, 7), cambia = i === 0 ? s[0].fecha.slice(8) <= '21' : mes !== calor.semanas[i - 1][0].fecha.slice(5, 7)
          return (
            <div key={s[0].fecha} className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="h-3.5 whitespace-nowrap text-[11px] leading-none text-slate-400">{cambia ? corta(s[0].fecha).split(' ').at(-1) : ''}</span>
              {s.map(d => <span key={d.fecha} title={d.n == null ? undefined : `${corta(d.fecha)}: ${plural(d.n, 'reporte', 'reportes')}`} className="h-4 rounded-[3px] sm:h-5" style={{ background: tonoCalor(d.n, calor.max) }} />)}
            </div>
          )
        })}
      </div>
      <p aria-hidden="true" className="mt-2 flex items-center gap-1.5 text-[12px] text-slate-400">Sin reportes {['#1e293b', '#7c2d12', '#c2410c', '#f97316', '#fdba74'].map(c => <span key={c} className="h-3 w-3 rounded-[3px]" style={{ background: c }} />)} Muchos</p>
    </div>
  )
}

const Barras = ({ filas, color }) => {
  const max = Math.max(1, ...filas.map(x => x.n))
  return <ul className="space-y-2.5">{filas.map(x => (
    <li key={x.nombre} className="text-[13px] text-slate-200"><span className="flex justify-between gap-3"><span className="min-w-0 break-words">{x.nombre}</span><strong className="tabular-nums">{x.n}</strong></span>
      <span aria-hidden="true" className="mt-1 block h-1.5 rounded-full bg-slate-700"><span className="block h-full rounded-full" style={{ width: `${(x.n / max) * 100}%`, background: color }} /></span></li>
  ))}</ul>
}

export function CentroOperaciones({ datos, movil, actualizado, onCuenta, onAvisar, onConfirmar, onArreglar }) {
  const d = useMemo(() => centro(datos), [datos])
  const caja = useRef(null)
  const [completa, setCompleta] = useState(false)
  useEffect(() => { const f = () => setCompleta(document.fullscreenElement === caja.current); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f) }, [])
  const alternar = () => (completa ? document.exitFullscreen() : caja.current.requestFullscreen()).catch(() => {})
  // Los modales se abren en la página: no se verían encima de la pantalla completa
  const salir = (f) => async (...a) => { if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); f(...a) }
  const g = GENERAL[d.estado], Icono = g.icon, s = d.servicio, bajo = Math.min(100, ...s.dias.map(x => x.pct)), semanas = movil ? d.flujo.slice(-8) : d.flujo
  const MAX = 8

  return (
    <div ref={caja} className={cn('space-y-3 bg-[#0b1220] p-3 text-slate-200 sm:p-4', completa ? 'h-full overflow-y-auto' : 'rounded-2xl')}>
      <header className="flex flex-wrap items-center gap-3">
        <p role="status" className={cn('inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-[15px] font-bold', g.clase)}><Icono size={19} aria-hidden /> {g.texto}</p>
        <p className="text-[13px] text-slate-400">{actualizado ? `Datos: ${actualizado.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' })} · ` : ''}Se actualiza cada minuto.</p>
        <div className="ml-auto flex items-center gap-3">
          <Reloj />
          {document.fullscreenEnabled && <button type="button" onClick={alternar} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-600 px-3 text-[13px] font-semibold text-slate-200 hover:bg-slate-800">{completa ? <><Minimize2 size={15} aria-hidden /> Salir</> : <><Maximize2 size={15} aria-hidden /> Pantalla completa</>}</button>}
        </div>
      </header>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-5 [&>:last-child]:col-span-2 lg:[&>:last-child]:col-span-1">
        <Cifra nombre="Disponibilidad" valor={s.pct == null ? '—' : `${decimal(s.pct)}%`} nota={`${DIAS_SERVICIO} días, estimada`} alerta={s.pct != null && s.pct < 95} />
        <Cifra nombre="Fallas abiertas" valor={d.abiertas.length} nota={d.caidas ? plural(d.caidas, 'cuenta caída', 'cuentas caídas') : d.sinFallas != null ? `${plural(d.sinFallas, 'día', 'días')} sin fallas nuevas` : 'Ninguna cuenta caída'} alerta={d.caidas > 0} />
        <Cifra nombre="Pantallas sin servicio" valor={d.afectadas} nota={`De ${s.total.toLocaleString('es-CO')} en uso`} alerta={d.afectadas > 0} />
        <Cifra nombre="Días en arreglarse" valor={decimal(d.reparacion)} nota={`Promedio en ${VENTANA} días`} />
        <Cifra nombre="Sin avisar" valor={d.sinAvisar} nota="Abiertas sin escribirle a nadie" alerta={d.sinAvisar > 0} />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Bloque titulo="Estado de las cuentas" detalle="Las que tienen fallas abiertas van con el color de cada falla. Toca una para ver sus registros" className="lg:col-span-2"><MapaCuentas cuentas={d.cuentas} tipos={datos.tipos} onCuenta={salir(onCuenta)} /></Bloque>
        <Bloque titulo="Incidentes abiertos" detalle={d.abiertas.length > MAX ? `Los ${MAX} más graves, de ${d.abiertas.length}` : d.abiertas.length ? 'El más grave primero' : undefined}
          accion={d.abiertas.length > 1 && <button type="button" onClick={() => salir(onConfirmar)(d.abiertas)} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-600 px-3 text-[13px] font-semibold text-sky-200 hover:bg-slate-800"><MessageCircleQuestion size={16} aria-hidden /> Preguntarles a todos si ya quedó</button>}>
          {!d.abiertas.length ? <p className="flex items-center gap-2 py-6 text-sm text-slate-300"><CheckCircle2 size={18} aria-hidden className="text-emerald-400" /> Nada pendiente.</p> : (
            <ul className="divide-y divide-slate-700/70 lg:max-h-[24rem] lg:overflow-y-auto">
              {d.abiertas.slice(0, MAX).map(f => (
                <li key={f.id} className="py-2.5">
                  <div className="flex items-start gap-2">
                    <span className={cn('mt-0.5 w-14 shrink-0 rounded px-1 py-0.5 text-center text-[11px] font-bold', NIVEL[f.nivel])}>{GRAVEDAD[f.nivel]}</span>
                    <span className="min-w-0 flex-1"><span className="block break-words text-[13px] font-semibold text-slate-100">{f.cliente || `Cuenta ${f.cuentaId}`}</span><span className="block text-[12px] leading-snug text-slate-400">{f.tipo} · {hace(f.edad)}{f.preguntados ? ' · ya le preguntamos' : f.avisados ? '' : ' · sin avisar'}</span></span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {[[MessageCircle, 'Escribir', 'Escribir por WhatsApp por la falla de', 'text-emerald-300', () => salir(onAvisar)(f)],
                      [MessageCircleQuestion, '¿Ya quedó?', 'Preguntar por WhatsApp si ya quedó la falla de', 'text-sky-300', () => salir(onConfirmar)([f])],
                      [Check, 'Arreglada', 'Marcar como arreglada la falla de', 'text-slate-200', () => salir(onArreglar)(f)]].map(([Icon, texto, voz, color, alTocar]) => (
                      <button key={texto} type="button" onClick={alTocar} aria-label={`${texto}: ${voz} ${f.cliente || f.cuentaId}`} title={texto} className={cn('inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-slate-700 px-1 text-[12px] font-semibold hover:bg-slate-800', color)}><Icon size={15} aria-hidden /> {texto}</button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Bloque>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Bloque ampliar={s.pct != null} titulo="Disponibilidad del servicio" detalle={`Pantallas con servicio cada día, ${DIAS_SERVICIO} días`}>
          {s.pct == null ? <Nada>No hay pantallas en uso.</Nada> : (
            <div role="img" aria-label={`Disponibilidad de ${decimal(s.pct)}% en ${DIAS_SERVICIO} días. El peor día fue ${decimal(bajo)}%.`}>
              <ResponsiveContainer width="100%" height={210}>
                <AreaChart data={s.dias} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="fecha" tick={EJE} tickFormatter={corta} axisLine={false} tickLine={false} minTickGap={28} />
                  <YAxis domain={[Math.max(0, Math.floor((bajo - 2) / 5) * 5), 100]} tick={EJE} tickFormatter={v => `${v}%`} axisLine={false} tickLine={false} width={44} />
                  <Tooltip content={<Globo render={x => <><p className="font-bold">{corta(x.fecha)}</p><p>{decimal(x.pct)}% con servicio</p><p>{plural(x.sin, 'pantalla afectada', 'pantallas afectadas')}</p></>} />} />
                  <Area dataKey="pct" type="step" stroke={VERDE} strokeWidth={2} fill={VERDE} fillOpacity={0.15} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Bloque>
        <Bloque ampliar titulo="Entran y se arreglan" detalle={`Fallas por semana, ${movil ? 8 : SEMANAS} semanas`}>
          {!semanas.some(x => x.entran || x.arregladas || x.pendientes) ? <Nada>No hubo fallas en estas semanas.</Nada> : (
            <div role="img" aria-label={semanas.map(x => `Semana del ${corta(x.desde)}: entraron ${x.entran}, se arreglaron ${x.arregladas}, quedaron ${x.pendientes}`).join('. ')}>
              <ResponsiveContainer width="100%" height={190}>
                <ComposedChart data={semanas} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2}>
                  <CartesianGrid stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="desde" tick={EJE} tickFormatter={corta} axisLine={false} tickLine={false} minTickGap={10} />
                  <YAxis allowDecimals={false} tick={EJE} axisLine={false} tickLine={false} width={28} />
                  <Tooltip cursor={{ fill: '#1e293b' }} content={<Globo render={x => <><p className="font-bold">{corta(x.desde)} al {corta(x.hasta)}{x.parcial ? ' · en curso' : ''}</p><p>Entraron: {x.entran}</p><p>Se arreglaron: {x.arregladas}</p><p>Pendientes al cerrar: {x.pendientes}</p></>} />} />
                  <Bar dataKey="entran" fill={ROJO} maxBarSize={16} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="arregladas" fill={VERDE} maxBarSize={16} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                  <Line dataKey="pendientes" stroke={AMBAR} strokeWidth={2.5} dot={{ r: 2.5, fill: AMBAR, strokeWidth: 0 }} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
              <ul aria-hidden="true" className="mt-1 flex flex-wrap gap-x-4 text-[12px] text-slate-300">{[['Entraron', ROJO], ['Se arreglaron', VERDE], ['Pendientes (línea)', AMBAR]].map(([t, c]) => <li key={t} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{t}</li>)}</ul>
            </div>
          )}
        </Bloque>
        <Bloque titulo="Mapa de calor de reportes" detalle={`Cada cuadro es un día, ${SEMANAS_MAPA} semanas`}><Calor calor={d.calor} /></Bloque>
        <Bloque titulo="Últimos movimientos">
          {!d.eventos.length ? <Nada>Aún no hay fallas registradas.</Nada> : (
            <ul className="max-h-[13.5rem] space-y-1.5 overflow-y-auto pr-1">
              {d.eventos.map(e => (
                <li key={e.id} className="flex items-baseline gap-2 text-[13px]">
                  <span className="w-14 shrink-0 text-[12px] tabular-nums text-slate-400" title={formatDate(e.fecha)}>{corta(e.fecha)}</span>
                  {e.cierra ? <Check size={14} aria-hidden className="shrink-0 self-center text-emerald-400" /> : <Activity size={14} aria-hidden className="shrink-0 self-center text-red-400" />}
                  <span className="min-w-0"><span className={e.cierra ? 'text-emerald-300' : 'text-red-300'}>{e.cierra ? 'Arreglada' : 'Reporte'}</span> · <span className="text-slate-100">{e.quien}</span> <span className="text-slate-400">· {e.tipo}</span></span>
                </li>
              ))}
            </ul>
          )}
        </Bloque>
        <Bloque titulo="Lo que más falla" detalle={`${plural(d.recientes, 'reporte', 'reportes')} en ${VENTANA} días`}>{d.tipos.length ? <Barras filas={d.tipos.map(t => ({ nombre: t.nombre, n: t.reportes }))} color={ROJO} /> : <Nada>Sin fallas en {VENTANA} días.</Nada>}</Bloque>
        <Bloque titulo="Cuentas con más fallas" detalle={`${VENTANA} días. Con ${MUCHAS} o más, reclama al proveedor`}>{d.peores.length ? <Barras filas={d.peores.map(c => ({ nombre: `Cuenta ${c.cuentaId}`, n: c.recientes }))} color={AZUL} /> : <Nada>Ninguna cuenta falló en {VENTANA} días.</Nada>}</Bloque>
      </div>

      <details className="rounded-xl border border-slate-700/70 px-4 py-3 text-[13px] text-slate-300">
        <summary className="cursor-pointer font-semibold text-slate-200">Cómo se calcula</summary>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li>Disponibilidad: pantallas con servicio cada día, sobre las que están en uso hoy. Las fallas se anotan con fecha y sin hora, así que el día en que empieza una cuenta completo. Es un estimado.</li>
          <li>Las fallas del internet, el equipo o el uso de un cliente marcan su cuenta, pero no la cuentan como caída ni bajan la disponibilidad.</li>
          <li>Colores de las cuentas: uno por tipo de falla abierta. Si una cuenta tiene varios tipos, queda partida en franjas. El borde blanco y rojo es una cuenta caída.</li>
          <li>Gravedad: crítica si cayó toda la cuenta; alta si hay varios clientes de la misma cuenta o lleva 2 días o más; media lo demás.</li>
          <li>En vigilancia: la cuenta funciona hoy, pero tuvo {MUCHAS} o más fallas en {VENTANA} días.</li>
        </ul>
      </details>
    </div>
  )
}
