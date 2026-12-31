// Aviso del celular cuando WhatsApp no respondió: trae el mismo mensaje para abrirlo por
// el enlace web. Se quita solo al salir a WhatsApp (el permiso se aceptó tarde).
import { useEffect, useState } from 'react'
import { MessageCircle, X } from 'lucide-react'
import { NO_ABRIO } from '../../utils/telefono'

export default function WhatsAppNoAbrio() {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    const mostrar = (e) => setUrl(e.detail?.url || null)
    const alSalir = () => { if (document.hidden) setUrl(null) }
    window.addEventListener(NO_ABRIO, mostrar)
    document.addEventListener('visibilitychange', alSalir)
    return () => { window.removeEventListener(NO_ABRIO, mostrar); document.removeEventListener('visibilitychange', alSalir) }
  }, [])
  if (!url) return null
  return (
    <div role="alert" className="fixed inset-x-3 top-3 z-[120] mx-auto flex max-w-md items-center gap-2 rounded-xl bg-brand-accent p-3 text-white shadow-xl" style={{ marginTop: 'env(safe-area-inset-top)' }}>
      <p className="min-w-0 flex-1 text-sm">¿No se abrió WhatsApp?</p>
      <a href={url} target="_blank" rel="noreferrer" onClick={() => setTimeout(setUrl, 0, null)} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-sm font-semibold text-white"><MessageCircle size={16} aria-hidden="true" /> Abrir por el enlace</a>
      <button type="button" onClick={() => setUrl(null)} aria-label="Cerrar aviso" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-white/80"><X size={18} /></button>
    </div>
  )
}
