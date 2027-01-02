import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, CalendarClock, LifeBuoy, MessageCircle, Pencil, RefreshCcw, TrendingUp, Wallet } from 'lucide-react'
import api from '../../config/api'
import { useUi } from '../../context/UiContext'
import { useApiResource } from '../../hooks/useApiResource'
import { cn } from '../../utils/cn'
import { formatCurrency, formatDate, formatUSD } from '../../utils/excelUtils'
import { abrirWhatsApp, esDispositivoMovil, modoWhatsApp, normalizarTelefono } from '../../utils/telefono'
import { canalDe } from '../../config/canales'
import { Button } from '../../components/ui/Button'
import { DataTable } from '../../components/ui/DataTable'
import { EnlaceCliente } from '../../components/ui/EnlaceCliente'
import { KpiCard } from '../../components/ui/KpiCard'
import { KpiExplainModal } from '../../components/ui/KpiExplainModal'
import { Panel } from '../../components/ui/Panel'
import { CAMPOS_CLAVE, ESTADOS, faltantes, formatoTelefono } from './clientes/resumenClientes'
import { CANAL_MENSAJE, TIPO_MENSAJE, textoSinId } from './clientes/ficha'
import { FallaModal } from './fallas/FallaModal'
import { etiquetaTipoPago, medioDe } from './pagos/resumenPagos'
import { screenToVentaPrefill } from './planificador/CategoryPanel'
import { ComprobanteModal } from './planificador/ComprobanteModal'
import { RenovarModal } from './planificador/RenovarModal'
import { diasLabel, diasLabelClass } from './planificador/rowHelpers'

