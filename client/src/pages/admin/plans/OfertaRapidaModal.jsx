// Oferta rápida — se genera desde el Catálogo de venta para enviarla por
// WhatsApp a un cliente nuevo, en dos formatos a elección:
//  · Imagen: tarjeta gráfica profesional (misma identidad del comprobante de
//    renovación) que se copia/comparte como PNG vía html-to-image.
//  · Texto: mensaje con formato WhatsApp (negritas y emojis) prellenado.
// Se marcan uno o varios planes y una o varias cantidades de pantallas: va una opción
// por cada cruce (reglas en ofertaRapida.js). Cada precio parte del catálogo y se puede
// cambiar; en dólares se convierte con la TRM editable.
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  X, Copy, Check, MessageCircle, Monitor, Loader2,
  Image as ImageIcon, AlignLeft, Wrench, MonitorSmartphone, Zap,
  Gift, Smartphone, KeyRound, Globe, RotateCcw,
} from 'lucide-react'
import { cn } from '../../../utils/cn'
import { useUi } from '../../../context/UiContext'
import { formatCurrency } from '../../../utils/excelUtils'
import { CurrencyInput } from '../../../components/ui/CurrencyInput'
import { LogoChiki } from '../../../components/ui/LogoChiki'
import { MARCA_CLIENTE, PAGO_NEQUI, PAGO_LLAVE } from '../../../config/negocio'
import { abrirWhatsApp, avisoWhatsApp, esDispositivoMovil } from '../../../utils/telefono'
import { ModoWhatsApp } from '../../../components/ui/ModoWhatsApp'
import { compartirImagen, puedeCompartir } from '../../../utils/imagen'
import { ImagenLista } from '../../../components/ui/ImagenLista'
import { useImagenPrecargada } from '../../../hooks/useImagenPrecargada'
import { INCLUYE, SERVICIO, agruparPlanes, alternar, cantidadesDe, grupoDe, mensajeOferta, opcionesOferta, porPantallas, precioEn, textoDuracion, textoPantallas } from './ofertaRapida'

const TRM_POR_DEFECTO = 3700

const ICONOS_SERVICIO = [Wrench, MonitorSmartphone, Zap] // en el orden de SERVICIO

