// Comprobante de pago — se genera desde el panel Estatus Cliente.
// Dos vistas:
//  · Comprobante (ComprobantePago.jsx): recibo con el último pago de las
//    cuentas que se elijan; se copia como IMAGEN (html-to-image) y se reenvía
//    por WhatsApp: la imagen va al portapapeles y se abre el chat del cliente, donde
//    se pega. Un enlace de WhatsApp abre un chat pero solo lleva texto, y la hoja de
//    compartir lleva la imagen pero no deja decir a quién: queda como segunda opción.
//  · Renovación (solo VENCIDO / PROXIMO A VENCER): mensaje de venta listo
//    para WhatsApp con los precios del Catálogo de venta según el número de
//    pantallas de la CUENTA que se renueva (la fila del Planificador, no el
//    total del cliente), con el tono de la etapa de la secuencia de cobro
//    (antes / día / +3 días); se envía como TEXTO prellenado o se copia.
import { useEffect, useMemo, useRef, useState } from 'react'
import { X, Copy, Check, Loader2, MessageCircle, Megaphone, Receipt, Share2 } from 'lucide-react'
import api from '../../../config/api'
import { cn } from '../../../utils/cn'
import { useUi } from '../../../context/UiContext'
import { useCredenciales } from '../../../hooks/useCredenciales'
import { diasLabel, haceTexto } from './rowHelpers'
import { esRenovable, diasRestantesDe, planesParaRenovar, prepararRenovacion, etapaSugerida, ETAPAS_COBRO } from './renovacion'
import { normalizarTelefono, abrirWhatsApp, avisoWhatsApp, esDispositivoMovil } from '../../../utils/telefono'
import { ModoWhatsApp } from '../../../components/ui/ModoWhatsApp'
import { compartirImagen, copiarImagen, puedeCompartir } from '../../../utils/imagen'
import { ImagenLista } from '../../../components/ui/ImagenLista'
import { useImagenPrecargada } from '../../../hooks/useImagenPrecargada'
import { PlanActual } from './PlanesRenovacion'
import { SelectorPlan } from './SelectorPlan'
import { ComprobantePago } from './ComprobantePago'

const ESTADO_STYLE = {
  VIGENTE:  { bg: '#dcfce7', text: '#15803d' },
  ALERTA:   { bg: '#fef3c7', text: '#b45309' },
  VENCIDO:  { bg: '#fee2e2', text: '#b91c1c' },
  CORTESIA: { bg: '#dbeafe', text: '#1d4ed8' },
}
const chipStyle = (valor) => ESTADO_STYLE[(valor || '').toUpperCase()] || { bg: '#f1f5f9', text: '#475569' }

