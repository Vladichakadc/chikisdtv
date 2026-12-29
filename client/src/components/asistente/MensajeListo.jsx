import { useState } from 'react'
import { Copy, MessageCircle } from 'lucide-react'
import api from '../../config/api'
import { abrirWhatsApp, avisoWhatsApp, normalizarTelefono } from '../../utils/telefono'
import { Button } from '../ui/Button'
import { ModoWhatsApp } from '../ui/ModoWhatsApp'
import { armarMensaje } from './mensajeListo'

// Un mensaje para el cliente: se revisa, se cambia y lo envía la persona. Al
// copiarlo o abrir WhatsApp queda el contacto, igual que en Tareas de hoy.
export default function MensajeListo({ m }) {
  const [{ texto: inicial, contactos }] = useState(() => armarMensaje(m))
  const [texto, setTexto] = useState(inicial)
  const [estado, setEstado] = useState(null)
  const [registrado, setRegistrado] = useState(false)
  const tel = normalizarTelefono(m.telefono, m.pais)

  const registrar = async (canal, aviso) => {
    setEstado(aviso)
    if (registrado) return
    setRegistrado(true) // copiar y luego enviar es un solo contacto
    try {
      await Promise.all(contactos(canal).map(c => api.post('/admin/planificador/recordatorios', c)))
      setEstado(`${aviso} Quedó como contactado.`)
    } catch { setEstado(`${aviso} No quedó registrado el contacto: márcalo en Tareas de hoy.`) }
  }
  const enviar = () => {
    // Sin await antes: WhatsApp debe abrirse dentro del toque
    const r = abrirWhatsApp(tel.numero, texto, { siempre: true }), aviso = avisoWhatsApp(r, { numero: tel.numero }).texto
    if (r.abierta || r.copiado) registrar('whatsapp', aviso)
    else setEstado(aviso)
  }
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto) } catch { setEstado('No se pudo copiar. Mantén presionado el texto para copiarlo.'); return }
    registrar('copiado', 'Mensaje copiado.')
  }

  return (
    <div className="w-full rounded-xl border border-ui-border bg-ui-surface p-3">
      <textarea value={texto} onChange={e => setTexto(e.target.value)} rows={9} aria-label={`Mensaje para ${m.cliente}`}
        className="w-full rounded-lg border border-ui-border bg-ui-background p-2.5 text-base leading-relaxed text-slate-800 outline-none focus:border-brand-primary md:text-sm" />
      <p className="mt-1.5 text-[13px] text-slate-600">{tel.numero ? `Chat: +${tel.numero}` : 'No tiene teléfono guardado: elige el chat en WhatsApp.'}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        <Button size="sm" disabled={!texto.trim()} onClick={enviar}><MessageCircle size={15} /> Abrir WhatsApp</Button>
        <Button size="sm" variant="secondary" disabled={!texto.trim()} onClick={copiar}><Copy size={15} /> Copiar</Button>
      </div>
      <ModoWhatsApp sinCopiar className="mt-2" />
      {estado && <p role="status" className="mt-2 text-[13px] text-slate-700">{estado}</p>}
    </div>
  )
}
