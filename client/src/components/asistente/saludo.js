// El saludo de Chiki al abrir la aplicación: con el nombre de quien entró y la
// hora del equipo que usa, que cambia sola si viaja.
import { DUENO } from '../../config/negocio'

const COLOMBIA = 'America/Bogota'
const GENERICO = /^(admin\w*|usuario)$/i

// La cuenta principal se llama "Administrador": ahí se saluda al dueño
export function nombreDePila(nombre) {
  const [primero = ''] = String(nombre || '').trim().split(/\s+/)
  return !primero || GENERICO.test(primero) ? DUENO : primero
}
export const nombreGuardado = () => { try { return nombreDePila(localStorage.getItem('name')) } catch { return DUENO } }

const horaEn = (ahora, timeZone) => Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(ahora))
const fechaEn = (ahora, timeZone) => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone }).format(ahora)

// `zona`: la del equipo si no se dice otra
export function parteDelDia(ahora = new Date(), zona) {
  const h = horaEn(ahora, zona)
  return h >= 5 && h < 12 ? 'manana' : h >= 12 && h < 19 ? 'tarde' : 'noche'
}
const TEXTO = { manana: 'Buenos días', tarde: 'Buenas tardes', noche: 'Buenas noches' }
export const saludoDe = (nombre, ahora, zona) => `${TEXTO[parteDelDia(ahora, zona)]}, ${nombre}.`

// Fuera de Colombia: "hoy" y los vencimientos se cuentan con la fecha de allá
export function avisoColombia(ahora = new Date(), zona) {
  const formato = (timeZone) => new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit', timeZone }).format(ahora)
  if (formato(zona) === formato(COLOMBIA) && fechaEn(ahora, zona) === fechaEn(ahora, COLOMBIA)) return null
  if (fechaEn(ahora, zona) === fechaEn(ahora, COLOMBIA)) return `En Colombia son las ${formato(COLOMBIA)}`.replace('son las 1:', 'es la 1:')
  const dia = new Intl.DateTimeFormat('es-CO', { weekday: 'long', timeZone: COLOMBIA }).format(ahora)
  return `En Colombia ${fechaEn(ahora, COLOMBIA) > fechaEn(ahora, zona) ? 'ya' : 'todavía'} es ${dia}, ${formato(COLOMBIA)}`
}

export function pendientesDe(totales) {
  const n = totales?.clientes
  if (n == null) return null
  return n === 0 ? 'No tienes clientes por contactar hoy.' : `Tienes ${n} ${n === 1 ? 'cliente' : 'clientes'} por contactar hoy.`
}

// Una vez por pestaña y por parte del día: recargar no repite el saludo
const CLAVE = 'chikisdtv:saludo'
const turno = (ahora, zona) => `${fechaEn(ahora, zona)} ${parteDelDia(ahora, zona)}`
export function tocaSaludar(ahora = new Date(), zona) { try { return sessionStorage.getItem(CLAVE) !== turno(ahora, zona) } catch { return true } }
export function yaSaludo(ahora = new Date(), zona) { try { sessionStorage.setItem(CLAVE, turno(ahora, zona)) } catch { /* sin almacenamiento: saluda de nuevo al recargar */ } }
export function olvidarSaludo() { try { sessionStorage.removeItem(CLAVE) } catch { /* nada que borrar */ } }
