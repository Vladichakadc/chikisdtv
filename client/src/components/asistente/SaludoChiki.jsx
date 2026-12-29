import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import api from '../../config/api'
import Chiki from './Chiki'
import { avisoColombia, nombreGuardado, pendientesDe, saludoDe, tocaSaludar, yaSaludo } from './saludo'

const ESPERA = 1500     // para que los pendientes salgan junto con el saludo
const VISIBLE = 14000   // después se va solo, si nadie lo está mirando

// Chiki se asoma al abrir la aplicación, y también al volver a ella en otra
// parte del día. No tapa nada importante y se puede cerrar.
export default function SaludoChiki({ onPreguntar, onAbrir }) {
  const [saludo, setSaludo] = useState(null)
  const [quieto, setQuieto] = useState(false) // con el puntero o el foco encima no se va

  useEffect(() => {
    let vivo = true
    const saludar = async () => {
      if (document.visibilityState !== 'visible' || !tocaSaludar()) return
      yaSaludo()
      const pendientes = await Promise.race([
        api.get('/admin/dashboard/tareas', { silent: true }).then(r => r.data?.totales).catch(() => null),
        new Promise(r => setTimeout(r, ESPERA, null)),
      ])
      const ahora = new Date()
      if (vivo) setSaludo({ texto: saludoDe(nombreGuardado(), ahora), pendientes: pendientesDe(pendientes), hay: pendientes?.clientes > 0, colombia: avisoColombia(ahora) })
    }
    saludar()
    document.addEventListener('visibilitychange', saludar)
    return () => { vivo = false; document.removeEventListener('visibilitychange', saludar) }
  }, [])

  useEffect(() => {
    if (!saludo || quieto) return undefined
    const t = setTimeout(() => setSaludo(null), VISIBLE)
    return () => clearTimeout(t)
  }, [saludo, quieto])

  // Primero agita la mano y luego baila
  const [baila, setBaila] = useState(false)
  useEffect(() => {
    if (!saludo) return undefined
    const t = setTimeout(() => setBaila(true), 3000)
    return () => { clearTimeout(t); setBaila(false) }
  }, [saludo])

  if (!saludo) return null
  const cerrar = () => setSaludo(null)
  return (
    <aside aria-label="Saludo de Chiki" onPointerEnter={() => setQuieto(true)} onPointerLeave={() => setQuieto(false)} onFocus={() => setQuieto(true)} onBlur={() => setQuieto(false)}
      className="chiki-saludo fixed right-3 top-[3.75rem] z-30 flex w-[min(21rem,calc(100vw-1.5rem))] items-end gap-2 rounded-2xl border border-ui-border bg-ui-surface pl-2 pr-3 shadow-xl md:bottom-20 md:right-5 md:top-auto">
      <button type="button" onClick={() => { cerrar(); onAbrir() }} aria-label="Hablar con Chiki" className="flex-shrink-0 self-end rounded-xl touch-manipulation focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary">
        <Chiki viva estado={baila ? 'baila' : 'saluda'} className="block h-[92px] w-[98px]" />
      </button>
      <div role="status" className="min-w-0 flex-1 py-3">
        <p className="pr-7 text-[15px] font-bold leading-snug text-slate-900">{saludo.texto}</p>
        {saludo.pendientes && <p className="mt-0.5 text-[13px] leading-snug text-slate-700">{saludo.pendientes}</p>}
        {saludo.colombia && <p className="mt-0.5 text-[13px] leading-snug text-slate-600">{saludo.colombia}</p>}
        {saludo.hay && <button type="button" onClick={() => { cerrar(); onPreguntar('¿Qué tengo que hacer hoy?') }} className="-mb-2 -ml-2 mt-0.5 min-h-[40px] rounded-lg px-2 text-[13px] font-semibold text-brand-dark hover:underline">Ver quiénes</button>}
      </div>
      <button type="button" onClick={cerrar} aria-label="Cerrar saludo" className="absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><X size={16} /></button>
    </aside>
  )
}
