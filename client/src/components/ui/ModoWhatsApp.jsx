// Selector de cómo abrir WhatsApp en el computador (se recuerda en este
// navegador). En el celular no se muestra: siempre abre la app.
import { useState } from 'react'
import { MessageCircle } from 'lucide-react'
import { MODOS_WHATSAPP, modoWhatsApp, guardarModoWhatsApp, esDispositivoMovil } from '../../utils/telefono'

// `sinCopiar`: junto a un botón que siempre abre WhatsApp
export function ModoWhatsApp({ className = '', sinCopiar = false }) {
  const [modo, setModo] = useState(modoWhatsApp)
  if (esDispositivoMovil()) return null
  return (
    <label className={`flex items-center gap-1.5 text-[11px] text-slate-500 ${className}`}>
      <MessageCircle size={12} className="text-[#25d366] shrink-0" />
      <span className="shrink-0">WhatsApp:</span>
      <select aria-label="Cómo abrir WhatsApp" value={sinCopiar && modo === 'abierta' ? 'web' : modo} onChange={e => { setModo(e.target.value); guardarModoWhatsApp(e.target.value) }}
        className="min-w-0 bg-transparent border-0 border-b border-dashed border-slate-300 py-0 pl-0 pr-5 text-[11px] font-semibold text-slate-700 focus:ring-0 focus:border-emerald-500 cursor-pointer">
        {Object.entries(MODOS_WHATSAPP).filter(([k]) => !sinCopiar || k !== 'abierta').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
    </label>
  )
}
