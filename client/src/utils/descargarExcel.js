import api from '../config/api'
import { todayStr } from './dateUtils'

// Descarga un Excel que arma el servidor (server/utils/excelCorporativo.js)
export async function descargarExcel(ruta, nombre, params) {
  let r
  try { r = await api.get(ruta, { params, responseType: 'blob' }) }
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
