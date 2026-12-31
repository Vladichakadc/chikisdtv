// Botón "Respaldo" del Dashboard: estado de la copia automática diaria,
// descarga de las copias guardadas y copia al instante.
import { useEffect, useState } from 'react'
import { Download, X, ShieldCheck, AlertTriangle, DatabaseBackup } from 'lucide-react'
import api from '../../../config/api'
import { useUi } from '../../../context/UiContext'
import { Button } from '../../../components/ui/Button'
import { nombreDia, tamano, estadoRespaldo } from './estadoRespaldo'

// `vueltas` cambia al sincronizar el Dashboard: el estado de la copia se vuelve a pedir
export function Respaldos({ vueltas = 0 }) {
  const { showToast } = useUi()
  const [datos, setDatos] = useState(null)
  const [fallo, setFallo] = useState(false)
  const [abierto, setAbierto] = useState(false)
  const [bajando, setBajando] = useState(null)

  const cargar = () => api.get('/admin/backup/copias').then(r => { setDatos(r.data); setFallo(false) }).catch(() => setFallo(true))
  useEffect(() => { cargar() }, [vueltas])
  useEffect(() => {
    if (!abierto) return
    const esc = (e) => e.key === 'Escape' && setAbierto(false)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [abierto])

  const descargar = async (ruta, nombre) => {
    setBajando(nombre)
    try {
      const res = await api.get(ruta, { responseType: 'blob' })
      const url = window.URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = url
      a.download = nombre
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    } catch {
      showToast('No se pudo descargar la copia. Intenta de nuevo.', 'error')
    } finally {
      setBajando(null)
    }
  }

  const e = datos && estadoRespaldo(datos)
  const Icono = e?.bien ? ShieldCheck : AlertTriangle
  return (
    <>
      <Button variant="secondary" onClick={() => { setAbierto(true); cargar() }}>
        {e && !e.bien ? <AlertTriangle size={15} className="text-amber-600" /> : <Download size={15} />}
        {e && !e.bien ? 'Revisar respaldo' : 'Respaldo'}
      </Button>
      {abierto && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4" onClick={() => setAbierto(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="titulo-respaldos" onClick={(ev) => ev.stopPropagation()}
            className="bg-white text-slate-800 rounded-t-2xl sm:rounded-2xl shadow-2xl w-full sm:max-w-md max-h-[88dvh] flex flex-col animate-sheet-up">
            <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
              <h2 id="titulo-respaldos" className="text-lg font-bold text-slate-900">Copias de la base de datos</h2>
              <button type="button" autoFocus aria-label="Cerrar" onClick={() => setAbierto(false)} className="p-2 -mr-2 rounded-lg text-slate-500 hover:bg-slate-100"><X size={18} /></button>
            </div>
            <div className="px-5 pb-5 overflow-y-auto space-y-4">
              {fallo && <p className="text-sm text-red-700">No se pudo consultar el estado de las copias.</p>}
              {e && (
                <p role="status" className={`flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm ${e.bien ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}>
                  <Icono size={17} className="mt-0.5 shrink-0" /> <span>{e.texto}</span>
                </p>
              )}
              <Button className="w-full" disabled={!!bajando} onClick={() => { const n = `chikisdtv-ahora-${new Date().toLocaleDateString('en-CA')}.sqlite`; descargar('/admin/backup/database', n) }}>
                <DatabaseBackup size={16} /> {bajando?.includes('ahora') ? 'Descargando…' : 'Descargar los datos de este momento'}
              </Button>
              {datos?.copias.length > 0 && (
                <section>
                  <h3 className="text-sm font-bold text-slate-800">Copias guardadas</h3>
                  <ul className="mt-1 divide-y divide-slate-100">
                    {datos.copias.map(c => (
                      <li key={c.nombre} className="flex items-center justify-between gap-3 py-1.5">
                        <span className="text-sm">{nombreDia(c.fecha, datos.hoy)} <span className="text-slate-500">· {tamano(c.bytes)}</span></span>
                        <button type="button" disabled={!!bajando} onClick={() => descargar(`/admin/backup/copias/${c.nombre}`, c.nombre)} aria-label={`Descargar la copia del ${c.fecha}`}
                          className="min-h-[40px] px-3 rounded-lg text-sm font-semibold text-orange-700 hover:bg-orange-50 disabled:opacity-50">
                          {bajando === c.nombre ? 'Descargando…' : 'Descargar'}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <p className="text-xs text-slate-500 leading-relaxed">
                {datos && `Se guardan las últimas ${datos.diarias} y la primera de cada uno de los últimos ${datos.mensuales} meses. `}
                Están en el mismo disco que la base: descarga una de vez en cuando a tu computador o a Google Drive, por si falla el servidor. Contienen datos de tus clientes: no las compartas.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
