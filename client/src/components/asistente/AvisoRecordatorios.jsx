import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BellRing, X } from 'lucide-react'
import api from '../../config/api'
import { Button } from '../ui/Button'
import { CAMBIO, avisarCambio, cuandoDice, enUnaHora, paraManana, tocan } from './recordatorios'

const REVISAR_MS = 20 * 1000, TRAER_MS = 5 * 60 * 1000
const ENLACE = 'font-medium text-brand-dark underline-offset-2 hover:underline'
const MAX_A_LA_VEZ = 3

function useCambiar() {
  const [ocupado, setOcupado] = useState(null)
  const [error, setError] = useState(null)
  const cambiar = async (id, datos) => {
    setOcupado(id); setError(null)
    // 404: ya se cerró en otra pestaña o en el celular; es lo mismo que hecho
    try { await api.post(`/admin/asistente/recordatorios/${id}`, datos, { silent: true }); avisarCambio(); return true } catch (e) {
      if (e.response?.status === 404) { avisarCambio(); return true }
      setError('No se pudo guardar. Vuelve a intentar.'); return false
    } finally { setOcupado(null) }
  }
  return { ocupado, error, cambiar }
}

// La lista dentro del chat: "¿qué recordatorios tengo?"
export function ListaRecordatorios({ lista, onNavegar }) {
  const [cerrados, setCerrados] = useState([])
  const { ocupado, error, cambiar } = useCambiar()
  const quedan = lista.filter(r => !cerrados.includes(r.id))
  const cerrar = async (id, hacer) => { if (await cambiar(id, { hacer })) setCerrados(l => [...l, id]) }
  if (!quedan.length) return <p className="text-slate-600">No queda ninguno pendiente.</p>
  return (
    <div className="w-full">
      <ul className="divide-y divide-ui-border rounded-xl border border-ui-border bg-ui-surface">
        {quedan.map(r => (
          <li key={r.id} className="px-3 py-2.5">
            <p className="break-words font-medium text-slate-800">{r.a ? <Link to={r.a} onClick={onNavegar} className={ENLACE}>{r.texto}</Link> : r.texto}</p>
            <p className="text-[13px] text-slate-600">{cuandoDice(r)}</p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="secondary" disabled={ocupado === r.id} onClick={() => cerrar(r.id, 'hecho')} aria-label={`Hecho: ${r.texto}`}>Hecho</Button>
              <Button size="sm" variant="ghost" disabled={ocupado === r.id} onClick={() => cerrar(r.id, 'borrar')} aria-label={`Borrar: ${r.texto}`}>Borrar</Button>
            </div>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-[13px] text-red-700">{error}</p>}
    </div>
  )
}

// El aviso en cualquier página cuando llega la hora. Solo se ve, nunca se dice en
// voz alta: puede nombrar a un cliente.
export default function AvisoRecordatorios() {
  const [lista, setLista] = useState([])
  const [ahora, setAhora] = useState(() => new Date())
  const [ocultos, setOcultos] = useState([]) // hasta recargar la página
  const { ocupado, error, cambiar } = useCambiar()

  const traer = useCallback(() => { api.get('/admin/asistente/recordatorios', { silent: true }).then(r => { setLista(r.data.recordatorios || []); setAhora(new Date()) }).catch(() => {}) }, [])
  useEffect(() => {
    traer()
    const alVolver = () => { if (document.visibilityState === 'visible') traer() }
    const reloj = setInterval(() => setAhora(new Date()), REVISAR_MS), datos = setInterval(alVolver, TRAER_MS)
    window.addEventListener(CAMBIO, traer)
    document.addEventListener('visibilitychange', alVolver)
    return () => { clearInterval(reloj); clearInterval(datos); window.removeEventListener(CAMBIO, traer); document.removeEventListener('visibilitychange', alVolver) }
  }, [traer])

  const l = tocan(lista, ahora).filter(r => !ocultos.includes(`${r.id}|${r.fecha}|${r.hora}`))
  if (!l.length) return null
  return (
    <section aria-label="Recordatorios" aria-live="polite" className="fixed left-3 right-3 top-[4.25rem] z-[55] space-y-2 md:left-auto md:right-5 md:top-5 md:w-[340px]">
      {l.slice(0, MAX_A_LA_VEZ).map(r => (
        <div key={r.id} className="rounded-xl border border-ui-border border-l-4 border-l-brand-primary bg-white p-3 shadow-xl">
          <div className="flex items-start gap-2.5">
            <BellRing size={18} aria-hidden="true" className="mt-0.5 flex-shrink-0 text-brand-primary" />
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-semibold text-slate-800">{r.a ? <Link to={r.a} className={ENLACE}>{r.texto}</Link> : r.texto}</p>
              <p className="text-[13px] text-slate-600">{cuandoDice(r, ahora)}</p>
            </div>
            <button type="button" onClick={() => setOcultos(o => [...o, `${r.id}|${r.fecha}|${r.hora}`])} aria-label="Ocultar por ahora" className="-mr-1 -mt-1 grid h-9 w-9 flex-shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><X size={16} /></button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" disabled={ocupado === r.id} onClick={() => cambiar(r.id, { hacer: 'hecho' })}>Hecho</Button>
            <Button size="sm" variant="secondary" disabled={ocupado === r.id} onClick={() => cambiar(r.id, enUnaHora())}>En 1 hora</Button>
            <Button size="sm" variant="secondary" disabled={ocupado === r.id} onClick={() => cambiar(r.id, paraManana(r))}>Mañana</Button>
          </div>
        </div>
      ))}
      {l.length > MAX_A_LA_VEZ && <p className="rounded-lg bg-white px-3 py-2 text-[13px] text-slate-600 shadow-xl">Y {l.length - MAX_A_LA_VEZ} más. Pregúntale a Chiki por tus recordatorios.</p>}
      {error && <p role="alert" className="rounded-lg bg-white px-3 py-2 text-[13px] text-red-700 shadow-xl">{error}</p>}
    </section>
  )
}
