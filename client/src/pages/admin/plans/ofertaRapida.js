// Oferta rápida para un cliente nuevo: se marcan uno o varios planes y una o varias
// cantidades de pantallas, y va una opción por cada cruce. El precio parte del
// catálogo y se puede cambiar. De aquí salen la tarjeta y el texto: siempre dicen igual.
import { ICONO_CHIKI, MARCA_CLIENTE, PAGO_NEQUI, PAGO_LLAVE } from '../../../config/negocio'
import { formatCurrency, formatUSD } from '../../../utils/excelUtils'

export const INCLUYE = [
  { emoji: '✅', texto: '+800 canales HD, latinos y europeos' },
  { emoji: '⚽', texto: 'Deportes en vivo: fútbol nacional e internacional y NBA' },
  { emoji: '🎬', texto: 'Premium: HBO, Fox Premium y exclusivos de Epix y Starz' },
  { emoji: '🍿', texto: '+9.000 películas, series y estrenos 2026 de todas las plataformas: Netflix, Disney, Amazon, Apple TV, HBO y Hulu' },
  { emoji: '🔞', texto: 'Paquetes de adultos (opcionales)' },
]
export const SERVICIO = [
  { emoji: '🛠️', texto: 'Instalación y soporte personalizado por videollamada de WhatsApp — te dejamos todo funcionando' },
  { emoji: '📱', texto: 'Funciona en TV con sistema Android: TV Box, Watch ONN, celulares y tablets' },
  { emoji: '💡', texto: 'También en Fire Stick (Lite, HD y 4K), con actualizaciones que te enviamos constantemente' },
]

const entero = (v) => Math.round(Number(v) || 0)
const pantallasDe = (p) => Math.max(1, entero(p?.numeroPantallas))
export const textoPantallas = (n) => `${n} ${n === 1 ? 'pantalla' : 'pantallas'}`
const meses = (n) => `${n} ${n === 1 ? 'mes' : 'meses'}`

// Duración comercial por plan (mismos meses de regalo que el mensaje de renovación)
export function duracionOferta(plan) {
  const n = plan?.nombre || ''
  if (/mensual/i.test(n)) return { pagas: 1, gratis: 0, totalMeses: 1 }
  if (/semestral/i.test(n)) return { pagas: 6, gratis: 1, totalMeses: 7 }
  if (/anual/i.test(n)) return { pagas: 12, gratis: 2, totalMeses: 14 }
  if (/3\s*\+\s*1|mundial/i.test(n)) return { pagas: 3, gratis: 1, totalMeses: 4 }
  const dias = entero(plan?.duracionDias)
  return { pagas: 0, gratis: 0, totalMeses: dias >= 28 ? Math.round(dias / 30) : 0, dias }
}
export function textoDuracion(dur) {
  if (dur.dias != null) return dur.dias ? `${dur.dias} días` : ''
  return dur.gratis ? `${dur.pagas} meses + ${dur.gratis} de regalo` : meses(dur.pagas)
}

// Un plan por nombre, con su precio para cada cantidad de pantallas. “Plan Anual 2
// Pantallas” y “Plan Anual” son el mismo, y “2 Pantallas” de 30 días es el mensual;
// si dos tienen la misma cantidad, manda el de nombre más claro y el otro va aparte.
const SUFIJO = /[\s·-]*\d+\s*pantallas?\s*$/i
export function agruparPlanes(planes) {
  const filas = planes.filter(p => p.activo).map(p => {
    const completo = String(p.nombre || '').replace(/^plan\s+/i, '').trim() || 'Plan'
    const corto = completo.replace(SUFIJO, '').trim(), dias = entero(p.duracionDias)
    return { p, completo, n: pantallasDe(p), corto: corto || (dias >= 28 && dias <= 31 ? 'Mensual' : completo), orden: !corto ? 2 : corto === completo ? 0 : 1 }
  }).sort((a, b) => a.orden - b.orden || a.n - b.n || entero(a.p.precio) - entero(b.p.precio))
  const grupos = new Map()
  for (const { p, completo, corto, n } of filas) {
    const ocupado = (nombre) => grupos.get(nombre.toLowerCase())?.porPantallas[n]
    const nombre = ocupado(corto) ? completo : corto
    const clave = ocupado(nombre) ? `${nombre.toLowerCase()}#${p.id}` : nombre.toLowerCase() // repetido en el catálogo: se ven los dos
    if (!grupos.has(clave)) grupos.set(clave, { clave, nombre, modelo: { ...p, nombre }, porPantallas: {} })
    grupos.get(clave).porPantallas[n] = p
  }
  // De la duración más corta a la más larga, y luego por precio
  const largo = (g) => { const d = duracionOferta(g.modelo); return d.dias ?? d.totalMeses * 30 }
  return [...grupos.values()].sort((a, b) => largo(a) - largo(b) || entero(a.modelo.precio) - entero(b.modelo.precio))
}
export const cantidadesDe = (grupos) => [...new Set(grupos.flatMap(g => Object.keys(g.porPantallas).map(Number)))].sort((a, b) => a - b)
export const grupoDe = (grupos, plan) => grupos.find(g => Object.values(g.porPantallas).some(p => p.id === plan?.id)) || grupos[0]

