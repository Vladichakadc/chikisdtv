import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Download, Loader2, Share2, X } from 'lucide-react'
import { useUi } from '../../context/UiContext'
import { useImagenPrecargada } from '../../hooks/useImagenPrecargada'
import { cn } from '../../utils/cn'
import { compartirImagen, puedeCompartir } from '../../utils/imagen'
import { esDispositivoMovil } from '../../utils/telefono'
import { AltoGrafica } from './Lienzo'
import { ImagenLista } from './ImagenLista'

const LETRAS = ['Barlow', 'Barlow Condensed', 'Inter']
const archivo = (t) => `${String(t).normalize('NFD').replace(/[\u0300-\u036f¿?¡!]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'grafica'}.png`

// Una gráfica a pantalla completa, para verla en grande y llevarla como imagen.
// `oscuro`: las del Centro de operaciones, dibujadas para fondo oscuro.
export function GraficaAmpliada({ titulo, detalle, encabezado, oscuro, onCerrar, children }) {
  const { showToast } = useUi()
  const hoja = useRef(null)
  const imagen = useImagenPrecargada(hoja, true, LETRAS)
  const [alto] = useState(() => Math.round(window.innerHeight * 0.55))
  const [guardar, setGuardar] = useState(false) // el celular no abrió la hoja de compartir
  const comparte = esDispositivoMovil() && puedeCompartir()
  const nombre = archivo(titulo), prepara = imagen.estado === 'prepara'

  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape') onCerrar() }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [onCerrar])

  // En el celular la hoja de compartir solo abre con la imagen ya lista, dentro del toque
  const llevar = async () => {
    if (!imagen.blob) { imagen.obtener().catch(() => showToast('No se pudo preparar la imagen. Inténtalo otra vez.', 'error')); return }
    if (comparte) { if (await compartirImagen(imagen.blob, nombre, titulo) === 'guardar') setGuardar(true); return }
    const url = URL.createObjectURL(imagen.blob)
    Object.assign(document.createElement('a'), { href: url, download: nombre }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    showToast('Gráfica descargada.', 'success')
  }

  return createPortal(
    <div className="fixed inset-0 z-[75] flex justify-center overflow-auto bg-slate-900/60 md:p-6" onClick={e => { if (e.target === e.currentTarget) onCerrar() }}>
      <div role="dialog" aria-modal="true" aria-label={titulo} className="ventana dash-txt w-full max-w-6xl bg-white max-md:min-h-dvh md:my-auto md:rounded-2xl">
        <div className="ventana-cabecera flex items-center justify-between gap-3 border-b border-ui-border bg-white px-4 py-2.5 md:rounded-t-2xl">
          <button type="button" autoFocus onClick={llevar} disabled={prepara} className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-brand-accent px-3.5 text-sm font-semibold text-white disabled:opacity-60">
            {prepara ? <Loader2 size={16} className="animate-spin" /> : comparte ? <Share2 size={16} /> : <Download size={16} />}
            {prepara ? 'Preparando imagen…' : imagen.estado === 'error' ? 'Intentar de nuevo' : comparte ? 'Compartir imagen' : 'Descargar imagen'}
          </button>
          <button type="button" aria-label="Cerrar" onClick={onCerrar} className="grid h-10 w-10 place-items-center rounded-lg text-slate-500"><X size={20} /></button>
        </div>
        {guardar && imagen.blob && <div className="px-4"><ImagenLista blob={imagen.blob} nombre={nombre} /></div>}
        <div ref={hoja} className={cn('p-4 sm:p-6 md:rounded-b-2xl', oscuro ? 'bg-slate-950' : 'bg-white')}>
          <h2 className={cn('text-xl font-semibold leading-tight', oscuro ? 'text-slate-100' : 'text-brand-accent')}>{titulo}</h2>
          {detalle && <p className={cn('mb-3 mt-1 text-[13px]', oscuro ? 'text-slate-300' : 'text-slate-600')}>{detalle}</p>}
          {encabezado}
          <AltoGrafica.Provider value={alto}>{children}</AltoGrafica.Provider>
          <p className={cn('mt-4 text-[11.5px]', oscuro ? 'text-slate-400' : 'text-slate-500')}>ChikidsTV · {new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
      </div>
    </div>,
    document.body,
  )
}
