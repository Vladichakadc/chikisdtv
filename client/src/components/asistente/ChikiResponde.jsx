import { useEffect, useRef, useState } from 'react'
import { cn } from '../../utils/cn'
import Chiki from './Chiki'
import { chikiVisible } from './chikiVisible'
import { FIESTA_MS, GESTO_MS, celebrar, gestoDe } from './gestos'
import { temporadaDe } from './temporada'

// El gesto de la última respuesta, por unos segundos. Dos respuestas juntas
// hacen un solo gesto, y si una se celebra manda la fiesta
export function useGesto(respuestas, clave) {
  const [gesto, setGesto] = useState(null), anterior = useRef(null)
  useEffect(() => {
    setGesto(null) // una pregunta nueva corta el gesto anterior
    if (!respuestas.length || !chikiVisible()) return undefined
    const m = respuestas.find(r => r.festejo) || respuestas.at(-1), g = gestoDe(m, anterior.current)
    anterior.current = g
    setGesto(g)
    if (m.festejo) celebrar(m.festejo.texto)
    const t = setTimeout(setGesto, g === 'fiesta' ? FIESTA_MS : g === 'baila' ? 6000 : GESTO_MS, null)
    return () => clearTimeout(t)
  }, [clave]) // eslint-disable-line react-hooks/exhaustive-deps
  return gesto
}

// Chiki mientras el chat está abierto, siempre fuera de la conversación. En el
// computador, parado al lado del panel; en el celular el chat ocupa todo, así que
// solo se asoma sobre la caja de escribir mientras hace el gesto.
export function ChikiAlLado({ gesto, haciendo }) {
  return (
    <div aria-hidden="true" data-chiki-chat className="pointer-events-none fixed bottom-0 right-[calc(1.25rem+390px+3rem)] z-30 hidden h-[130px] w-[104px] print:hidden md:block">
      <Chiki viva estado={gesto || haciendo} traje={temporadaDe()} className="h-full w-full drop-shadow-md" />
    </div>
  )
}
export function ChikiSeAsoma({ gesto }) {
  const ultimo = useRef('saluda')
  if (gesto) ultimo.current = gesto // mientras se agacha sigue con la misma cara
  return (
    <div aria-hidden="true" className="pointer-events-none absolute bottom-full right-10 h-[96px] w-[76px] [clip-path:inset(-60px_-60px_0_-60px)] md:hidden">
      <div className={cn('h-full w-full transition-transform duration-300 ease-out', gesto ? 'translate-y-2' : 'translate-y-[150%]')}>
        <Chiki viva={!!gesto} estado={ultimo.current} traje={temporadaDe()} className="h-full w-full drop-shadow-md" />
      </div>
    </div>
  )
}
