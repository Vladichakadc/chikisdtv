// Lee el archivo de contactos (.vcf) que exporta el celular y lo cruza con los
// clientes. Todo ocurre en el navegador: la agenda no se envía ni se guarda.
import { normalizarTelefono } from '../../../utils/telefono'
import { formatoTelefono } from './resumenClientes'

const txt = (v) => String(v ?? '').trim()
const digitos = (v) => txt(v).replace(/\D/g, '')
// "+57 " solo (el indicativo que pone el formulario) no es un teléfono
const lleno = (v) => digitos(v).length > 4

const VACIAS = new Set(['de', 'del', 'la', 'las', 'los', 'y'])
const palabras = (s) => [...new Set(txt(s).replace(/(\p{Ll}{3,})(\p{Lu})/gu, '$1 $2').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .split(/[^\p{L}\p{N}]+/u).filter(p => p && !VACIAS.has(p)))]

// Cómo suena: Ramírez/Ramires, Nelly/Neli, Vélez/Belez
const sonido = (p) => p.replace(/h/g, '').replace(/v/g, 'b').replace(/z|c(?=[ei])/g, 's').replace(/qu(?=[ei])|c(?!h)/g, 'k').replace(/ll|y/g, 'i').replace(/(.)\1/g, '$1')
// Lo que se agrega al guardar a un cliente y no es parte de su nombre
const NEGOCIO = /^(ma[gj]i(s|d|t|st|dt)\w{0,3}|flujo\w*|fluko\w*|flow\w*|tv\w?|iptv\w*|fire\w*|stick|cliente?s?|cl|pantallas?|perfil(es)?|cuentas?|plan|mes(es)?|mensual|anual|semestral|preventas?|ventas?|revendedora?|nuev[oa]|whatsapp|wp|\d{1,4}|colombia|espana|usa|eeuu|mexico|chile|peru|ecuador|panama|bogota|medellin|cali)$/
// "Esposa Ana Ruiz" no es Ana Ruiz: lo confirma la persona
const PARENTESCO = /^(espos[oa]|mam[ai]|pap[ai]|mami|papi|madre|padre|hij[oa]s?|herman[oa]s?|ti[oa]|prim[oa]|suegr[oa]|cunad[oa]|novi[oa]|abuel[oa]|sobrin[oa]|niet[oa]|amig[oa]|vecin[oa]|ex)$/

const quitarEscapes = (s) => s.replace(/\\n/gi, ' ').replace(/\\([,;:\\])/g, '$1')
function deQuotedPrintable(s) {
  const bytes = []
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '=' && /^[0-9A-F]{2}$/i.test(s.slice(i + 1, i + 3))) { bytes.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2 }
    else bytes.push(...new TextEncoder().encode(s[i]))
  }
  return new TextDecoder().decode(new Uint8Array(bytes))
}

