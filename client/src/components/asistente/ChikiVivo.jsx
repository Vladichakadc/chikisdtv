import { useCallback, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import api from '../../config/api'
import { cn } from '../../utils/cn'
import Chiki from './Chiki'
import { REINTENTO_MS, SUENO_MS, acotar, callarHoy, calladoHoy, cosaPara, descanso, destino, duracion, espera, guardarDicho, leerDichos, pasea, puedeHablar, siguiente } from './paseo'
import { avisoColombia, nombreGuardado, pendientesDe, saludoDe, tocaSaludar, yaSaludo } from './saludo'
import { callar, comoSeDice, decir, estadoVoz, leerPreferencia, prepararVoz } from './voz'

const ESPERA = 1500       // para que los pendientes salgan junto con el saludo
const GLOBO_MS = 14000    // después se va solo, si nadie lo está mirando
const VUELVE_MS = 1800    // al dejar de desplazar o escribir se vuelve a asomar
const ARRASTRE = 6        // menos que esto es un toque
const CAMPO = 'input:not([type=checkbox]):not([type=radio]):not([type=button]),textarea,select,[contenteditable=true]'
const escribiendo = () => !!document.activeElement?.matches?.(CAMPO)
const ventana = () => !!document.querySelector('[aria-modal="true"],dialog[open],[role="dialog"]')
const quieto = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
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
  const caja = useRef(null), x = useRef(null), pasos = useRef(0)
  const [estado, setEstado] = useState('reposo')
  const [globo, setGlobo] = useState(null)     // { texto, extra, pregunta, boton, tipo, cielo }
  const [sonando, setSonando] = useState(false)
  const [encima, setEncima] = useState(false)  // con el puntero o el foco no camina ni cierra el globo
  const [agachado, setAgachado] = useState(false)
  const [lado, setLado] = useState(0)          // dónde queda el globo
  const vivo = useRef({ cierres: 0, ultimaTecla: 0, tipo: null, movido: Date.now() })
  const arrastre = useRef(null)
  const ocupado = !!globo || encima || agachado || estado === 'cuelga'

  // El piso va del menú al borde derecho
  const piso = useCallback(() => {
    const m = document.querySelector('main')?.getBoundingClientRect(), w = caja.current?.offsetWidth || 90
    return [(m?.left || 0) + 6, (m?.right || window.innerWidth) - w - 6]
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
    const acomodar = () => { parar(); poner(acotar(x.current, ...piso())); setEstado(e => (e === 'camina' ? 'reposo' : e)) }
    window.addEventListener('resize', acomodar)
    // El menú se abre y se cierra sin cambiar el tamaño de la ventana
    const m = document.querySelector('main'), ojo = m && 'ResizeObserver' in window ? new ResizeObserver(acomodar) : null
    ojo?.observe(m)
    return () => { window.removeEventListener('resize', acomodar); ojo?.disconnect() }
  }, [parar, piso, poner])

  // Pasea: camina, descansa y vuelve a salir. Si nadie usa la página se duerme.
  useEffect(() => {
    if (ocupado) { parar(); setEstado(e => (e === 'camina' ? 'reposo' : e)); return undefined }
    if (quieto()) return undefined
    const salir = () => {
      const dormir = Date.now() - vivo.current.movido > SUENO_MS
      if (dormir || document.visibilityState !== 'visible' || ventana() || !pasea()) { setEstado(dormir ? 'duerme' : 'reposo'); pasos.current = setTimeout(salir, descanso()); return }
      // Busca un sitio donde no quede parado sobre un botón o un campo
      let a = null
      for (let i = 0; i < 6 && (a == null || estorba(a, caja.current)); i++) a = destino(x.current, ...piso())
      if (a == null) { pasos.current = setTimeout(salir, descanso()); return }
      const ms = duracion(x.current, a)
      caja.current?.style.setProperty('--rumbo', a > x.current ? 1 : -1)
      setEstado('camina')
      poner(a, ms)
      pasos.current = setTimeout(() => { setEstado(Math.random() < 0.15 ? 'baila' : 'reposo'); pasos.current = setTimeout(salir, descanso()) }, ms)
    }
    pasos.current = setTimeout(salir, descanso() / 2)
    return () => clearTimeout(pasos.current)
  }, [ocupado, parar, piso, poner])

  // Qué hace la persona: despierta, se agacha, y la voz queda permitida con el primer toque
  useEffect(() => {
    let vuelta = 0
    const agachar = () => { setAgachado(true); clearTimeout(vuelta); vuelta = setTimeout(() => setAgachado(escribiendo()), VUELVE_MS) }
    const movio = () => { vivo.current.movido = Date.now(); setEstado(e => (e === 'duerme' ? 'saluda' : e)) }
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

  const mostrar = useCallback((g) => {
    parar()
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
    if (sinLeer === true) vivo.current.cierres += 1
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

  // De vez en cuando comenta un dato, el clima, la hora o un consejo
  useEffect(() => {
    if (globo) return undefined
    let reloj = 0, sigue = true
    const hablar = async () => {
      if (calladoHoy()) return
      const puede = () => sigue && puedeHablar({ visible: document.visibilityState === 'visible', escribiendo: escribiendo(), ventana: ventana(), ultimaTecla: vivo.current.ultimaTecla }) && Date.now() - vivo.current.movido < SUENO_MS
      let c = null
      if (puede()) {
        const lista = await api.get('/admin/asistente/comentarios', { silent: true, params: { zona: Intl.DateTimeFormat().resolvedOptions().timeZone } }).then(r => r.data?.comentarios || []).catch(() => null)
        if (lista && puede()) c = siguiente([...lista, comentarioHora()], leerDichos(), vivo.current.tipo)
      }
      if (!sigue) return
      if (!c) { reloj = setTimeout(hablar, REINTENTO_MS); return }
      vivo.current.tipo = c.tipo
      guardarDicho(c.clave)
      mostrar({ ...c, boton: 'Cuéntame más' })
    }
    reloj = setTimeout(hablar, espera(vivo.current.cierres, !vivo.current.tipo))
    return () => { sigue = false; clearTimeout(reloj) }
  }, [globo, mostrar])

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
  const bajar = (e) => { if (e.button === 0) arrastre.current = { px: e.clientX, py: e.clientY, x: x.current, id: e.pointerId, movio: false } }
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
  }
  const soltar = () => {
    const a = arrastre.current
    if (!a?.movio) { arrastre.current = null; return }
    poner(x.current, quieto() ? 0 : 260)
    setEstado('bien')
    setTimeout(() => { arrastre.current = null; setEstado(e => (e === 'bien' ? 'reposo' : e)) }, 900)
  }
  const tocar = () => { if (!arrastre.current?.movio) abrir() }

  const cara = globo ? (sonando ? 'habla' : globo.tipo === 'saludo' ? 'saluda' : globo.buena ? 'bien' : 'habla') : estado
  return (
    <aside aria-label="Chiki" className="print:hidden" onPointerEnter={() => setEncima(true)} onPointerLeave={() => setEncima(false)} onFocus={() => setEncima(true)} onBlur={() => setEncima(false)}>
      {globo && (
        <div className="chiki-globo fixed z-30 w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl border border-ui-border bg-ui-surface px-4 py-3 shadow-xl"
          style={{ left: `clamp(0.75rem, calc(${lado}px - min(10rem, 50vw - 0.75rem)), calc(100vw - 0.75rem - min(20rem, 100vw - 1.5rem)))`, '--punta': `${lado}px` }}>
          <div role="status">
            <p className={cn('pr-7 leading-snug text-slate-900', globo.tipo === 'saludo' ? 'text-[15px] font-bold' : 'text-sm font-medium')}>{globo.texto}</p>
            {globo.extra && <p className="mt-0.5 text-[13px] leading-snug text-slate-700">{globo.extra}</p>}
            {globo.fuente && <p className="mt-0.5 text-[11px] text-slate-500">Fuente: {globo.fuente}</p>}
          </div>
          <div className="-mb-2 -ml-2 mt-0.5 flex flex-wrap justify-between gap-x-2">
            {globo.pregunta && <button type="button" onClick={() => { cerrar(); onPreguntar(globo.pregunta) }} className="min-h-[40px] rounded-lg px-2 text-[13px] font-semibold text-brand-dark hover:underline">{globo.boton}</button>}
            {globo.tipo !== 'saludo' && <button type="button" onClick={() => { callarHoy(); cerrar() }} className="min-h-[40px] rounded-lg px-2 text-[13px] text-slate-600 hover:underline">No más por hoy</button>}
          </div>
          <button type="button" onClick={() => cerrar(true)} aria-label="Cerrar lo que dice Chiki" className="absolute right-1 top-1 grid h-10 w-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><X size={16} /></button>
        </div>
      )}
      <div ref={caja} className="fixed bottom-0 left-0 z-30 h-[95px] w-[76px] will-change-transform md:h-[130px] md:w-[104px]">
        <button type="button" data-abrir-chiki aria-label="Hablar con Chiki" title="Hablar con Chiki" onPointerDown={bajar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar} onClick={tocar}
          className={cn('block h-full w-full cursor-pointer select-none rounded-2xl transition-transform duration-300 [touch-action:pan-y] motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary', agachado && !globo && 'translate-y-[58%]')}>
          <Chiki viva estado={cara} cosa={cosaPara(globo)} className="pointer-events-none h-full w-full drop-shadow-md" />
        </button>
      </div>
    </aside>
  )
}
