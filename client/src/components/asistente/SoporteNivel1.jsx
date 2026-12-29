import { Suspense, lazy, useState } from 'react'
import { Copy, Image, MessageCircle } from 'lucide-react'
import { abrirWhatsApp, avisoWhatsApp, normalizarTelefono } from '../../utils/telefono'
import { todayStr } from '../../utils/dateUtils'
import { mensajeComo, mensajeFalla } from '../../pages/admin/fallas/mensajes'
import { CONTROLES, EQUIPOS, dependeDelEquipo, pasosNivel1, preguntaControl } from '../../pages/admin/fallas/nivel1'
import { Button } from '../ui/Button'
import { ModoWhatsApp } from '../ui/ModoWhatsApp'
import { SelectorMedida } from '../ui/Panel'
import { TextoWhatsApp } from '../../pages/admin/cuentasPadre/AvisoCredencialesModal'

const GuiaImagenes = lazy(() => import('../../pages/admin/fallas/GuiaImagenes').then(m => ({ default: m.GuiaImagenes })))
const VISIBLES = 3

// Los mismos pasos, mensaje e imágenes de Fallas y Soporte, dentro del chat
export default function SoporteNivel1({ s }) {
  const [equipo, setEquipo] = useState(s.equipo || 'fire')
  const [control, setControl] = useState('volumen')
  const [todos, setTodos] = useState(false)
  const [imagenes, setImagenes] = useState(false)
  const [estado, setEstado] = useState(null)
  const pasos = pasosNivel1(s.tipo, equipo, control), c = s.cliente || {}
  const visibles = todos ? pasos : pasos.slice(0, VISIBLES)
  const tel = normalizarTelefono(c.telefono, c.pais)
  const mensaje = () => (s.como ? mensajeComo({ tipo: s.tipo, nombre: c.nombre, nicknames: c.nicknames, equipo }) : mensajeFalla({ etapa: 'aviso', tipo: s.tipo, fecha: todayStr(), nombre: c.nombre, nicknames: c.nicknames || [], reporto: true, equipo, control }))

  const enviar = () => setEstado(avisoWhatsApp(abrirWhatsApp(tel.numero, mensaje(), { siempre: true }), { numero: tel.numero }).texto)
  const copiar = async () => {
    try { await navigator.clipboard.writeText(mensaje()); setEstado('Mensaje copiado con todos los pasos.') } catch { setEstado('No se pudo copiar. Usa Abrir WhatsApp.') }
  }

  return (
    <section aria-label="Pasos para el cliente" className="w-full rounded-xl border border-ui-border bg-ui-surface p-3">
      <h3 className="text-sm font-semibold text-slate-800">Pasos para el cliente</h3>
      {s.deCuenta && <p className="mt-1 text-[13px] text-amber-800">Envíaselos solo si confirmas que la cuenta está bien.</p>}
      {dependeDelEquipo(s.tipo) && <div className="mt-2 space-y-1"><p className="text-[13px] text-slate-600">¿Qué equipo tiene?</p><SelectorMedida opciones={EQUIPOS} valor={equipo} onChange={setEquipo} /></div>}
      {preguntaControl(s.tipo) && <div className="mt-2 space-y-1"><p className="text-[13px] text-slate-600">¿Cómo es su control?</p><SelectorMedida opciones={CONTROLES} valor={control} onChange={setControl} /></div>}
      <ol className="mt-3 space-y-2.5">
        {visibles.map((p, i) => (
          <li key={i}>
            {p.inicia && <p className="mb-1.5 text-[13px] font-semibold text-slate-800">Parte {p.seccion.numero}: {p.seccion.titulo}</p>}
            <div className="flex gap-2.5"><span className="w-5 flex-shrink-0 text-right font-semibold tabular-nums text-brand-dark">{i + 1}.</span><p className="min-w-0 break-words leading-relaxed"><TextoWhatsApp texto={p.texto} /></p></div>
          </li>
        ))}
      </ol>
      {pasos.length > VISIBLES && <button type="button" onClick={() => setTodos(v => !v)} aria-expanded={todos} className="mt-1 min-h-[40px] text-[13px] font-medium text-brand-dark underline-offset-2 hover:underline">{todos ? 'Ver menos' : `Ver los ${pasos.length} pasos`}</button>}
      <p className="mt-2 text-[13px] text-slate-600">{tel.numero ? `Para ${c.nombre || 'el cliente'}: +${tel.numero}` : 'Al enviar, elige el chat del cliente en WhatsApp.'}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" onClick={enviar}><MessageCircle size={15} /> Abrir WhatsApp</Button>
        <Button size="sm" variant="secondary" onClick={copiar}><Copy size={15} /> Copiar</Button>
        <Button size="sm" variant="secondary" onClick={() => setImagenes(v => !v)} aria-expanded={imagenes}><Image size={15} /> Imágenes</Button>
      </div>
      <ModoWhatsApp sinCopiar className="mt-2" />
      {estado && <p role="status" className="mt-2 text-[13px] text-slate-700">{estado}</p>}
      {imagenes && <Suspense fallback={<p role="status" className="mt-2 text-[13px] text-slate-500">Preparando…</p>}><GuiaImagenes tipo={s.tipo} equipo={equipo} control={control} /></Suspense>}
    </section>
  )
}