// → [{ nombre, telefonos: [{ numero, celular }] }]; solo contactos con teléfono
export function leerVcf(contenido) {
  const contactos = []
  let actual = null, previa = null
  const cerrarLinea = () => {
    if (!previa || !actual) { previa = null; return }
    const corte = previa.indexOf(':')
    const cabeza = previa.slice(0, corte).toUpperCase()
    let valor = previa.slice(corte + 1)
    previa = null
    if (corte < 1) return
    const campo = cabeza.split(';')[0].replace(/^.*\./, '')
    if (!['FN', 'N', 'ORG', 'TEL'].includes(campo)) return
    if (cabeza.includes('QUOTED-PRINTABLE')) valor = deQuotedPrintable(valor)
    if (campo === 'TEL') {
      const numero = quitarEscapes(valor).replace(/^tel:/i, '').replace(/;.*$/, '').trim()
      if (digitos(numero).length >= 7) actual.telefonos.push({ numero, celular: /CELL|IPHONE|MOBILE/.test(cabeza) })
    } else if (campo === 'N') {
      const [apellido, nombre, segundo] = valor.split(/(?<!\\);/).map(x => quitarEscapes(x).trim())
      actual.n = [nombre, segundo, apellido].filter(Boolean).join(' ')
    } else actual[campo.toLowerCase()] = quitarEscapes(valor).replace(/;/g, ' ').trim()
  }
  for (const linea of String(contenido || '').split(/\r\n|\r|\n/)) {
    // Una línea larga sigue en la siguiente: con espacio al inicio o "=" al final
    if (previa !== null && /^[ \t]/.test(linea)) { previa += linea.slice(1); continue }
    if (previa !== null && previa.endsWith('=') && /QUOTED-PRINTABLE/i.test(previa.split(':')[0])) { previa = previa.slice(0, -1) + linea; continue }
    cerrarLinea()
    if (/^BEGIN:VCARD\s*$/i.test(linea)) actual = { telefonos: [] }
    else if (/^END:VCARD\s*$/i.test(linea)) {
      if (actual?.telefonos.length) {
        const vistos = new Set()
        const telefonos = actual.telefonos.filter(t => { const d = digitos(t.numero); return !vistos.has(d) && vistos.add(d) }).sort((a, b) => b.celular - a.celular)
        contactos.push({ nombre: actual.fn || actual.n || actual.org || 'Sin nombre', telefonos })
      }
      actual = null
    } else if (actual) previa = linea
  }
  return contactos
}

const mismoNumero = (a, b) => !!a && !!b && (a === b || (Math.min(a.length, b.length) >= 8 && (a.endsWith(b) || b.endsWith(a))))

// Cada teléfono del contacto como quedaría en la ficha de ese cliente
export function opcionesDe(contacto, pais) {
  return contacto.telefonos.map(t => {
    const { numero, conIndicativo, origen } = normalizarTelefono(t.numero, pais)
    // Un número guardado sin "+" de un cliente de otro país puede ser de aquí
    // o de allá: se propone, pero lo confirma la persona.
    const seguro = conIndicativo && (origen !== 'pais' || normalizarTelefono(t.numero).numero === numero)
    return { contacto: contacto.nombre, original: t.numero, numero, formato: conIndicativo ? formatoTelefono(`+${numero}`, pais) : '', valido: conIndicativo, seguro }
  })
}

// 4: igual · 3: coinciden nombre y apellido (sobran palabras como "Magistv" o un
// segundo nombre) · 2: parecido, pero cada uno trae algo distinto o es un
// familiar · 1: solo coincide el nombre · 0: nada
function parecido(cl, c) {
  const enContacto = (p) => c.sonidos.includes(sonido(p))
  const comunes = cl.palabras.filter(enContacto)
  if (!comunes.length) return 0
  const suyos = cl.palabras.map(sonido)
  const sobran = c.palabras.filter((p, i) => !suyos.includes(c.sonidos[i]))
  const extra = sobran.filter(p => !NEGOCIO.test(p))
  const faltan = cl.palabras.length - comunes.length
  const completo = cl.apellido.length ? cl.nombre.some(enContacto) && cl.apellido.some(enContacto) : comunes.length > 1
  if (completo && comunes.length > 1) {
    if (extra.some(p => PARENTESCO.test(p)) || (faltan && extra.length)) return 2
    return faltan || sobran.length ? 3 : 4
  }
  // Un solo dato en común: sirve de pista si el contacto no dice otro apellido
  return !extra.length && enContacto(cl.palabras[0]) ? 1 : 0
}

const deNegocio = (c) => c.palabras.some(p => /^(ma[gj]i|flu[jk]o|i?ptv)/.test(p))

// De varios números, el único celular colombiano; los fijos no tienen WhatsApp
const unCelular = (l) => { const c = l.filter(o => /^573\d{9}$/.test(o.numero)); return c.length === 1 && l.every(o => o === c[0] || /^5760\d{8}$/.test(o.numero)) ? c[0] : null }

