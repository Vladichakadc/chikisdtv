// Oferta de regreso para un cliente dado de baja (plan de retención).
//
// Reglas (alineadas con buenas prácticas de win-back):
//   · Mensual, semestral y anual para una, dos o tres pantallas: se marcan los que
//     se quieran y va una opción por cada cruce. Se abre con las que tenía. Semestral y anual llevan los meses de regalo de
//     siempre (6+1 y 12+2), así que el valor por mes baja de verdad.
//   · Si el cliente pagaba menos que el catálogo actual en esa misma
//     modalidad, se le respeta su precio de siempre.
//   · Cada precio se puede escribir a mano (uno negociado). Entonces no se le aplica
//     el descuento, y el mensaje solo habla de descuento o de precio normal si es verdad.
//   · Una sola estrategia agresiva para todos (ESTRATEGIA): descuento máximo
//     (30 %, el tope para no enseñar a cancelar por rebaja), plan anual
//     destacado y fecha límite corta. El mensaje solo promete lo que el
//     servicio ya incluye.
import { ICONO_CHIKI, MARCA_CLIENTE, PAGO_NEQUI, PAGO_LLAVE } from '../../../config/negocio'

export const MODALIDADES = [
  { clave: 'mensual', nombre: 'Mensual', patron: /mensual/i, pagas: 1, regalo: 0 },
  { clave: 'semestral', nombre: 'Semestral', patron: /semestral/i, pagas: 6, regalo: 1 },
  { clave: 'anual', nombre: 'Anual', patron: /anual/i, pagas: 12, regalo: 2 },
]
const DESCUENTO_MAXIMO_VALOR = 30
export const DESCUENTO_MAXIMO = DESCUENTO_MAXIMO_VALOR

// Estrategia única y agresiva para todos los clientes, sin importar el motivo:
// el descuento más alto permitido, el plan anual destacado (el de menor valor
// por mes, con 2 meses de regalo) y una ventana corta de 3 días.
export const ESTRATEGIA = {
  descuento: DESCUENTO_MAXIMO_VALOR,
  recomendado: 'anual',
  vigenciaDias: 3,
}
export const estrategiaDe = () => ESTRATEGIA

const pesos = (v) => `$${Math.round(Number(v) || 0).toLocaleString('es-CO')}`
export const redondear500 = (v) => Math.round((Number(v) || 0) / 500) * 500
export const modalidadDe = (tipoPlan) => MODALIDADES.find(m => m.patron.test(String(tipoPlan || '')))?.clave || null

// Precio del catálogo activo para una modalidad y número de pantallas
export function precioCatalogo(planes, modalidad, pantallas) {
  const m = MODALIDADES.find(x => x.clave === modalidad)
  const candidatos = (planes || []).filter(p => m.patron.test(p.nombre) && Number(p.precio) > 0)
  const exacto = candidatos.find(p => (Number(p.numeroPantallas) || 1) === pantallas)
  return exacto ? Math.round(Number(exacto.precio)) : null
}

// Con 3 pantallas la cuenta es solo del cliente: así la registran Pagos y el Planificador
export const PANTALLAS = [1, 2, 3]
export const nombrePantallas = (n) => `${n} ${n === 1 ? 'pantalla' : 'pantallas'}${n === 3 ? ' (cuenta dedicada)' : ''}`
export const pantallasDe = (candidato) => Math.max(1, Number(candidato.pantallas) || 1)
// Las que se pueden ofrecer: 1, 2, 3 y, si tenía más, las suyas
export const pantallasPosibles = (candidato) => [...new Set([...PANTALLAS, pantallasDe(candidato)])].sort((a, b) => a - b)

// Precios base (sin descuento) de las tres modalidades para ese número de pantallas.
// Su precio de siempre solo vale para las pantallas que tenía
export function preciosBase(candidato, planes, pantallas = pantallasDe(candidato)) {
  const ultima = candidato.ultimaVenta
  const modUltima = modalidadDe(ultima?.tipoPlan || candidato.tipoPlan)
  const base = {}
  const respetado = {}
  for (const m of MODALIDADES) {
    let p = precioCatalogo(planes, m.clave, pantallas)
    if (pantallas === pantallasDe(candidato) && m.clave === modUltima && ultima?.precioVenta > 0 && (p == null || ultima.precioVenta < p)) {
      p = Math.round(ultima.precioVenta)
      respetado[m.clave] = true
    }
    base[m.clave] = p
  }
  return { base, respetado, pantallas, modUltima }
}

const fechaLarga = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })
export function sumarDias(iso, n) {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + n)
  return d.toLocaleDateString('en-CA')
}
// La oferta vence con el día de Colombia, como la guarda el servidor. Con la fecha del
// celular, en Honduras después de las 11 p. m. "hoy" ya sería ayer y no se guardaría
export const hoyColombia = (ahora = new Date()) => ahora.toLocaleDateString('en-CA', { timeZone: 'America/Bogota' })
const primerNombre = (c) => String(c.nombre || c.nickname || '').trim().split(/\s+/)[0] || ''

