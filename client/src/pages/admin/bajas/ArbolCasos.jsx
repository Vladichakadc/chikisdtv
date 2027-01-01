// Árbol de descomposición de bajas (Análisis de Bajas) o de fallas (Fallas y Soporte):
// se abre grupo por grupo hasta llegar a los casos. Cálculo: server/services/arbolCasos.js
import { useEffect, useRef, useState } from 'react'
import { ChevronRight, Loader2 } from 'lucide-react'
import api from '../../../config/api'
import { cn } from '../../../utils/cn'
import { formatDate } from '../../../utils/excelUtils'
import { usePorPartes } from '../../../hooks/usePorPartes'
import { EnlaceCliente } from '../../../components/ui/EnlaceCliente'
import { Panel, SelectorMedida } from '../../../components/ui/Panel'
import { VerMas } from '../../../components/ui/VerMas'
import { PERIODOS, cuantos, lecturaCasos, pct, siguiente } from './arbolCasos'

function Grupo({ nombre, g, de, onAbrir }) {
  const dentro = (<>
    <span className="min-w-0 flex-1">
      <span className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-[14px] font-medium text-slate-800">{nombre}</span>
        <span className="shrink-0 text-[13px] text-slate-600 tabular-nums"><strong className="text-[15px] text-brand-accent">{g.casos}</strong> · {pct(g.pct)}</span>
      </span>
      <span aria-hidden className="mt-1.5 block h-2.5 rounded-full bg-slate-100"><span className="block h-full rounded-full bg-[#c2410c]" style={{ width: `${g.pct}%` }} /></span>
    </span>
    <ChevronRight size={18} className={cn('shrink-0 text-slate-400', !onAbrir && 'invisible')} aria-hidden />
  </>)
  return (
    <li>
      {onAbrir ? <button type="button" onClick={onAbrir} aria-label={`Abrir ${nombre}, ${cuantos(g.casos, de)}`} className="flex w-full items-center gap-2 rounded-lg px-1 py-2.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary">{dentro}</button>
        : <div className="flex items-center gap-2 px-1 py-2.5">{dentro}</div>}
    </li>
  )
}

function Casos({ casos, todos, de }) {
  const { filas, ...mas } = usePorPartes(casos, 10)
  return (
    <div className="mt-5 border-t border-ui-border pt-4">
      <h3 className="text-[15px] font-semibold text-brand-accent">Caso por caso</h3>
      <ul className="mt-1 divide-y divide-slate-100 md:max-h-[22rem] md:overflow-y-auto">
        {filas.map((c, i) => (
          <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2 text-[14px]">
            <span className="font-medium text-slate-800"><EnlaceCliente id={c.id}>{c.nombre}</EnlaceCliente></span>
            <span className="text-[13px] text-slate-500 tabular-nums">{formatDate(c.fecha)}</span>
            <span className="basis-full text-[13px] text-slate-600">{c.nota}</span>
          </li>
        ))}
      </ul>
      <VerMas {...mas} />
      {todos > casos.length && <p className="mt-2 text-[12px] text-slate-500">Se listan las {casos.length} más recientes, de {cuantos(todos, de)}. Abre un grupo para ver menos.</p>}
    </div>
  )
}

export function ArbolCasos({ de, titulo }) {
  const [periodo, setPeriodo] = useState('doce')
  const [camino, setCamino] = useState([])
  const [dim, setDim] = useState(de === 'bajas' ? 'motivo' : 'tipo')
  const [d, setD] = useState(null)
  const [error, setError] = useState(false)
  const [cargando, setCargando] = useState(true)
  const pedido = useRef(0)
  useEffect(() => {
    const n = ++pedido.current
    setCargando(true)
    api.get('/admin/dashboard-bi/arbol-casos', { params: { de, periodo, ...(camino.length && { camino: JSON.stringify(camino) }) } })
      .then(r => { if (n === pedido.current) { setD(r.data); setError(false) } })
      .catch(() => { if (n === pedido.current) setError(true) })
      .finally(() => { if (n === pedido.current) setCargando(false) })
  }, [de, periodo, camino])
  if (!d) return error ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">No se pudo cargar esta vista. Recarga la página para intentarlo de nuevo.</p>
    : <div className="flex justify-center p-16 text-slate-400"><Loader2 className="animate-spin" aria-label="Cargando" /></div>

  const clave = siguiente(d.dimensiones, dim), actual = d.dimensiones.find(x => x.clave === clave), nivel = d.niveles.at(-1), lectura = lecturaCasos(d, clave, de)
  const abrir = (valor) => setCamino(c => [...c, { dim: clave, valor }])
  return (
    <Panel titulo={titulo} detalle="Toca un grupo para abrirlo por otro dato, hasta llegar a cada caso. No usa los filtros de la página."
      accion={<SelectorMedida etiqueta="Período" opciones={PERIODOS} valor={periodo} onChange={(p) => { setPeriodo(p); setCamino([]) }} />}>
      {error && <p role="alert" className="mb-3 text-sm text-red-700">No se pudo actualizar. Lo que ves es lo anterior.</p>}
      <div className={cn('transition-opacity', cargando && 'opacity-60')}>
        <nav aria-label="Recorrido" className="mb-2 flex flex-wrap items-center gap-1 text-[13px]">
          {d.niveles.map((n, i) => (
            <span key={n.dim || 'todo'} className="flex items-center gap-1">
              {i > 0 && <ChevronRight size={14} className="text-slate-400" aria-hidden />}
              {i === d.niveles.length - 1 ? <strong aria-current="true" className="py-1.5 text-brand-accent">{n.valor}</strong>
                : <button type="button" onClick={() => setCamino(c => c.slice(0, i))} className="min-h-[36px] rounded px-1 font-semibold text-brand-dark underline">{n.valor}</button>}
            </span>
          ))}
        </nav>
        <p className="dash-num text-[24px] font-bold leading-tight text-brand-accent">{lectura.titulo}</p>
        {lectura.detalle && <p className="mt-1 max-w-3xl text-[14px] text-slate-600">{lectura.detalle}</p>}
        {!nivel.casos ? <p className="py-8 text-center text-sm text-slate-600">No hay {de} en este período.</p> : actual && (<>
          <div className="mt-4"><SelectorMedida etiqueta="Abrir por" opciones={d.dimensiones.map(x => [x.clave, x.nombre])} valor={clave} onChange={setDim} /></div>
          <ul className="mt-2 divide-y divide-slate-100">
            {actual.grupos.map(g => <Grupo key={g.valor} nombre={g.valor} g={g} de={de} onAbrir={d.dimensiones.length > 1 && !cargando ? () => abrir(g.valor) : undefined} />)}
            {actual.resto && <Grupo nombre={`Los demás (${actual.resto.grupos})`} g={actual.resto} de={de} />}
          </ul>
        </>)}
        {nivel.casos > 0 && <Casos key={`${periodo}-${JSON.stringify(camino)}`} casos={d.casos} todos={nivel.casos} de={de} />}
      </div>
    </Panel>
  )
}
