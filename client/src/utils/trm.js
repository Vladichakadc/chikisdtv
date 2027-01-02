import { formatDate } from './excelUtils'

// Qué decir de una TRM: de qué día es y de dónde salió. `tono` 'ojo' cuando no es la oficial
export function textoTrm(info, hoy) {
  if (!info?.trm) return { tono: 'ojo', texto: 'No se pudo consultar la TRM: escríbela.' }
  if (!info.oficial) return { tono: 'ojo', texto: `No se pudo consultar la oficial. Es el dólar de tu última recarga${info.desde ? `, del ${formatDate(info.desde)}` : ''}: revísalo.` }
  const dia = info.fecha === hoy ? 'de hoy' : `del ${formatDate(info.fecha)}`
  // La fuente puede ir atrasada: se dice de qué día es la que hay
  if (info.hasta && info.hasta < info.fecha) return { tono: 'ojo', texto: `La oficial ${dia} aún no aparece. Es la del ${formatDate(info.hasta)}.` }
  return { tono: 'bien', texto: `TRM oficial ${dia}` }
}
