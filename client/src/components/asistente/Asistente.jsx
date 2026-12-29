import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Mic, Send, Square, Volume2, VolumeX, X } from 'lucide-react'
import api from '../../config/api'
import { cn } from '../../utils/cn'
import { Button } from '../ui/Button'
import { INICIO, MAX_TEXTO, mensajeError, preguntaDe, presentacion, reducir, seOpina, sinLeer } from './conversacion'
import AvisoVoz from './AvisoVoz'
import { alTrabajar } from './animo'
import AccesosCuenta from './AccesosCuenta'
import Chiki from './Chiki'
import { LEYENDA, chikiVisible, estadoChiki, guardarChiki } from './estadoChiki'
import Grafico, { Avance, Barra, Indicador } from './Grafico'
import EnvioFalla from './EnvioFalla'
import MensajeListo from './MensajeListo'
import Opinion from './Opinion'
import ParaHoy from './ParaHoy'
import { cosaPara, guardarMueve, guardarPasea, pasea, quieto } from './paseo'
import { nombreGuardado, saludoDe } from './saludo'
import SoporteNivel1 from './SoporteNivel1'
import { AVISO_PRIVACIDAD, AVISO_TECLADO, avisoAceptado, escuchar, faltaAvisar, mensajeMicrofono, puedeEscuchar, revisarLocal } from './microfono'
import { cargarModelo, descargado, escucharLocal, puedeLocal, soltarModelo } from './microfonoLocal'
import { aceptarInternet, alCambiarVoces, callar, decir, estadoVoz, frasesDe, guardarPreferencia, leerPreferencia, prepararVoz } from './voz'

const ENLACE = 'font-medium text-brand-dark underline-offset-2 hover:underline'

