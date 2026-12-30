import { useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { cn } from '../../utils/cn'
import { LISTO, avance, esJalon, hayVersionNueva, sePuede } from '../../utils/jalar'

const MINIMO_MS = 700 // para que se alcance a ver que sí actualizó

// `area`: dónde se toca. `caja`: lo que se desplaza. `onActualizar`: vuelve a pedir
// los datos de la página abierta, sin cerrar el chat ni salir de ella.
export default function BajarParaActualizar({ area, caja, onActualizar }) {
  const [baja, setBaja] = useState(0)
  const [trabajando, setTrabajando] = useState(false)
  const ocupado = useRef(false), hacer = useRef(onActualizar)
  hacer.current = onActualizar

  useEffect(() => {
    const el = area.current
    if (!el) return undefined
    let inicio = null, jala = null, va = 0
    const soltar = () => { inicio = null; jala = null; va = 0; setBaja(0) }
    const empieza = (e) => {
      if (ocupado.current || e.touches.length !== 1 || (caja.current?.scrollTop || 0) > 0 || !sePuede(e.target, el)) { inicio = null; return }
      inicio = { x: e.touches[0].clientX, y: e.touches[0].clientY }; jala = null
    }
    const mueve = (e) => {
      if (!inicio) return
      if (e.touches.length !== 1) { soltar(); return }
      const dx = e.touches[0].clientX - inicio.x, dy = e.touches[0].clientY - inicio.y
      jala ??= esJalon(dx, dy)
      if (jala === false) { inicio = null; return }
      if (!jala) return
      if ((caja.current?.scrollTop || 0) > 0) { soltar(); return }
      va = avance(dy); setBaja(va)
    }
    const termina = async () => {
      if (!inicio || va < LISTO) { soltar(); return }
      soltar()
      ocupado.current = true; setTrabajando(true)
      const espera = new Promise(ok => setTimeout(ok, MINIMO_MS))
      if (await hayVersionNueva()) { window.location.reload(); return }
      hacer.current()
      await espera
      ocupado.current = false; setTrabajando(false)
    }
    el.addEventListener('touchstart', empieza, { passive: true })
    // Siempre `passive`: si no, el celular espera a la página antes de mover cualquier
    // cosa y con la app ocupada el dedo se siente trabado. El rebote lo quita `main`.
    el.addEventListener('touchmove', mueve, { passive: true })
    el.addEventListener('touchend', termina)
    el.addEventListener('touchcancel', soltar)
    return () => { el.removeEventListener('touchstart', empieza); el.removeEventListener('touchmove', mueve); el.removeEventListener('touchend', termina); el.removeEventListener('touchcancel', soltar) }
  }, [area, caja])

  const y = trabajando ? LISTO : baja, listo = baja >= LISTO
  return (
    <>
      <span role="status" className="sr-only">{trabajando ? 'Actualizando' : ''}</span>
      <div aria-hidden="true" data-jalar={trabajando ? 'actualiza' : listo ? 'listo' : baja ? 'baja' : 'quieto'}
        className={cn('pointer-events-none fixed left-1/2 top-14 z-40 -ml-5 grid h-10 w-10 place-items-center rounded-full border border-ui-border bg-white shadow-lg', baja === 0 && 'transition-[transform,opacity] duration-200')}
        style={{ transform: `translateY(${y - 48}px)`, opacity: y ? Math.min(1, y / 40) : 0 }}>
        <RefreshCw size={19} className={cn(listo || trabajando ? 'text-brand-primary' : 'text-slate-400', trabajando && 'animate-spin')} style={trabajando ? undefined : { transform: `rotate(${y * 3}deg)` }} />
      </div>
    </>
  )
}
