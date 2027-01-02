import { useEffect, useState } from 'react'
import { X, MessageCircle, Copy, Wallet } from 'lucide-react'
import api from '../../../config/api'
import { useUi } from '../../../context/UiContext'
import { Button } from '../../../components/ui/Button'
import { normalizarTelefono, abrirWhatsApp, avisoWhatsApp } from '../../../utils/telefono'
import { mensajeCobro, deDeuda, contactosDe } from './tareas'

// Mensaje de cobro de una deuda: el admin lo revisa, lo ajusta y lo envía.
export function CobroModal({ tarea, onClose, onRegistrado }) {
  const { showToast } = useUi()
  const [texto, setTexto] = useState(() => mensajeCobro(tarea))
  const [contacto, setContacto] = useState(null) // null = consultando
  const deudas = deDeuda(tarea)
  const ref = deudas.find(m => m.nickname)

  useEffect(() => {
    let vivo = true
    if (!ref) { setContacto({}); return undefined }
    api.get(`/admin/planificador/comprobante/${encodeURIComponent(ref.nickname)}`, {
      params: { idPantalla: ref.idPantalla, ...(ref.customerId ? { customerId: ref.customerId } : {}) },
    })
      .then(r => { if (vivo) setContacto({ telefono: r.data.telefono, pais: r.data.pais }) })
      .catch(() => { if (vivo) setContacto({}) })
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tarea.clave])

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const tel = normalizarTelefono(contacto?.telefono, contacto?.pais)
  const registrar = async (canal) => {
    try {
      await Promise.all(contactosDe(deudas, canal).map(c => api.post('/admin/planificador/recordatorios', c)))
    } catch {
      showToast('El mensaje salió, pero no quedó registrado. Marca la tarea como hecha.', 'warning')
    }
    onRegistrado()
    onClose()
  }
  const enviar = () => {
    // Sin await antes: WhatsApp debe abrirse dentro del clic
    const r = abrirWhatsApp(tel.numero, texto)
    const aviso = avisoWhatsApp(r, { numero: tel.numero })
    showToast(aviso.texto, aviso.tipo)
    if (r.abierta || r.copiado) registrar('whatsapp')
  }
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto)
      showToast('Mensaje copiado.', 'success')
      registrar('copiado')
    } catch (e) {
      showToast(`No se pudo copiar: ${e.message || e}`, 'error')
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-auto"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-labelledby="cobro-titulo" className="ventana bg-white rounded-2xl shadow-2xl p-5 my-auto w-full max-w-[440px]">
        <div className="ventana-cabecera flex items-center justify-between mb-3">
          <h2 id="cobro-titulo" className="text-base font-bold text-slate-800 flex items-center gap-2"><Wallet size={17} className="text-brand-primary" /> Cobrar a {tarea.nombre}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 p-2 -mr-2 rounded-lg" aria-label="Cerrar"><X size={18} /></button>
        </div>
        <label htmlFor="cobro-texto" className="text-sm text-slate-600">Revisa el mensaje. Puedes cambiarlo antes de enviarlo.</label>
        <textarea id="cobro-texto" value={texto} onChange={e => setTexto(e.target.value)} rows={12}
          className="mt-2 w-full rounded-xl border border-slate-300 p-3 text-base sm:text-sm leading-relaxed text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-primary" />
        <p className="text-xs text-slate-500 mt-1.5" role="status">
          {!contacto ? 'Buscando el teléfono…'
            : tel.numero ? `Chat del cliente: +${tel.numero}`
              : 'Este cliente no tiene teléfono guardado: WhatsApp te deja elegir el chat.'}
        </p>
        <div className="grid grid-cols-2 gap-2 mt-4">
          <Button variant="secondary" onClick={copiar} disabled={!texto.trim()}><Copy size={15} /> Copiar</Button>
          <Button onClick={enviar} disabled={!contacto || !texto.trim()}><MessageCircle size={15} /> Enviar por WhatsApp</Button>
        </div>
      </div>
    </div>
  )
}
