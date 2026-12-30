import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { X } from 'lucide-react'
import api from '../../config/api'
import { cn } from '../../utils/cn'
import Chiki from './Chiki'
import { FIESTA_MS, GESTO_MS, celebrar, gestoDeAviso, porCelebrar, yaCelebro } from './gestos'
import { actividad, alSaludar, animoDe, caraDeDato, cosaDe, cuantoDura, guardarComio, guardarRato, leerComio, leerRato, paso, sentir, sumarRato } from './animo'
import { REINTENTO_MS, SUENO_MS, acotar, anotarGusto, callarHoy, calladoHoy, cosaPara, cuando, descanso, destino, duracion, guardarDicho, lanzar, leerDichos, leerGustos, puedeHablar, siguiente } from './paseo'
import { temporadaDe } from './temporada'
import { avisoColombia, nombreGuardado, pendientesDe, saludoDe, tocaSaludar, yaSaludo } from './saludo'
import { callar, comoSeDice, decir, estadoVoz, leerPreferencia, prepararVoz } from './voz'

const FESTEJO_MS = 5000   // al abrir, después del saludo, mira si hay algo que celebrar
const ESPERA = 1500       // para que los pendientes salgan junto con el saludo
const GLOBO_MS = 14000    // después se va solo, si nadie lo está mirando
const VUELVE_MS = 1800    // al dejar de desplazar o escribir se vuelve a asomar
const ARRASTRE = 6        // menos que esto es un toque
const SE_RECOGE_MS = 6000 // en el celular, quieto un rato, solo asoma la cabeza
const REACCION_MS = 2400, ENTRE_BOTONES_MS = 5000
const ALTO_MAREO = 150    // soltarlo desde más arriba lo marea
const esCelular = () => window.innerWidth < 768
const CAMPO = 'input:not([type=checkbox]):not([type=radio]):not([type=button]),textarea,select,[contenteditable=true]'
const escribiendo = () => !!document.activeElement?.matches?.(CAMPO)
const ventana = () => !!document.querySelector('[aria-modal="true"],dialog[open],[role="dialog"]')
const estorba = (x, el) => {
  const w = el?.offsetWidth || 90, alto = el?.offsetHeight || 110
  return [0.25, 0.5, 0.75].some(k => [0.2, 0.7].some(j => document.elementsFromPoint(x + w * k, window.innerHeight - alto * j).some(e => !el?.contains(e) && e.closest('main') && e.closest('a,button,input,select,textarea'))))
}
const horaDe = (f) => f.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })

function comentarioHora() {
  const f = new Date(), colombia = avisoColombia(f)
  return { clave: `hora_${f.getHours()}`, tipo: 'hora', texto: `${/^1:/.test(horaDe(f)) ? 'Es la' : 'Son las'} ${horaDe(f).replace(/\.$/, '')}.${colombia ? ` ${colombia}` : ''}` }
}

