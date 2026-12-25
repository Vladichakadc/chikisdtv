// Textos y estado de las copias diarias. Sin React ni red.
const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)

export function nombreDia(fecha, hoy) {
  const n = dias(fecha, hoy)
  if (n === 0) return 'Hoy'
  if (n === 1) return 'Ayer'
  const [y, m, d] = fecha.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
}

export const tamano = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)

// La copia de ayer sigue siendo normal: la de hoy se hace en la primera hora del día
export function estadoRespaldo({ copias, hoy, error }) {
  const ultima = copias[0]?.fecha
  const bien = !error && !!ultima && dias(ultima, hoy) <= 1
  const texto = bien ? `Copia automática al día. Última: ${nombreDia(ultima, hoy).toLowerCase()}.`
    : `${error ? `La última copia automática falló: ${error}.` : 'La copia automática no está al día.'} ${ultima ? `La más reciente es del ${nombreDia(ultima, hoy).toLowerCase()}.` : 'Todavía no hay copias guardadas.'} Se reintenta cada hora; mientras tanto, descarga los datos de este momento.`
  return { bien, texto: texto.replace('del hoy', 'de hoy').replace('del ayer', 'de ayer') }
}
