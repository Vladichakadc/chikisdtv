// Vista "Comprobante" del modal: a la izquierda se eligen las cuentas y los
// datos; a la derecha, el recibo que se copia o se envía como imagen.
import { useMemo, useState } from 'react'
import { Loader2, KeyRound, UserRound, CreditCard, Check, AlertTriangle, PenLine, Tag } from 'lucide-react'
import { LogoChiki } from '../../../components/ui/LogoChiki'
import { cn } from '../../../utils/cn'
import { formatDate, formatCurrency } from '../../../utils/excelUtils'
import { MARCA_CLIENTE, PAGO_LLAVE, PAGO_NEQUI } from '../../../config/negocio'
import { TIPOS, cuentasDe, conPago, seleccionInicial, atajos, armarComprobante, encabezadoAviso, encabezadoServicio, fechaClara, mesesDeServicio, planParaCliente } from './comprobante'
import { planesParaRenovar } from './renovacion'

const hoy = () => fechaClara(new Date().toLocaleDateString('en-CA'))
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
const ROJO = { titulo: null, fondo: 'linear-gradient(135deg,#dc2626,#991b1b)', acento: '#b91c1c', suave: '#fee2e2' }
const MONO = { fontFamily: 'ui-monospace,monospace' }

function Interruptor({ activo, onClick, icon: Icon, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={activo}
      className={cn('inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold border transition-colors',
        activo ? 'bg-orange-50 border-orange-300 text-orange-700' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300')}>
      <Icon size={13} /> {children}
    </button>
  )
}

function Dato({ etiqueta, children, derecha }) {
  return (
    <div className={derecha ? 'text-right' : undefined}>
      <p style={{ fontSize: 10, color: '#64748b' }}>{etiqueta}</p>
      <p style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>{children}</p>
    </div>
  )
}

// Un dato por renglón: etiqueta a la izquierda y valor a la derecha
function Renglon({ etiqueta, children, fuerte, codigo }) {
  return (
    <div className="flex items-baseline justify-between gap-3" style={{ padding: '2px 0' }}>
      <span className="shrink-0" style={{ fontSize: 12, color: '#64748b' }}>{etiqueta}</span>
      <span className="text-right" style={{ fontSize: codigo ? 16 : fuerte ? 15 : 13, fontWeight: fuerte ? 800 : 700, color: fuerte || '#0f172a', overflowWrap: 'anywhere', ...(codigo ? MONO : null) }}>{children}</span>
    </div>
  )
}

// Precios de hoy para renovar: el plan que tenía y el siguiente del catálogo
function PreciosRenovar({ planes }) {
  const filas = [['Tu plan actual', planes.actual], ['Siguiente plan', planes.siguiente]].filter(([, p]) => p?.precio != null)
  if (!filas.length) return null
  return (
    <div style={{ border: '1px solid #a7f3d0', background: '#ecfdf5', borderRadius: 8, padding: '8px 10px', marginTop: 8 }}>
      <p style={{ fontSize: 12, fontWeight: 800, color: '#065f46', marginBottom: 2 }}>Para renovar hoy</p>
      {filas.map(([titulo, p]) => (
        <div key={titulo} className="flex items-center justify-between gap-3" style={{ padding: '3px 0' }}>
          <span className="min-w-0">
            <span className="block" style={{ fontSize: 11, color: '#475569' }}>{titulo}</span>
            <span className="block" style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>{planParaCliente(p.tipoPlan, p.meses)}</span>
          </span>
          <span className="text-right shrink-0">
            <span className="block whitespace-nowrap" style={{ fontSize: 15, fontWeight: 800, color: '#047857' }}>{formatCurrency(p.precio)}</span>
            {p.meses > 1 && <span className="block whitespace-nowrap" style={{ fontSize: 11, color: '#475569' }}>{formatCurrency(Math.round(p.precio / p.meses))} por mes</span>}
          </span>
        </div>
      ))}
    </div>
  )
}

export function ComprobantePago({ soloEsta = false, row, datos, cargando, receiptRef, passwords, revelar, onCambio, children }) {
  const cuentas = useMemo(() => cuentasDe(row, datos), [row, datos])
  const rapidos = useMemo(() => atajos(cuentas), [cuentas])
  const [elegidas, setElegidas] = useState(null) // null = selección inicial
  const seleccion = useMemo(() => elegidas || (soloEsta ? new Set(rapidos.esta) : seleccionInicial(cuentas)), [elegidas, cuentas, soloEsta, rapidos])
  const c = useMemo(() => armarComprobante(cuentas, seleccion), [cuentas, seleccion])
  const [verMedio, setVerMedio] = useState(false)
  const [verCuenta, setVerCuenta] = useState(false)
  const [verPrecios, setVerPrecios] = useState(true)
  const [verClave, setVerClave] = useState(false)
  const [nota, setNota] = useState('')

  const cambiar = (fn) => (v) => { onCambio(); fn(v) }
  const elegir = cambiar((ids) => setElegidas(new Set(ids)))
  const alternar = (id) => elegir(seleccion.has(id) ? [...seleccion].filter(x => x !== id) : [...seleccion, id])
  // Las contraseñas se piden al encender el interruptor (queda registrado)
  const alternarClave = async () => {
    onCambio()
    if (verClave) return setVerClave(false)
    if (await revelar(cuentas.map(x => x.idPantalla), 'comprobante')) setVerClave(true)
  }

  const t = c.aviso ? ROJO : TIPOS[c.tipo]
  const aviso = c.aviso ? encabezadoAviso(c.incluidas) : null
  const servicio = !aviso && c.sinPago ? encabezadoServicio(c.incluidas) : null
  const varias = cuentas.length > 1
  const revisar = c.incluidas.filter(x => x.periodo.calculada || !x.periodo.inicio || !x.periodo.fin)
  const vacio = !cargando && c.incluidas.length === 0
  const botones = [
    ['todas', `Todas (${rapidos.todas.length})`],
    ['vigentes', `Vigentes (${rapidos.vigentes.length})`],
    ['vencidas', `Vencidas (${rapidos.vencidas.length})`],
    ['mismoDia', `Pagadas el ${rapidos.fecha ? formatDate(rapidos.fecha) : ''} (${rapidos.mismoDia.length})`],
    ['esta', 'Solo esta'],
  ].filter(([k]) => rapidos[k].length > 0 && !(k === 'mismoDia' && rapidos.mismoDia.length < 2))
  const igual = (ids) => ids.length === seleccion.size && ids.every(id => seleccion.has(id))

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_340px]">
      {/* ── Controles (fuera del área capturada) ── */}
      <div className="space-y-3 min-w-0">
        <section className="rounded-xl bg-white border border-slate-200 p-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-800">{varias ? `Cuentas del cliente (${cuentas.length})` : 'Cuenta'}</h3>
            <p className="text-xs text-slate-500" aria-live="polite">{plural(c.incluidas.length, 'incluida', 'incluidas')} · <strong className="text-slate-800">{c.sinPago ? 'sin pagos' : formatCurrency(c.total)}</strong></p>
          </div>
          {varias && !cargando && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {botones.map(([k, texto]) => (
                <button key={k} type="button" aria-pressed={igual(rapidos[k])} onClick={() => elegir(rapidos[k])}
                  className={cn('px-2.5 py-1 rounded-full text-xs font-semibold border', igual(rapidos[k]) ? 'bg-slate-800 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300')}>{texto}</button>
              ))}
            </div>
          )}
          {cargando
            ? <p className="flex items-center gap-2 text-sm text-slate-500 py-6 justify-center"><Loader2 size={15} className="animate-spin" /> Buscando los últimos pagos…</p>
            : (
              <ul className="mt-2 space-y-1.5 md:max-h-[38vh] overflow-y-auto pr-0.5">
                {cuentas.map(x => {
                  const pagada = conPago(x)
                  const dentro = seleccion.has(x.idPantalla)
                  return (
                    <li key={x.idPantalla}>
                      <label className={cn('flex items-start gap-2.5 px-2.5 py-2 rounded-lg border transition-colors focus-within:ring-2 focus-within:ring-orange-300',
                        dentro ? 'border-orange-300 bg-orange-50/60' : 'border-slate-200 bg-white', 'cursor-pointer hover:border-orange-300')}>
                        <input type="checkbox" className="sr-only" checked={dentro} onChange={() => alternar(x.idPantalla)} />
                        <span aria-hidden="true" className={cn('mt-0.5 h-4 w-4 shrink-0 rounded border flex items-center justify-center', dentro ? 'bg-orange-500 border-orange-500 text-white' : 'border-slate-300 bg-white')}>{dentro && <Check size={12} strokeWidth={3} />}</span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="text-[13px] font-semibold text-slate-800 truncate">{x.nickname || x.idPantalla}</span>
                            {x.esta && varias && <span className="text-[10px] font-semibold text-orange-700 shrink-0">esta</span>}
                          </span>
                          <span className="block text-xs text-slate-500">
                            {pagada ? `${TIPOS[x.tipo].corto} · ${x.pago.tipoPlan || 'sin plan'} · pagó ${formatDate(x.pago.fecha) || 'sin fecha'}` : 'Sin pago registrado: sale sin valor'}
                          </span>
                          {x.pago?.vinculo === 'nickname' && <span className="block text-[11px] text-amber-700">Pago encontrado por nickname: confirma que sea de esta cuenta.</span>}
                        </span>
                        <span className="text-right shrink-0">
                          <span className="block text-[13px] font-bold text-slate-800 tabular-nums">{pagada ? formatCurrency(x.pago.precioVenta) : '—'}</span>
                          <span className="inline-block mt-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: x.estado.bg, color: x.estado.color }}>{x.estado.texto}</span>
                        </span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            )}
          {!cargando && revisar.map(x => (
            <p key={x.idPantalla} className="mt-2 flex items-start gap-1.5 text-xs text-amber-700"><AlertTriangle size={13} className="mt-0.5 shrink-0" />
              {x.periodo.calculada
                ? `${x.nickname || x.idPantalla} no tiene fecha de ${x.periodo.calculada} en el Planificador: se calculó con el plan pagado. Confírmala antes de enviar.`
                : `${x.nickname || x.idPantalla} no tiene las fechas completas en el Planificador. Edítala para que salgan en el comprobante.`}
            </p>
          ))}
          {!cargando && !row.customerId && <p className="mt-2 text-xs text-amber-700">Esta pantalla no tiene Customer ID: no se pueden buscar otras cuentas del cliente.</p>}
        </section>

        <section className="rounded-xl bg-white border border-slate-200 p-3">
          <h3 className="text-sm font-bold text-slate-800 mb-2">Datos que se muestran</h3>
          <div className="flex flex-wrap gap-1.5">
            {!c.sinPago && <Interruptor activo={verMedio} onClick={() => cambiar(setVerMedio)(!verMedio)} icon={CreditCard}>Medio de pago</Interruptor>}
            <Interruptor activo={verCuenta} onClick={() => cambiar(setVerCuenta)(!verCuenta)} icon={UserRound}>Usuario</Interruptor>
            <Interruptor activo={verClave} onClick={alternarClave} icon={KeyRound}>Contraseña</Interruptor>
            {c.incluidas.some(x => x.vencida && x.pago?.tipoPlan) && <Interruptor activo={verPrecios} onClick={() => cambiar(setVerPrecios)(!verPrecios)} icon={Tag}>Precios para renovar</Interruptor>}
          </div>
          {(verCuenta || verClave) && <p className="flex items-center gap-1.5 text-xs text-amber-700 mt-2"><AlertTriangle size={13} /> La imagen incluirá estos datos de acceso.</p>}
          <label className="block mt-3 text-xs font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5"><PenLine size={12} /> Nota para el cliente (opcional)</span>
            <input value={nota} maxLength={90} onChange={(e) => cambiar(setNota)(e.target.value)} placeholder="Ej.: Incluye 1 mes de regalo"
              className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 text-base md:text-sm font-normal text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-300" />
          </label>
        </section>
      </div>

      {/* ── El recibo (área que se captura) y sus acciones ── */}
      <div className="min-w-0">
        <div ref={receiptRef} className="rounded-xl overflow-hidden shadow-sm" style={{ fontFamily: "'Plus Jakarta Sans','Inter',sans-serif", background: '#fff' }}>
          <div style={{ background: t.fondo, color: '#fff', padding: '18px 20px 20px' }}>
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2.5" style={{ fontSize: 15, fontWeight: 800 }}><LogoChiki size={34} /> {MARCA_CLIENTE}</span>
              <span style={{ fontSize: 11, opacity: 0.9 }}>{hoy()}</span>
            </div>
            <p style={{ fontSize: 19, fontWeight: 800, lineHeight: 1.2, marginTop: 14 }}>{aviso ? aviso.titulo : servicio ? servicio.titulo : `Comprobante ${t.titulo}`}</p>
            <p style={{ fontSize: servicio ? 20 : aviso && c.incluidas.length > 1 ? 26 : 34, fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.02em', marginTop: 6 }}>{cargando ? '…' : aviso ? aviso.fecha : servicio ? servicio.fecha : formatCurrency(c.total)}</p>
            <p style={{ fontSize: 12, opacity: 0.92 }}>
              {plural(c.incluidas.length, 'cuenta', 'cuentas')} · {plural(c.pantallas, 'pantalla', 'pantallas')}
            </p>
          </div>

          <div style={{ padding: '14px 20px 0' }}>
            <div className="flex items-start justify-between gap-3">
              <Dato etiqueta="Cliente">{[row.nombre, row.apellido].filter(Boolean).join(' ') || row.nickname || '—'}</Dato>
              {!aviso && !servicio && <Dato etiqueta="Fecha de pago" derecha>{c.fechas.length === 0 ? '—' : c.fechas.length === 1 ? fechaClara(c.fechas[0]) : 'Ver cada cuenta'}</Dato>}
            </div>
            {verMedio && c.medios.length > 0 && <div style={{ marginTop: 8 }}><Dato etiqueta="Medio de pago">{c.medios.join(', ')}</Dato></div>}
          </div>

          <ul style={{ padding: '12px 20px 4px' }}>
            {c.incluidas.map(x => {
              const { inicio, fin } = x.periodo
              const meses = mesesDeServicio(inicio, fin)
              const color = x.vencida ? ROJO : t
              const ultima = ['pago', 'servicio'].includes(x.tipo) ? TIPOS.pago.periodo : TIPOS[x.tipo].titulo
              return (
                <li key={x.idPantalla} style={{ border: `1px solid ${x.vencida ? '#fca5a5' : '#e2e8f0'}`, borderRadius: 12, marginBottom: 10, overflow: 'hidden' }}>
                  <div className="flex items-start justify-between gap-3" style={{ background: x.vencida ? '#fef2f2' : t.suave, padding: '9px 12px' }}>
                    <span style={{ fontSize: 14, fontWeight: 800, color: '#0f172a', overflowWrap: 'anywhere' }}>{x.nickname || x.idPantalla}</span>
                    <span className="whitespace-nowrap" style={{ fontSize: 14, fontWeight: 800, color: color.acento }}>{x.vencida ? 'Vencida' : !conPago(x) ? x.estado.clave === 'vigente' ? x.estado.texto : '' : x.repetida ? 'Incluida' : formatCurrency(x.pago.precioVenta)}</span>
                  </div>
                  <div style={{ padding: '8px 12px 10px' }}>
                    {c.mixto && !x.vencida && conPago(x) && <Renglon etiqueta="Concepto">{TIPOS[x.tipo].corto}</Renglon>}
                    {x.pago?.tipoPlan && <Renglon etiqueta="Plan">{planParaCliente(x.pago.tipoPlan, meses)}</Renglon>}
                    <Renglon etiqueta="Pantallas">{Number(x.pantallas) || 1}</Renglon>
                    {x.vencida && conPago(x) && <Renglon etiqueta="Último pago">{x.pago.fecha ? fechaClara(x.pago.fecha) : '—'}</Renglon>}
                    {x.vencida && conPago(x) && <Renglon etiqueta="Valor pagado">{x.repetida ? 'Incluido en el pago anterior' : formatCurrency(x.pago.precioVenta)}</Renglon>}
                    {!x.vencida && c.fechas.length > 1 && x.pago?.fecha && <Renglon etiqueta="Fecha de pago">{fechaClara(x.pago.fecha)}</Renglon>}
                    {x.vencida && <p style={{ fontSize: 12, fontWeight: 700, color: ROJO.acento, marginTop: 8 }}>Últimas fechas {ultima}</p>}
                    <div className="grid grid-cols-2" style={{ background: color.suave, border: x.vencida ? '1px solid #fca5a5' : undefined, borderRadius: 8, marginTop: x.vencida ? 4 : 8 }}>
                      {[[x.vencida ? 'Inició' : `Inicio ${TIPOS[x.tipo].periodo}`, inicio], [x.vencida ? 'Venció' : `Fin ${TIPOS[x.tipo].periodo}`, fin]].map(([titulo, fecha], i) => (
                        <div key={titulo} className="flex flex-col justify-between" style={{ padding: '8px 10px', borderLeft: i ? '1px solid #fff' : undefined }}>
                          <p style={{ fontSize: 11, color: '#475569' }}>{titulo}</p>
                          <p className="whitespace-nowrap" style={{ fontSize: 15, fontWeight: 800, color: color.acento }}>{fecha ? fechaClara(fecha) : 'Por confirmar'}</p>
                        </div>
                      ))}
                    </div>
                    {x.vencida && verPrecios && <PreciosRenovar planes={planesParaRenovar(x.pago, datos.catalogo, Number(x.pantallas) || 1)} />}
                    {(verCuenta || verClave) && (
                      <div style={{ background: '#f1f5f9', borderRadius: 8, padding: '8px 10px', marginTop: 8 }}>
                        <p style={{ fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 2 }}>Datos para ingresar</p>
                        {verCuenta && <Renglon etiqueta="Usuario" codigo>{x.cuenta || '—'}</Renglon>}
                        {verClave && <Renglon etiqueta="Contraseña" codigo>{passwords[x.idPantalla] || '—'}</Renglon>}
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
          {vacio && <p style={{ padding: '4px 20px 12px', fontSize: 12, color: '#92400e' }}>Elige al menos una cuenta para armarlo.</p>}

          {nota.trim() && <p style={{ margin: '4px 20px 8px', fontSize: 12, color: '#334155', overflowWrap: 'anywhere' }}>{nota.trim()}</p>}
          {aviso ? (
            <div style={{ padding: '12px 20px 16px', borderTop: '1px solid #f1f5f9' }}>
              <p style={{ fontSize: 14, fontWeight: 800, color: '#0f172a', lineHeight: 1.35 }}>Renueva y sigue viendo tus series, películas y deportes en vivo.</p>
              <div style={{ marginTop: 6 }}>
                <Renglon etiqueta="Nequi">{PAGO_NEQUI}</Renglon>
                <Renglon etiqueta="Llave">{PAGO_LLAVE}</Renglon>
              </div>
              <p style={{ fontSize: 12, color: '#334155', marginTop: 4 }}>Envíanos el pantallazo del pago y te dejamos activo.</p>
            </div>
          ) : <p style={{ padding: '10px 20px 16px', fontSize: 12, fontWeight: 600, color: '#334155', borderTop: '1px solid #f1f5f9' }}>
            {c.tipo === 'activacion' ? `¡Bienvenido a ${MARCA_CLIENTE}!` : `¡Gracias por seguir con ${MARCA_CLIENTE}!`}
          </p>}
        </div>
        {children(vacio)}
      </div>
    </div>
  )
}
