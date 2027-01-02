// Oferta de regreso para un cliente dado de baja: se ajusta el descuento, el
// los planes que se ofrecen y la vigencia, se ve cómo queda y se envía por WhatsApp
// (WhatsApp Web en computador) con el mensaje ya escrito.
import { useEffect, useMemo, useState } from 'react'
import { X, MessageCircle, Copy, Check, Gift, Star, RotateCcw, AlertTriangle, Sparkles } from 'lucide-react'
import { cn } from '../../../utils/cn'
import { useUi } from '../../../context/UiContext'
import { CurrencyInput } from '../../../components/ui/CurrencyInput'
import { normalizarTelefono, abrirWhatsApp, avisoWhatsApp, esDispositivoMovil } from '../../../utils/telefono'
import { ModoWhatsApp } from '../../../components/ui/ModoWhatsApp'
import { formatDate } from '../../../utils/excelUtils'
import { alternarModalidad, alternarPantallas, construirOferta, estrategiaDe, MODALIDADES, nombrePantallas, pantallasDe, pantallasPosibles, resumenOfrecido } from './ofertaRetencion'
import { COLORES_MOTIVO } from './lecturas'

const pesos = (v) => `$${Math.round(Number(v) || 0).toLocaleString('es-CO')}`
// La baja no está por recuperar: conviene pensarlo antes de escribirle
const AVISOS = {
  volvio: 'Este cliente ya volvió a comprar después de esta baja.',
  activo: 'Este cliente sigue activo con otra pantalla.',
  interno: 'Esta baja fue un cambio de cuenta o de pantalla, no una salida.',
}
const DESCUENTOS = [0, 10, 15, 20, 25, 30]
const VIGENCIAS = [0, 2, 3, 7] // días; 0 = vence hoy mismo

function Segmentos({ opciones, valor, onCambio, etiqueta, formato = (v) => v }) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className="flex gap-0.5 rounded-lg bg-slate-100 p-0.5">
      {opciones.map(v => (
        <button key={v} type="button" role="radio" aria-checked={valor === v} onClick={() => onCambio(v)}
          className={cn('flex-1 min-w-0 px-1 py-1.5 rounded-md text-xs font-semibold transition-colors',
            valor === v ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700')}>
          {formato(v)}
        </button>
      ))}
    </div>
  )
}

const Casilla = ({ va }) => (
  <span aria-hidden="true" className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-md border', va ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 bg-white')}>{va && <Check size={13} strokeWidth={3.5} />}</span>
)

// Convierte el formato de WhatsApp (*negrita*, ~tachado~) en la vista previa
function TextoWhatsApp({ texto }) {
  const partes = texto.split(/(\*[^*\n]+\*|~[^~\n]+~)/g)
  return partes.map((p, i) => {
    if (/^\*[^*]+\*$/.test(p)) return <strong key={i}>{p.slice(1, -1)}</strong>
    if (/^~[^~]+~$/.test(p)) return <s key={i} className="text-slate-500">{p.slice(1, -1)}</s>
    return <span key={i}>{p}</span>
  })
}

