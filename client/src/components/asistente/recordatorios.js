// Recordatorios de Chiki, sin React para probarlos. La fecha y la hora son las del
// reloj de quien los pidió, así que se comparan con el de este equipo.
const dos = (n) => String(n).padStart(2, '0')
export const fechaDe = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
export const horaDe = (d) => `${dos(d.getHours())}:${dos(d.getMinutes())}`

// Los que ya toca avisar: sin hora, desde que empieza el día
export const tocan = (lista, ahora = new Date()) => lista.filter(r => `${r.fecha} ${r.hora || '00:00'}` <= `${fechaDe(ahora)} ${horaDe(ahora)}`)

export function cuandoDice({ fecha, hora }, ahora = new Date()) {
  const d = new Date(`${fecha}T12:00`), cero = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), 12)
  const n = Math.round((d - cero) / 86400000)
  const dia = { 0: 'Hoy', 1: 'Mañana', '-1': 'Ayer' }[n] || d.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== ahora.getFullYear() && { year: 'numeric' }) }).replace(/^./, c => c.toUpperCase())
  if (!hora) return dia
  const [h, m] = hora.split(':').map(Number)
  return `${dia}, ${h % 12 || 12}:${dos(m)} ${h < 12 ? 'am' : 'pm'}`
}

// "En 1 hora" conserva la hora; "Mañana" conserva la que tenía
export const enUnaHora = (ahora = new Date()) => { const d = new Date(ahora.getTime() + 3600000); return { hacer: 'aplazar', fecha: fechaDe(d), hora: horaDe(d) } }
export const paraManana = (r, ahora = new Date()) => ({ hacer: 'aplazar', fecha: fechaDe(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1)), hora: r.hora || null })

// Avisa a lo que esté en pantalla que la lista cambió
export const CAMBIO = 'chikisdtv:recordatorios'
export const avisarCambio = () => window.dispatchEvent(new CustomEvent(CAMBIO))
