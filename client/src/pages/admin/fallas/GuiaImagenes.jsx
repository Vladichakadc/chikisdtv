// Las imágenes de la guía de nivel 1, con el dibujo de cada paso. El enlace de
// WhatsApp solo lleva texto: en el celular se comparten todas juntas y en el
// computador se copian una por una para pegarlas en el chat.
import { useEffect, useMemo, useRef, useState } from 'react'
import { aImagen } from '../../../utils/imagen'
import { Check, Copy, Download, Share2 } from 'lucide-react'
import { LogoChiki } from '../../../components/ui/LogoChiki'
import { useUi } from '../../../context/UiContext'
import { esDispositivoMovil } from '../../../utils/telefono'
import { TextoWhatsApp } from '../cuentasPadre/AvisoCredencialesModal'
import { Dibujo, creditos } from './DibujosGuia'
import { enImagenes, esComo, pasosNivel1, quedaAMedias } from './nivel1'

// `sigue`: la imagen termina a medias, así que aún no hay nada que probar
function Lamina({ tipo, pasos, i, total, sigue }) {
  return (
    <div style={{ width: 600, background: '#f1f5f9', padding: '0 0 18px' }}>
      <div style={{ background: '#1e293b', borderBottom: '6px solid #f97316', color: '#fff', padding: '18px 30px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 16, fontWeight: 700, color: '#fdba74' }}><span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><LogoChiki size={36} /> Paso a paso</span><span>{total > 1 ? `Imagen ${i + 1} de ${total}` : ''}</span></div>
        <div style={{ fontSize: 25, fontWeight: 800, lineHeight: 1.25, marginTop: 4 }}>{tipo === 'Otra' ? 'Solucionemos la falla' : tipo}</div>
      </div>
      {pasos.map((p, j) => (
        <div key={p.numero}>
          {p.seccion && (p.inicia || j === 0) && (
            <div style={{ margin: '16px 18px -6px', display: 'flex', gap: 10, alignItems: 'baseline', color: '#0f172a' }}>
              <span style={{ flex: 'none', background: '#1e293b', color: '#fff', borderRadius: 8, padding: '3px 10px', fontSize: 16, fontWeight: 800 }}>Parte {p.seccion.numero}</span>
              <span style={{ fontSize: 21, fontWeight: 800, lineHeight: 1.2 }}>{p.seccion.titulo}</span>
            </div>
          )}
        <div style={{ margin: '16px 18px 0', background: '#fff', borderRadius: 16, padding: 12 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 10 }}>
            <span style={{ flex: 'none', width: 42, height: 42, borderRadius: 21, background: '#c2410c', color: '#fff', fontSize: 24, fontWeight: 800, textAlign: 'center', lineHeight: '42px' }}>{p.numero}</span>
            <span style={{ fontSize: 23, lineHeight: 1.32, color: '#0f172a', paddingTop: 5 }}><TextoWhatsApp texto={p.texto} /></span>
          </div>
          <Dibujo escena={p.escena} datos={p.datos} />
        </div>
        </div>
      ))}
      {i + 1 < total ? (
        <div style={{ textAlign: 'center', fontSize: 19, fontWeight: 700, color: '#334155', padding: '14px 30px 0' }}>{sigue || esComo(tipo) ? 'Todavía no termines: sigue con' : '¿Ya funciona? No sigas. Si no, mira'} la imagen {i + 2}</div>
      ) : (
        <div style={{ margin: '16px 18px 0', background: '#1e293b', color: '#fff', borderRadius: 16, padding: '14px 20px', textAlign: 'center' }}>
          <div style={{ fontSize: 21, fontWeight: 800 }}>{esComo(tipo) ? 'Listo, eso es todo' : 'Al terminar, respóndenos con un número'}</div>
          {!esComo(tipo) && <div style={{ fontSize: 21, marginTop: 6 }}><b style={{ color: '#86efac' }}>1</b> Ya funciona &nbsp;&nbsp;·&nbsp;&nbsp; <b style={{ color: '#fdba74' }}>2</b> Sigue igual</div>}
          <div style={{ fontSize: 16, color: '#cbd5e1', marginTop: 6 }}>¿Tu pantalla se ve distinta? Envíanos una foto y te guiamos.</div>
        </div>
      )}
      {creditos(pasos) && <div style={{ textAlign: 'center', fontSize: 12, lineHeight: 1.35, color: '#64748b', padding: '12px 24px 0' }}>{creditos(pasos)}</div>}
    </div>
  )
}

// Safari dibuja la primera vez sin las fotos: se hace un intento de más
const SAFARI = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Android/.test(navigator.userAgent)

export function GuiaImagenes({ tipo, equipo, control }) {
  const { showToast } = useUi()
  const cont = useRef(null)
  const [fotos, setFotos] = useState([])     // { blob, url } por lámina
  const [error, setError] = useState(false)
  const [copiadas, setCopiadas] = useState([])
  const laminas = useMemo(() => enImagenes(pasosNivel1(tipo, equipo, control)), [tipo, equipo, control])

  useEffect(() => {
    let vivo = true
    const urls = []
    setFotos([]); setCopiadas([]); setError(false)
    ;(async () => {
      try {
        const listas = []
        for (const el of [...cont.current.children]) {
          if (SAFARI) await aImagen(el, { pixelRatio: 1 })
          const blob = await aImagen(el, { pixelRatio: 2, backgroundColor: '#f1f5f9' })
          if (!blob) throw new Error('imagen vacía')
          if (!vivo) return
          const url = URL.createObjectURL(blob)
          urls.push(url); listas.push({ blob, url })
        }
        if (vivo) setFotos(listas)
      } catch { if (vivo) setError(true) }
    })()
    return () => { vivo = false; urls.forEach(u => URL.revokeObjectURL(u)) }
  }, [laminas])

  const nombre = (i) => `paso-a-paso-${i + 1}.png`
  const archivos = () => fotos.map((f, i) => new File([f.blob], nombre(i), { type: 'image/png' }))
  const listas = fotos.length === laminas.length
  const comparte = esDispositivoMovil() && listas && !!navigator.canShare?.({ files: archivos() })

  const compartir = async () => {
    try { await navigator.share({ files: archivos() }) } catch (e) {
      if (e?.name !== 'AbortError') showToast('No se pudieron compartir las imágenes. Descárgalas y envíalas desde la galería.', 'error')
    }
  }
  const copiar = async (i) => {
    try {
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': fotos[i].blob })])
      setCopiadas(c => [...c, i])
      showToast(`Imagen ${i + 1} copiada. Pégala en el chat del cliente con Ctrl+V${i + 1 < fotos.length ? ' y vuelve por la siguiente' : ''}.`, 'success')
    } catch { showToast('No se pudo copiar la imagen. Descárgala y envíala desde tus archivos.', 'error') }
  }
  const descargar = () => fotos.forEach((f, i) => {
    const a = document.createElement('a')
    a.href = f.url; a.download = nombre(i); a.click()
  })

  return (
    <section aria-label="Imágenes del paso a paso" className="mt-3 pt-3 border-t border-ui-border">
      <p className="text-sm font-semibold text-slate-800">Envíale también las imágenes</p>
      <p className="text-xs text-slate-500 mb-2">{comparte ? 'Van todas juntas: elige WhatsApp y el chat del cliente.' : 'Cópialas en orden y pégalas en el chat con Ctrl+V.'}</p>
      {error ? <p role="alert" className="text-sm text-red-600">No se pudieron preparar las imágenes. El mensaje de texto sí se puede enviar.</p>
        : !listas ? <p role="status" className="text-sm text-slate-500">Preparando {laminas.length === 1 ? 'la imagen' : `las ${laminas.length} imágenes`}…</p>
          : (
            <>
              <ul className="grid grid-cols-4 gap-2">
                {fotos.map((f, i) => (
                  <li key={f.url}>
                    <a href={f.url} target="_blank" rel="noreferrer" aria-label={`Ver la imagen ${i + 1}`} className="block h-28 rounded-lg border border-ui-border overflow-hidden hover:border-brand-primary"><img src={f.url} alt="" className="w-full" /></a>
                    {!comparte && <button type="button" onClick={() => copiar(i)} aria-label={`Copiar la imagen ${i + 1}`} className="mt-1 w-full inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-700 text-emerald-800 hover:bg-emerald-50 text-xs font-semibold min-h-[36px]">{copiadas.includes(i) ? <Check size={13} /> : <Copy size={13} />} {copiadas.includes(i) ? 'Copiada' : `Copiar ${i + 1}`}</button>}
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex gap-2">
                {comparte && <button type="button" onClick={compartir} className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 min-h-[44px]"><Share2 size={15} /> Compartir {fotos.length === 1 ? 'la imagen' : `las ${fotos.length} imágenes`}</button>}
                <button type="button" onClick={descargar} className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100 min-h-[40px]"><Download size={15} /> Descargar</button>
              </div>
            </>
          )}
      {/* Se dibujan fuera de la vista para convertirlas en imagen */}
      <div aria-hidden="true" style={{ position: 'fixed', left: -10000, top: 0 }}><div ref={cont}>{laminas.map((pasos, i) => <Lamina key={i} tipo={tipo} pasos={pasos} i={i} total={laminas.length} sigue={quedaAMedias(pasos.at(-1), laminas[i + 1]?.[0])} />)}</div></div>
    </section>
  )
}
