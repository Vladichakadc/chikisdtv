// Lee el archivo de contactos (.vcf) que exporta el celular y lo cruza con los
// clientes. Todo ocurre en el navegador: la agenda no se envía ni se guarda.
import { normalizarTelefono } from '../../../utils/telefono'
import { formatoTelefono } from './resumenClientes'

const txt = (v) => String(v ?? '').trim()
const digitos = (v) => txt(v).replace(/\D/g, '')
// "+57 " solo (el indicativo que pone el formulario) no es un teléfono
const lleno = (v) => digitos(v).length > 4

const VACIAS = new Set(['de', 'del', 'la', 'las', 'los', 'y'])
const palabras = (s) => [...new Set(txt(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .split(/[^\p{L}\p{N}]+/u).filter(p => p && !VACIAS.has(p)))]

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

function parecido(cliente, contacto) {
  const dentro = (a, b) => a.every(p => b.includes(p))
  if (!cliente.length || !contacto.length) return 0
  const iguales = cliente.length === contacto.length && dentro(cliente, contacto)
  if (iguales) return cliente.length > 1 ? 3 : 1
  if (cliente.length > 1 && dentro(cliente, contacto)) return 2
  return contacto.length > 1 && dentro(contacto, cliente) ? 2 : 0
}

// clientes: filas de la Tabla Clientes; cuentas: { customerId: phone }.
// listos → marcados; revisar → hay que mirarlos; distintos → ya tienen otro
// número; sin → no se encontró; iguales → el número ya está bien.
export function cruzar(contactos, clientes, cuentas = {}) {
  const agenda = contactos.map(c => ({ ...c, palabras: palabras(c.nombre) }))
  const filas = clientes.map(r => {
    const id = txt(r.customerId), phone = txt(cuentas[id]), movil = txt(r.movil)
    const actual = lleno(phone) ? phone : lleno(movil) ? movil : ''
    return { id, nombre: [r.nombre, r.apellido].map(txt).filter(Boolean).join(' ') || id, pais: txt(r.pais), movil, phone, actual, numeroActual: actual ? normalizarTelefono(actual, r.pais).numero : '', activo: ['activo', 'por_vencer'].includes(r.estadoServicio) }
  })
  const dueno = new Map(filas.filter(f => f.numeroActual).map(f => [f.numeroActual, f]))
  const veces = new Map()
  const conOpciones = filas.map(f => {
    const suyas = palabras(f.nombre)
    let mejor = 0, hallados = []
    for (const c of agenda) {
      const p = parecido(suyas, c.palabras)
      if (p > mejor) { mejor = p; hallados = [c] } else if (p && p === mejor) hallados.push(c)
    }
    const vistos = new Set()
    const opciones = hallados.flatMap(c => opcionesDe(c, f.pais)).filter(o => o.valido && !vistos.has(o.numero) && vistos.add(o.numero))
    for (const o of opciones) veces.set(o.numero, (veces.get(o.numero) || 0) + 1)
    return { ...f, parecido: mejor, opciones }
  })
  const r = { listos: [], revisar: [], distintos: [], sin: [], iguales: 0 }
  for (const f of conOpciones) {
    if (f.actual && (agenda.some(c => c.telefonos.some(t => mismoNumero(normalizarTelefono(t.numero, f.pais).numero, f.numeroActual))))) { r.iguales += 1; continue }
    if (!f.opciones.length) { if (!f.actual) r.sin.push(f); continue }
    if (f.actual) { if (f.parecido >= 2) r.distintos.push(f); continue }
    const [o] = f.opciones, otro = dueno.get(o.numero)
    const motivo = f.opciones.length > 1 ? 'Hay varios números: elige el correcto.'
      : otro ? `Ese número ya es de ${otro.nombre}.`
        : veces.get(o.numero) > 1 ? 'El mismo contacto se parece a varios clientes.'
          : f.parecido < 3 ? 'El nombre se parece, pero no es igual.'
            : !o.seguro ? 'Confirma el indicativo del país.' : ''
    ;(motivo ? r.revisar : r.listos).push({ ...f, motivo })
  }
  const orden = (a, b) => b.activo - a.activo || a.nombre.localeCompare(b.nombre, 'es')
  for (const k of ['listos', 'revisar', 'distintos', 'sin']) r[k].sort(orden)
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