// Chiki de cuerpo entero, parado en el borde de abajo. Camina, se puede mover
// con el puntero y de vez en cuando comenta algo; al tocarlo se abre el chat.
// Se agacha mientras escriben o desplazan, para no tapar la página.
export default function ChikiVivo({ onAbrir, onPreguntar }) {
  const ruta = useLocation().pathname
  const caja = useRef(null), x = useRef(null), pasos = useRef(0)
  const [estado, setEstado] = useState('reposo')
  const [globo, setGlobo] = useState(null)     // { texto, extra, pregunta, boton, tipo, cielo }
  const [sonando, setSonando] = useState(false)
  const [encima, setEncima] = useState(false)  // con el puntero encima, o el foco en el globo, no camina ni cierra el globo
  const [turno, setTurno] = useState(0)        // vuelve a empezar el paseo si algo lo cortó
  const [agachado, setAgachado] = useState(false)
  const [recogido, setRecogido] = useState(false)
  const [lado, setLado] = useState(0)          // dónde queda el globo
  const vivo = useRef({ cierres: 0, ultimaTecla: 0, tipo: null, movido: Date.now(), hablo: 0, hizo: null })
  const animo = () => animoDe({ minutos: leerRato()?.minutos, comio: leerComio() })
  const arrastre = useRef(null)
  const ocupado = !!globo || encima || agachado || estado === 'cuelga'

  // El piso va del menú al borde derecho
  const piso = useCallback(() => {
    const m = document.querySelector('main')?.getBoundingClientRect(), w = caja.current?.offsetWidth || 90
    return [(m?.left || 0) + 6, (m?.right || window.innerWidth) - w * 1.46]
  }, [])
  const poner = useCallback((nuevo, ms = 0, y = 0) => {
    x.current = nuevo
    const s = caja.current?.style
    if (!s) return
    s.transition = ms ? `transform ${ms}ms linear` : 'none'
    s.transform = `translate(${nuevo}px, ${y}px)`
  }, [])
  // Se queda donde va en ese momento, no donde iba a llegar
  const parar = useCallback(() => {
    clearTimeout(pasos.current)
    if (caja.current) poner(new DOMMatrix(getComputedStyle(caja.current).transform).m41)
  }, [poner])

  useEffect(() => {
    poner(piso()[1])
    const acomodar = () => { parar(); poner(acotar(x.current, ...piso())); setEstado(e => (e === 'camina' ? 'reposo' : e)); setTurno(t => t + 1) }
    window.addEventListener('resize', acomodar)
    // El menú se abre y se cierra sin cambiar el tamaño de la ventana
    const m = document.querySelector('main'), ojo = m && 'ResizeObserver' in window ? new ResizeObserver(acomodar) : null
    ojo?.observe(m)
    return () => { window.removeEventListener('resize', acomodar); ojo?.disconnect() }
  }, [parar, piso, poner])

  // Pasea: camina, descansa y vuelve a salir. Si nadie usa la página se duerme.
  useEffect(() => {
    if (ocupado) { parar(); setEstado(e => (e === 'camina' ? 'reposo' : e)); return undefined }
    const salir = () => {
      const dormir = Date.now() - vivo.current.movido > SUENO_MS
      if (dormir || document.visibilityState !== 'visible' || ventana()) { setEstado(dormir ? 'duerme' : 'reposo'); pasos.current = setTimeout(salir, descanso()); return }
      // Busca un sitio donde no quede parado sobre un botón o un campo
      let a = null
      for (let i = 0; i < 6 && (a == null || estorba(a, caja.current)); i++) a = destino(x.current, ...piso())
      if (a == null) { pasos.current = setTimeout(salir, descanso()); return }
      const siente = animo(), ms = duracion(x.current, a) * paso(siente)
      caja.current?.style.setProperty('--rumbo', a > x.current ? 1 : -1)
      setEstado('camina')
      poner(a, ms)
      pasos.current = setTimeout(() => {
        // Al llegar hace algo: juega, piensa, se estira o lo que pida su ánimo
        const que = actividad(siente, vivo.current.hizo, window.location.pathname)
        vivo.current.hizo = que
        setEstado(que)
        pasos.current = setTimeout(() => { setEstado('reposo'); pasos.current = setTimeout(salir, descanso()) }, cuantoDura(que))
      }, ms)
    }
    pasos.current = setTimeout(salir, descanso() / 2)
    return () => clearTimeout(pasos.current)
  }, [ocupado, turno, parar, piso, poner])

  // Qué hace la persona: despierta, se agacha, y la voz queda permitida con el primer toque
  useEffect(() => {
    let vuelta = 0
    const agachar = () => { setAgachado(true); clearTimeout(vuelta); vuelta = setTimeout(() => setAgachado(escribiendo()), VUELVE_MS) }
    const movio = () => { vivo.current.movido = Date.now(); setEstado(e => (e === 'duerme' ? 'sorprendido' : e)) }
    const toco = () => { movio(); if (leerPreferencia()) prepararVoz() }
    const tecla = (e) => { movio(); if (escribiendo() && e.key !== 'Tab') { vivo.current.ultimaTecla = Date.now(); agachar() } }
    const desplazo = (e) => { if (e.target?.tagName === 'MAIN' && window.innerWidth < 768) agachar() }
    const foco = () => { if (!escribiendo()) setAgachado(false); else if (window.innerWidth < 768) agachar() }
    window.addEventListener('pointermove', movio, { passive: true })
    window.addEventListener('pointerdown', toco, { once: true, passive: true })
    window.addEventListener('keydown', tecla)
    document.addEventListener('scroll', desplazo, { capture: true, passive: true })
    document.addEventListener('focusin', foco)
    document.addEventListener('focusout', foco)
    return () => {
      clearTimeout(vuelta)
      window.removeEventListener('pointermove', movio); window.removeEventListener('pointerdown', toco); window.removeEventListener('keydown', tecla)
      document.removeEventListener('scroll', desplazo, { capture: true }); document.removeEventListener('focusin', foco); document.removeEventListener('focusout', foco)
    }
  }, [])

  // En el celular estorba menos si, quieto, se asoma desde abajo; camina de pie
  useEffect(() => {
    setRecogido(false)
    if (ocupado || !['reposo', 'duerme'].includes(estado)) return undefined
    const t = setTimeout(() => setRecogido(esCelular()), SE_RECOGE_MS)
    return () => clearTimeout(t)
  }, [ocupado, estado, ruta])

  // Lleva la cuenta del rato que llevan trabajando, para saber si se cansa
  useEffect(() => {
    const contar = () => guardarRato(sumarRato(leerRato(), { ahora: Date.now(), activo: document.visibilityState === 'visible' && Date.now() - vivo.current.movido < 2 * 60000 }))
    if (!leerRato()) contar()
    const t = setInterval(contar, 60000)
    return () => clearInterval(t)
  }, [])

  // Un gesto para cada aviso (celebra lo que se guardó, se preocupa si algo falló)
  // y para los botones de la página; con estos descansa entre uno y otro
  useEffect(() => {
    let t = 0, ultimo = null, libre = 0
    const hacer = (tipo, ms, texto) => {
      const cara = gestoDeAviso(tipo, ultimo, undefined, String(texto || ''))
      if (!cara) return
      ultimo = cara
      libre = Date.now() + ms + ENTRE_BOTONES_MS
      parar(); setEstado(cara)
      clearTimeout(t)
      t = setTimeout(() => { setEstado(x => (x === cara ? 'reposo' : x)); setTurno(n => n + 1) }, ms)
    }
    const aviso = (e) => hacer(e.detail?.tipo, GESTO_MS, e.detail?.texto)
    const fiesta = () => hacer('fiesta', FIESTA_MS)
    const boton = (e) => { if (Date.now() > libre && !arrastre.current && e.target.closest?.('main button, main [role="tab"], main a')) hacer('boton', REACCION_MS) }
    window.addEventListener('chikisdtv:aviso', aviso)
    window.addEventListener('chikisdtv:fiesta', fiesta)
    document.addEventListener('click', boton)
    return () => { clearTimeout(t); window.removeEventListener('chikisdtv:aviso', aviso); window.removeEventListener('chikisdtv:fiesta', fiesta); document.removeEventListener('click', boton) }
  }, [parar])

  const mostrar = useCallback((g) => {
    parar()
    vivo.current.hablo = Date.now()
    const r = caja.current?.getBoundingClientRect()
    if (r) setLado(r.left + r.width / 2)
    setGlobo(g)
    // En voz alta solo si la voz está encendida y ya tocaron la página
    if (leerPreferencia() && navigator.userActivation?.hasBeenActive !== false && estadoVoz().estado === 'lista') {
      setSonando(true)
      decir([g.texto, g.extra].filter(Boolean).map(comoSeDice), { alTerminar: () => setSonando(false), alFallar: () => setSonando(false) })
    }
  }, [parar])
  const cerrar = useCallback((sinLeer) => {
    if (sinLeer === true) { vivo.current.cierres += 1; anotarGusto(vivo.current.tipo, 'cerro') }
    callar(); setSonando(false); setGlobo(null); setEstado('reposo')
  }, [])
  useEffect(() => () => callar(), [])

  // Saluda al abrir la aplicación y al volver en otra parte del día
  useEffect(() => {
    let sigue = true
    const saludar = async () => {
      if (document.visibilityState !== 'visible' || !tocaSaludar()) return
      yaSaludo()
      const t = await Promise.race([
        api.get('/admin/dashboard/tareas', { silent: true }).then(r => r.data?.totales).catch(() => null),
        new Promise(r => setTimeout(r, ESPERA, null)),
      ])
      if (!sigue) return
      const ahora = new Date()
      setEstado('saluda')
      mostrar({ tipo: 'saludo', texto: saludoDe(nombreGuardado(), ahora), extra: [pendientesDe(t), avisoColombia(ahora)].filter(Boolean).join(' '), pregunta: t?.clientes > 0 ? '¿Qué tengo que hacer hoy?' : null, boton: 'Ver quiénes' })
    }
    saludar()
    document.addEventListener('visibilitychange', saludar)
    return () => { sigue = false; document.removeEventListener('visibilitychange', saludar) }
  }, [mostrar])

  // Lo próximo que puede decir, empezando por lo de la página abierta
  const buscar = useCallback(async () => {
    const lista = await api.get('/admin/asistente/comentarios', { silent: true, params: { zona: Intl.DateTimeFormat().resolvedOptions().timeZone, ruta } }).then(r => r.data?.comentarios || []).catch(() => null)
    return lista && siguiente([...lista.map(c => (c.claves && porCelebrar(c.claves) ? { ...c, festeja: true } : c)), comentarioHora(), sentir(animo(), { minutos: leerRato()?.minutos })], leerDichos(), vivo.current.tipo, leerGustos())
  }, [ruta])
  const comentar = useCallback((c) => {
    vivo.current.tipo = c.tipo
    guardarDicho(c.clave)
    mostrar({ boton: 'Cuéntame más', cara: c.festeja ? 'fiesta' : caraDeDato(c), ...c })
    // El globo ya dice qué se superó: la fiesta va sin letrero
    if (c.festeja) { yaCelebro(c.claves); celebrar() }
  }, [mostrar])
  // Lo que se le puede dar o pedir según cómo se siente
  const atender = (accion) => {
    anotarGusto('animo', 'abrio')
    cerrar()
    const rato = (cara, ms, luego) => { setEstado(cara); clearTimeout(pasos.current); pasos.current = setTimeout(() => { if (luego) mostrar(luego); else { setEstado('reposo'); setTurno(t => t + 1) } }, ms) }
    // Después de cerrar el globo, para que el paseo no lo interrumpa
    setTimeout(() => {
      if (accion === 'comer') { guardarComio(); rato('come', 5000, { tipo: 'fin', cara: 'bien', texto: '¡Qué rico! Ya tengo energía para seguir.' }) }
      else if (accion === 'jugar') rato('juega', 9000, { tipo: 'fin', cara: 'baila', texto: '¡Golazo! Ahora sí, a trabajar.' })
      else if (accion === 'descansar') { guardarRato({ minutos: 0, visto: Date.now() }); rato('estira', 6000, { tipo: 'fin', cara: 'bien', texto: 'Listo, descansé. Toma agua tú también.' }) }
      else rato('duerme', 60000)
    }, 50)
  }
  const [buscando, setBuscando] = useState(false)
  const otra = async () => {
    setBuscando(true)
    const c = await buscar()
    setBuscando(false)
    callar(); setSonando(false)
    if (c) comentar(c)
    else mostrar({ tipo: 'fin', texto: 'Por ahora no tengo nada más. Tócame y pregúntame lo que quieras.' })
  }

  // De vez en cuando comenta la página abierta, un dato, el clima, la hora o un consejo
  useEffect(() => {
    if (globo) return undefined
    let reloj = 0, sigue = true
    const hablar = async () => {
      if (calladoHoy()) return
      const puede = () => sigue && puedeHablar({ visible: document.visibilityState === 'visible', escribiendo: escribiendo(), ventana: ventana(), ultimaTecla: vivo.current.ultimaTecla }) && Date.now() - vivo.current.movido < SUENO_MS
      let c = null
      if (puede()) {
        c = await buscar()
        if (!puede()) c = null
      }
      if (!sigue) return
      // La primera vez solo habla si hay fiesta; lo demás espera su turno
      const primera = c && !vivo.current.miro
      if (c) vivo.current.miro = true
      if (primera && !c.festeja) { reloj = setTimeout(hablar, turnoDeHablar()); return }
      if (!c) { reloj = setTimeout(hablar, REINTENTO_MS); return }
      comentar(c)
    }
    const turnoDeHablar = () => cuando({ hablo: vivo.current.hablo, cierres: vivo.current.cierres, paginaNueva: !leerDichos().includes(`pagina_${ruta}`) })
    reloj = setTimeout(hablar, vivo.current.miro ? turnoDeHablar() : FESTEJO_MS)
    return () => { sigue = false; clearTimeout(reloj) }
  }, [globo, ruta, buscar, comentar])

  // Al quitar el globo el navegador no avisa que se fueron el foco ni el puntero
  useEffect(() => { if (!globo) setEncima(false) }, [globo])
  useEffect(() => {
    if (!globo || encima || sonando) return undefined
    const t = setTimeout(cerrar, GLOBO_MS)
    return () => clearTimeout(t)
  }, [globo, encima, sonando, cerrar])
  useEffect(() => {
    if (!globo) return undefined
    const tecla = (e) => { if (e.key === 'Escape') cerrar(true) }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [globo, cerrar])

  const abrir = () => { callar(); onAbrir() }
  // Con el puntero se puede llevar a otro lado; al soltarlo cae al piso
  const bajar = (e) => { if (e.button === 0) arrastre.current = { px: e.clientX, py: e.clientY, x: x.current, id: e.pointerId, movio: false, alto: 0, v: 0, px1: e.clientX, t1: e.timeStamp } }
  const mover = (e) => {
    const a = arrastre.current
    if (!a || a.id !== e.pointerId) return
    const dx = e.clientX - a.px, dy = e.clientY - a.py
    if (!a.movio) {
      if (Math.hypot(dx, dy) < ARRASTRE) return
      a.movio = true
      parar(); a.x = x.current; cerrar(); setEstado('cuelga')
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    poner(acotar(a.x + dx, ...piso()), 0, Math.min(0, dy))
    a.alto = Math.max(0, -dy)
    if (e.timeStamp - a.t1 > 16) { a.v = (e.clientX - a.px1) / (e.timeStamp - a.t1); a.px1 = e.clientX; a.t1 = e.timeStamp }
    a.ultimo = e.timeStamp
  }
  const soltar = (e) => {
    const a = arrastre.current
    if (!a?.movio) { arrastre.current = null; return }
    // Si lo sueltan en movimiento sigue por el impulso; si cae de alto, se marea
    const v = e.timeStamp - a.ultimo < 80 ? a.v : 0, fin = lanzar(x.current, v, ...piso()), cara = a.alto > ALTO_MAREO ? 'mareado' : 'bien'
    const s = caja.current.style
    x.current = fin
    s.transition = `transform ${260 + Math.min(500, Math.abs(v) * 260)}ms cubic-bezier(.2,.8,.3,1)`
    s.transform = `translate(${fin}px, 0px)`
    setEstado(cara)
    setTimeout(() => { arrastre.current = null }, 300)
    setTimeout(() => { setEstado(x => (x === cara ? 'reposo' : x)); setTurno(n => n + 1) }, cara === 'mareado' ? 1700 : 900)
  }
  const tocar = () => { if (!arrastre.current?.movio) abrir() }

  const cara = globo ? globo.cara || (sonando ? 'habla' : globo.tipo === 'saludo' ? 'saluda' : globo.buena ? 'bien' : 'habla') : estado
  return (
    <aside aria-label="Chiki" className="print:hidden" onPointerEnter={(e) => { if (e.pointerType !== 'mouse') return; setEncima(true); if (!globo && estado !== 'cuelga') { parar(); setEstado(alSaludar()) } }} onPointerLeave={() => setEncima(false)}
      // Al cerrar el chat el foco vuelve a él: eso no es que lo estén usando
      onFocus={(e) => { if (e.target.closest('.chiki-globo')) setEncima(true) }} onBlur={() => setEncima(false)}>
      {globo && (
        <div className="chiki-globo fixed z-30 w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl border border-ui-border bg-ui-surface px-3.5 py-3 shadow-xl"
          style={{ left: `clamp(0.75rem, calc(${lado}px - min(10rem, 50vw - 0.75rem)), calc(100vw - 0.75rem - min(20rem, 100vw - 1.5rem)))`, '--punta': `${lado}px` }}>
          <div role="status">
            <p className={cn('pr-7 leading-snug text-slate-900', globo.tipo === 'saludo' ? 'text-[15px] font-bold' : 'text-sm font-medium')}>{globo.texto}</p>
            {globo.extra && <p className="mt-0.5 text-[13px] leading-snug text-slate-700">{globo.extra}</p>}
            {globo.fuente && <p className="mt-0.5 text-[11px] text-slate-500">Fuente: {globo.fuente}</p>}
          </div>
          <div className="-mb-2 -ml-2 mt-0.5 flex flex-wrap justify-between">
            {globo.pregunta && <button type="button" onClick={() => { anotarGusto(globo.tipo, 'abrio'); cerrar(); onPreguntar(globo.pregunta) }} className="min-h-[40px] rounded-lg px-1.5 text-[13px] font-semibold text-brand-dark hover:underline">{globo.boton}</button>}
            {globo.accion && <button type="button" onClick={() => atender(globo.accion)} className="min-h-[40px] rounded-lg px-1.5 text-[13px] font-semibold text-brand-dark hover:underline">{globo.boton}</button>}
            {!['saludo', 'fin'].includes(globo.tipo) && <button type="button" disabled={buscando} onClick={otra} className="min-h-[40px] rounded-lg px-1.5 text-[13px] font-semibold text-slate-800 hover:underline disabled:opacity-50">Otra cosa</button>}
            {!['saludo', 'fin'].includes(globo.tipo) && <button type="button" onClick={() => { callarHoy(); cerrar() }} className="min-h-[40px] rounded-lg px-1.5 text-[13px] text-slate-600 hover:underline">No más por hoy</button>}
          </div>
          <button type="button" onClick={() => cerrar(true)} aria-label="Cerrar lo que dice Chiki" className="absolute right-1 top-1 grid h-10 w-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><X size={16} /></button>
        </div>
      )}
      <div ref={caja} className="fixed bottom-0 left-0 z-30 h-[80px] w-[64px] will-change-transform md:h-[130px] md:w-[104px]">
        <button type="button" data-abrir-chiki aria-label="Hablar con Chiki" title="Hablar con Chiki" onPointerDown={bajar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar} onClick={tocar}
          className={cn('block h-full w-full cursor-pointer select-none rounded-2xl transition-transform duration-300 touch-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary', !globo && (agachado ? 'translate-y-[58%]' : recogido && 'translate-y-[46%] md:translate-y-0'))}>
          <Chiki viva estado={cara} traje={temporadaDe()} cosa={cosaPara(globo) || cosaDe(cara)} className="pointer-events-none h-full w-full drop-shadow-md" />
        </button>
      </div>
    </aside>
  )
}
