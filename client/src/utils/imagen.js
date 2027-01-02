// Convertir un bloque de la pantalla en imagen y compartirla, sin que la pantalla
// se quede esperando: todo tiene un límite de tiempo.
//  · html-to-image incrusta en CADA imagen todos los archivos de la letra que ve en
//    la hoja de Google (cirílico, griego, vietnamita… y uno por grosor). En un
//    celular eso congela la página: aquí van solo las letras que usa el español.
//  · En el iPhone, navigator.share a veces no contesta nunca al volver de WhatsApp.
import * as htmlToImage from 'html-to-image'

const LIMITE_IMAGEN = 15000, LIMITE_LETRA = 4000

export const conLimite = (promesa, ms, mensaje) => {
  let t
  return Promise.race([promesa, new Promise((_, no) => { t = setTimeout(() => no(new Error(mensaje)), ms) })]).finally(() => clearTimeout(t))
}

// De la hoja de Google, un solo bloque por archivo: el del español (latin básico)
export function letrasNecesarias(css, familias) {
  const archivos = new Map()
  for (const [, b] of css.matchAll(/@font-face\s*{([^}]*)}/g)) {
    const familia = b.match(/font-family:\s*['"]?([^'";]+)/)?.[1].trim(), url = b.match(/url\(([^)]+)\)/)?.[1].replace(/['"]/g, '')
    if (!url || !familias.includes(familia) || !/unicode-range:\s*U\+0000-00FF/i.test(b)) continue
    const grosor = Number(b.match(/font-weight:\s*(\d+)/)?.[1]) || 400, antes = archivos.get(url)
    archivos.set(url, { familia, url, min: Math.min(grosor, antes?.min ?? grosor), max: Math.max(grosor, antes?.max ?? grosor) })
  }
  return [...archivos.values()]
}

const aTexto = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob) })
const guardadas = new Map()
async function letras(familias) {
  const clave = familias.join()
  if (!guardadas.has(clave)) {
    const pide = (async () => {
      const hoja = document.querySelector('link[href*="fonts.googleapis.com/css"]')?.href
      if (!hoja) return ''
      const l = letrasNecesarias(await (await fetch(hoja)).text(), familias)
      const caras = await Promise.all(l.map(async f => `@font-face{font-family:'${f.familia}';font-weight:${f.min === f.max ? f.min : `${f.min} ${f.max}`};src:url(${await aTexto(await (await fetch(f.url)).blob())}) format('woff2')}`))
      return caras.join('')
    })()
    guardadas.set(clave, pide)
    pide.catch(() => guardadas.delete(clave))
  }
  // Sin internet para la letra, la imagen sale con la del equipo
  return conLimite(guardadas.get(clave), LIMITE_LETRA, 'letra').catch(() => '')
}

export async function aImagen(el, { familias = ['Inter'], limite = LIMITE_IMAGEN, ...opciones } = {}) {
  const fontEmbedCSS = await letras(familias)
  const blob = await conLimite(htmlToImage.toBlob(el, { pixelRatio: 2, backgroundColor: '#ffffff', filter: (n) => !n.dataset?.sinImagen && !n.classList?.contains('recharts-tooltip-wrapper'), ...opciones, fontEmbedCSS }), limite, 'La imagen se demoró demasiado. Inténtalo otra vez.')
  if (!blob) throw new Error('No se pudo generar la imagen.')
  return blob
}

export const puedeCompartir = (nav = navigator) => {
  try { return typeof nav.canShare === 'function' && nav.canShare({ files: [new File([''], 'prueba.png', { type: 'image/png' })] }) } catch { return false }
}

// Copia la imagen ya lista, para pegarla en un chat. El límite es porque en algunos
// celulares el portapapeles se queda esperando un permiso que nunca se muestra
export async function copiarImagen(blob, nav = navigator, Item = globalThis.ClipboardItem) {
  if (!blob || !Item || typeof nav.clipboard?.write !== 'function') return false
  try {
    await conLimite(nav.clipboard.write([new Item({ 'image/png': blob })]), 3000, 'portapapeles')
    return true
  } catch { return false }
}

// Abre la hoja de compartir. Se llama directo en el toque, sin esperar nada antes.
// 'enviada' | 'cancelada' | 'guardar': el equipo no la dejó abrir, se ofrece guardarla
export async function compartirImagen(blob, nombre, title, nav = navigator) {
  try {
    await nav.share({ files: [new File([blob], nombre, { type: 'image/png' })], title })
    return 'enviada'
  } catch (e) { return e?.name === 'AbortError' ? 'cancelada' : 'guardar' }
}
