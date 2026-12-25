import { useEffect, useState } from 'react'
import { AlertCircle, FileSpreadsheet, Loader2, Upload, X } from 'lucide-react'
import api from '../../../config/api'
import { Button } from '../../../components/ui/Button'
import { cn } from '../../../utils/cn'

const COLUMNAS = [
  'ID', 'Fecha de compra', 'Referencia', 'Proveedor', 'Serie', 'Costo unitario USD', 'Envío USD', 'Impuestos USD',
  'Transporte COP', 'Cantidad', 'Total USD', 'TRM', 'Costo unitario COP', 'Costo total COP', 'Utilidad',
  'Precio sugerido', 'Ganancia', 'Estado',
]

const valor = (v) => {
  if (v == null || v === '') return 'vacío'
  return typeof v === 'number' ? v.toLocaleString('es-CO', { maximumFractionDigits: 2 }) : v
}

function Cifra({ n, texto, className }) {
  return (
    <div className={cn('rounded-xl px-3 py-2.5', className)}>
      <p className="text-xl font-bold tabular-nums">{n}</p>
      <p className="text-xs">{texto}</p>
    </div>
  )
}

export default function SubirExcelModal({ onClose, onGuardado }) {
  const [archivo, setArchivo] = useState(null)
  const [previa, setPrevia] = useState(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  const [actualizar, setActualizar] = useState(true)
  const [arrastrando, setArrastrando] = useState(false)

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !cargando) onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [cargando, onClose])

  const enviar = async (file, campos = {}) => {
    const fd = new FormData()
    Object.entries(campos).forEach(([k, v]) => fd.append(k, v))
    fd.append('file', file)
    const { data } = await api.post('/admin/inventario-equipos/excel', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
    return data
  }

  const elegir = async (file) => {
    if (!file || cargando) return
    setArchivo(file); setPrevia(null); setError(''); setCargando(true)
    try {
      setPrevia(await enviar(file))
    } catch (e) {
      setError(e.response?.data?.error || e.message)
    } finally {
      setCargando(false)
    }
  }

  const guardar = async () => {
    setError(''); setCargando(true)
    try {
      const { message } = await enviar(archivo, { aplicar: '1', actualizar: actualizar ? '1' : '0' })
      await onGuardado(message)
    } catch (e) {
      setError(e.response?.data?.error || e.message)
      setCargando(false)
    }
  }

  const conErrores = previa?.errores.length > 0
  const total = previa ? previa.nuevos.length + (actualizar ? previa.cambios.length : 0) : 0

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] sm:p-4" onClick={() => !cargando && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="subir-excel-titulo" onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl max-h-[92vh] bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col">
        <div className="px-5 py-4 border-b border-ui-border flex items-start justify-between gap-3">
          <div>
            <h2 id="subir-excel-titulo" className="text-lg font-bold text-brand-accent">Subir Excel de inventario</h2>
            <p className="text-sm text-slate-500 mt-0.5">Agrega y actualiza equipos por su ID. Nunca borra los que ya tienes.</p>
          </div>
          <button type="button" onClick={onClose} disabled={cargando} aria-label="Cerrar" className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full"><X size={20} /></button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <label
            onDragOver={(e) => { e.preventDefault(); setArrastrando(true) }}
            onDragLeave={() => setArrastrando(false)}
            onDrop={(e) => { e.preventDefault(); setArrastrando(false); elegir(e.dataTransfer.files[0]) }}
            className={cn(
              'flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-xl p-6 cursor-pointer text-center transition-colors focus-within:ring-2 focus-within:ring-brand-primary',
              arrastrando ? 'border-brand-primary bg-orange-50' : 'border-ui-border hover:bg-slate-50'
            )}
          >
            {archivo ? <FileSpreadsheet size={24} className="text-brand-primary" /> : <Upload size={24} className="text-slate-400" />}
            <span className="text-sm font-medium text-brand-accent break-all">{archivo ? archivo.name : 'Arrastra el archivo o toca para elegirlo'}</span>
            <span className="text-xs text-slate-500">{archivo ? 'Toca para elegir otro' : '.xlsx o .xls, máximo 5 MB'}</span>
            <input type="file" accept=".xlsx,.xls" className="sr-only" disabled={cargando}
              onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; elegir(f) }} />
          </label>

          {!previa && (
            <details className="text-sm text-slate-600">
              <summary className="cursor-pointer font-medium text-brand-accent">Orden de las columnas</summary>
              <p className="mt-2">Primera hoja, con encabezados en la primera fila y las columnas en este orden:</p>
              <p className="mt-1 text-slate-500">{COLUMNAS.map((c, i) => `${i + 1}. ${c}`).join(' · ')}</p>
              <p className="mt-1">Costo total, utilidad y ganancia se calculan solos. Una celda vacía no borra el dato que ya existe.</p>
            </details>
          )}

          {cargando && <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={16} className="animate-spin" /> Procesando…</p>}
          {error && <p role="alert" className="flex gap-2 rounded-xl bg-red-50 text-red-700 text-sm px-3 py-2.5"><AlertCircle size={18} className="shrink-0" />{error}</p>}

          {previa && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <Cifra n={previa.nuevos.length} texto="nuevos" className="bg-green-50 text-green-800" />
                <Cifra n={previa.cambios.length} texto="con cambios" className="bg-amber-50 text-amber-800" />
                <Cifra n={previa.sinCambio} texto="sin cambio" className="bg-slate-100 text-slate-700" />
                <Cifra n={previa.errores.length} texto="filas con error" className={conErrores ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-700'} />
              </div>

              {previa.fueraDelArchivo > 0 && (
                <p className="text-sm text-slate-500">{previa.fueraDelArchivo} equipo(s) de la app no están en el archivo y se quedan como están.</p>
              )}

              {conErrores && (
                <section>
                  <h3 className="text-sm font-bold text-red-700 mb-1">Corrige esto en el Excel y súbelo de nuevo</h3>
                  <ul className="max-h-48 overflow-y-auto rounded-xl border border-red-100 divide-y divide-red-50 text-sm">
                    {previa.errores.map((e) => <li key={e.fila} className="px-3 py-2"><strong>Fila {e.fila}:</strong> {e.mensajes.join('; ')}</li>)}
                  </ul>
                </section>
              )}

              {previa.nuevos.length > 0 && (
                <section>
                  <h3 className="text-sm font-bold text-brand-accent mb-1">Nuevos</h3>
                  <ul className="max-h-40 overflow-y-auto rounded-xl border border-ui-border divide-y divide-ui-border text-sm">
                    {previa.nuevos.map((n) => (
                      <li key={n.idInventario} className="px-3 py-2"><strong>{n.idInventario}</strong> {n.descripcion}{n.serie && <span className="text-slate-500"> · {n.serie}</span>}</li>
                    ))}
                  </ul>
                </section>
              )}

              {previa.cambios.length > 0 && (
                <section>
                  <label className="flex items-center gap-2 text-sm font-bold text-brand-accent mb-1 cursor-pointer">
                    <input type="checkbox" checked={actualizar} onChange={(e) => setActualizar(e.target.checked)} className="h-4 w-4 accent-orange-500" />
                    Actualizar también los que cambiaron
                  </label>
                  <ul className={cn('max-h-48 overflow-y-auto rounded-xl border border-ui-border divide-y divide-ui-border text-sm', !actualizar && 'opacity-50')}>
                    {previa.cambios.map((c) => (
                      <li key={c.idInventario} className="px-3 py-2">
                        <strong>{c.idInventario}</strong> {c.descripcion}
                        {c.campos.map((f) => (
                          <p key={f.campo} className="text-slate-600">{f.nombre}: <span className="line-through text-slate-400">{valor(f.antes)}</span> → {valor(f.despues)}</p>
                        ))}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>

        <div className="px-5 py-4 border-t border-ui-border flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={cargando}>Cancelar</Button>
          <Button onClick={guardar} disabled={cargando || !previa || conErrores || total === 0}>
            {previa && !conErrores && total === 0 ? 'Nada por guardar' : total > 0 && !conErrores ? `Guardar ${total} equipo(s)` : 'Guardar'}
          </Button>
        </div>
      </div>
    </div>
  )
}
