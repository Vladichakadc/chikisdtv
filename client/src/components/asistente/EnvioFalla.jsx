import { Suspense, lazy, useMemo, useState } from 'react'
import { Copy, Image, MessageCircle, SkipForward } from 'lucide-react'
import api from '../../config/api'
import { abrirWhatsApp, avisoWhatsApp, normalizarTelefono } from '../../utils/telefono'
import { CONTROLES, EQUIPOS, dependeDelEquipo, preguntaControl } from '../../pages/admin/fallas/nivel1'
import { Button } from '../ui/Button'
import { ModoWhatsApp } from '../ui/ModoWhatsApp'
import { SelectorMedida } from '../ui/Panel'
import { armarEnvio, colaDe, etapaDe, opcionesEnvio } from './envioFalla'

const GuiaImagenes = lazy(() => import('../../pages/admin/fallas/GuiaImagenes').then(m => ({ default: m.GuiaImagenes })))

// El mensaje de una falla registrada: recibida, con los pasos o ya arreglada.
// Queda anotado como en Fallas y Soporte; el envío lo hace la persona.
export default function EnvioFalla({ e }) {
  const [cual, setCual] = useState(e.mensaje)
  const [equipo, setEquipo] = useState('fire')
  const [control, setControl] = useState('volumen')
  const [i, setI] = useState(0)
  const [cambiado, setCambiado] = useState(null) // lo que la persona corrigió
  const [imagenes, setImagenes] = useState(false)
  const [estado, setEstado] = useState(null)
  const [enviados, setEnviados] = useState([]) // `clave|etapa`
  // La cola no cambia al enviar: quien ya recibió no salta de puesto
  const cola = useMemo(() => colaDe(e, cual), [e, cual])
  const c = cola[i], varios = e.clientes.length > 1
  const tel = c && normalizarTelefono(c.telefono, c.pais)
  const texto = cambiado ?? (c ? armarEnvio(e, c, cual, { equipo, control }) : '')
  const cambiar = (f) => { f(); setCambiado(null); setEstado(null) }

  const registrar = async (canal, aviso) => {
    const etapa = etapaDe(cual), marca = `${c.clave}|${etapa}`
    setEstado(aviso)
    if (enviados.includes(marca)) return
    setEnviados(l => [...l, marca])
    try {
      await api.post('/admin/fallas-cuenta/avisos', { ids: c.fallas, clave: c.clave, etapa, canal })
      setEstado(`${aviso} Quedó anotado en su ficha.`)
    } catch { setEstado(`${aviso} No quedó anotado que le escribiste.`) }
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
    <section aria-label="Mensaje de la falla" className="w-full space-y-2.5 rounded-xl border border-ui-border bg-ui-surface p-3">
      <SelectorMedida opciones={opcionesEnvio(e)} valor={cual} onChange={v => cambiar(() => { setCual(v); setI(0); setImagenes(false) })} />
      {!c ? (
        <p role="status" className="text-[13px] text-slate-700">{cola.length ? 'Listo, no quedan clientes en la lista.' : 'Ya les escribiste a todos con este mensaje.'}</p>
      ) : (
        <>
          {cual === 'arreglada' && e.abierta && <p className="text-[13px] text-amber-800">La falla sigue abierta. Después de avisar, ciérrala en Fallas y Soporte.</p>}
          {varios && <p className="text-[13px] font-semibold text-slate-800">Cliente {i + 1} de {cola.length}: {c.nombre}</p>}
          {cual === 'pasos' && dependeDelEquipo(e.tipo) && <div className="space-y-1"><p className="text-[13px] text-slate-600">¿Qué equipo tiene?</p><SelectorMedida opciones={EQUIPOS} valor={equipo} onChange={v => cambiar(() => setEquipo(v))} /></div>}
          {cual === 'pasos' && preguntaControl(e.tipo) && <div className="space-y-1"><p className="text-[13px] text-slate-600">¿Cómo es su control?</p><SelectorMedida opciones={CONTROLES} valor={control} onChange={v => cambiar(() => setControl(v))} /></div>}
          <textarea value={texto} onChange={x => setCambiado(x.target.value)} rows={8} aria-label={`Mensaje para ${c.nombre}`}
            className="w-full rounded-lg border border-ui-border bg-ui-background p-2.5 text-base leading-relaxed text-slate-800 outline-none focus:border-brand-primary md:text-sm" />
          <p className="text-[13px] text-slate-600">
            {tel.numero ? `Chat: +${tel.numero}` : 'No tiene teléfono guardado: elige el chat en WhatsApp.'}
            {tel.numero && !tel.conIndicativo && ' Falta el indicativo del país.'}
            {({ arreglada: c.arreglada, confirmar: c.preguntado }[cual] ?? c.avisado) && ' Ya le habías escrito de esta falla.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={!texto.trim()} onClick={enviar}><MessageCircle size={15} /> Abrir WhatsApp</Button>
            <Button size="sm" variant="secondary" disabled={!texto.trim()} onClick={copiar}><Copy size={15} /> Copiar</Button>
            {cual === 'pasos' && <Button size="sm" variant="secondary" onClick={() => setImagenes(v => !v)} aria-expanded={imagenes}><Image size={15} /> Imágenes</Button>}
            {varios && <Button size="sm" variant="secondary" onClick={() => cambiar(() => setI(n => n + 1))}><SkipForward size={15} /> Siguiente</Button>}
          </div>
        </>
      )}
      {c && <ModoWhatsApp sinCopiar />}
      {estado && <p role="status" className="text-[13px] text-slate-700">{estado}</p>}
      {imagenes && cual === 'pasos' && <Suspense fallback={<p role="status" className="text-[13px] text-slate-500">Preparando…</p>}><GuiaImagenes tipo={e.tipo} equipo={equipo} control={control} /></Suspense>}
    </section>
  )
}
