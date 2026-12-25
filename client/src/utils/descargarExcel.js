import api from '../config/api'
import { todayStr } from './dateUtils'

// Descarga un Excel que arma el servidor (server/utils/excelCorporativo.js)
// `params` va en la dirección; `datos` se envía en el cuerpo (POST)
export async function descargarExcel(ruta, nombre, { params, datos } = {}) {
  let r
  try { r = await (datos ? api.post(ruta, datos, { responseType: 'blob' }) : api.get(ruta, { params, responseType: 'blob' })) }
  catch { throw new Error('No se pudo generar el Excel. Intenta de nuevo.') }
  const url = URL.createObjectURL(r.data)
  const a = document.createElement('a')
  a.href = url
  a.download = `${nombre}_${todayStr()}.xlsx`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