const plural = (n, uno, varios) => `${n.toLocaleString('es-CO')} ${n === 1 ? uno : varios}`
const derecha = { className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap' }
const fecha = (key, label) => ({ key, label, cellClassName: 'whitespace-nowrap', render: (r) => (r[key] ? formatDate(r[key]) : '—') })
const o = (key, label) => ({ key, label, render: (r) => r[key] || '—' })
const conNota = (texto, nota) => <><span className="whitespace-nowrap">{texto || '—'}</span>{nota && <span className="block text-xs text-slate-500 min-w-[10rem]">{nota}</span>}</>

const COLUMNAS = {
  pagos: [
    fecha('fecha', 'Fecha'),
    { key: 'precioVenta', label: 'Valor', ...derecha, render: (v) => formatCurrency(v.precioVenta || 0) },
    { key: 'tipoPago', label: 'Tipo', render: (v) => <span className="whitespace-nowrap">{etiquetaTipoPago(v.tipoPago)}</span> },
    o('tipoPlan', 'Plan'),
    { key: 'nickname', label: 'Pantalla', render: (v) => conNota(v.nickname, v.idPantalla) },
    { key: 'medioPago', label: 'Medio', render: (v) => medioDe(v.medioPago) },
  ],
  equipos: [
    fecha('fecha', 'Fecha'), o('equipo', 'Equipo'),
    { key: 'precioVenta', label: 'Valor', ...derecha, render: (v) => formatCurrency(v.precioVenta || 0) },
    { key: 'saldoDebe', label: 'Debe', ...derecha, render: (v) => (v.saldoDebe ? <span className="font-semibold text-red-700">{formatCurrency(v.saldoDebe)}</span> : '—') },
    o('serial', 'Serial'), o('garantia', 'Garantía'),
  ],
  fallas: [
    fecha('fecha', 'Fecha'),
    { key: 'tipo', label: 'Qué pasó', render: (f) => conNota(f.tipo, f.detalle) },
    { key: 'solucionada', label: 'Estado', render: (f) => (f.solucionada ? <span className="whitespace-nowrap text-emerald-800">Arreglada el {formatDate(f.solucionada)}</span> : <span className="whitespace-nowrap font-semibold text-red-700">Sin arreglar</span>) },
    { key: 'causa', label: 'Causa', render: (f) => conNota(f.causa || 'Sin definir', f.solucion) },
    { key: 'cuentaId', label: 'Alcance', render: (f) => <span className="whitespace-nowrap">{f.idPantalla ? `Su pantalla ${f.idPantalla}` : `Toda la cuenta ${f.cuentaId}`}</span> },
  ],
  mensajes: [
    fecha('fecha', 'Fecha'),
    { key: 'tipo', label: 'Mensaje', render: (m) => <span className="whitespace-nowrap">{TIPO_MENSAJE[m.tipo] || m.tipo}</span> },
    o('detalle', 'Sobre'),
    { key: 'canal', label: 'Medio', render: (m) => CANAL_MENSAJE[m.canal] || m.canal },
  ],
  bajas: [
    fecha('fechaBaja', 'Fecha'),
    { key: 'motivo', label: 'Motivo', render: (b) => conNota(b.motivo || 'Sin motivo registrado', b.observaciones) },
    o('nickname', 'Nickname'), o('tipoPlan', 'Plan'), { key: 'pantallas', label: 'Pantallas', ...derecha },
  ],
}
const TONO = { fallas: (f) => (f.solucionada ? undefined : 'mal'), equipos: (v) => (v.saldoDebe ? 'ojo' : undefined) }
const VISTAS = [['pagos', 'Pagos'], ['equipos', 'Equipos'], ['fallas', 'Fallas'], ['mensajes', 'Mensajes'], ['bajas', 'Bajas']]
const SIN_REGISTROS = {
  pagos: 'No tiene pagos registrados.', equipos: 'No ha comprado equipos.', fallas: 'No ha tenido fallas registradas.',
  mensajes: 'Aún no le has enviado mensajes desde la aplicación.', bajas: 'Nunca se ha dado de baja.',
}

function Dato({ etiqueta, children }) {
  return <div className="min-w-0"><dt className="text-xs text-slate-500">{etiqueta}</dt><dd className="text-sm font-medium text-brand-accent break-words">{children || <span className="font-normal text-slate-500">Sin registrar</span>}</dd></div>
}

function Accion({ icon: Icon, children, ...props }) {
  return (
    <button type="button" {...props} className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[34px] px-3 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50">
      <Icon size={14} /> {children}
    </button>
  )
}

export default function FichaClientePage() {
  const { customerId } = useParams()
  // La clave evita mostrar por un instante los datos del cliente anterior
  return <Ficha key={customerId} customerId={customerId} />
}

function Ficha({ customerId }) {
  const navigate = useNavigate()
  const { showToast } = useUi()
  const { data: d, error, reload } = useApiResource(`/admin/clients/ficha/${encodeURIComponent(customerId)}`, { initialData: null })
  const [vista, setVista] = useState('pagos')
  const [renovar, setRenovar] = useState(null)
  const [comprobante, setComprobante] = useState(null)
  const [falla, setFalla] = useState(null)   // { datos, pantalla }
  const [explicar, setExplicar] = useState(null)

  // Vuelve a donde estaba; si abrió el enlace directo, a la lista de clientes
  const volver = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/admin/clients'))
  const Volver = <button type="button" onClick={volver} className="inline-flex items-center gap-1.5 min-h-[40px] text-sm font-semibold text-slate-600 hover:text-brand-dark"><ArrowLeft size={16} /> Volver</button>

  if (error && !d) return <div>{Volver}<p role="alert" className="p-8 text-center text-red-600">{error}</p></div>
  if (!d) return <p role="status" className="p-8 text-center text-slate-500">Cargando la ficha…</p>

  const { cliente: c, servicio: s, deuda } = d
  const nombre = [c.nombre, c.apellido].filter(Boolean).join(' ') || `Cliente ${c.customerId}`
  const tel = normalizarTelefono(c.telefono, c.pais)
  const estado = ESTADOS[s.estado]
  const falta = c.enTabla ? faltantes(c).map(k => CAMPOS_CLAVE[k].replace('Sin ', '')) : []
  const abiertas = d.fallas.filter(f => !f.solucionada).length
  const sinId = textoSinId(d.sinId)
  const debe = [deuda.cop > 0 && formatCurrency(deuda.cop), deuda.usd > 0 && `US${formatUSD(deuda.usd)}`].filter(Boolean)
  const canal = c.enTabla ? canalDe(c) : null

  const escribir = () => {
    if (!esDispositivoMovil() && modoWhatsApp() === 'abierta') {
      navigator.clipboard?.writeText(`+${tel.numero}`).catch(() => {})
      showToast(`Número +${tel.numero} copiado. Búscalo en tu pestaña de WhatsApp.`, 'success')
    } else abrirWhatsApp(tel.numero, '')
  }
  const reportar = async (p) => {
    try {
      const { data } = await api.get('/admin/fallas-cuenta')
      setFalla({ datos: data, pantalla: data.pantallas.find(x => x.idPantalla === p.idPantalla) })
    } catch { showToast('No se pudo abrir el registro de fallas. Intenta de nuevo.', 'error') }
  }
  const abrirPagos = (p) => navigate('/admin/payments', { state: { prefillVenta: screenToVentaPrefill(p, p.cortesia ? 'cortesia' : 'vencido'), prefillSource: 'Ficha del cliente' } })

  const kpis = [
    { icon: CalendarClock, label: 'Servicio', value: estado.singular, tone: { activo: 'emerald', por_vencer: 'amber', vencido: 'red' }[s.estado] || 'indigo',
      sub: s.pantallas ? `${plural(s.pantallas, 'pantalla', 'pantallas')}${s.diasVence != null ? ` · ${diasLabel(s.diasVence).toLowerCase()}` : ''}` : d.bajas.length ? `Baja el ${formatDate(s.ultimaBaja)}` : 'No tiene pantallas',
      queEs: 'Cómo está el servicio del cliente hoy.', comoSeCalcula: 'Lo define la pantalla que vence **primero**. "Por vencer" es de 0 a 7 días.', origen: 'Planificador.' },
    { icon: Wallet, label: 'Total pagado', value: formatCurrency(s.totalPagado + s.totalEquipos), tone: 'orange', sub: [s.pagos && plural(s.pagos, 'pago', 'pagos'), s.compras && `${plural(s.unidades, 'equipo', 'equipos')} por ${formatCurrency(s.totalEquipos)}`].filter(Boolean).join(' · ') || 'Sin pagos',
      queEs: 'Todo lo que ha pagado por licencias y equipos.', comoSeCalcula: `Licencias **${formatCurrency(s.totalPagado)}** más equipos **${formatCurrency(s.totalEquipos)}**. Lo que se dio en $0 no cuenta como pago.`, origen: 'Pagos y Venta de Equipos.' },
    { icon: TrendingUp, label: 'Últimos 12 meses', value: formatCurrency(s.recaudo12m + s.equipos12m), tone: 'sky', sub: s.ultimoPago ? `Último pago: ${formatDate(s.ultimoPago)}` : 'Sin pagos',
      queEs: 'Lo que pagó por licencias y equipos en el último año.', comoSeCalcula: `Licencias **${formatCurrency(s.recaudo12m)}** más equipos **${formatCurrency(s.equipos12m)}**, hasta hoy.`, origen: 'Pagos y Venta de Equipos.' },
    { icon: AlertTriangle, label: 'Debe', value: debe[0] || (deuda.registros ? 'Sí' : '$0'), tone: deuda.registros ? 'red' : 'emerald', sub: debe[1] ? `y ${debe[1]}` : deuda.registros ? (debe[0] ? 'Pendiente de cobro' : 'Sin monto registrado') : 'Está al día',
      queEs: 'Saldo pendiente del cliente.', comoSeCalcula: 'Deuda marcada en sus pantallas más el saldo de sus equipos. Pesos y dólares **no se suman** entre sí.', origen: 'Planificador y Venta de Equipos.' },
  ]

  return (
    <div className="space-y-5 pb-12">
      <KpiExplainModal info={explicar} onClose={() => setExplicar(null)} />
      {renovar && <RenovarModal row={renovar} onClose={() => setRenovar(null)} onAbrirPagos={() => abrirPagos(renovar)} onRenovado={() => { setRenovar(null); reload() }} />}
      {comprobante && <ComprobanteModal row={comprobante} onClose={() => setComprobante(null)} onRegistrado={reload} />}
      {falla && <FallaModal datos={falla.datos} pantallaInicial={falla.pantalla} onClose={() => setFalla(null)} onGuardado={reload} />}

      <header>
        {Volver}
        <div className="flex flex-wrap items-start justify-between gap-3 mt-1">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-accent leading-tight break-words" style={{ fontFamily: "'Plus Jakarta Sans',sans-serif", letterSpacing: '-0.02em' }}>{nombre}</h1>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5 text-sm text-slate-600">
              <span className={cn('inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ring-1', estado.cls)}>{estado.singular}</span>
              <span>ID {c.customerId}</span>
              {c.desde && <span>· Cliente desde {formatDate(c.desde)}</span>}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {c.enTabla && <Button variant="secondary" onClick={() => navigate('/admin/clients', { state: { editar: c.customerId } })}><Pencil size={15} /> Editar datos</Button>}
            {tel.numero && <button type="button" onClick={escribir} className="inline-flex items-center gap-2 px-4 min-h-[40px] rounded-lg text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800"><MessageCircle size={16} /> WhatsApp</button>}
          </div>
        </div>
      </header>

      {!c.enTabla && <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Este ID tiene registros, pero no está en el módulo Clientes. Por eso no hay datos de contacto.</p>}
      {sinId && <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">A nombre de {nombre} hay {sinId} sin ID de cliente, por fuera de esta ficha. Si corresponde a esta persona, agrega el ID {c.customerId} en ese módulo.</p>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map(({ queEs, comoSeCalcula, origen, ...k }) => (
          <KpiCard key={k.label} {...k} onClick={() => setExplicar({ title: k.label, value: k.value, icon: k.icon, queEs, comoSeCalcula, origen })} />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <Panel titulo="Pantallas" className="lg:col-span-2">
          {d.pantallas.length === 0 ? <p className="text-sm text-slate-500">No tiene pantallas asignadas.</p> : (
            <ul className="divide-y divide-slate-200">
              {d.pantallas.map(p => (
                <li key={p.idPantalla} className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-brand-accent break-words">{p.nickname} <span className="font-normal text-sm text-slate-500">· {p.idPantalla}{p.pantallas > 1 && ` · ${p.pantallas} pantallas`}</span></p>
                    <p className="text-sm text-slate-600">
                      {p.duracionReal ? <><span className={diasLabelClass(p.diasVencimientoReal)}>{diasLabel(p.diasVencimientoReal)}</span> · {formatDate(p.duracionReal)}</> : 'Sin fecha de vencimiento'}
                      {p.tipoPlan && ` · ${p.tipoPlan}`}{p.cortesia && ' · Cortesía'}
                    </p>
                    {!!p.debe && <p className="text-sm font-semibold text-red-700">Debe {[p.montoDebe > 0 && formatCurrency(p.montoDebe), p.montoDebeUSD > 0 && `US${formatUSD(p.montoDebeUSD)}`].filter(Boolean).join(' y ') || '(sin monto registrado)'}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Accion icon={RefreshCcw} onClick={() => setRenovar(p)} aria-label={`Renovar ${p.nickname}`}>Renovar</Accion>
                    <Accion icon={MessageCircle} onClick={() => setComprobante(p)} aria-label={`Enviar comprobante o recordatorio de ${p.nickname}`}>Mensaje</Accion>
                    <Accion icon={LifeBuoy} onClick={() => reportar(p)} aria-label={`Registrar falla de ${p.nickname}`}>Falla</Accion>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel titulo="Datos del cliente">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Dato etiqueta="Teléfono">{formatoTelefono(c.telefono, c.pais)}</Dato>
            <Dato etiqueta="Ubicación">{[c.ciudad?.replace(/(^|\s)\S/g, l => l.toUpperCase()), c.pais].filter(Boolean).join(', ')}</Dato>
            <Dato etiqueta="Tipo de cliente">{c.tipoCliente}</Dato>
            <Dato etiqueta="Cómo llegó">{canal}</Dato>
            {d.referidoPor && <Dato etiqueta="Lo refirió"><EnlaceCliente id={d.referidoPor.customerId}>{d.referidoPor.nombre}</EnlaceCliente></Dato>}
            {d.referidos.length > 0 && (
              <div className="col-span-2"><Dato etiqueta={`Ha referido a ${d.referidos.length}`}>
                {d.referidos.map((r, i) => <span key={r.customerId}>{i > 0 && ', '}<EnlaceCliente id={r.customerId}>{r.nombre}</EnlaceCliente></span>)}
              </Dato></div>
            )}
            {c.observaciones && <div className="col-span-2"><Dato etiqueta="Observaciones">{c.observaciones}</Dato></div>}
          </dl>
          {falta.length > 0 && <p className="mt-3 pt-3 border-t border-slate-200 text-sm text-amber-800">Falta: {falta.join(', ')}.</p>}
        </Panel>
      </div>

      <Panel titulo="Historial">
        <div role="group" aria-label="Qué historial ver" className="flex flex-wrap gap-2 mb-4">
          {VISTAS.map(([k, t]) => (
            <button key={k} type="button" aria-pressed={vista === k} onClick={() => setVista(k)}
              className={cn('min-h-[40px] sm:min-h-[36px] px-3.5 rounded-full text-sm font-semibold border', vista === k ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100')}>
              {t} <span className="tabular-nums font-normal">{d[k].length}</span>
            </button>
          ))}
        </div>
        {vista === 'fallas' && abiertas > 0 && <p className="mb-3 text-sm text-red-800">{plural(abiertas, 'falla sin arreglar', 'fallas sin arreglar')}. Ciérralas en <Link to="/admin/fallas" className="font-semibold underline">Fallas y Soporte</Link>.</p>}
        {d[vista].length ? <DataTable key={vista} columns={COLUMNAS[vista]} data={d[vista]} maxHeight="28rem" tono={TONO[vista]} leyenda={[['mal', 'Falla sin arreglar'], ['ojo', 'Equipo con saldo pendiente']]} /> : <p className="py-6 text-center text-sm text-slate-500">{SIN_REGISTROS[vista]}</p>}
        {vista === 'equipos' && d.registrados.length > 0 && (
          <p className="mt-3 text-sm text-slate-600"><strong>Dispositivos registrados:</strong> {d.registrados.map(x => `${x.nombre} (${x.tipo}${x.activo ? '' : ', inactivo'})`).join(', ')}.</p>
        )}
      </Panel>
    </div>
  )
}