function Mensaje({ m, ocupado, onPreguntar, onResolver, onNavegar, onEscuchar, sonando, pregunta }) {
  if (m.de === 'yo') {
    return <p data-pregunta className="ml-10 scroll-mt-4 self-end whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-brand-accent px-3.5 py-2 text-sm text-white">{m.texto}</p>
  }
  return (
    <div className="flex flex-col items-start gap-2 text-sm text-slate-700">
      {m.indicador && <Indicador x={m.indicador} />}
      {m.texto && <p className={cn('break-words leading-relaxed', m.error && 'text-red-700')}>{m.texto}</p>}

      {m.pasos?.length > 0 && (
        <ol className="w-full list-decimal space-y-1.5 pl-5 leading-relaxed marker:font-semibold marker:text-slate-500">{m.pasos.map(p => <li key={p}>{p}</li>)}</ol>
      )}
      {m.avance && <Avance x={m.avance} />}
      {m.grafico && <Grafico g={m.grafico} />}
      {m.nota && <p className="leading-relaxed text-slate-600">{m.nota}</p>}
      {m.accesos?.map(a => <AccesosCuenta key={`${a.cuentaId}|${a.customerId}`} a={a} />)}
      {m.mensajes?.map((x, i) => <MensajeListo key={i} m={x} />)}

      {m.filas?.length > 0 && (
        <div className="w-full divide-y divide-ui-border rounded-xl border border-ui-border bg-ui-surface">
          <dl className="divide-y divide-ui-border">{m.filas.map((f, i) => (
            <div key={i} className="px-3 py-2">
              <div className="flex items-baseline justify-between gap-3">
              <dt className="min-w-0 break-words font-medium text-slate-800">
                {f.a ? <Link to={f.a} onClick={onNavegar} className={ENLACE}>{f.titulo}</Link> : f.titulo}
              </dt>
              <dd className="max-w-[55%] text-right text-[13px] tabular-nums text-slate-600">{f.detalle}</dd>
              </div>
              {f.barra != null && <Barra parte={f.barra} />}
            </div>
          ))}</dl>
          {m.masFilas > 0 && (
            <button type="button" disabled={ocupado} onClick={() => onPreguntar('Ver más', m.contexto)} className={cn('min-h-[40px] w-full px-3 py-2 text-left text-[13px] disabled:opacity-50', ENLACE)}>
              Ver {m.masFilas} más
            </button>
          )}
        </div>
      )}

      {m.envioFalla && <EnvioFalla e={m.envioFalla} />}
      {m.soporte && <SoporteNivel1 s={m.soporte} />}

      {m.accion && (
        <div className="w-full rounded-xl border border-brand-primary/50 bg-orange-50 p-3">
          <p className="font-semibold text-slate-800">{m.accion.titulo}</p>
          <p className="mt-0.5 break-words text-slate-700">{m.accion.detalle}</p>
          {!m.resuelta && (
            <div className="mt-3 flex gap-2">
              <Button size="sm" disabled={ocupado} onClick={() => onResolver(m.accion.id, true)}>Confirmar</Button>
              <Button size="sm" variant="secondary" disabled={ocupado} onClick={() => onResolver(m.accion.id, false)}>Cancelar</Button>
            </div>
          )}
        </div>
      )}

      {m.enlaces?.map(e => (
        <Link key={e.a} to={e.a} onClick={onNavegar} className={cn('inline-flex items-center gap-1', ENLACE)}>{e.texto} <ArrowRight size={14} /></Link>
      ))}

      {onEscuchar && (
        <div className="-ml-2 flex flex-wrap items-center gap-0.5">
        <button type="button" onClick={onEscuchar} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 text-[13px] text-slate-600 hover:bg-slate-200/60">
          {sonando ? <><Square size={14} /> Detener</> : <><Volume2 size={15} /> Escuchar</>}
        </button>
        {seOpina(m) && <Opinion intencion={m.intencion} pregunta={pregunta} />}
        </div>
      )}

      {m.sugerencias?.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {m.sugerencias.map(s => (
            <button key={s} type="button" disabled={ocupado} onClick={() => onPreguntar(s, m.contexto)}
              className="min-h-[36px] rounded-full border border-ui-border bg-ui-surface px-3 py-1.5 text-left text-[13px] text-slate-700 transition-colors hover:border-brand-primary disabled:opacity-50">
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

const EN_CELULAR = '(max-width: 767px)'
const SALUDO_MS = 5000, SUENO_MS = 90000

// `pedido`: { texto } con lo que se preguntó desde el saludo
export default function Asistente({ abierto, pedido, onCerrar }) {
  const [mensajes, enviar] = useReducer(reducir, [INICIO])
  const [texto, setTexto] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [voz, setVoz] = useState(() => estadoVoz().estado) // 'lista' | 'internet' | 'falta'
  const [aviso, setAviso] = useState(null)                 // por qué no suena, si no suena
  const [leer, setLeer] = useState(leerPreferencia) // leer cada respuesta en voz alta
  const [sonando, setSonando] = useState(null)      // qué mensaje se está leyendo
  const [oyendo, setOyendo] = useState(false) // false · 'espera' · 'voz' · 'entendiendo'
  const [avisoMic, setAvisoMic] = useState(null) // por qué no se pudo escuchar
  const [pidePermiso, setPidePermiso] = useState(false)
  // Quién convierte la voz en texto: el navegador, el modelo local o el teclado
  const [oido, setOido] = useState(() => (puedeEscuchar() ? 'navegador' : puedeLocal() ? 'local' : 'teclado'))
  const [descarga, setDescarga] = useState(null)     // null · 'pedir' · 'bajando' · 'lista'
  const [conChiki, setConChiki] = useState(chikiVisible)
  const [camina, setCamina] = useState(() => pasea() && !quieto())
  const [saludando, setSaludando] = useState(false)
  const [dormido, setDormido] = useState(false)
  const [dePagina, setDePagina] = useState([]) // lo que se suele preguntar en la página abierta
  const [toques, setToques] = useState(0) // tocar el panel despierta a Chiki
  const frases = useRef(null)
  const escucha = useRef(null), porVoz = useRef(false) // la última pregunta se hizo hablando
  const panel = useRef(null)
  const campo = useRef(null), final = useRef(null)

  useEffect(() => { if (abierto) campo.current?.focus() }, [abierto])
  useEffect(() => alCambiarVoces(() => setVoz(estadoVoz().estado)), [])
  useEffect(() => { if (abierto) revisarLocal() }, [abierto])
  const traerFrases = () => { frases.current ??= api.get('/admin/asistente/vocabulario', { silent: true }).then(r => r.data.frases).catch(() => { frases.current = null; return [] }); return frases.current }
  // Con el modelo ya descargado se alista al abrir, para que oiga de inmediato
  useEffect(() => {
    if (!abierto || oido !== 'local') return undefined
    if (descargado()) { traerFrases(); cargarModelo().catch(() => {}) }
    return () => { soltarModelo(); frases.current = null; setDescarga(null) }
  }, [abierto, oido])
  // Al cerrar el panel o salir del CRM se calla y suelta el micrófono
  useEffect(() => {
    if (!abierto) { setSonando(null); setOyendo(false); setPidePermiso(false); setAvisoMic(null) }
    return () => { callar(); escucha.current?.cancelar(); escucha.current = null }
  }, [abierto])
  const vigente = useRef({})
  vigente.current = { leer: leer && voz === 'lista', suena: voz === 'lista', abierto }

  const leerMensaje = (i, ...ms) => {
    if (estadoVoz().estado !== 'lista') { setAviso(estadoVoz().estado); return }
    setSonando(i)
    decir(ms.flatMap(frasesDe), {
      alTerminar: () => setSonando(s => (s === i ? null : s)),
      alFallar: () => { if (vigente.current.abierto) setAviso('fallo') },
    })
  }
  const silencio = () => { callar(); setSonando(null) }
  // Lee la respuesta que acaba de llegar, si activó la voz o preguntó hablando
  const ultimo = mensajes.length - 1
  useEffect(() => {
    if (ultimo > 0 && mensajes[ultimo].de === 'bot' && (vigente.current.leer || (porVoz.current && vigente.current.suena)) && vigente.current.abierto) leerMensaje(ultimo, ...sinLeer(mensajes))
  }, [ultimo]) // eslint-disable-line react-hooks/exhaustive-deps

  // Se presenta en voz alta la primera vez que se abre: el toque que abrió el
  // panel dio el permiso (prepararVoz). Con la voz apagada u oculto, solo baila.
  const presentado = useRef(false)
  useEffect(() => {
    if (!abierto || presentado.current || pedido || ultimo > 0) { if (abierto) presentado.current = true; return }
    if (voz !== 'lista' || !leer || !conChiki) return
    presentado.current = true
    leerMensaje(0, { texto: presentacion(saludoDe(nombreGuardado())) })
  }, [abierto, voz]) // eslint-disable-line react-hooks/exhaustive-deps

  const encender = () => {
    presentado.current = true
    const { estado } = estadoVoz()
    setVoz(estado)
    setAviso(estado === 'lista' ? null : estado)
    if (estado !== 'lista') return
    setLeer(true)
    guardarPreferencia(true)
    decir(['Listo, te leo las respuestas.'], { alFallar: () => setAviso('fallo') })
  }
  const cambiarVoz = () => {
    if (!leer || voz !== 'lista') { encender(); return }
    setLeer(false)
    guardarPreferencia(false)
    silencio()
  }

  // En la ventana: al confirmar, el botón desaparece y el panel pierde el foco
  useEffect(() => {
    if (!abierto) return undefined
    const tecla = (e) => {
      if (e.key === 'Escape') onCerrar()
      // En el celular tapa la página: Tab no debe irse a lo que está detrás
      if (e.key !== 'Tab' || !window.matchMedia(EN_CELULAR).matches) return
      const l = [...panel.current.querySelectorAll('a[href],button:not(:disabled),input,textarea')].filter(x => x.getClientRects().length), dentro = panel.current.contains(document.activeElement)
      const borde = e.shiftKey ? l[0] : l.at(-1)
      if (!dentro || document.activeElement === borde) { e.preventDefault(); (e.shiftKey ? l.at(-1) : l[0])?.focus() }
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [abierto, onCerrar])
  // Baja hasta lo último; si la respuesta no cabe, deja la pregunta arriba para
  // leerla desde el principio y no encontrarse el gráfico cortado
  useEffect(() => {
    if (!abierto || !final.current) return
    const caja = final.current.closest('[aria-live]'), pregunta = [...caja.querySelectorAll('[data-pregunta]')].at(-1)
    const alto = pregunta ? final.current.getBoundingClientRect().bottom - pregunta.getBoundingClientRect().top : 0
    if (alto > caja.clientHeight - 32) pregunta.scrollIntoView({ block: 'start' })
    else final.current.scrollIntoView({ block: 'end' })
  }, [abierto, mensajes, ocupado])

  // `contexto`: de qué se venía hablando, para entender "¿y mañana?" o "¿cuánto debe?"
  const preguntar = async (t, contexto = mensajes.findLast(m => m.contexto)?.contexto, hablada = false) => {
    const limpio = t.trim().slice(0, MAX_TEXTO)
    if (!limpio || ocupado) return
    porVoz.current = hablada
    setAvisoMic(null)
    silencio()
    if (vigente.current.leer) prepararVoz()
    enviar({ tipo: 'pregunta', texto: limpio })
    setTexto('')
    setOcupado(true)
    try {
      const { data } = await api.post('/admin/asistente/mensaje', { texto: limpio, contexto, ruta: window.location.pathname, zona: Intl.DateTimeFormat().resolvedOptions().timeZone })
      enviar({ tipo: 'respuesta', datos: data })
    } catch (err) {
      enviar({ tipo: 'error', texto: mensajeError(err) })
    } finally { setOcupado(false) }
  }

  const empezarAEscuchar = () => {
    setPidePermiso(false)
    setAvisoMic(null)
    silencio() // para que no se oiga a sí mismo
    prepararVoz()
    setTexto('')
    setOyendo('espera')
    const fin = () => { escucha.current = null; setOyendo(false) }
    const avisos = { alOir: setTexto, alTerminar: (dicho) => { fin(); preguntar(dicho, undefined, true) } }
    escucha.current = oido === 'local'
      ? escucharLocal({ ...avisos, frases: traerFrases(), alHablar: () => setOyendo('voz'), alProcesar: () => setOyendo('entendiendo'), alFallar: (codigo) => { fin(); setAvisoMic(mensajeMicrofono(codigo, navigator.userAgent)) } })
      : escuchar({ ...avisos, alFallar: (motivo) => {
        fin()
        // El navegador tiene dictado pero no lo deja usar: se pasa al local
        if (motivo === AVISO_TECLADO && puedeLocal()) { setOido('local'); setDescarga(descargado() ? 'lista' : 'pedir') } else setAvisoMic(motivo)
      } })
  }
  const bajarModelo = async () => {
    setDescarga('bajando')
    setAvisoMic(null)
    traerFrases()
    try { await cargarModelo(); setDescarga('lista') } catch {
      setDescarga(null)
      setAvisoMic('No se pudo descargar. Revisa tu conexión y toca el micrófono para intentarlo de nuevo.')
    }
  }
  const tocarMicrofono = () => {
    if (oyendo) { escucha.current?.terminar(); return }
    // Con el campo activo se abre el teclado, que tiene su propio micrófono
    if (oido === 'teclado') { setAvisoMic(AVISO_TECLADO); campo.current?.focus(); return }
    if (oido === 'local') {
      if (descarga === 'bajando') return
      if (!descargado() && descarga !== 'lista') { setDescarga('pedir'); return }
      setDescarga(null)
      empezarAEscuchar()
      return
    }
    if (faltaAvisar()) { setPidePermiso(true); return }
    empezarAEscuchar()
  }

  const resolver = async (id, confirmar) => {
    silencio()
    if (vigente.current.leer) prepararVoz()
    setOcupado(true)
    try {
      const { data } = await api.post(`/admin/asistente/acciones/${id}`, { confirmar })
      enviar({ tipo: 'resuelta', id, texto: data.texto, hecho: confirmar })
    } catch (err) {
      // Sin respuesta no se sabe si se guardó: no se ofrece repetir a ciegas
      const texto = err.response ? mensajeError(err) : 'Se perdió la conexión y no sé si quedó guardado. Revísalo en su página antes de repetirlo.'
      enviar({ tipo: 'resuelta', id, texto, error: true })
    } finally { setOcupado(false) }
  }

  // En el celular tapa toda la pantalla: al abrir un enlace hay que cerrarlo
  const alNavegar = () => { if (window.matchMedia(EN_CELULAR).matches) onCerrar() }

  // Lo que se tocó en el saludo de la página, una sola vez
  const atendido = useRef(null)
  useEffect(() => { if (abierto && pedido && atendido.current !== pedido) { atendido.current = pedido; preguntar(pedido.texto) } }, [abierto, pedido]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!abierto) return undefined
    setSaludando(true)
    const t = setTimeout(() => setSaludando(false), SALUDO_MS)
    return () => clearTimeout(t)
  }, [abierto])
  // Se duerme si nadie lo usa en un rato; cualquier movimiento lo despierta
  useEffect(() => {
    setDormido(false)
    if (!abierto) return undefined
    const t = setTimeout(() => setDormido(true), SUENO_MS)
    return () => clearTimeout(t)
  }, [abierto, texto, oyendo, ocupado, sonando, mensajes, toques])

  const mostrarChiki = (v) => { setConChiki(v); guardarChiki(v) }
  // Mientras busca la respuesta trabaja con una herramienta, distinta cada vez
  const oficio = useMemo(() => alTrabajar(), [ocupado]) // eslint-disable-line react-hooks/exhaustive-deps
  const base = estadoChiki({ oyendo, ocupado, sonando, ultimo: mensajes[ultimo], saludando: saludando && ultimo === 0, dormido })
  const cara = base === 'piensa' && ocupado ? oficio : base

  if (!abierto) return null
  return (
    <section ref={panel} role="dialog" aria-label="Chiki, asistente" onPointerDown={() => setToques(n => n + 1)}
      className="fixed inset-0 z-[60] flex flex-col bg-ui-background md:inset-auto md:bottom-5 md:right-5 md:h-[min(620px,calc(100dvh-2.5rem))] md:w-[390px] md:overflow-hidden md:rounded-2xl md:border md:border-ui-border md:shadow-2xl">
      <div className="flex h-14 flex-shrink-0 items-center justify-between bg-brand-accent pl-4 pr-2 text-white">
        {conChiki ? <h2 className="text-[15px] font-bold">Chiki</h2> : (
          <button type="button" onClick={() => mostrarChiki(true)} aria-label="Mostrar a Chiki" className="-ml-2 flex h-10 items-center gap-2 rounded-xl px-2 text-[15px] font-bold hover:bg-white/10"><Chiki soloCabeza className="h-7 w-8" /> Chiki</button>
        )}
        <div className="flex items-center">
          <button type="button" onClick={cambiarVoz} aria-pressed={leer && voz === 'lista'} title="Leer respuestas en voz alta"
            className="flex h-10 items-center gap-1.5 rounded-xl px-3 text-[13px] font-medium hover:bg-white/10">
            {voz !== 'lista' ? <><VolumeX size={18} className="text-brand-primary" /> Activar voz</>
              : leer ? <><Volume2 size={18} className="text-brand-primary" /> Voz activa</> : <><VolumeX size={18} /> Voz apagada</>}
          </button>
          <button type="button" onClick={onCerrar} aria-label="Cerrar asistente" className="grid h-10 w-10 place-items-center rounded-xl hover:bg-white/10"><X size={20} /></button>
        </div>
      </div>
      {aviso && <AvisoVoz motivo={aviso} onReintentar={encender} onCerrar={() => setAviso(null)} onAceptar={() => { aceptarInternet(); encender() }} />}

      {conChiki && (
        <div className="flex flex-shrink-0 items-center border-b border-ui-border bg-ui-surface pr-2">
          <button type="button" onClick={tocarMicrofono} disabled={ocupado || oyendo === 'entendiendo'} aria-label={oyendo ? 'Terminar de hablar' : `Hablar con Chiki. ${LEYENDA[base]}`}
            className="flex min-w-0 flex-1 items-center gap-3 px-4 pt-2 text-left touch-manipulation transition-transform duration-150 active:scale-[.97] motion-reduce:transform-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-primary">
            <Chiki viva estado={cara} cosa={cosaPara({ tipo: mensajes[ultimo].cielo && 'clima', cielo: mensajes[ultimo].cielo })} className="my-1 mr-4 h-[120px] w-[96px] flex-shrink-0" />
            <span className="text-[13px] font-medium leading-snug text-slate-600">{LEYENDA[base]}</span>
          </button>
          <div className="flex flex-shrink-0 flex-col items-end">
            <button type="button" onClick={() => { guardarPasea(!camina); guardarMueve(!camina); setCamina(!camina) }} className="min-h-[40px] rounded-lg px-2.5 text-[13px] text-slate-600 hover:bg-slate-100">{camina ? 'Que no camine' : 'Que camine'}</button>
            <button type="button" onClick={() => mostrarChiki(false)} className="min-h-[40px] rounded-lg px-2.5 text-[13px] text-slate-600 hover:bg-slate-100">Ocultar</button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-4" aria-live="polite">
        <div className="flex flex-col gap-5">
          <ParaHoy abierto={abierto} ocupado={ocupado} onPreguntar={preguntar} onPreguntas={setDePagina} />
          {mensajes.map((m, i) => <Mensaje key={i} m={i === 0 && dePagina.length ? { ...m, sugerencias: [...dePagina, m.sugerencias.at(-1)] } : m} pregunta={preguntaDe(mensajes, i)} ocupado={ocupado} onPreguntar={preguntar} onResolver={resolver} onNavegar={alNavegar}
            sonando={sonando === i} onEscuchar={i > 0 && m.de === 'bot' ? () => (sonando === i ? silencio() : leerMensaje(i, m)) : null} />)}
          {ocupado && <p className="text-sm text-slate-500">Consultando…</p>}
          <div ref={final} />
        </div>
      </div>

      {avisoMic && <p role="alert" className="flex-shrink-0 border-t border-amber-200 bg-amber-50 px-4 py-2.5 text-[13px] text-amber-900">{avisoMic}</p>}
      {pidePermiso && (
        <div role="alertdialog" aria-label="Usar el micrófono" className="flex-shrink-0 border-t border-ui-border bg-ui-surface px-4 py-3 text-sm text-slate-700">
          <p>{AVISO_PRIVACIDAD}</p>
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={() => { avisoAceptado(); empezarAEscuchar() }}>Usar micrófono</Button>
            <Button size="sm" variant="secondary" onClick={() => setPidePermiso(false)}>Ahora no</Button>
          </div>
        </div>
      )}

      {descarga && (
        <div role="status" className="flex-shrink-0 border-t border-ui-border bg-ui-surface px-4 py-3 text-sm text-slate-700">
          {descarga === 'pedir' && <>
            <p>Para oírte aquí, este navegador necesita descargar una vez el reconocimiento de voz (40 MB, mejor con wifi). Tu voz se convierte en texto dentro del equipo: el audio no se envía a nadie.</p>
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={bajarModelo}>Descargar</Button>
              <Button size="sm" variant="secondary" onClick={() => setDescarga(null)}>Ahora no</Button>
            </div>
          </>}
          {descarga === 'bajando' && <p>Descargando el reconocimiento de voz. Puede tardar un minuto; no cierres este panel.</p>}
          {descarga === 'lista' && <p>Listo. Toca el micrófono y haz tu pregunta.</p>}
        </div>
      )}

      <form onSubmit={(e) => { e.preventDefault(); preguntar(texto) }}
        className="flex flex-shrink-0 items-center gap-2 border-t border-ui-border bg-ui-surface p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <input ref={campo} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={MAX_TEXTO} readOnly={!!oyendo} aria-label="Escribe tu pregunta" placeholder={{ espera: 'Habla ahora', voz: 'Te escucho. Toca ■ al terminar', entendiendo: 'Entendiendo…' }[oyendo] || 'Escribe tu pregunta'}
          className="h-11 min-w-0 flex-1 rounded-xl border border-ui-border bg-ui-background px-3 text-base text-slate-800 outline-none placeholder:text-slate-500 focus:border-brand-primary md:text-sm" />
        {texto.trim() && !oyendo ? (
          <button type="submit" disabled={ocupado} aria-label="Enviar"
            className="grid h-11 w-11 flex-shrink-0 place-items-center rounded-xl bg-brand-accent text-white transition-colors hover:bg-slate-700 disabled:opacity-40"><Send size={18} /></button>
        ) : (
          <button type="button" onClick={tocarMicrofono} disabled={ocupado || oyendo === 'entendiendo'} aria-pressed={!!oyendo} aria-label={oyendo ? 'Terminar de hablar' : 'Preguntar hablando'}
            className={cn('grid h-11 w-11 flex-shrink-0 place-items-center rounded-xl text-white transition-colors disabled:opacity-40', oyendo ? 'bg-red-600 hover:bg-red-700' : 'bg-brand-accent hover:bg-slate-700')}>
            {oyendo ? <Square size={16} /> : <Mic size={20} />}
          </button>
        )}
      </form>
    </section>
  )
}