function fechaLocal() {
  const d = new Date()
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`
}

const Casilla = ({ va }) => (
  <span aria-hidden="true" className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-md border', va ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-300 bg-white')}>{va && <Check size={13} strokeWidth={3.5} />}</span>
)

// Casillas de selección múltiple: la última marcada no se puede quitar
function Marcar({ titulo, opciones, elegidas, onCambio, columnas }) {
  return (
    <fieldset className="mb-3">
      <legend className="mb-1.5 text-xs font-semibold text-slate-700">{titulo}<span className="font-normal text-slate-500"> · marca una o varias</span></legend>
      <div className={cn('grid gap-2', columnas)}>
        {opciones.map(({ valor, nombre }) => {
          const va = elegidas.includes(valor), unica = va && elegidas.length === 1
          return (
            <label key={valor} title={unica ? 'Debe quedar al menos una' : undefined}
              className={cn('flex min-h-[44px] items-center gap-2 rounded-xl px-2.5 py-1.5 transition-colors touch-manipulation focus-within:ring-2 focus-within:ring-sky-500',
                unica ? 'cursor-default' : 'cursor-pointer', va ? 'ring-2 ring-sky-500 bg-sky-50' : 'ring-1 ring-slate-200 bg-white hover:ring-sky-300')}>
              <input type="checkbox" className="sr-only" checked={va} aria-disabled={unica} onChange={() => onCambio(alternar(elegidas, valor))} />
              <Casilla va={va} />
              <span className="min-w-0 text-[13px] font-bold leading-tight text-slate-800">{nombre}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

export function OfertaRapidaModal({ plan, planes = [], trmInicial, onClose }) {
  const { showToast } = useUi()
  const cardRef = useRef(null)
  const grupos = useMemo(() => { const g = agruparPlanes(planes); return g.length || !plan ? g : agruparPlanes([{ ...plan, activo: true }]) }, [planes, plan])
  const cantidades = useMemo(() => cantidadesDe(grupos), [grupos])
  const [claves, setClaves] = useState(() => [grupoDe(grupos, plan)?.clave].filter(Boolean))
  const [pantallas, setPantallas] = useState(() => [Math.max(1, Number(plan?.numeroPantallas) || 1)])
  const [precios, setPrecios] = useState({}) // { 'anual|2': '120000' }: los escritos a mano
  const [formato, setFormato] = useState('imagen')
  const [moneda, setMoneda] = useState('COP')
  const [trm, setTrm] = useState(() => Math.round(Number(trmInicial) || TRM_POR_DEFECTO))
  const [copiado, setCopiado] = useState(false)
  const [trabajando, setTrabajando] = useState(false)

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const opciones = useMemo(() => opcionesOferta(grupos, claves, pantallas, precios), [grupos, claves, pantallas, precios])
  const ofrecidas = useMemo(() => opciones.filter(o => o.precio > 0), [opciones])
  const sinPrecio = opciones.length - ofrecidas.length
  const varias = ofrecidas.length > 1, vacia = ofrecidas.length === 0
  const negociado = ofrecidas.some(o => o.negociado)
  const trmValida = Number(trm) > 0
  const trmUsada = trmValida ? Number(trm) : TRM_POR_DEFECTO
  const enUSD = moneda === 'USD'
  const precioDe = precioEn(moneda, trmUsada)
  const mensaje = useMemo(() => mensajeOferta(ofrecidas, { moneda, trm: trmUsada }), [ofrecidas, moneda, trmUsada])

  const cambiarFormato = (f) => { setFormato(f); setCopiado(false) }

  // ── Acciones formato imagen ──────────────────────────────────────────────
  // La imagen de la oferta se prepara en segundo plano mientras se ve
  const imagen = useImagenPrecargada(cardRef, formato === 'imagen')

  const handleCopiarImagen = async () => {
    setTrabajando(true)
    try {
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': imagen.obtener() })])
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2200)
      showToast('Oferta copiada como imagen — pégala en el chat del cliente.', 'success')
    } catch (e) {
      showToast(`No se pudo copiar la imagen: ${e.message || e}`, 'error')
    } finally {
      setTrabajando(false)
    }
  }

  const nombreImagen = `oferta-${MARCA_CLIENTE.toLowerCase()}.png`
  const comparte = useMemo(() => esDispositivoMovil() && puedeCompartir(), [])
  const preparando = comparte && imagen.estado === 'prepara'
  const [guardar, setGuardar] = useState(false) // el celular no abrió la hoja de compartir

  // Celular: hoja de compartir con la imagen ya lista, directo en el toque. No se
  // bloquea ningún botón: en el iPhone esa hoja a veces nunca avisa que terminó.
  const compartir = async () => {
    if (!imagen.blob) { imagen.obtener().catch(() => {}); return }
    const r = await compartirImagen(imagen.blob, nombreImagen, `Oferta ${MARCA_CLIENTE}`)
    if (r === 'guardar') setGuardar(true)
  }

  // Computador: la imagen va al portapapeles y se abre WhatsApp Web
  const handleWhatsAppImagen = async () => {
    if (comparte) return compartir()
    setTrabajando(true)
    try {
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': imagen.obtener() })])
      const aviso = avisoWhatsApp(abrirWhatsApp('', ''), { imagen: true })
      showToast(aviso.texto, aviso.tipo)
    } catch (e) {
      if (e?.name !== 'AbortError') showToast(`No se pudo preparar el envío: ${e.message || e}`, 'error')
    } finally {
      setTrabajando(false)
    }
  }

  // ── Acciones formato texto ───────────────────────────────────────────────
  const handleCopiarTexto = async () => {
    try {
      await navigator.clipboard.writeText(mensaje)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2200)
      showToast('Oferta copiada — pégala en el chat del cliente.', 'success')
    } catch (e) {
      showToast(`No se pudo copiar la oferta: ${e.message || e}`, 'error')
    }
  }

  const handleWhatsAppTexto = () => {
    // Computador → WhatsApp Web; celular → app (ver utils/telefono.js)
    const aviso = avisoWhatsApp(abrirWhatsApp('', mensaje), {})
    showToast(aviso.texto, aviso.tipo)
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-auto"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div role="dialog" aria-modal="true" aria-label="Oferta rápida" className="ventana bg-slate-100 rounded-2xl shadow-2xl p-4 sm:p-5 my-auto w-full max-w-[420px]">
        <div className="ventana-cabecera flex items-center justify-between mb-3">
          <p className="text-sm font-bold text-slate-700">Oferta rápida — {MARCA_CLIENTE}</p>
          <button type="button" aria-label="Cerrar" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors">
            <X size={17} />
          </button>
        </div>

        {/* Formato: imagen (tarjeta gráfica) o texto (mensaje WhatsApp) */}
        <div className="grid grid-cols-2 gap-1 p-1 mb-3 rounded-xl bg-slate-200/70">
          <button
            onClick={() => cambiarFormato('imagen')}
            className={cn(
              'flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[12px] font-bold transition',
              formato === 'imagen' ? 'bg-white text-orange-700 shadow-sm' : 'text-slate-500 hover:text-slate-700',
            )}
          >
            <ImageIcon size={13} /> Imagen
          </button>
          <button
            onClick={() => cambiarFormato('texto')}
            className={cn(
              'flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[12px] font-bold transition',
              formato === 'texto' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700',
            )}
          >
            <AlignLeft size={13} /> Texto
          </button>
        </div>

        <Marcar titulo="Pantallas" columnas="grid-cols-3" elegidas={pantallas} onCambio={setPantallas}
          opciones={cantidades.map(n => ({ valor: n, nombre: textoPantallas(n) }))} />
        <Marcar titulo="Planes" columnas="grid-cols-2" elegidas={claves} onCambio={setClaves}
          opciones={grupos.map(g => ({ valor: g.clave, nombre: g.nombre }))} />

        {/* Un precio por cada plan y cantidad de pantallas marcados */}
        <div className="mb-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-700">Precios<span className="font-normal text-slate-500"> · cámbialos si negociaste</span></p>
            <div role="group" aria-label="Moneda" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1">
              {[['COP', '$ COP'], ['USD', 'USD']].map(([m, t]) => (
                <button key={m} type="button" aria-pressed={moneda === m} onClick={() => setMoneda(m)}
                  className={cn('min-h-[32px] px-2.5 rounded-lg text-xs font-bold transition', moneda === m ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-600')}>{t}</button>
              ))}
            </div>
          </div>
          {enUSD && (
            <label className="mt-2 flex items-center gap-2 text-xs font-semibold text-slate-600">
              TRM
              <input type="number" min="1" value={trm} onChange={e => setTrm(e.target.value)}
                className="w-28 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-right text-sm font-bold text-slate-800" />
            </label>
          )}
          <ul className="divide-y divide-slate-100">
            {opciones.map(o => (
              <li key={o.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1 text-xs leading-snug text-slate-600">
                  <p className="text-[13px] font-bold text-slate-800">{o.nombre}</p>
                  <p>{/pantalla/i.test(o.nombre) ? textoDuracion(o.dur) : textoPantallas(o.pantallas)}{enUSD && o.precio > 0 && <strong className="text-emerald-700"> · {precioDe(o.precio)}</strong>}</p>
                  {o.negociado && (
                    <button type="button" onClick={() => setPrecios(({ [o.id]: _, ...resto }) => resto)}
                      className="inline-flex min-h-[32px] items-center gap-1 font-semibold text-sky-700 underline underline-offset-2">
                      <RotateCcw size={12} aria-hidden="true" /> {o.catalogo ? `Volver a ${formatCurrency(o.catalogo)}` : 'Quitar precio'}
                    </button>
                  )}
                </div>
                <div className="w-32 shrink-0">
                  <CurrencyInput aria-label={`Precio en pesos: ${o.nombre}, ${textoPantallas(o.pantallas)}`} value={precios[o.id] ?? o.catalogo ?? ''}
                    placeholder={o.catalogo ? o.catalogo.toLocaleString('es-CO') : 'Escríbelo'} className={cn('text-right font-bold', !(o.precio > 0) && 'border-amber-500')}
                    onChange={e => setPrecios(p => ({ ...p, [o.id]: e.target.value }))} />
                </div>
              </li>
            ))}
          </ul>
          {sinPrecio > 0 && (
            <p role="status" className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
              {sinPrecio === 1 ? 'Una opción no tiene' : `${sinPrecio} opciones no tienen`} precio en el catálogo. Escríbelo para incluirla{sinPrecio === 1 ? '' : 's'}.
            </p>
          )}
          {opciones.length === 0 && <p role="status" className="py-2 text-xs text-amber-900">Ese plan no existe con esas pantallas. Marca otra cantidad u otro plan.</p>}
        </div>
        {enUSD && !trmValida && (
          <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 -mt-1 mb-3">
            TRM inválida — se usa {TRM_POR_DEFECTO.toLocaleString('es-CO')} por defecto.
          </p>
        )}

        {formato === 'imagen' ? (
          <>
            {/* ── Tarjeta gráfica (área que se captura como imagen) ── */}
            <div className="rounded-xl md:max-h-[48dvh] md:overflow-y-auto">
              <div ref={cardRef} className="rounded-xl overflow-hidden shadow-sm" style={{ fontFamily: "'Plus Jakarta Sans','Inter',sans-serif", background: '#ffffff' }}>
                {/* Cabecera de marca: ícono fijo y ampliado */}
                <div className="relative px-5 pt-5 pb-4 text-white overflow-hidden" style={{ background: 'linear-gradient(135deg,#f97316,#ea580c)' }}>
                  <div className="absolute rounded-full" style={{ width: 150, height: 150, right: -45, top: -55, background: 'rgba(255,255,255,.12)' }} />
                  <div className="absolute rounded-full" style={{ width: 90, height: 90, right: 40, bottom: -55, background: 'rgba(255,255,255,.08)' }} />
                  <div className="relative flex items-center gap-3.5">
                    <LogoChiki size={56} />
                    <div>
                      <p className="font-extrabold leading-none" style={{ fontSize: 26, letterSpacing: '-0.02em' }}>{MARCA_CLIENTE}</p>
                      <p className="text-[10px] uppercase font-bold mt-1" style={{ letterSpacing: '.22em', color: '#ffedd5' }}>Servicio de IPTV</p>
                    </div>
                  </div>
                  <p className="relative text-[11.5px] mt-3 font-medium" style={{ color: 'rgba(255,255,255,.92)' }}>
                    Toda la tele y el streaming en un solo servicio
                  </p>
                </div>

                {/* Incluye */}
                <div className="px-5 pt-3.5 pb-1">
                  <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400 mb-1.5">Incluye</p>
                  {INCLUYE.map((i, idx) => (
                    <div key={idx} className="flex items-start gap-2" style={{ padding: '3px 0' }}>
                      <span className="flex items-center justify-center rounded-full flex-shrink-0 mt-[1px]" style={{ width: 16, height: 16, background: '#dcfce7' }}>
                        <Check size={10.5} strokeWidth={3.2} style={{ color: '#15803d' }} />
                      </span>
                      <p className="text-[11.5px] leading-snug text-slate-700">{i.texto}</p>
                    </div>
                  ))}
                </div>

                {/* Instalación, soporte y dispositivos */}
                <div className="mx-5 mt-2.5 rounded-xl px-3.5 py-2.5" style={{ background: '#f8fafc', border: '1px solid #f1f5f9' }}>
                  {SERVICIO.map((s, idx) => { const Icono = ICONOS_SERVICIO[idx] || Check; return (
                    <div key={idx} className="flex items-start gap-2" style={{ padding: '3px 0' }}>
                      <Icono size={13} className="flex-shrink-0 mt-[2px]" style={{ color: '#0284c7' }} />
                      <p className="text-[11px] leading-snug text-slate-600">{s.texto}</p>
                    </div>
                  ) })}
                </div>

                {/* Una opción: precio grande. Varias: numeradas, por cantidad de pantallas */}
                <div className="mx-5 mt-3 pt-3 pb-1" style={{ borderTop: '2px dashed #e2e8f0' }}>
                  {!varias ? ofrecidas.map(o => (
                    <div key={o.id}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400">{o.nombre}</p>
                      <p className="text-[10.5px] text-slate-500 mt-0.5">
                        {textoPantallas(o.pantallas)} · {o.dur.totalMeses > 1 ? `${o.dur.totalMeses} meses corridos` : textoDuracion(o.dur)}
                      </p>
                      {o.porMes && (
                        <p className="text-[10.5px] font-semibold mt-0.5" style={{ color: '#c2410c' }}>
                          Sale a {precioDe(o.porMes)}/mes
                        </p>
                      )}
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-extrabold leading-none" style={{ fontSize: 27, color: '#ea580c' }}>{precioDe(o.precio)}</p>
                      {o.dur.gratis > 0 && (
                        <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: '#dcfce7', color: '#15803d' }}>
                          <Gift size={10} /> +{o.dur.gratis} mes{o.dur.gratis === 1 ? '' : 'es'} de regalo
                        </span>
                      )}
                    </div>
                  </div>
                    </div>
                  )) : (
                    <>
                      <p className="text-[13px] font-extrabold text-slate-800">Elige tu plan</p>
                      {porPantallas(ofrecidas).map(([n, lista]) => (
                        <div key={n} className="mt-2">
                          <p className="flex items-center gap-1.5 text-[11.5px] font-bold" style={{ color: '#0369a1' }}><Monitor size={12} /> {textoPantallas(n)}</p>
                          {lista.map(o => (
                            <div key={o.id} className="flex items-center gap-2.5 py-2" style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <span className="flex flex-shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white" style={{ width: 20, height: 20, background: '#c2410c' }}>{o.numero}</span>
                              <div className="min-w-0 flex-1">
                                <p className="text-[12.5px] font-bold leading-tight text-slate-800">{o.nombre}</p>
                                <p className="text-[10.5px] leading-snug text-slate-500">{textoDuracion(o.dur)}</p>
                              </div>
                              <div className="flex-shrink-0 text-right">
                                <p className="font-extrabold leading-none" style={{ fontSize: 17, color: '#c2410c' }}>{precioDe(o.precio)}</p>
                                {o.porMes && <p className="mt-1 text-[10.5px] font-semibold text-slate-600">{precioDe(o.porMes)}/mes</p>}
                              </div>
                            </div>
                          ))}
                        </div>
                      ))}
                    </>
                  )}
                </div>

                {/* Medios de pago */}
                <div className="mx-5 mt-2 mb-1 pt-2" style={{ borderTop: '1px solid #f1f5f9' }}>
                  <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400 mb-1">Medios de pago</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(enUSD
                      ? [[Globe, 'PayPal'], [Smartphone, `Nequi ${PAGO_NEQUI}`], [KeyRound, `Llave BreB ${PAGO_LLAVE}`]]
                      : [[Smartphone, `Nequi ${PAGO_NEQUI}`], [KeyRound, `Llave BreB ${PAGO_LLAVE}`], [Globe, 'PayPal']]
                    ).map(([Icono, texto], idx) => (
                      <span key={idx} className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10.5px] font-bold text-slate-700" style={{ background: '#f1f5f9' }}>
                        <Icono size={11} style={{ color: '#ea580c' }} /> {texto}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="px-5 pb-3.5 pt-2 flex items-center justify-between text-[10px] text-slate-400">
                  <span>Instalación incluida · soporte por WhatsApp</span>
                  <span>Oferta del {fechaLocal()}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mt-4 max-md:sticky max-md:bottom-0 max-md:z-10 max-md:-mx-4 max-md:bg-slate-100 max-md:px-4 max-md:py-2.5">
              <button
                onClick={handleCopiarImagen}
                disabled={trabajando || vacia}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition disabled:opacity-50"
              >
                {copiado ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                {copiado ? 'Copiado' : 'Copiar'}
              </button>
              <button
                onClick={handleWhatsAppImagen}
                disabled={trabajando || preparando || vacia}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white transition disabled:opacity-50 shadow-sm hover:shadow-md"
                style={{ background: 'linear-gradient(135deg,#22c55e,#16a34a)' }}
              >
                {trabajando || preparando ? <Loader2 size={15} className="animate-spin" /> : <MessageCircle size={15} />}
                {preparando ? 'Preparando…' : comparte && imagen.estado === 'error' ? 'Intentar de nuevo' : 'WhatsApp'}
            </button>
            </div>
            {guardar && imagen.blob && <ImagenLista blob={imagen.blob} nombre={nombreImagen} />}
            {comparte && imagen.estado === 'error' && <p role="alert" className="mt-2 text-xs text-red-700">No se pudo preparar la imagen. Revisa tu internet y toca “Intentar de nuevo”.</p>}
            <p className="text-[11px] text-slate-400 text-center mt-2.5">
              Se copia y se envía como imagen, con el diseño de la tarjeta.
              {enUSD ? ' Cotizada en dólares con la TRM indicada.' : negociado ? ' Con los precios que negociaste.' : ''}
            </p>
            <ModoWhatsApp className="justify-center mt-1.5" />
          </>
        ) : (
          <>
            {/* Vista previa estilo WhatsApp */}
            <div className="rounded-xl p-3 shadow-sm" style={{ background: '#ECE5DD' }}>
              <div
                className="rounded-xl rounded-tl-sm px-3.5 py-3 shadow-sm text-[12.5px] leading-relaxed text-slate-800 whitespace-pre-wrap md:max-h-[44dvh] md:overflow-y-auto"
                style={{ background: '#DCF8C6' }}
              >
                {mensaje}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mt-4 max-md:sticky max-md:bottom-0 max-md:z-10 max-md:-mx-4 max-md:bg-slate-100 max-md:px-4 max-md:py-2.5">
              <button
                onClick={handleCopiarTexto}
                disabled={vacia}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition disabled:opacity-50"
              >
                {copiado ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                {copiado ? 'Copiado' : 'Copiar'}
              </button>
              <button
                onClick={handleWhatsAppTexto}
                disabled={vacia}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white transition disabled:opacity-50 shadow-sm hover:shadow-md"
                style={{ background: 'linear-gradient(135deg,#22c55e,#16a34a)' }}
              >
                <MessageCircle size={15} />
                WhatsApp
              </button>
            </div>
            <p className="text-[11px] text-slate-400 text-center mt-2.5">
              Los *asteriscos* se ven en negrita.
              {enUSD ? ' Cotizada en dólares con la TRM indicada.' : negociado ? ' Con los precios que negociaste.' : ' Precio del Catálogo de venta.'}
            </p>
            <ModoWhatsApp className="justify-center mt-1.5" />
          </>
        )}
      </div>
    </div>
  )
}
