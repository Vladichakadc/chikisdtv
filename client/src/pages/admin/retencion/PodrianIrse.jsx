// Pestaña «Podrían irse» de Análisis Retención: a quién conviene hablarle hoy y por
// qué. Es la misma lista que da Chiki (server/bot/riesgo.js): señales que se pueden
// revisar una por una, nunca una predicción.
import { useState } from 'react'
import { Info, Loader2 } from 'lucide-react'
import { useApiResource } from '../../../hooks/useApiResource'
import { usePorPartes } from '../../../hooks/usePorPartes'
import { cn } from '../../../utils/cn'
import { sumaDe, total } from '../../../utils/totales'
import { EnlaceCliente } from '../../../components/ui/EnlaceCliente'
import { Lectura } from '../../../components/ui/LecturaAnalisis'
import { Panel, SelectorMedida } from '../../../components/ui/Panel'
import { Plegable } from '../../../components/ui/Plegable'
import { VerMas } from '../../../components/ui/VerMas'
import { lecturaRiesgo, pesos } from './riesgo'

const clientesTxt = (n) => `${n.toLocaleString('es-CO')} ${n === 1 ? 'cliente' : 'clientes'}`
const mayus = (t) => t[0].toUpperCase() + t.slice(1)
const INICIAL = { clientes: null }

export function PodrianIrse() {
  const { data, loading, error } = useApiResource('/admin/dashboard-bi/podrian-irse', { initialData: INICIAL })
  const [nivel, setNivel] = useState('todos')
  const todos = data.clientes || [], lista = nivel === 'todos' ? todos : todos.filter(c => c.nivel === nivel)
  const { filas, ...mas } = usePorPartes(lista)
  if (error) return <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">No se pudo cargar la lista. Recarga la página para intentarlo de nuevo.</p>
  if (!data.clientes && loading) return <div className="flex justify-center p-16 text-slate-400"><Loader2 className="animate-spin" aria-label="Cargando" /></div>
  return (
    <>
      <Lectura {...lecturaRiesgo(todos)} />
      {todos.length > 0 && (
        <Panel titulo="Clientes que podrían irse" totales={[...total(lista.length, clientesTxt), ...total(sumaDe(lista, 'alMes'), pesos, 'Dejan al mes')]}
          detalle="Situación de hoy, sin los filtros de arriba. Primero los que tienen más señales."
          accion={<SelectorMedida etiqueta="Nivel" opciones={[['todos', 'Todos'], ['alto', 'Alto'], ['medio', 'Medio']]} valor={nivel} onChange={setNivel} />}>
          {!lista.length ? <p className="py-8 text-center text-sm text-slate-600">Nadie en este nivel.</p> : (
            <ul className="divide-y divide-slate-100">
              {filas.map((c, i) => (
                <li key={c.id || `${c.nombre}-${i}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3">
                  <span className={cn('w-14 shrink-0 rounded-md px-2 py-0.5 text-center text-[12px] font-semibold', c.nivel === 'alto' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-900')}>{mayus(c.nivel)}</span>
                  <span className="min-w-0 flex-1 text-[15px] font-semibold text-slate-800"><EnlaceCliente id={c.id}>{c.nombre}</EnlaceCliente></span>
                  {c.alMes > 0 && <span className="shrink-0 text-[13px] text-slate-600 tabular-nums">{pesos(c.alMes)} al mes</span>}
                  <p className="basis-full text-[13px] text-slate-600 md:pl-[4.25rem]">{mayus(c.razones.join(', '))}.</p>
                </li>
              ))}
            </ul>
          )}
          <VerMas {...mas} />
        </Panel>
      )}
      <Plegable titulo="Cómo se arma la lista" icon={Info} className="mt-5">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Cada señal suma puntos: venció hace más de 3 días y no ha renovado (3), vence hoy o venció hace poco (1), suele pagar 5 días tarde o más (2), debe hace 30 días o más (2) o hace menos (1), dos fallas en 90 días (2), una sola falla (1), ya se había ido antes (1), lleva menos de 90 días (1).</li>
          <li><strong>Alto:</strong> 4 puntos o más. <strong>Medio:</strong> 2 o 3.</li>
          <li>No cuenta cortesías ni a quien venció hace más de 30 días: ese ya se fue.</li>
          <li>Son señales para decidir a quién llamar primero, no una predicción.</li>
        </ul>
      </Plegable>
    </>
  )
}
