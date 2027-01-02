// «¿Por qué cambió el ingreso?»: se abre la diferencia entre dos períodos grupo
// por grupo. Cálculo: server/services/arbolIngresos.js
import { useEffect, useRef, useState } from 'react'
import { ChevronRight, Loader2 } from 'lucide-react'
import api from '../../../config/api'
import { cn } from '../../../utils/cn'
import { Panel, SelectorMedida } from '../../../components/ui/Panel'
import { LINEAS } from '../../../config/lineas'
import { fmtPesos } from '../pagos/lecturas'
import { PERIODOS, conSigno, lecturaArbol, siguienteDimension } from './arbol'

const pagos = (n) => `${n.toLocaleString('es-CO')} ${n === 1 ? 'pago' : 'pagos'}`
const tono = (v) => (v > 0 ? 'text-emerald-700' : v < 0 ? 'text-red-700' : 'text-slate-600')

// Lo que baja va a la izquierda del centro y lo que sube, a la derecha
function Barra({ cambio, max }) {
  const ancho = `${(Math.abs(cambio) / max) * 50}%`
  return (
    <span aria-hidden className="relative mt-1.5 block h-2.5 rounded bg-slate-100">
      <span className={cn('absolute top-0 h-full rounded', cambio < 0 ? 'right-1/2 bg-red-600' : 'left-1/2 bg-emerald-600')} style={{ width: ancho }} />
      <span className="absolute left-1/2 top-[-2px] h-3.5 w-px bg-slate-500" />
    </span>
  )
}

function Fila({ nombre, g, max, onAbrir }) {
  const dentro = (<>
    <span className="min-w-0 flex-1">
      <span className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-[14px] font-medium text-slate-800">{nombre}</span>
        <strong className={cn('shrink-0 text-[15px] tabular-nums', tono(g.cambio))}>{conSigno(g.cambio)}</strong>
      </span>
      <Barra cambio={g.cambio} max={max} />
      <span className="mt-1 block text-[12px] text-slate-500 tabular-nums">{fmtPesos(g.antes)} → {fmtPesos(g.ahora)} · {pagos(g.pagosAntes)} → {pagos(g.pagosAhora)}</span>
    </span>
    <ChevronRight size={18} className={cn('shrink-0 text-slate-400', !onAbrir && 'invisible')} aria-hidden />
  </>)
  return (
    <li>
      {onAbrir ? <button type="button" onClick={onAbrir} aria-label={`Abrir ${nombre}, ${conSigno(g.cambio)}`} className="flex w-full items-center gap-2 rounded-lg px-1 py-2.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary">{dentro}</button>
        : <div className="flex items-center gap-2 px-1 py-2.5">{dentro}</div>}
    </li>
  )
}

export function ArbolIngresos() {
  const [linea, setLinea] = useState('todas')
  const [periodo, setPeriodo] = useState('doce')
  const [contra, setContra] = useState('anterior')
  const [camino, setCamino] = useState([])
  const [dim, setDim] = useState('plan')
  const [d, setD] = useState(null)
  const [error, setError] = useState(false)
  const [cargando, setCargando] = useState(true)
  const pedido = useRef(0)
  useEffect(() => {
    const n = ++pedido.current
    setCargando(true)
    api.get('/admin/dashboard-bi/arbol-ingresos', { params: { periodo, contra, linea, ...(camino.length && { camino: JSON.stringify(camino) }) } })
      .then(r => { if (n === pedido.current) { setD(r.data); setError(false) } })
      .catch(() => { if (n === pedido.current) setError(true) })
      .finally(() => { if (n === pedido.current) setCargando(false) })
  }, [periodo, contra, linea, camino])

  if (error && !d) return <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">No se pudo cargar esta vista. Recarga la página para intentarlo de nuevo.</p>
  if (!d) return <div className="flex justify-center p-16 text-slate-400"><Loader2 className="animate-spin" aria-label="Cargando" /></div>

  const clave = siguienteDimension(d.dimensiones, dim), actual = d.dimensiones.find(x => x.clave === clave), lectura = lecturaArbol(d)
  const max = Math.max(1, ...(actual ? [...actual.grupos, actual.resto].filter(Boolean).map(g => Math.abs(g.cambio)) : []))
  return (
    <Panel titulo="¿Por qué cambió el ingreso?" detalle="Toca un grupo para abrirlo por otro dato. No usa los filtros de arriba: compara los períodos que elijas aquí."
      accion={<div className="flex max-w-full flex-wrap gap-2">
        {/* El recorrido de una línea puede no existir en la otra: empieza de nuevo */}
        <SelectorMedida etiqueta="Línea de negocio" opciones={LINEAS} valor={linea} onChange={(l) => { setLinea(l); setCamino([]) }} />
        <SelectorMedida etiqueta="Período" opciones={PERIODOS} valor={periodo} onChange={setPeriodo} />
        {/* Con 12 meses, el período anterior ya es el año pasado */}
        {periodo !== 'doce' && <SelectorMedida etiqueta="Contra qué se compara" opciones={[['anterior', 'Contra el anterior'], ['anio', 'Contra el año pasado']]} valor={contra} onChange={setContra} />}
      </div>}>
      {error && <p role="alert" className="mb-3 text-sm text-red-700">No se pudo actualizar. Lo que ves es lo anterior.</p>}
      <div className={cn('transition-opacity', cargando && 'opacity-60')}>
        <nav aria-label="Recorrido" className="mb-2 flex flex-wrap items-center gap-1 text-[13px]">
          {d.niveles.map((n, i) => {
            const ultimo = i === d.niveles.length - 1
            return (
              <span key={n.dim || 'todo'} className="flex items-center gap-1">
                {i > 0 && <ChevronRight size={14} className="text-slate-400" aria-hidden />}
                {ultimo ? <strong aria-current="true" className="py-1.5 text-brand-accent">{n.valor}</strong>
                  : <button type="button" onClick={() => setCamino(c => c.slice(0, i))} className="min-h-[36px] rounded px-1 font-semibold text-brand-dark underline">{n.valor}</button>}
              </span>
            )
          })}
        </nav>
        <p className={cn('dash-num text-[24px] font-bold leading-tight', tono(d.niveles.at(-1).cambio))}>{lectura.titulo}</p>
        {lectura.detalle && <p className="mt-1 max-w-3xl text-[14px] text-slate-600">{lectura.detalle}</p>}
        {actual && (<>
          <div className="mt-4"><SelectorMedida etiqueta="Abrir por" opciones={d.dimensiones.map(x => [x.clave, x.nombre])} valor={clave} onChange={setDim} /></div>
          <ul className="mt-2 divide-y divide-slate-100">
            {actual.grupos.map(g => <Fila key={g.valor} nombre={g.valor} g={g} max={max} onAbrir={d.dimensiones.length > 1 && !cargando ? () => setCamino(c => [...c, { dim: clave, valor: g.valor }]) : undefined} />)}
            {actual.resto && <Fila nombre={`Los demás (${actual.resto.grupos})`} g={actual.resto} max={max} />}
          </ul>
        </>)}
      </div>
    </Panel>
  )
}