// Marca o quita; siempre queda al menos una opción marcada
export function alternar(elegidas, valor) {
  const nuevas = elegidas.includes(valor) ? elegidas.filter(x => x !== valor) : [...elegidas, valor]
  return nuevas.length ? nuevas : elegidas
}

// Una opción por cada plan y cantidad de pantallas marcados. Sin precio en el catálogo
// ni escrito a mano, `precio` es null: se ve para poder escribirlo, pero no se envía.
export function opcionesOferta(grupos, claves, pantallas, precios = {}) {
  return [...pantallas].sort((a, b) => a - b).flatMap(n => grupos.filter(g => claves.includes(g.clave))
    // Un plan llamado “3 Pantallas” no existe con otra cantidad
    .filter(g => g.porPantallas[n] || !/pantalla/i.test(g.nombre))
    .map(g => {
      const id = `${g.clave}|${n}`, catalogo = entero(g.porPantallas[n]?.precio) || null, escrito = entero(precios[id])
      const precio = escrito > 0 ? escrito : catalogo, dur = duracionOferta({ ...(g.porPantallas[n] || g.modelo), nombre: g.nombre })
      return { id, nombre: g.nombre, pantallas: n, dur, catalogo, precio, negociado: escrito > 0 && escrito !== catalogo, porMes: precio && dur.totalMeses > 1 ? precio / dur.totalMeses : null }
    }))
}
export const precioEn = (moneda, trm) => (cop) => (moneda === 'USD' ? (trm > 0 ? `USD ${formatUSD(cop / trm)}` : 'USD —') : formatCurrency(Math.round(cop)))

// [[pantallas, opciones], …] con el número que el cliente puede responder
export function porPantallas(ofrecidas) {
  const grupos = new Map()
  ofrecidas.forEach((o, i) => { if (!grupos.has(o.pantallas)) grupos.set(o.pantallas, []); grupos.get(o.pantallas).push({ ...o, numero: i + 1 }) })
  return [...grupos]
}

const NUMEROS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟']
export function mensajeOferta(ofrecidas, { moneda = 'COP', trm }) {
  const precioDe = precioEn(moneda, trm), varias = ofrecidas.length > 1
  const pagos = [`📲 Nequi: ${PAGO_NEQUI}`, `🔑 Llave BreB: ${PAGO_LLAVE}`]
  const paypal = '🌎 PayPal (pagos internacionales)'
  const una = (o) => [`💰 *${/^plan\b/i.test(o.nombre) ? '' : 'Plan '}${o.nombre}: ${precioDe(o.precio)}*`,
    [textoPantallas(o.pantallas), textoDuracion(o.dur), o.porMes && `sale a ${precioDe(o.porMes)}/mes`].filter(Boolean).join(' · ')].join('\n')
  const linea = (o) => [`${NUMEROS[o.numero - 1] || `${o.numero}.`} *${o.nombre}* — *${precioDe(o.precio)}*`,
    `     ${[textoDuracion(o.dur) + (o.dur.gratis ? ' 🎁' : ''), o.porMes && `sale a ${precioDe(o.porMes)}/mes`].filter(Boolean).join(' · ')}`].join('\n').trimEnd()
  const precios = varias
    ? ['💰 *Elige tu plan:*', ...porPantallas(ofrecidas).map(([n, l]) => [`📺 *${textoPantallas(n)}*`, ...l.map(linea)].join('\n'))].join('\n\n')
    : ofrecidas.map(una).join('')
  return [
    `${ICONO_CHIKI} *${MARCA_CLIENTE} — Servicio de IPTV*\nToda la tele y el streaming en un solo servicio:`,
    INCLUYE.map(i => `${i.emoji} ${i.texto}`).join('\n'),
    SERVICIO.map(s => `${s.emoji} ${s.texto}`).join('\n'),
    precios,
    `Medios de pago:\n${(moneda === 'USD' ? [paypal, ...pagos] : [...pagos, paypal]).join('\n')}`,
    varias ? '¿Cuál activamos? Respóndeme con el número de la opción y en minutos estás viendo todo. 😉' : '¿Activamos el tuyo? Escríbeme y en minutos estás viendo todo. 😉',
  ].filter(Boolean).join('\n\n')
}
