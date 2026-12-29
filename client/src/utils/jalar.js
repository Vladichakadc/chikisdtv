// Bajar con el dedo para actualizar. La página se desplaza dentro de `main` y no en
// el documento, así que el navegador no reconoce el gesto (y desde el ícono no existe).
export const LISTO = 70      // px que baja el círculo para que al soltar actualice
const TOPE = 110, EMPIEZA = 8

// Cuánto baja el círculo: cada vez más duro, para que se sienta el límite
export const avance = (dy) => (dy <= 0 ? 0 : Math.min(TOPE, dy * 0.5))
// Hacia abajo y no de lado; null mientras no se sabe
export function esJalon(dx, dy) {
  if (Math.abs(dx) < EMPIEZA && Math.abs(dy) < EMPIEZA) return null
  return dy > 0 && dy > Math.abs(dx) * 1.5
}

// No cuando se toca una ventana, algo que se desplaza por dentro o un campo
export function sePuede(tocado, area, estilo = (e) => getComputedStyle(e)) {
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) return false
  for (let e = tocado; e && e !== area; e = e.parentElement) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) || e.getAttribute?.('role') === 'dialog') return false
    if (e.scrollTop > 0) return false
    if (estilo(e).position === 'fixed') return false
  }
  return true
}

// ¿Publicaron una versión nueva? Se compara el archivo principal de la página
const principal = (html) => html.match(/\/assets\/index-[\w-]+\.js/)?.[0] || null
export async function hayVersionNueva() {
  try {
    const actual = [...document.scripts].map(s => principal(s.src)).find(Boolean)
    const r = await fetch('/admin', { cache: 'no-store' })
    const nueva = r.ok ? principal(await r.text()) : null
    return !!(actual && nueva && actual !== nueva)
  } catch { return false }
}