export function RetencionModal({ candidato, planes, onClose, onEnviada }) {
  const { showToast } = useUi()
  const movil = esDispositivoMovil()
  const est = estrategiaDe()

  const [descuento, setDescuento] = useState(est.descuento)
  const [vigencia, setVigencia] = useState(est.vigenciaDias)
  const [recomendado, setRecomendado] = useState(est.recomendado)
  const [ofrecer, setOfrecer] = useState(() => MODALIDADES.map(m => m.clave))
  const [pantallas, setPantallas] = useState(() => [pantallasDe(candidato)])
  const [precios, setPrecios] = useState({}) // { '2-anual': '120000' }: los escritos a mano
  const [telefono, setTelefono] = useState(candidato.telefono || '')
  const [copiado, setCopiado] = useState(false)

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const oferta = useMemo(
    () => construirOferta(candidato, planes, { descuento, vigenciaDias: vigencia, recomendado, ofrecer, pantallas, precios }),
    [candidato, planes, descuento, vigencia, recomendado, ofrecer, pantallas, precios],
  )
  const tel = useMemo(() => normalizarTelefono(telefono, candidato.pais), [telefono, candidato.pais])
  // Marcadas pero sin precio en el catálogo: no van en el mensaje hasta escribirlo
  const sinPrecio = oferta.opciones.filter(o => ofrecer.includes(o.clave) && !(o.precio > 0))
  const destacables = MODALIDADES.map(m => m.clave).filter(c => oferta.ofrecidas.some(o => o.clave === c))

  // La oferta queda guardada con lo que se le ofreció, para saber si volvió
  const registrar = (medio) => {
    const o = oferta.ofrecidas.find(x => x.recomendado)
    onEnviada?.(candidato, { medio, descuento: oferta.descuento, plan: resumenOfrecido(oferta.ofrecidas), valor: o?.precio, validaHasta: oferta.validoHasta })
  }
  const enviar = () => {
    if (!oferta.ofrecidas.length) return
    const r = abrirWhatsApp(tel.numero, oferta.mensaje)
    if (r.copiado || !r.abierta) { const aviso = avisoWhatsApp(r, { numero: tel.numero }); showToast(aviso.texto, aviso.tipo) }
    registrar('WhatsApp')
  }
  const copiar = async () => {
    if (!oferta.ofrecidas.length) return
    try {
      await navigator.clipboard.writeText(oferta.mensaje)
      setCopiado(true); setTimeout(() => setCopiado(false), 1800)
      registrar('Copiada')
    } catch { showToast('No se pudo copiar el mensaje.', 'error') }
  }

  const nombre = candidato.nombre || candidato.nickname

  return (
    <div className="fixed inset-0 z-[80] flex items-start sm:items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overflow-auto"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="ventana bg-white rounded-2xl shadow-2xl w-full max-w-5xl my-auto" role="dialog" aria-modal="true" aria-label={`Oferta de regreso para ${nombre}`}>
        <div className="ventana-cabecera rounded-t-2xl px-5 py-4 flex items-center justify-between text-white bg-gradient-to-r from-emerald-700 to-teal-600">
          <div className="flex items-center gap-3 min-w-0">
            <div className="bg-white/20 rounded-lg p-2"><Gift size={20} /></div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold leading-tight truncate">Oferta de regreso · {nombre}</h2>
              <p className="text-white/85 text-xs truncate">
                {candidato.fechaBaja ? `Se fue el ${formatDate(candidato.fechaBaja)}` : "Sin fecha de baja"} · {candidato.categoriaNombre}
                {candidato.ultimaVenta ? ` · último plan ${candidato.ultimaVenta.tipoPlan || ''} ${pesos(candidato.ultimaVenta.precioVenta)}` : ''}
              </p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="p-2 rounded-lg hover:bg-white/15 text-white/80 hover:text-white"><X size={18} /></button>
        </div>

        <div className="grid lg:grid-cols-[1.15fr_1fr] gap-5 p-4 sm:p-5">
          {/* Ajustes + tarjeta de la oferta */}
          <div className="space-y-4 min-w-0">
            {AVISOS[candidato.estado] && (
              <p role="alert" className="rounded-xl bg-amber-50 ring-1 ring-amber-200 px-3.5 py-2.5 text-sm text-amber-900 flex gap-2">
                <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" /> <span><strong>{AVISOS[candidato.estado]}</strong> Confirma que quieres enviarle la oferta.</span>
              </p>
            )}
            <div className="rounded-xl bg-emerald-50 ring-1 ring-emerald-100 px-3.5 py-2.5 text-sm text-emerald-900 flex gap-2">
              <Sparkles size={16} className="shrink-0 mt-0.5 text-emerald-600" />
              <p><strong>Estrategia sugerida para todos:</strong> {est.descuento}% de descuento en el primer pago y {est.vigenciaDias} días para decidir. Aquí abajo la cambias para este cliente y eliges qué planes le ofreces.</p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <span className="block text-xs font-semibold text-slate-600 mb-1">Descuento de regreso</span>
                <Segmentos etiqueta="Descuento" opciones={DESCUENTOS} valor={descuento} onCambio={setDescuento} formato={(v) => (v ? `${v}%` : 'No')} />
              </div>
              <div>
                <span className="block text-xs font-semibold text-slate-600 mb-1">Oferta válida por</span>
                <Segmentos etiqueta="Vigencia" opciones={VIGENCIAS} valor={vigencia} onCambio={setVigencia} formato={(v) => (v ? `${v} días` : 'Hoy')} />
              </div>
            </div>

            <fieldset>
              <legend className="mb-1.5 text-xs font-semibold text-slate-600">Pantallas que le ofreces<span className="font-normal text-slate-500"> · marca una o varias</span></legend>
              <div className="grid grid-cols-3 gap-2">
                {pantallasPosibles(candidato).map(n => {
                  const va = pantallas.includes(n), unico = va && pantallas.length === 1
                  return (
                    <label key={n} title={unico ? 'Debe quedar al menos una' : undefined}
                      className={cn('flex min-h-[52px] items-center gap-2 rounded-xl px-2.5 py-1.5 ring-1 transition-colors touch-manipulation focus-within:ring-2 focus-within:ring-emerald-500',
                        unico ? 'cursor-default' : 'cursor-pointer', va ? 'ring-2 ring-emerald-500 bg-emerald-50/60' : 'ring-slate-200 bg-white hover:ring-emerald-300')}>
                      <input type="checkbox" className="sr-only" checked={va} aria-disabled={unico} onChange={() => setPantallas(l => alternarPantallas(l, n))} />
                      <Casilla va={va} />
                      <span className="min-w-0 text-sm font-bold leading-tight text-slate-800">{n} {n === 1 ? 'pantalla' : 'pantallas'}{n === 3 && <span className="block text-[11px] font-normal text-slate-500">Dedicada</span>}</span>
                    </label>
                  )
                })}
              </div>
            </fieldset>

            {/* Un plan por tarjeta y, dentro, un precio por cada cantidad de pantallas marcada.
                La casilla y los precios van aparte: tocar un precio no debe desmarcar el plan */}
            <fieldset>
              <legend className="mb-1.5 text-xs font-semibold text-slate-600">Planes que le ofreces<span className="font-normal text-slate-500"> · marca uno o varios y cambia el precio si lo negociaste</span></legend>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {MODALIDADES.map(m => {
                  const va = ofrecer.includes(m.clave), unico = va && ofrecer.length === 1
                  const filas = oferta.opciones.filter(o => o.clave === m.clave)
                  return (
                    <div key={m.clave} className={cn('rounded-2xl ring-1 transition-colors', va ? 'ring-2 ring-emerald-500 bg-emerald-50/60' : 'ring-slate-200 bg-white')}>
                      <label title={unico ? 'Debe quedar al menos un plan' : undefined}
                        className={cn('block rounded-2xl p-3 touch-manipulation focus-within:ring-2 focus-within:ring-emerald-500', unico ? 'cursor-default' : 'cursor-pointer')}>
                        <input type="checkbox" className="sr-only" checked={va} aria-disabled={unico} onChange={() => setOfrecer(l => alternarModalidad(l, m.clave))} />
                        <span className="flex items-center gap-2">
                          <Casilla va={va} />
                          <span className="text-sm font-bold text-slate-800">{m.nombre}</span>
                          {oferta.ofrecidas.length > 1 && filas.some(o => o.recomendado) && <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700"><Star size={11} fill="currentColor" aria-hidden="true" /> Destacado</span>}
                        </span>
                        <span className="mt-1 block text-[11px] text-slate-500">{m.regalo ? `${m.pagas} meses + ${m.regalo} de regalo` : '1 mes'}</span>
                      </label>
                      {va && (
                        <div className="space-y-3 px-3 pb-3">
                          {filas.map(o => (
                            <div key={o.id}>
                              <div className="mb-1 flex min-h-[20px] items-center justify-between gap-2 text-xs text-slate-600">
                                <span className="font-semibold">{o.pantallas} {o.pantallas === 1 ? 'pantalla' : 'pantallas'}</span>
                                {o.ahorroDescuento > 0 && <span className="text-slate-500 line-through">{pesos(o.precioBase)}</span>}
                              </div>
                              <CurrencyInput aria-label={`Precio ${m.nombre.toLowerCase()} de ${nombrePantallas(o.pantallas)}`} value={precios[o.id] ?? o.sugerido ?? ''} placeholder={o.sugerido ? o.sugerido.toLocaleString('es-CO') : 'Escríbelo'}
                                className={cn('text-base font-bold', !(o.precio > 0) && 'border-amber-500')}
                                onChange={(e) => setPrecios(p => ({ ...p, [o.id]: e.target.value }))} />
                              {o.precio > 0 && o.meses > 1 && <span className="mt-1 block text-xs font-semibold text-emerald-700">{pesos(o.porMes)} al mes</span>}
                              {o.ahorroVsMensual > 0 && <span className="block text-[11px] text-slate-500">Ahorra {pesos(o.ahorroVsMensual)} vs. mes a mes</span>}
                              {o.respetado && <span className="block text-[11px] text-amber-700">Su precio de siempre</span>}
                              {o.negociado && (
                                <button type="button" onClick={() => setPrecios(({ [o.id]: _, ...resto }) => resto)}
                                  className="mt-1 inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-slate-700 underline underline-offset-2">
                                  <RotateCcw size={12} aria-hidden="true" /> {o.sugerido ? `Volver a ${pesos(o.sugerido)}` : 'Quitar precio'}
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </fieldset>
            {sinPrecio.length > 0 && (
              <p role="status" className="flex items-start gap-1.5 text-sm text-amber-800"><AlertTriangle size={14} className="mt-0.5 shrink-0" /> <span>Sin precio en el catálogo: {sinPrecio.map(o => `${o.nombre.toLowerCase()} de ${o.pantallas} ${o.pantallas === 1 ? 'pantalla' : 'pantallas'}`).join(', ')}. Escríbelo para que vaya en el mensaje.</span></p>
            )}
            {destacables.length > 1 && (
              <div>
                <span className="mb-1 block text-xs font-semibold text-slate-600">Cuál destacas con ⭐</span>
                <Segmentos etiqueta="Plan destacado" opciones={destacables} valor={oferta.ofrecidas.find(o => o.recomendado)?.clave} onCambio={setRecomendado}
                  formato={(v) => MODALIDADES.find(m => m.clave === v).nombre} />
              </div>
            )}
          </div>

          {/* Mensaje + envío */}
          <div className="space-y-3 min-w-0">
            <label className="block">
              <span className="block text-xs font-semibold text-slate-600 mb-1">WhatsApp del cliente</span>
              <input value={telefono} onChange={e => setTelefono(e.target.value)} inputMode="tel" placeholder="Ej. 300 123 4567"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300" />
              <span className={cn('block text-[11px] mt-1', tel.numero && tel.conIndicativo ? 'text-slate-400' : 'text-amber-700')}>
                {!telefono ? 'Sin teléfono registrado: escríbelo o elige el contacto en WhatsApp.' : tel.conIndicativo ? `Se enviará a +${tel.numero}` : 'Revisa el número: no tiene indicativo de país.'}
              </span>
            </label>

            <div className="rounded-2xl p-3 bg-[#e5ddd5]">
              <div className="ml-auto max-w-[95%] rounded-xl rounded-tr-sm bg-[#dcf8c6] px-3 py-2 text-[13px] leading-relaxed text-slate-800 whitespace-pre-wrap break-words shadow-sm max-h-[360px] overflow-auto">
                <TextoWhatsApp texto={oferta.mensaje} />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button type="button" onClick={enviar} disabled={!oferta.ofrecidas.length}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#25d366] hover:bg-[#1ebe5b] text-white text-sm font-bold shadow-sm disabled:opacity-40">
                <MessageCircle size={16} /> Enviar por WhatsApp{movil ? '' : ' Web'}
              </button>
              <button type="button" onClick={copiar} disabled={!oferta.ofrecidas.length}
                className="disabled:opacity-40 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                {copiado ? <Check size={15} /> : <Copy size={15} />} {copiado ? 'Copiado' : 'Copiar mensaje'}
              </button>
            </div>
            <ModoWhatsApp className="justify-center" />
            <p className="text-[11px] text-slate-400">
              <span className="inline-block w-2 h-2 rounded-full mr-1 align-middle" style={{ background: COLORES_MOTIVO[candidato.categoria] || '#94a3b8' }} />
              El descuento aplica al primer pago {oferta.ofrecidas.length > 1 ? 'del plan que elija el cliente' : 'del plan'}. Al enviarla o copiarla queda guardada en el historial del cliente.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