export const claveOpcion = (pantallas, modalidad) => `${pantallas}-${modalidad}`

// Arma la oferta completa: opciones con precios y el texto para WhatsApp.
//   ofrecer   → planes marcados (sin él, todos)
//   pantallas → cantidades marcadas (sin ella, las que tenía el cliente)
//   precios   → { '2-anual': 120000 } escritos a mano; mandan sobre el calculado
// `opciones` trae cada cruce, también los que no tienen precio (precio null), para poder
// escribirlo; `ofrecidas` solo los que van en el mensaje. ⭐ es una sola de estas.
export function construirOferta(candidato, planes, { descuento, vigenciaDias = 7, recomendado, ofrecer = null, pantallas = null, precios = {}, hoy }) {
  const d = Math.min(DESCUENTO_MAXIMO, Math.max(0, Number(descuento) || 0)), suyas = pantallasDe(candidato)
  const cantidades = pantallas?.length ? [...pantallas].sort((a, b) => a - b) : [suyas]
  const opciones = cantidades.flatMap((cuantas) => {
    const { base, respetado, modUltima } = preciosBase(candidato, planes, cuantas)
    return MODALIDADES.map(m => {
      const precioBase = base[m.clave] > 0 ? Math.round(base[m.clave]) : null
      const sugerido = precioBase == null ? null : d ? redondear500(precioBase * (1 - d / 100)) : precioBase
      const id = claveOpcion(cuantas, m.clave), escrito = Math.round(Number(precios[id])) || 0
      const precio = escrito > 0 ? escrito : sugerido, meses = m.pagas + m.regalo
      return {
        id, clave: m.clave, nombre: m.nombre, pagas: m.pagas, regalo: m.regalo, meses, pantallas: cuantas,
        precioBase, sugerido, precio, negociado: escrito > 0 && escrito !== sugerido,
        ahorroDescuento: precioBase && precio ? Math.max(0, precioBase - precio) : 0, porMes: precio ? Math.round(precio / meses) : null,
        // Ahorro frente a pagar mes a mes los mismos meses al precio mensual normal
        ahorroVsMensual: precio && base.mensual > 0 && m.clave !== 'mensual' ? Math.max(0, Math.round(base.mensual) * meses - precio) : 0,
        respetado: !!respetado[m.clave] && !(escrito > 0 && escrito !== sugerido), ultimo: m.clave === modUltima,
        ofrecido: (!ofrecer || ofrecer.includes(m.clave)) && precio > 0,
      }
    })
  })
  const ofrecidas = opciones.filter(o => o.ofrecido)
  // La destacada: el plan elegido, en las pantallas que tenía si también se le ofrecen
  const orden = [...ofrecidas].sort((a, b) => (b.pantallas === suyas) - (a.pantallas === suyas))
  const destacada = orden.find(o => o.clave === recomendado) || orden.find(o => o.ultimo) || orden[0] || null
  for (const o of opciones) o.recomendado = o === destacada

  const validoHasta = sumarDias(hoy || hoyColombia(), vigenciaDias)
  // vigenciaDias 0: vence hoy mismo
  const mensaje = mensajeOferta({ candidato, opciones: ofrecidas, descuento: d, validoHasta, soloHoy: vigenciaDias === 0 })
  return { opciones, ofrecidas, descuento: d, validoHasta, mensaje, cantidades }
}

// Marca o quita una cantidad de pantallas: siempre queda al menos una
export function alternarPantallas(elegidas, n) {
  const nuevas = elegidas.includes(n) ? elegidas.filter(x => x !== n) : [...elegidas, n]
  return nuevas.length ? nuevas.sort((a, b) => a - b) : elegidas
}

// Así queda en el historial: "Mensual, Anual · 1 y 2 pantallas"
export function resumenOfrecido(ofrecidas) {
  const planes = [...new Set(ofrecidas.map(o => o.nombre))], n = [...new Set(ofrecidas.map(o => o.pantallas))]
  return planes.length ? `${planes.join(', ')} · ${n.join(', ').replace(/, (\d+)$/, ' y $1')} ${n.length === 1 && n[0] === 1 ? 'pantalla' : 'pantallas'}` : ''
}

// Marca o quita un plan de la oferta: siempre queda al menos uno, en el orden de siempre
export function alternarModalidad(elegidas, clave) {
  const nuevas = elegidas.includes(clave) ? elegidas.filter(c => c !== clave) : [...elegidas, clave]
  return nuevas.length ? MODALIDADES.map(m => m.clave).filter(c => nuevas.includes(c)) : elegidas
}

