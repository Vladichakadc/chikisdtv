import api from '../config/api'
import { todayStr } from './dateUtils'

const TIPO = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
// Abierta desde el ícono en el iPhone no hay barra del navegador para volver del
// archivo: ahí se usa el menú de compartir, que lo guarda o lo envía
const enIconoDeIphone = () => navigator.standalone === true
async function compartir(blob, archivo) {
  try {
    const f = new File([blob], archivo, { type: TIPO })
    if (!enIconoDeIphone() || !navigator.canShare?.({ files: [f] })) return false
    await navigator.share({ files: [f] })
    return true
  } catch (e) { return e.name === 'AbortError' } // la persona cerró el menú
}

// Descarga un Excel que arma el servidor (server/utils/excelCorporativo.js)
// `params` va en la dirección; `datos` se envía en el cuerpo (POST)
export async function descargarExcel(ruta, nombre, { params, datos } = {}) {
  let r
  try { r = await (datos ? api.post(ruta, datos, { responseType: 'blob' }) : api.get(ruta, { params, responseType: 'blob' })) }
  catch { throw new Error('No se pudo generar el Excel. Intenta de nuevo.') }
  const archivo = `${nombre}_${todayStr()}.xlsx`
  if (await compartir(r.data, archivo)) return
  const url = URL.createObjectURL(r.data)
  const a = document.createElement('a')
  a.href = url
  a.download = archivo
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
