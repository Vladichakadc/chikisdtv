// Pestaña «Calendario» de Análisis de Pagos: qué días se juntan los vencimientos, los
// pagos y las fallas. Cálculo: server/services/calendario.js
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import api from '../../../config/api'
import { cn } from '../../../utils/cn'
import { sumaDe, total } from '../../../utils/totales'
import { EnlaceCliente } from '../../../components/ui/EnlaceCliente'
import { Panel, SelectorMedida } from '../../../components/ui/Panel'
import { fmtPesos, nombreMes } from './lecturas'
import { LINEAS } from '../../../config/lineas'
import { MEDIDAS, colorDia, diaLargo, lecturaCalendario, moverMes, semanas, soloLinea } from './calendario'

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
const nota = { vencen: (x) => [x.plan, x.renovo == null ? 'por renovar' : x.renovo ? 'renovó' : 'no ha renovado'].join(' · '), pagos: (x) => [fmtPesos(x.monto), x.linea === 'equipos' && (x.equipo || 'Equipo')].filter(Boolean).join(' · '), fallas: (x) => x.tipo }

function Flecha({ texto, onClick, children }) {
  return <button type="button" aria-label={texto} onClick={onClick} className="flex h-11 w-11 items-center justify-center rounded-lg border border-ui-border text-slate-600 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary">{children}</button>
}

export function CalendarioMes() {
  const [mes, setMes] = useState(() => new Date().toLocaleDateString('en-CA').slice(0, 7))
  const [medida, setMedida] = useState('vencen')
  const [linea, setLinea] = useState('todas')
  const [elegido, setElegido] = useState(null)
  const [datos, setD] = useState(null)
  const [error, setError] = useState(false)
  const pedido = useRef(0)
  useEffect(() => {
    const n = ++pedido.current // solo cuenta la última respuesta pedida
    api.get('/admin/dashboard-bi/calendario', { params: { mes } })
      .then(r => { if (n === pedido.current) { setD(r.data); setError(false) } })
      .catch(() => { if (n === pedido.current) setError(true) })
  }, [mes])
  if (!datos) return error ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">No se pudo cargar el calendario. Recarga la página para intentarlo de nuevo.</p>
    : <div className="flex justify-center p-16 text-slate-400"><Loader2 className="animate-spin" aria-label="Cargando" /></div>

  const d = soloLinea(datos, linea)
  const m = MEDIDAS[medida], max = Math.max(1, ...d.dias.map(m.de)), suma = d.dias.reduce((s, x) => s + m.de(x), 0)
  const dia = d.dias.find(x => x.fecha === elegido) || d.dias.find(x => x.fecha === d.hoy) || d.dias.find(x => m.de(x) === max)
  const lista = dia?.[medida] || [], renovados = sumaDe(d.dias.map(x => ({ n: x.vencen.filter(y => y.renovo).length })), 'n')
  const mover = (n) => { setElegido(null); setMes(moverMes(mes, n)) }
  return (
    <Panel titulo="Calendario del mes" detalle="Más oscuro es más. Toca un día para ver quiénes son. No usa los filtros de arriba."
      totales={[...total(suma, m.total, 'En el mes'), ...(medida === 'vencen' ? total(renovados, (v) => v.toLocaleString('es-CO'), 'Ya renovados') : [])]}
      accion={<div className="flex max-w-full flex-wrap gap-2">
        <SelectorMedida opciones={Object.entries(MEDIDAS).map(([k, x]) => [k, x.nombre])} valor={medida} onChange={setMedida} />
        {medida === 'pagos' && <SelectorMedida etiqueta="Línea de negocio" opciones={LINEAS} valor={linea} onChange={setLinea} />}
      </div>}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <Flecha texto="Mes anterior" onClick={() => mover(-1)}><ChevronLeft size={20} /></Flecha>
        <p aria-live="polite" className="text-[17px] font-semibold text-brand-accent first-letter:uppercase">{nombreMes(mes)}</p>
        <Flecha texto="Mes siguiente" onClick={() => mover(1)}><ChevronRight size={20} /></Flecha>
      </div>
      {error && <p role="alert" className="mb-3 text-sm text-red-700">No se pudo cargar {nombreMes(mes)}. Lo que ves es {nombreMes(d.mes)}.</p>}
      <div className={cn('grid gap-5 transition-opacity lg:grid-cols-[minmax(0,1fr)_19rem]', d.mes !== mes && !error && 'opacity-60')}>
        <div>
          <p className="mb-3 text-[14px] text-slate-700">{lecturaCalendario(d, medida)}</p>
          <div className="grid grid-cols-7 gap-1 text-center text-[12px] text-slate-500 sm:gap-1.5">
            {DIAS.map(x => <span key={x}><span aria-hidden>{x.slice(0, 3)}</span><span className="sr-only">{x}</span></span>)}
            {semanas(d.dias).flat().map((x, i) => {
              if (!x) return <span key={`v${i}`} />
              const v = m.de(x), activo = x.fecha === dia?.fecha
              return (
                <button key={x.fecha} type="button" aria-pressed={activo} onClick={() => setElegido(x.fecha)} style={colorDia(v, max, m.rgb)}
                  aria-label={`${diaLargo(x.fecha)}${x.fecha === d.hoy ? ', hoy' : ''}: ${v ? m.largo(v) : m.vacio.toLowerCase()}`}
                  className={cn('flex h-[52px] flex-col items-center justify-center rounded-lg leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary sm:h-16', activo && 'ring-2 ring-brand-accent ring-offset-1')}>
                  <span className={cn('text-[12px]', x.fecha === d.hoy && 'font-bold underline underline-offset-2')}>{Number(x.fecha.slice(8))}</span>
                  <span className="text-[13px] font-bold tabular-nums sm:text-[15px]">{v ? m.corto(v) : ''}</span>
                </button>
              )
            })}
          </div>
        </div>
        {dia && (
          <section aria-live="polite" className="rounded-xl bg-slate-50 p-4">
            <h3 className="text-[15px] font-semibold text-brand-accent first-letter:uppercase">{diaLargo(dia.fecha)}{dia.fecha === d.hoy && ', hoy'}</h3>
            <p className="text-[13px] text-slate-600">{lista.length ? m.largo(m.de(dia)) : `${m.vacio}.`}{medida === 'pagos' && lista.length > 0 && ` en ${lista.length} ${lista.length === 1 ? 'pago' : 'pagos'}`}</p>
            <ul className="mt-2 divide-y divide-slate-200 lg:max-h-[21rem] lg:overflow-y-auto">
              {lista.map((x, i) => (
                <li key={i} className="py-2 text-[14px]">
                  <span className="font-medium text-slate-800"><EnlaceCliente id={x.id}>{x.nombre}</EnlaceCliente></span>
                  <span className={cn('block text-[13px]', x.renovo === false ? 'text-red-700' : 'text-slate-600')}>{nota[medida](x)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <p className="mt-4 text-[12px] text-slate-500">Los vencimientos que vienen salen del Planificador. Los que ya pasaron se calculan con los pagos: cada uno cubre los meses de su plan.</p>
    </Panel>
  )
}