const NUMEROS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣']
export function mensajeOferta({ candidato, opciones, descuento, validoHasta, soloHoy = false }) {
  const nombre = primerNombre(candidato)
  const cantidades = [...new Set(opciones.map(o => o.pantallas))], unaSola = cantidades.length === 1
  const ultimo = candidato.ultimaVenta?.tipoPlan || (candidato.tipoPlan !== 'Sin plan' ? candidato.tipoPlan : null)
  // "para tu pantalla" solo si son las que tenía
  const suyas = unaSola && cantidades[0] === pantallasDe(candidato)
  const para = !unaSola || !opciones.length ? '' : suyas ? ` para ${cantidades[0] === 1 ? 'tu pantalla' : `tus ${nombrePantallas(cantidades[0])}`}` : ` para ${nombrePantallas(cantidades[0])}`

  // Con precios negociados solo se promete lo que es cierto en TODAS las opciones
  const rebaja = opciones.length > 0 && opciones.every(o => o.ahorroDescuento > 0)
  const conDescuento = descuento > 0 && opciones.length > 0 && opciones.every(o => !o.negociado && o.ahorroDescuento > 0)
  const elMasAlto = conDescuento && descuento === DESCUENTO_MAXIMO
  const cuando = soloHoy ? '*hoy*' : 'en estos días'
  const gancho = `Te extrañamos 💔 y queremos que vuelvas YA: si regresas ${cuando}, te damos ${elMasAlto ? 'nuestro *descuento de regreso más alto*' : rebaja ? 'un *precio especial de regreso*' : 'una *propuesta hecha para ti*'}.`

  // Con un solo plan no hay nada que numerar, comparar ni elegir
  const varios = opciones.length > 1
  const linea = (o, i) => {
    const titulo = o.regalo ? `*${o.nombre}* (${o.pagas} meses + ${o.regalo} de regalo 🎁)` : `*${o.nombre}*`
    const precio = o.ahorroDescuento > 0 ? `~${pesos(o.precioBase)}~ *${pesos(o.precio)}*` : `*${pesos(o.precio)}*`
    const extra = [
      o.meses > 1 ? `sale a ${pesos(o.porMes)}/mes` : null,
      o.respetado ? 'tu precio de siempre' : null,
    ].filter(Boolean).join(' · ')
    return `${varios ? NUMEROS[i] || `${i + 1}.` : '👉'} ${titulo} — ${precio}${extra ? `\n     ${extra}` : ''}${varios && o.recomendado ? '  ⭐ *Recomendado*' : ''}`
  }
  // Con varias cantidades de pantallas va un bloque por cada una y la numeración sigue
  const lineas = unaSola || !opciones.length ? opciones.map(linea).join('\n')
    : cantidades.map(n => [`📺 *${nombrePantallas(n)}*`, ...opciones.map((o, i) => (o.pantallas === n ? linea(o, i) : null)).filter(Boolean)].join('\n')).join('\n\n')

  const mejorAhorro = opciones.reduce((m, o) => (o.ahorroVsMensual > (m?.ahorroVsMensual || 0) ? o : m), null)
  const luego = rebaja ? (soloHoy ? ' Mañana vuelve al precio normal.' : ' Después vuelve al precio normal.') : ''

  return [
    `¡Hola${nombre ? ` ${nombre}` : ''}! ${ICONO_CHIKI} Te saluda *${MARCA_CLIENTE}* 📺`,
    gancho,
    `${ultimo ? `Tu último plan con nosotros fue el *${ultimo}*. ` : ''}Para que vuelvas, te preparamos una *oferta especial de regreso*${conDescuento ? ` con *${descuento}% de descuento*` : ''}${para}:`,
    lineas,
    mejorAhorro ? `💡 Con el plan ${mejorAhorro.nombre.toLowerCase()}${unaSola ? '' : ` de ${nombrePantallas(mejorAhorro.pantallas)}`} ahorras ${pesos(mejorAhorro.ahorroVsMensual)} frente a pagar mes a mes.` : null,
    '✨ Incluye +800 canales HD, deportes en vivo y +9.000 películas y series.\n🛠️ Te dejamos todo funcionando con soporte por videollamada de WhatsApp.',
    `💳 *Para activar, consigna a:*\n📲 Nequi: ${PAGO_NEQUI}\n🔑 Llave BreB: ${PAGO_LLAVE}\n🌎 PayPal (pagos internacionales)`,
    `⏳ *Solo ${soloHoy ? 'por hoy,' : 'hasta el'} ${fechaLarga(validoHasta)}.*${luego}`,
    `Respóndeme *VUELVO*${varios ? (unaSola ? ' con el plan que prefieres' : ' con el número de la opción que prefieres') : ''} y envíame el comprobante: te reactivo hoy mismo. 😉`,
  ].filter(Boolean).join('\n\n')
}
