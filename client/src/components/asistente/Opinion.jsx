import { useState } from 'react'
import { ThumbsDown, ThumbsUp } from 'lucide-react'
import api from '../../config/api'
import { cn } from '../../utils/cn'

// ¿Sirvió la respuesta? Una sola vez por mensaje. Con el pulgar abajo se guarda
// la pregunta sin nombres ni números, para corregirla.
export default function Opinion({ intencion, pregunta }) {
  const [dada, setDada] = useState(null) // null · true · false
  const [aviso, setAviso] = useState('')
  const opinar = async (util) => {
    setDada(util)
    try {
      const { data } = await api.post('/admin/asistente/opinion', { intencion, util, pregunta }, { silent: true })
      setAviso(!data.guardada ? 'Las opiniones están apagadas.' : util ? 'Gracias.' : 'Gracias. Guardé la pregunta, sin nombres ni números, para corregirla.')
    } catch { setDada(null); setAviso('No se guardó. Intenta de nuevo.') }
  }
  const boton = (util, Icono, texto) => (
    <button type="button" disabled={dada != null} aria-pressed={dada === util} aria-label={texto} title={texto} onClick={() => opinar(util)}
      className={cn('grid h-9 w-9 place-items-center rounded-lg text-slate-500 enabled:hover:bg-slate-200/60', dada === util ? 'text-brand-dark' : dada != null && 'opacity-40')}>
      <Icono size={15} fill={dada === util ? 'currentColor' : 'none'} />
    </button>
  )
  return <>{boton(true, ThumbsUp, 'Me sirvió')}{boton(false, ThumbsDown, 'No me sirvió')}<span role="status" className="pl-2 text-[13px] text-slate-600">{aviso}</span></>
}
