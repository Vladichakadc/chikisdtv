// Al publicar una versión nueva, una pestaña que ya estaba abierta pide archivos
// que ya no existen. Se arregla recargando, pero solo una vez: si el problema es
// otro, la página no debe quedar recargándose sin parar.
const CLAVE = 'chikisdtv:recarga', ESPERA_MS = 30 * 1000
const DE_VERSION = /dynamically imported module|module script failed|preload css|loading (css )?chunk/i
export const faltaArchivo = (e) => DE_VERSION.test(String(e?.message || e || ''))

export function recargarUnaVez(ahora = Date.now()) {
  if (navigator.onLine === false) return false // sin internet solo empeora
  try {
    if (ahora - Number(sessionStorage.getItem(CLAVE) || 0) < ESPERA_MS) return false
    sessionStorage.setItem(CLAVE, String(ahora))
  } catch { return false } // sin memoria no hay cómo saber si ya se recargó
  window.location.reload()
  return true
}
