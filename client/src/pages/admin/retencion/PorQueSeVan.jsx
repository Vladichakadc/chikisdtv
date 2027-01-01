// Pestaña «Por qué se van» de Análisis Retención: qué grupos se van más que el
// promedio y en qué renovación se pierden. Cálculo: server/services/factoresBaja.js
import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import api from '../../../config/api'
import { cn } from '../../../utils/cn'
import { Panel } from '../../../components/ui/Panel'
import { Lectura } from '../../../components/ui/LecturaAnalisis'
import { total } from '../../../utils/totales'
import { fmtPct1, lecturaEmbudo, lecturaFactores, nombreTono } from './factores'

const num = (v) => v.toLocaleString('es-CO')
const clientes = (n) => `${num(n)} ${n === 1 ? 'cliente' : 'clientes'}`

// Una fila por grupo: barra desde cero y una raya en el promedio
function Grupo({ g, max, promedio }) {
  const color = !g.clara ? 'bg-slate-400' : g.dif > 0 ? 'bg-red-600' : 'bg-emerald-600'
  return (
    <li className="py-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-[14px] font-medium text-slate-800">{g.nombre}</span>
        <span className="shrink-0 text-[13px] text-slate-600 tabular-nums"><strong className="text-[15px] text-brand-accent">{fmtPct1(g.pct)}</strong> · {num(g.seFueron)} de {num(g.clientes)}</span>
      </div>
      <div className="relative mt-1 h-2.5 rounded-full bg-slate-100">
        <div className={cn('h-full rounded-full', color)} style={{ width: `${(g.pct / max) * 100}%` }} />
        <span aria-hidden className="absolute -top-0.5 h-3.5 w-0.5 bg-brand-accent" style={{ left: `${(promedio / max) * 100}%` }} />
      </div>
      <p className={cn('mt-0.5 text-[12px]', !g.clara ? 'text-slate-500' : g.dif > 0 ? 'font-semibold text-red-700' : 'font-semibold text-emerald-700')}>{nombreTono(g)}</p>
    </li>
  )
}

function Embudo({ e }) {
  const filas = [{ nombre: 'Activaron', valor: e.activaron }, ...e.pasos.map(p => ({ nombre: `Renovaron ${p.renovacion === 1 ? '1 vez' : `${p.renovacion} veces${p.renovacion === e.pasos.length ? ' o más' : ''}`}`, valor: p.renovaron, p }))]
  return (
    <ol className="space-y-3">
      {filas.map(({ nombre, valor, p }) => (
        <li key={nombre}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[14px] font-medium text-slate-800">{nombre}</span>
            <span className="text-[13px] text-slate-600 tabular-nums"><strong className="text-[15px] text-brand-accent">{num(valor)}</strong>{p?.pct != null && ` · ${fmtPct1(p.pct)} de los que ya les tocaba`}</span>
          </div>
          <div className="mt-1 h-6 rounded bg-slate-100"><div className="h-full rounded bg-[#0b7a55]" style={{ width: `${e.activaron ? (valor / e.activaron) * 100 : 0}%` }} /></div>
          {p && <p className="mt-0.5 text-[12px] text-slate-500">{num(p.noVolvieron)} no {p.noVolvieron === 1 ? 'volvió' : 'volvieron'} · a {num(p.pendientes)} aún no les toca</p>}
        </li>
      ))}
    </ol>
  )
}

export function PorQueSeVan({ filtros }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(false)
  const [cargando, setCargando] = useState(true)
  const pedido = useRef(0)
  useEffect(() => {
    const n = ++pedido.current // solo cuenta la última respuesta pedida
    setCargando(true)
    api.get('/admin/dashboard-bi/factores-baja', { params: { filtros: JSON.stringify(filtros) } })
      .then(r => { if (n === pedido.current) { setD(r.data); setError(false) } })
      .catch(() => { if (n === pedido.current) setError(true) })
      .finally(() => { if (n === pedido.current) setCargando(false) })
  }, [filtros])

  if (error) return <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">No se pudo cargar por qué se van. Recarga la página para intentarlo de nuevo.</p>
  if (!d) return <div className="flex justify-center p-16 text-slate-400"><Loader2 className="animate-spin" aria-label="Cargando" /></div>

  const lectura = lecturaFactores(d)
  const max = Math.max(1, ...d.factores.flatMap(f => [f.promedio, ...f.grupos.map(g => g.pct)]))
  return (
    <div className={cn('transition-opacity', cargando && 'opacity-60')}>
      {lectura && <Lectura {...lectura} />}
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel titulo="¿Quiénes se van más?" className="lg:col-span-2" totales={[...total(d.promedio, fmtPct1, 'Promedio'), ...total(d.seFueron, clientes, 'Se fueron'), ...total(d.clientes, clientes, 'Con servicio en 12 meses')]}
          detalle={`De los clientes con servicio en los últimos 12 meses, qué parte se fue en cada grupo. La raya marca el promedio. Solo grupos de ${d.minGrupo} clientes o más.`}>
          {d.factores.length ? (
            <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
              {d.factores.map(f => (
                <section key={f.clave} aria-labelledby={`factor-${f.clave}`}>
                  <h3 id={`factor-${f.clave}`} className="text-[15px] font-semibold text-brand-accent">{f.titulo}</h3>
                  <ul className="divide-y divide-slate-100">{f.grupos.map(g => <Grupo key={g.nombre} g={g} max={max} promedio={f.promedio} />)}</ul>
                  {(f.nota || f.sinDato > 0 || f.pequenos > 0) && (
                    <p className="mt-1 text-[12px] text-slate-500">{[f.nota, f.sinDato > 0 && `${clientes(f.sinDato)} sin este dato.`, f.pequenos > 0 && `${f.pequenos} ${f.pequenos === 1 ? 'grupo muy pequeño no aparece' : 'grupos muy pequeños no aparecen'}.`].filter(Boolean).join(' ')}</p>
                  )}
                </section>
              ))}
            </div>
          ) : <p className="py-10 text-center text-sm text-slate-600">No hay grupos suficientes para comparar con estos filtros.</p>}
          {d.sinComparar.length > 0 && <p className="mt-5 text-[13px] text-slate-600">Sin comparar, porque falta el dato o casi todos son del mismo grupo: {d.sinComparar.join(', ').toLowerCase()}.</p>}
          <p className="mt-2 text-[12px] text-slate-500">En color, las diferencias difíciles de explicar por azar. Al mirar varios grupos a la vez, alguna puede salir por casualidad: úsalo para decidir a quién llamar, no como prueba de la causa.</p>
        </Panel>
        <Panel titulo="¿En qué renovación se pierden?" className="lg:col-span-2" totales={total(d.embudo.activaron, clientes, 'Activaron')}
          detalle="Todos los clientes activados, según cuántas veces seguidas han renovado. Con varias pantallas cuenta la primera.">
          <Embudo e={d.embudo} />
          <p className="mt-4 text-sm text-slate-700">{lecturaEmbudo(d.embudo)}</p>
        </Panel>
      </div>
    </div>
  )
}