// `inicio`: qué vista se abre primero; `soloEsta`: el comprobante empieza solo con
// esta cuenta, sin las demás del cliente (así lo pide Chiki)
export function ComprobanteModal({ row, onClose, onRegistrado, ultimoRecordatorio, inicio, soloEsta = false }) {
  const { showToast } = useUi()
  const { passwords, revelar } = useCredenciales()
  const receiptRef = useRef(null)
  const renovable = esRenovable(row)
  const [vista, setVista] = useState(renovable && inicio !== 'comprobante' ? 'renovacion' : 'comprobante')
  const [datos, setDatos] = useState({ pago: null, pantallasDetalle: [] })
  const [telefono, setTelefono] = useState(null)
  const [pais, setPais] = useState(null)
  const [pantallasCliente, setPantallasCliente] = useState(1)
  const [catalogo, setCatalogo] = useState([])
  const [cargando, setCargando] = useState(true)
  const [copiado, setCopiado] = useState(false)
  const [trabajando, setTrabajando] = useState(false)
  // Deja constancia del envío (Recordado hace N días / efectividad). No
  // bloquea ni interrumpe al usuario si falla.
  const registrar = (tipo, canal) => {
    api.post('/admin/planificador/recordatorios', { idPantalla: row.idPantalla, tipo, canal, ...(tipo === 'renovacion' ? { etapa } : {}) })
      .then(() => onRegistrado?.())
      .catch(() => {})
  }

  useEffect(() => {
    let vivo = true
    if (!row.nickname) { setCargando(false); return }
    api.get(`/admin/planificador/comprobante/${encodeURIComponent(row.nickname)}`, {
      params: { idPantalla: row.idPantalla, ...(row.customerId ? { customerId: row.customerId } : {}) },
    })
      .then(r => {
        if (!vivo) return
        setDatos({ pago: r.data.pago, pantallasDetalle: r.data.pantallasDetalle || [], catalogo: r.data.catalogo || [] })
        setTelefono(r.data.telefono)
        setPais(r.data.pais || null)
        setPantallasCliente(r.data.pantallasCliente || 1)
        setCatalogo(r.data.catalogo || [])
      })
      .catch(() => { if (vivo) showToast('No se pudo consultar el último pago del nickname.', 'error') })
      .finally(() => { if (vivo) setCargando(false) })
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row.nickname, row.idPantalla, row.customerId])

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Secuencia de cobro: la etapa sugerida por los días; el admin puede elegir otra
  const [etapa, setEtapa] = useState(() => etapaSugerida(diasRestantesDe(row)))
  // Planes que se ofrecen: null = todos; si no, la lista de meses (1, 6, 12)
  const [meses, setMeses] = useState(null)
  // Pantallas de la cuenta que se renueva (la fila), no del cliente completo.
  const { ofertas, meses: elegidos, combo, porPantalla, pantallas: pantallasCuenta, identificarCuenta, mensaje } = useMemo(
    () => prepararRenovacion(row, { catalogo, pantallasCliente }, etapa, meses),
    [row, catalogo, pantallasCliente, etapa, meses],
  )

  // Número con indicativo (país del cliente; celular colombiano por defecto)
  const tel = useMemo(() => normalizarTelefono(telefono, pais), [telefono, pais])
  const numeroWhatsApp = () => tel.numero

  const dias = diasRestantesDe(row)
  const cambiarVista = (v) => { setVista(v); setCopiado(false) }

  // ── Acciones del comprobante (imagen) ────────────────────────────────────
  // La imagen del comprobante se prepara en segundo plano mientras se ve,
  // así WhatsApp y Copiar responden al instante
  const imagen = useImagenPrecargada(receiptRef, vista === 'comprobante' && !cargando)

  const handleCopiarImagen = async () => {
    setTrabajando(true)
    try {
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': imagen.obtener() })])
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2200)
      showToast('Comprobante copiado como imagen — pégalo donde lo necesites.', 'success')
      registrar('comprobante', 'copiado')
    } catch (e) {
      showToast(`No se pudo copiar la imagen: ${e.message || e}`, 'error')
    } finally {
      setTrabajando(false)
    }
  }

  const nombreImagen = `comprobante-${row.nickname || row.idPantalla}.png`
  const comparte = useMemo(() => esDispositivoMovil() && puedeCompartir(), [])
  const preparando = comparte && imagen.estado === 'prepara'
  const [guardar, setGuardar] = useState(false) // el celular no abrió la hoja de compartir

  // Celular: hoja de compartir con la imagen ya lista, directo en el toque. No se
  // bloquea ningún botón: en el iPhone esa hoja a veces nunca avisa que terminó.
  const compartir = async () => {
    if (!imagen.blob) { imagen.obtener().catch(() => {}); return }
    const r = await compartirImagen(imagen.blob, nombreImagen, dias < 0 ? 'Aviso de vencimiento' : 'Comprobante de pago')
    if (r === 'guardar') setGuardar(true)
    else if (r === 'enviada') registrar('comprobante', 'whatsapp')
  }

  // Celular con un número que WhatsApp puede encontrar: directo al chat del cliente
  const directo = comparte && !!tel.numero && tel.conIndicativo
  const enviarAlChat = async () => {
    if (!imagen.blob) { imagen.obtener().catch(() => {}); return }
    // Sin la imagen copiada no tiene sentido abrir el chat: se elige el contacto a mano
    if (!await copiarImagen(imagen.blob)) { showToast('Tu celular no dejó copiar la imagen. Elige WhatsApp y el contacto.', 'warning'); await compartir(); return }
    abrirWhatsApp(tel.numero, '')
    showToast('Comprobante copiado. En el chat, deja el dedo en el cuadro de mensaje y toca Pegar.', 'success')
    registrar('comprobante', 'whatsapp')
  }

  // Computador: la imagen va al portapapeles y se abre WhatsApp Web
  const handleWhatsAppImagen = async () => {
    if (directo) return enviarAlChat()
    if (comparte) return compartir()
    setTrabajando(true)
    try {
      // ClipboardItem acepta la promesa: se copia mientras la página aún tiene
      // el foco, y WhatsApp se abre justo después, todavía dentro del clic
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': imagen.obtener() })])
      const aviso = avisoWhatsApp(abrirWhatsApp(numeroWhatsApp(), ''), { numero: numeroWhatsApp(), imagen: true })
      showToast(aviso.texto, aviso.tipo)
      registrar('comprobante', 'whatsapp')
    } catch (e) {
      if (e?.name !== 'AbortError') showToast(`No se pudo preparar el envío: ${e.message || e}`, 'error')
    } finally {
      setTrabajando(false)
    }
  }

  // ── Acciones del mensaje de renovación (texto) ───────────────────────────
  const handleCopiarMensaje = async () => {
    try {
      await navigator.clipboard.writeText(mensaje)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2200)
      showToast('Mensaje de renovación copiado.', 'success')
      registrar('renovacion', 'copiado')
    } catch (e) {
      showToast(`No se pudo copiar el mensaje: ${e.message || e}`, 'error')
    }
  }

  const handleWhatsAppMensaje = () => {
    // Sin await antes de abrir WhatsApp: se mantiene dentro del gesto del usuario.
    // Computador → WhatsApp Web; celular → app (ver utils/telefono.js)
    const numero = numeroWhatsApp()
    const aviso = avisoWhatsApp(abrirWhatsApp(numero, mensaje), { numero })
    registrar('renovacion', 'whatsapp')
    showToast(aviso.texto, aviso.tipo)
  }

  const estado = row.estadoReal || '—'
  const estadoCss = chipStyle(row.estadoReal)

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-auto"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className={cn('ventana bg-slate-100 rounded-2xl shadow-2xl p-4 sm:p-5 my-auto w-full', vista === 'renovacion' ? 'max-w-[400px]' : 'max-w-[400px] md:max-w-[860px]')} role="dialog" aria-modal="true" aria-label={vista === 'renovacion' ? 'Mensaje de renovación' : 'Comprobante de pago'}>
        {/* Barra superior de acciones */}
        <div className="ventana-cabecera flex items-center justify-between mb-3">
          <p className="text-sm font-bold text-slate-700">
            {vista === 'renovacion' ? 'Mensaje de renovación' : 'Comprobante de pago'}
          </p>
          <button onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors">
            <X size={17} />
          </button>
        </div>

        {/* Pestañas: solo cuando la pantalla está VENCIDA / PROXIMA A VENCER */}
        {renovable && (
          <div className="grid grid-cols-2 gap-1 p-1 mb-3 rounded-xl bg-slate-200/70">
            <button
              onClick={() => cambiarVista('renovacion')}
              className={cn(
                'flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[12px] font-bold transition',
                vista === 'renovacion' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700',
              )}
            >
              <Megaphone size={13} /> Renovación
            </button>
            <button
              onClick={() => cambiarVista('comprobante')}
              className={cn(
                'flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[12px] font-bold transition',
                vista === 'comprobante' ? 'bg-white text-orange-700 shadow-sm' : 'text-slate-500 hover:text-slate-700',
              )}
            >
              <Receipt size={13} /> Comprobante
            </button>
          </div>
        )}

        {vista === 'renovacion' ? (
          <>
            {/* Contexto de la oferta */}
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: estadoCss.bg, color: estadoCss.text }}>{estado}</span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">{diasLabel(dias)}</span>
              {ultimoRecordatorio?.fecha && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700" title={`${ultimoRecordatorio.total || 1} recordatorio(s) en los últimos 30 días`}>
                  Recordado {haceTexto(ultimoRecordatorio.fecha)}
                </span>
              )}
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">
                Cuenta {row.nickname || row.idPantalla} · {pantallasCuenta} pantalla{pantallasCuenta === 1 ? '' : 's'}
              </span>
              {identificarCuenta && (
                <span
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700"
                  title="El cliente tiene otras cuentas; el mensaje solo cobra la renovación de esta."
                >
                  Cliente con {pantallasCliente} cuentas · solo se renueva esta
                </span>
              )}
            </div>

            {/* Secuencia de cobro: etapa del mensaje (cambia el tono) */}
            <div className="flex items-center gap-1 mb-2" role="radiogroup" aria-label="Etapa de la secuencia de cobro">
              {Object.entries(ETAPAS_COBRO).map(([clave, e]) => {
                const enviada = (ultimoRecordatorio?.etapas || []).includes(clave)
                return (
                  <button
                    key={clave}
                    type="button"
                    role="radio"
                    aria-checked={etapa === clave}
                    onClick={() => { setEtapa(clave); setCopiado(false) }}
                    title={`${e.label} · tono ${e.tono}${enviada ? ' · ya enviado en este ciclo' : ''}`}
                    className={cn(
                      'flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors',
                      etapa === clave
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-emerald-300'
                    )}
                  >
                    {enviada && <Check size={11} />} {e.orden}. {e.corto}
                  </button>
                )
              })}
            </div>

            {!cargando && <PlanActual className="mb-2" plan={planesParaRenovar(datos.pago, catalogo, pantallasCuenta).actual} />}
            {!cargando && <SelectorPlan className="mb-2.5" ofertas={ofertas} meses={elegidos} onElegir={(m) => { setMeses(m); setCopiado(false) }} />}

            {/* Vista previa estilo WhatsApp */}
            <div className="rounded-xl p-3 shadow-sm" style={{ background: '#ECE5DD' }}>
              <div
                className="rounded-xl rounded-tl-sm px-3.5 py-3 shadow-sm text-[12.5px] leading-relaxed text-slate-800 whitespace-pre-wrap"
                style={{ background: '#DCF8C6' }}
              >
                {cargando
                  ? <span className="flex items-center gap-2 text-slate-500"><Loader2 size={14} className="animate-spin" /> Preparando la oferta…</span>
                  : mensaje}
              </div>
            </div>

            {porPantalla && !cargando && (
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-2">
                El Catálogo de venta no tiene combo de {pantallasCuenta} pantallas — se ofertan precios por pantalla.
              </p>
            )}
            {!cargando && ofertas.length === 0 && (
              <p className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5 mt-2">
                No hay planes activos en el Catálogo de venta para armar la oferta.
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5 mt-4">
              <button
                onClick={handleCopiarMensaje}
                disabled={cargando || ofertas.length === 0}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition disabled:opacity-50"
              >
                {copiado ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                {copiado ? 'Copiado' : 'Copiar'}
              </button>
              <button
                onClick={handleWhatsAppMensaje}
                disabled={cargando || ofertas.length === 0}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white transition disabled:opacity-50 shadow-sm hover:shadow-md"
                style={{ background: 'linear-gradient(135deg,#22c55e,#16a34a)' }}
              >
                <MessageCircle size={15} />
                WhatsApp
              </button>
            </div>
            <p className="text-[11px] text-slate-400 text-center mt-2.5">
              Va como texto prellenado en WhatsApp; los *asteriscos* se ven en negrita.
              {tel.numero ? ` Chat: +${tel.numero}.` : ' Sin teléfono registrado: el mensaje se copia para que lo pegues en su chat.'}
            </p>
            <ModoWhatsApp className="justify-center mt-1.5" />
            {!cargando && tel.origen === 'sin_indicativo' && (
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-2">
                El teléfono {telefono} no tiene indicativo de país y el cliente no tiene país registrado: WhatsApp podría no encontrar el chat. Corrígelo en Clientes (ej. +34…).
              </p>
            )}
          </>
        ) : (
          <>
            <ComprobantePago soloEsta={soloEsta} row={row} datos={datos} cargando={cargando} receiptRef={receiptRef}
              passwords={passwords} revelar={revelar} onCambio={() => setCopiado(false)}>
              {(vacio) => (<>
            {/* ── Acciones ── */}
            <div className="grid grid-cols-2 gap-2.5 mt-4">
              <button
                onClick={handleCopiarImagen}
                disabled={trabajando || cargando || vacio}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition disabled:opacity-50"
              >
                {copiado ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                {copiado ? 'Copiado' : 'Copiar'}
              </button>
              <button
                onClick={handleWhatsAppImagen}
                disabled={trabajando || preparando || cargando || vacio}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white transition disabled:opacity-50 shadow-sm hover:shadow-md"
                style={{ background: 'linear-gradient(135deg,#22c55e,#16a34a)' }}
              >
                {trabajando || preparando ? <Loader2 size={15} className="animate-spin" /> : <MessageCircle size={15} />}
                {preparando ? 'Preparando…' : comparte && imagen.estado === 'error' ? 'Intentar de nuevo' : 'WhatsApp'}
            </button>
            </div>
            {directo && (
              <button type="button" onClick={compartir} disabled={trabajando || preparando || cargando || vacio}
                className="mt-2.5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition disabled:opacity-50">
                <Share2 size={15} /> Compartir y elegir el contacto
              </button>
            )}
            {guardar && imagen.blob && <ImagenLista blob={imagen.blob} nombre={nombreImagen} />}
            {comparte && imagen.estado === 'error' && <p role="alert" className="mt-2 text-xs text-red-700">No se pudo preparar la imagen. Revisa tu internet y toca “Intentar de nuevo”.</p>}
            {directo ? (
              <p className="mt-2.5 text-center text-xs text-slate-600">
                WhatsApp abre el chat de <strong>+{tel.numero}</strong> con la imagen ya copiada: deja el dedo en el cuadro de mensaje, toca <strong>Pegar</strong> y envía.
              </p>
            ) : (
              <p className="text-[11px] text-slate-400 text-center mt-2.5">
                Se copia y se envía como imagen, con el mismo formato del comprobante.
                {tel.numero ? ` Chat: +${tel.numero}.` : ''}
              </p>
            )}
            {!cargando && comparte && !directo && (
              <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                {tel.numero ? `El teléfono ${telefono} no tiene indicativo de país` : 'Este cliente no tiene teléfono registrado'}: elige el contacto a mano. Si lo corriges en Clientes, el chat se abre solo.
              </p>
            )}
            <ModoWhatsApp className="justify-center mt-1.5" />
              </>)}
            </ComprobantePago>
          </>
        )}
      </div>
    </div>
  )
}