// Pistas para elegir a mano: mismo apellido, mismo nombre o las primeras 4
// letras iguales. Nunca se marcan solas. Una palabra rara en la agenda dice más
// que un "Juan" o un "Gómez", así que sube. [puntos, por qué]
const inicio = (p) => (p.length >= 4 ? p.slice(0, 4) : null)
function pista(cl, c, frecuencia) {
  const igual = (l) => Math.max(0, ...l.map(sonido).filter(p => c.pistas.has(p)).map(p => 3 / frecuencia.get(p))), empieza = (l) => l.some(p => c.inicios.has(inicio(p)))
  // Con todo escrito en el nombre, lo que sigue al primero hace de apellido
  const nombre = cl.apellido.length ? cl.nombre : cl.nombre.slice(0, 1), apellido = cl.apellido.length ? cl.apellido : cl.nombre.slice(1)
  const ra = igual(apellido), rn = igual(nombre)
  const a = ra ? 5 + ra : empieza(apellido) ? 3 : 0, n = rn ? 4 + rn : empieza(nombre) ? 2 : 0
  if (!a && !n) return null
  const porque = ra && rn ? 'Coinciden nombre y apellido' : ra ? 'Coincide el apellido' : rn ? 'Coincide el nombre' : 'Empieza con las mismas letras'
  return [a + n + (deNegocio(c) ? 1 : 0), porque]
}
const MAX_POSIBLES = 40
function posiblesDe(claves, agenda, f, dueno, frecuencia) {
  const vistos = new Set(f.opciones.map(o => o.numero))
  return agenda.map(c => [c, pista(claves, c, frecuencia)]).filter(([, p]) => p).sort((x, y) => y[1][0] - x[1][0] || x[0].nombre.localeCompare(y[0].nombre, 'es'))
    .flatMap(([c, [, porque]]) => opcionesDe(c, f.pais).map(o => ({ ...o, porque, deOtro: dueno.get(o.numero)?.nombre || '' })))
    .filter(o => o.valido && !vistos.has(o.numero) && vistos.add(o.numero))
    .sort((x, y) => !!x.deOtro - !!y.deOtro).slice(0, MAX_POSIBLES)
}

// clientes: filas de la Tabla Clientes; cuentas: { customerId: phone }.
// listos y distintos (ya tienen otro número) traen `marcado` cuando coinciden
// nombre y apellido sin dudas; revisar → hay que mirarlos; posibles → solo pistas; sin → no se
// encontró; iguales → el número ya está bien.
export function cruzar(contactos, clientes, cuentas = {}) {
  const agenda = contactos.map(c => { 
    const p = palabras(c.nombre), suyas = p.filter(x => !NEGOCIO.test(x) && !PARENTESCO.test(x))
    return { ...c, palabras: p, sonidos: p.map(sonido), pistas: new Set(suyas.map(sonido)), inicios: new Set(suyas.map(inicio).filter(Boolean)) }
  })
  const frecuencia = new Map()
  for (const c of agenda) for (const p of c.pistas) frecuencia.set(p, (frecuencia.get(p) || 0) + 1)
  const filas = clientes.map(r => {
    const id = txt(r.customerId), phone = txt(cuentas[id]), movil = txt(r.movil)
    const actual = lleno(phone) ? phone : lleno(movil) ? movil : ''
    const nombre = [r.nombre, r.apellido].map(txt).filter(Boolean).join(' ')
    return { id, nombre: nombre || id, pais: txt(r.pais), movil, phone, actual, numeroActual: actual ? normalizarTelefono(actual, r.pais).numero : '', activo: ['activo', 'por_vencer'].includes(r.estadoServicio), claves: { palabras: palabras(nombre), nombre: palabras(r.nombre), apellido: palabras(r.apellido) } }
  })
  const dueno = new Map(filas.filter(f => f.numeroActual).map(f => [f.numeroActual, f]))
  const veces = new Map()
  const conOpciones = filas.map(({ claves, ...f }) => {
    let mejor = 0, hallados = []
    for (const c of agenda) {
      // Igual o con palabras del negocio vale lo mismo: "Ana Ruiz" y "Ana Ruiz Magistv"
      const p = Math.min(3, parecido(claves, c))
      if (p > mejor) { mejor = p; hallados = [c] } else if (p && p === mejor) hallados.push(c)
    }
    // Primero el que se guardó como cliente ("… Magistv")
    hallados.sort((a, b) => deNegocio(b) - deNegocio(a))
    const vistos = new Set()
    let opciones = hallados.flatMap(c => opcionesDe(c, f.pais)).filter(o => o.valido && !vistos.has(o.numero) && vistos.add(o.numero))
    const cel = unCelular(opciones)
    if (cel && !opciones.some(o => mismoNumero(o.numero, f.numeroActual))) opciones = [cel]
    if (mejor >= 2) for (const o of opciones) veces.set(o.numero, (veces.get(o.numero) || 0) + 1)
    const fila = { ...f, parecido: mejor, opciones }
    return { ...fila, posibles: f.actual ? [] : posiblesDe(claves, agenda, fila, dueno, frecuencia) }
  })
  const r = { listos: [], revisar: [], distintos: [], posibles: [], sin: [], iguales: 0 }
  for (const f of conOpciones) {
    const enAgenda = f.actual && agenda.find(c => c.telefonos.some(t => mismoNumero(normalizarTelefono(t.numero, f.pais).numero, f.numeroActual)))
    if (enAgenda && (f.parecido < 3 || !f.opciones.length || f.opciones.some(o => mismoNumero(o.numero, f.numeroActual)))) { r.iguales += 1; continue }
    if (!f.opciones.length) { if (!f.actual) (f.posibles.length ? r.posibles : r.sin).push(f); continue }
    if (f.actual && f.parecido < 2) continue
    const [o] = f.opciones, otro = dueno.get(o.numero)
    const motivo = f.opciones.length > 1 ? 'Hay varios números: elige el correcto.'
      : otro && otro.id !== f.id ? `Ese número ya es de ${otro.nombre}.`
        : veces.get(o.numero) > 1 ? 'El mismo contacto se parece a varios clientes.'
          : f.parecido === 1 ? 'Solo coincide el nombre.'
            : f.parecido === 2 ? 'El nombre se parece, pero no es igual.'
              : !o.seguro ? 'Confirma el indicativo del país.'
                : enAgenda ? `El número que tiene hoy está en tu celular como ${enAgenda.nombre}.` : ''
    ;(f.actual ? r.distintos : motivo ? r.revisar : r.listos).push({ ...f, motivo, marcado: !motivo })
  }
  const orden = (a, b) => !!b.marcado - !!a.marcado || b.activo - a.activo || a.nombre.localeCompare(b.nombre, 'es')
  for (const k of ['listos', 'revisar', 'distintos', 'posibles', 'sin']) r[k].sort(orden)
  return r
}

// Buscar a mano en la agenda, por nombre o por número
export function buscarContactos(contactos, texto, max = 6) {
  const p = palabras(texto), d = digitos(texto)
  if (!p.length) return []
  return contactos.filter(c => {
    const nombre = palabras(c.nombre).join(' ')
    return p.every(x => nombre.includes(x)) || (d.length >= 4 && c.telefonos.some(t => digitos(t.numero).includes(d)))
  }).slice(0, max)
}

// Lo que se envía al servidor. El teléfono de la cuenta manda en WhatsApp: si
// existe, cambia junto con el móvil.
export const armarCambio = (f, formato) => ({
  customerId: f.id,
  antes: { movil: f.movil, phone: f.phone },
  ahora: { movil: formato, phone: f.phone ? formato : '' },
})
export const invertir = (cambios) => cambios.map(c => ({ customerId: c.customerId, antes: c.ahora, ahora: c.antes }))
