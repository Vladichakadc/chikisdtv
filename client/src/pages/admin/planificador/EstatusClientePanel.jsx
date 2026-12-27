// Panel "Estatus Cliente" del Planificador: vista de trabajo de todos los
// clientes con búsqueda propia, filtros por estado con contadores, orden por
// columna, barra de vigencia del plan y acciones directas (comprobante,
// renovar, editar). Se puede copiar como imagen para compartir el estatus.
//
// El estado de la vista (búsqueda, filtro, orden, columnas) vive en
// PlanificadorPage: así se conserva cuando la página recarga los datos, por
// ejemplo después de renovar un plan desde aquí.
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  Users, X, Copy, Check, Loader2, KeyRound, Eye, EyeOff, Maximize2, Minimize2, Receipt,
  Search, RefreshCcw, Pencil, ChevronUp, ChevronDown, ChevronsUpDown, Wallet, ArrowDownUp,
} from 'lucide-react'
import { EnlaceCliente } from '../../../components/ui/EnlaceCliente'
import * as htmlToImage from 'html-to-image'
import { cn } from '../../../utils/cn'
import { useUi } from '../../../context/UiContext'
import { Badge } from '../../../components/ui/Badge'
import { formatDate, formatCurrency } from '../../../utils/excelUtils'
import { getPlanSortVal, diasLabel, diasLabelClass, ROW_BG, DIAS_ALERTA_DEFAULT } from './rowHelpers'
import {
  ESTADOS_ESTATUS, ESTADO_INFO, VISTA_INICIAL, calcularEstatus, progresoPlan, siguienteOrden, nombreCompleto,
  ORDENES_MOVIL, claveOrden, ordenDesdeValor,
} from './estatusVista'
import { alternar } from '../../../utils/filtrosGuardados'

// Ancho desde el que se usa la tabla (breakpoint "sm" de Tailwind)
const esEscritorio = () => typeof window !== 'undefined' && window.matchMedia?.('(min-width: 640px)').matches

// Color de cada estado: botón de filtro activo, punto del botón inactivo y
// barra de vigencia de la fila
const TONO = {
  ALL:      { activo: 'bg-slate-800 text-white border-slate-800',      punto: 'bg-slate-400',   barra: 'bg-slate-400' },
  vencido:  { activo: 'bg-red-600 text-white border-red-600',          punto: 'bg-red-500',     barra: 'bg-red-500' },
  alerta:   { activo: 'bg-amber-500 text-white border-amber-500',      punto: 'bg-amber-400',   barra: 'bg-amber-500' },
  vigente:  { activo: 'bg-emerald-600 text-white border-emerald-600',  punto: 'bg-emerald-500', barra: 'bg-emerald-500' },
  cortesia: { activo: 'bg-orange-500 text-white border-orange-500',    punto: 'bg-orange-400',  barra: 'bg-orange-400' },
  libre:    { activo: 'bg-slate-500 text-white border-slate-500',      punto: 'bg-slate-300',   barra: 'bg-slate-300' },
}

// Borde izquierdo de cada tarjeta en el celular, con el color de su estado
const BORDE_ESTADO = {
  vencido: 'border-l-red-500', alerta: 'border-l-amber-400', vigente: 'border-l-emerald-500',
  cortesia: 'border-l-orange-400', libre: 'border-l-slate-300',
}

const PLAN_VARIANTE = { 'Plan Anual': 'success', 'Plan Semestral': 'warning', 'Plan Mensual': 'neutral', REVISAR: 'error' }

function TipoPlan({ p }) {
  if (!p.tipoPlan && p.duracionPlan == null) return <span className="text-gray-300">—</span>
  const label = getPlanSortVal(p, 'tipoPlan')
  return <Badge variant={p.tipoPlan ? 'orange' : PLAN_VARIANTE[label]}>{label}</Badge>
}

function Deuda({ p }) {
  if (!p.debe) return <span className="text-emerald-600 font-medium">Al día</span>
  return (
    <div className="flex flex-col items-start gap-0.5">
      {!p.montoDebe && !p.montoDebeUSD && <Badge variant="error">Debe</Badge>}
      {p.montoDebe > 0 && <Badge variant="error">{formatCurrency(p.montoDebe)}</Badge>}
      {p.montoDebeUSD > 0 && <Badge variant="error">US${Number(p.montoDebeUSD).toLocaleString('en-US')}</Badge>}
    </div>
  )
}

// Fechas del plan real con una barra que muestra cuánto se ha consumido
function Vigencia({ p }) {
  const pct = progresoPlan(p)
  if (!p.inicioReal && !p.duracionReal) return <span className="text-gray-300">Sin plan</span>
  return (
    <div className="min-w-[150px]">
      <div className="flex items-center justify-between gap-2 text-[11px] text-gray-600 tabular-nums">
        <span>{p.inicioReal ? formatDate(p.inicioReal) : '—'}</span>
        <span className="text-gray-300">a</span>
        <span className="font-medium text-gray-800">{p.duracionReal ? formatDate(p.duracionReal) : '—'}</span>
      </div>
      {pct != null && (
        <div
          className="mt-1 h-1.5 rounded-full bg-gray-100 overflow-hidden"
          role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}
          aria-label={`Plan consumido al ${pct}%`}
        >
          <div className={cn('h-full rounded-full', TONO[p._estado]?.barra)} style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  )
}

function ThOrden({ colKey, label, orden, onOrden, className }) {
  const activo = orden?.key === colKey
  const Icono = !activo ? ChevronsUpDown : orden.dir === 'asc' ? ChevronUp : ChevronDown
  return (
    <th
      aria-sort={activo ? (orden.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
      className={cn('sticky top-0 z-10 bg-slate-50 px-3 py-2 text-left font-semibold text-slate-600 whitespace-nowrap border-b border-slate-200', className)}
    >
      <button
        type="button"
        onClick={() => onOrden(colKey)}
        className={cn('inline-flex items-center gap-1 rounded hover:text-purple-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-500', activo && 'text-purple-700')}
      >
        {label}
        <Icono size={12} className={activo ? 'text-purple-600' : 'text-slate-300'} />
      </button>
    </th>
  )
}

function Th({ children, className, ...rest }) {
  return (
    <th {...rest} className={cn('sticky top-0 z-10 bg-slate-50 px-3 py-2 text-left font-semibold text-slate-600 whitespace-nowrap border-b border-slate-200', className)}>
      {children}
    </th>
  )
}

function Clave({ p, showPwd, passwords }) {
  return showPwd && passwords?.[p.idPantalla] != null
    ? <span className="font-mono text-gray-700">{passwords[p.idPantalla]}</span>
    : <span className="text-gray-400 tracking-widest select-none" aria-label="Clave oculta">••••••</span>
}

// Botones de acción de una fila (tabla y tarjetas móviles)
function Acciones({ p, onComprobante, onRenovar, onEdit, movil }) {
  const puedeRenovar = (p._estado === 'vencido' || p._estado === 'alerta') && !!onRenovar
  const base = cn(
    'inline-flex items-center justify-center gap-1.5 rounded-lg border font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-500',
    movil ? 'text-xs min-h-[40px]' : 'text-[11px]',
  )
  const tam = movil ? 'flex-1 px-3' : 'px-2 py-1'
  return (
    <div className={cn('flex items-center', movil ? 'gap-2' : 'gap-1.5 justify-end')}>
      <button
        type="button"
        onClick={() => onComprobante(p)}
        disabled={!p.nickname}
        title={p.nickname ? 'Comprobante y mensaje de renovación para WhatsApp' : 'Sin nickname: no hay pagos que consultar'}
        className={cn(base, tam, p.nickname
          ? 'bg-white text-slate-700 border-slate-200 hover:border-purple-300 hover:text-purple-700'
          : 'bg-gray-50 text-gray-300 border-gray-100 cursor-not-allowed')}
      >
        <Receipt size={movil ? 14 : 12} /> Comprobante
      </button>
      {puedeRenovar && (
        <button
          type="button"
          onClick={() => onRenovar(p)}
          title="Registrar la venta y extender el plan en un paso"
          className={cn(base, tam, 'text-white border-transparent bg-gradient-to-r from-purple-500 to-fuchsia-500 hover:from-purple-600 hover:to-fuchsia-600')}
        >
          <RefreshCcw size={movil ? 14 : 12} /> Renovar
        </button>
      )}
      {onEdit && (
        <button
          type="button"
          onClick={() => onEdit(p)}
          title="Editar pantalla"
          aria-label={`Editar pantalla ${p.idPantalla}`}
          className={cn(base, movil ? 'w-10' : 'p-1.5', 'bg-white text-slate-500 border-slate-200 hover:text-purple-700 hover:border-purple-300')}
        >
          <Pencil size={movil ? 15 : 12} />
        </button>
      )}
    </div>
  )
}

export function EstatusClientePanel({
  pantallas, diasAlerta = DIAS_ALERTA_DEFAULT, vista = VISTA_INICIAL, onVistaChange,
  passwords, revelar, enPausa = false, onClose, onComprobante, onRenovar, onEdit,
}) {
  const { showToast } = useUi()
  const [showPwd, setShowPwd] = useState(false)
  const [copied, setCopied] = useState(false)
  const [copiandoImg, setCopiandoImg] = useState(false)
  const tablaRef = useRef(null)
  const buscarRef = useRef(null)
  const listaRef = useRef(null)
  const tituloId = useId()

  const set = (patch) => onVistaChange(v => ({ ...v, ...patch }))
  const mostrarCuenta = !!vista.cuenta
  const expandido = !!vista.expandido

  const { filas, conteos, totales } = useMemo(
    () => calcularEstatus(pantallas, vista, diasAlerta),
    [pantallas, vista, diasAlerta],
  )
  const total = pantallas?.length || 0
  const hayFiltros = !!vista.busqueda || vista.estado.length > 0 || vista.soloDeben
  const limpiarFiltros = () => onVistaChange(v => ({ ...v, busqueda: '', estado: [], soloDeben: false }))
  const ordenarPor = (k) => set({ orden: siguienteOrden(vista.orden, k) })

  // Si el Planificador se recarga, la página descarta las contraseñas
  // reveladas (el mapa queda vacío): entonces se vuelven a ocultar aquí
  const sinClaves = Object.keys(passwords || {}).length === 0
  useEffect(() => { if (sinClaves) setShowPwd(false) }, [sinClaves])

  // Al abrir en escritorio, el cursor queda en la búsqueda. En el celular no,
  // para que el teclado no tape la lista apenas se abre el panel.
  useEffect(() => { if (esEscritorio()) buscarRef.current?.focus() }, [])

  // Mientras el panel está abierto, la página de atrás no se desplaza (en el
  // iPhone el dedo arrastraba el Planificador detrás del panel)
  useEffect(() => {
    const previo = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previo }
  }, [])

  // Al cambiar búsqueda, filtro u orden, las tarjetas vuelven al inicio
  const ordenValor = claveOrden(vista.orden)
  useEffect(() => { if (listaRef.current) listaRef.current.scrollTop = 0 }, [vista.busqueda, vista.estado, vista.soloDeben, ordenValor])

  // Teclado: Esc cierra el panel (o primero borra la búsqueda si se está
  // escribiendo en ella), "/" lleva a la búsqueda. Mientras hay un modal
  // abierto encima (comprobante, renovar, editar) el panel no responde.
  useEffect(() => {
    if (enPausa) return
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (document.activeElement === buscarRef.current && vista.busqueda) onVistaChange(v => ({ ...v, busqueda: '' }))
        else onClose()
        return
      }
      const escribiendo = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
      if (e.key === '/' && !escribiendo) { e.preventDefault(); buscarRef.current?.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enPausa, vista.busqueda, onClose, onVistaChange])

  // "Mostrar claves": pide las contraseñas de las filas visibles (queda registrado)
  const togglePwd = async () => {
    if (showPwd) { setShowPwd(false); return }
    if (await revelar(filas.map(r => r.idPantalla), 'estatus')) setShowPwd(true)
  }

  // Copia la vista actual como IMAGEN: captura la tabla completa, incluidas
  // las filas fuera del scroll, sin la columna de acciones.
  const copiarImagen = async () => {
    const el = tablaRef.current
    if (!el || copiandoImg) return
    setCopiandoImg(true)
    try {
      const colExcluida = el.querySelector('th[data-nocapture]')?.offsetWidth || 0
      const blob = await htmlToImage.toBlob(el, {
        // Con listas muy largas se baja la resolución para no exceder el
        // tamaño máximo de canvas del navegador
        pixelRatio: el.scrollHeight > 6000 ? 1 : 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
        width: el.scrollWidth - colExcluida,
        height: el.scrollHeight,
        style: { maxHeight: 'none', overflow: 'visible' },
        filter: (n) => !(n.hasAttribute && n.hasAttribute('data-nocapture')),
      })
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })])
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
      showToast('Estatus copiado como imagen. Pégalo donde lo necesites.', 'success')
    } catch (e) {
      showToast(`No se pudo copiar la imagen: ${e.message || e}`, 'error')
    } finally {
      setCopiandoImg(false)
    }
  }

  const resumen = [
    conteos.vencido > 0 && `${conteos.vencido} ${conteos.vencido === 1 ? 'vencido' : 'vencidos'}`,
    conteos.alerta > 0 && `${conteos.alerta} por vencer`,
    conteos.deben > 0 && `${conteos.deben} con deuda`,
  ].filter(Boolean)

  const btnHeader = 'flex items-center justify-center gap-1.5 px-3 sm:px-2.5 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 rounded-lg text-xs font-medium border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-white'
  const chip = 'flex-shrink-0 inline-flex items-center gap-1.5 pl-3 sm:pl-2.5 pr-1.5 py-1.5 sm:py-1 rounded-full border text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-40 disabled:cursor-default focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-500'
  const colSpan = (mostrarCuenta ? 3 : 0) + 8

  return (
    <div
      className="pl-overlay fixed inset-0 z-50 flex items-stretch sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-sm overflow-hidden sm:overflow-auto"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        role="dialog" aria-modal="true" aria-labelledby={tituloId}
        className={cn(
          'pl-confirm relative flex flex-col sm:my-auto h-[100dvh] sm:h-auto rounded-none sm:rounded-2xl shadow-2xl bg-white overflow-hidden transition-[width] duration-300',
          expandido ? 'w-full sm:w-[calc(100vw-2rem)]' : 'w-full sm:max-w-[1180px]',
        )}
      >
        {/* Encabezado */}
        <div
          className="flex-shrink-0 px-4 sm:px-5 pt-[max(0.875rem,env(safe-area-inset-top))] sm:pt-4 pb-3 text-white"
          style={{ background: 'linear-gradient(135deg,#4a044e 0%,#2e1065 100%)' }}
        >
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2.5">
            <div className="flex flex-1 items-center gap-3 min-w-0">
              <div className="hidden sm:flex w-10 h-10 rounded-xl bg-white/10 border border-white/15 items-center justify-center flex-shrink-0">
                <Users size={18} className="text-fuchsia-200" />
              </div>
              <div className="min-w-0">
                <h2 id={tituloId} className="font-bold text-base leading-tight">Estatus de clientes</h2>
                <p className="text-xs text-fuchsia-100/70 mt-0.5">
                  {total} pantallas{resumen.length > 0 ? `: ${resumen.join(', ')}` : ', todo al día'}
                </p>
              </div>
            </div>
            <div className="order-last sm:order-none w-full sm:w-auto flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={copiarImagen}
                disabled={copiandoImg || filas.length === 0}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-slate-800 hover:bg-fuchsia-50 transition-colors disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                title="Copiar la vista actual como imagen"
              >
                {copiandoImg
                  ? <Loader2 size={13} className="animate-spin" />
                  : copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                {copied ? 'Copiado' : 'Copiar imagen'}
              </button>
              <button
                type="button"
                aria-pressed={mostrarCuenta}
                onClick={() => { set({ cuenta: !mostrarCuenta }); if (mostrarCuenta) setShowPwd(false) }}
                className={cn(btnHeader, 'flex-1 sm:flex-none', mostrarCuenta
                  ? 'bg-fuchsia-500/90 border-fuchsia-400 text-white'
                  : 'bg-white/10 border-white/15 text-white/85 hover:bg-white/20')}
              >
                <KeyRound size={12} /> Datos de cuenta
              </button>
              {mostrarCuenta && (
                <button
                  type="button"
                  onClick={togglePwd}
                  title={showPwd ? 'Ocultar claves' : 'Mostrar claves de las filas visibles. El acceso queda registrado.'}
                  className={cn(btnHeader, 'flex-1 sm:flex-none bg-white/10 border-white/15 text-white/85 hover:bg-white/20')}
                >
                  {showPwd ? <EyeOff size={12} /> : <Eye size={12} />}
                  {showPwd ? 'Ocultar claves' : 'Mostrar claves'}
                </button>
              )}
              <button
                type="button"
                onClick={() => set({ expandido: !expandido })}
                className={cn(btnHeader, 'hidden sm:flex bg-white/10 border-white/15 text-white/85 hover:bg-white/20')}
              >
                {expandido ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
                {expandido ? 'Comprimir' : 'Expandir'}
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar estatus de clientes"
              title="Cerrar (Esc)"
              className="sm:order-last -mr-1 sm:mr-0 p-2 sm:p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/15 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              <X size={18} className="sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>

        {/* Búsqueda y filtros */}
        <div className="flex-shrink-0 px-4 sm:px-5 py-3 border-b border-slate-200 bg-white flex flex-col lg:flex-row lg:items-center gap-2.5 sm:gap-3">
          <div className="flex gap-2 lg:w-72 flex-shrink-0">
            <div className="relative flex-1 min-w-0">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-purple-400 pointer-events-none" />
              <input
                ref={buscarRef}
                type="search"
                value={vista.busqueda}
                onChange={e => set({ busqueda: e.target.value })}
                placeholder={esEscritorio() ? 'Buscar cliente, nickname, pantalla o cuenta' : 'Buscar cliente o pantalla'}
                aria-label="Buscar en el estatus de clientes"
                enterKeyHint="search"
                className="pl-search w-full pl-9 pr-8 py-2 min-h-[42px] sm:min-h-0 rounded-xl text-base sm:text-sm"
              />
              {!vista.busqueda && (
                <kbd className="hidden sm:block absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 border border-slate-200 rounded px-1">/</kbd>
              )}
            </div>
            {/* Orden en el celular: no hay encabezados de tabla que tocar */}
            <label className="sm:hidden relative flex-shrink-0">
              <span className="sr-only">Ordenar por</span>
              <ArrowDownUp size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-purple-500 pointer-events-none" />
              <select
                value={ordenValor}
                onChange={e => set({ orden: ordenDesdeValor(e.target.value) })}
                className="pl-search h-full min-h-[42px] max-w-[9.5rem] pl-8 pr-2 rounded-xl text-base text-slate-700 appearance-none truncate"
              >
                {!ORDENES_MOVIL.some(o => o.value === ordenValor) && <option value={ordenValor} disabled>Orden de la tabla</option>}
                {ORDENES_MOVIL.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          </div>
          <div
            className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto sm:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="group" aria-label="Filtrar por estado"
          >
            {ESTADOS_ESTATUS.map(({ key, label }) => {
              const activo = key === 'ALL' ? !vista.estado.length : vista.estado.includes(key)
              const n = conteos[key] || 0
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => set({ estado: key === 'ALL' ? [] : alternar(vista.estado, key) })}
                  disabled={!activo && n === 0 && key !== 'ALL'}
                  className={cn(chip, activo ? TONO[key].activo : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300', !activo && n === 0 && key !== 'ALL' && 'hidden sm:inline-flex')}
                >
                  {!activo && <span className={cn('w-1.5 h-1.5 rounded-full', TONO[key].punto)} />}
                  {label}
                  <span className={cn('min-w-[1.5rem] text-center rounded-full px-1.5 tabular-nums', activo ? 'bg-white/25' : 'bg-slate-100 text-slate-500')}>{n}</span>
                </button>
              )
            })}
            <span className="flex-shrink-0 w-px h-5 bg-slate-200 mx-1" aria-hidden="true" />
            <button
              type="button"
              aria-pressed={!!vista.soloDeben}
              onClick={() => set({ soloDeben: !vista.soloDeben })}
              disabled={!vista.soloDeben && conteos.deben === 0}
              className={cn(chip, vista.soloDeben
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-white text-rose-700 border-rose-200 hover:border-rose-300',
              !vista.soloDeben && conteos.deben === 0 && 'hidden sm:inline-flex')}
            >
              <Wallet size={12} /> Con deuda
              <span className={cn('min-w-[1.5rem] text-center rounded-full px-1.5 tabular-nums', vista.soloDeben ? 'bg-white/25' : 'bg-rose-50')}>{conteos.deben}</span>
            </button>
            {hayFiltros && (
              <button
                type="button"
                onClick={limpiarFiltros}
                className="flex-shrink-0 whitespace-nowrap text-xs text-purple-600 hover:text-purple-800 font-medium px-2 py-1.5 sm:py-1 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-500"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        </div>

        {/* Tabla (escritorio) */}
        <div
          ref={tablaRef}
          className={cn(
            'hidden sm:block overflow-auto [&::-webkit-scrollbar]:h-2.5 [&::-webkit-scrollbar]:w-2.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-ui-border',
            expandido ? 'max-h-[70dvh]' : 'max-h-[52dvh]',
          )}
        >
          <table className="w-full text-xs border-separate border-spacing-0">
            <thead>
              <tr>
                {mostrarCuenta && (<>
                  <Th>ID cuenta</Th>
                  <Th>Cuenta</Th>
                  <Th>Contraseña</Th>
                </>)}
                <ThOrden colKey="cliente" label="Cliente" orden={vista.orden} onOrden={ordenarPor} />
                <ThOrden colKey="pantalla" label="Pantalla" orden={vista.orden} onOrden={ordenarPor} />
                <ThOrden colKey="plan" label="Plan" orden={vista.orden} onOrden={ordenarPor} />
                <Th>Vigencia</Th>
                <ThOrden colKey="dias" label="Vence" orden={vista.orden} onOrden={ordenarPor} />
                <Th>Estado</Th>
                <ThOrden colKey="deuda" label="Deuda" orden={vista.orden} onOrden={ordenarPor} />
                <Th data-nocapture className="right-0 z-20 text-right">Acciones</Th>
              </tr>
            </thead>
            <tbody>
              {filas.map(p => (
                <tr key={p.idPantalla} className={cn('group transition-colors', ROW_BG[p._estado])}>
                  {mostrarCuenta && (<>
                    <td className="px-3 py-2.5 font-mono font-bold text-brand-accent whitespace-nowrap border-b border-slate-100">{p.cuentaId}</td>
                    <td className="px-3 py-2.5 font-mono text-gray-700 whitespace-nowrap border-b border-slate-100">{p.cuenta}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap border-b border-slate-100">
                      <Clave p={p} showPwd={showPwd} passwords={passwords} />
                    </td>
                  </>)}
                  <td className="px-3 py-2.5 border-b border-slate-100 min-w-[180px]">
                    <div className="font-semibold text-slate-800">{nombreCompleto(p) ? <EnlaceCliente id={p.customerId}>{nombreCompleto(p)}</EnlaceCliente> : <span className="text-gray-400 italic font-normal">Sin titular</span>}</div>
                    <div className="text-[11px] text-slate-500">
                      {[p.nickname, p.customerId && `ID ${p.customerId}`].filter(Boolean).join(', ') || '—'}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap border-b border-slate-100">
                    <div className="font-mono font-bold text-purple-700">{p.idPantalla}</div>
                    {!mostrarCuenta && p.cuentaId && <div className="text-[11px] text-slate-400">Cuenta {p.cuentaId}</div>}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap border-b border-slate-100"><TipoPlan p={p} /></td>
                  <td className="px-3 py-2.5 border-b border-slate-100"><Vigencia p={p} /></td>
                  <td className={cn('px-3 py-2.5 whitespace-nowrap border-b border-slate-100', diasLabelClass(p._dias))}>{diasLabel(p._dias)}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap border-b border-slate-100">
                    <Badge variant={ESTADO_INFO[p._estado]?.badge}>{ESTADO_INFO[p._estado]?.label}</Badge>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap border-b border-slate-100"><Deuda p={p} /></td>
                  <td data-nocapture className="px-3 py-2 whitespace-nowrap border-b border-slate-100 sticky right-0 z-[5] bg-white group-hover:bg-slate-50 shadow-[-8px_0_10px_-8px_rgba(15,23,42,0.2)]">
                    <Acciones p={p} onComprobante={onComprobante} onRenovar={onRenovar} onEdit={onEdit} />
                  </td>
                </tr>
              ))}
              {filas.length === 0 && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-12 text-center text-slate-500">
                    <p>Ningún cliente coincide con esta búsqueda o filtro.</p>
                    {hayFiltros && (
                      <button type="button" onClick={limpiarFiltros} className="mt-2 text-purple-600 hover:text-purple-800 font-semibold">
                        Ver todos los clientes
                      </button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Tarjetas (móvil): ocupan todo el alto libre y se desplazan solas */}
        <ul ref={listaRef} className="sm:hidden flex-1 min-h-0 overflow-y-auto overscroll-contain bg-slate-50 px-3 py-3 space-y-2.5">
          {filas.map(p => {
            const nombre = nombreCompleto(p)
            return (
              <li
                key={p.idPantalla}
                className={cn('rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden border-l-4', BORDE_ESTADO[p._estado])}
              >
                <div className="px-3.5 pt-3 pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-[15px] leading-snug text-slate-800 truncate">
                        {nombre ? <EnlaceCliente id={p.customerId}>{nombre}</EnlaceCliente> : p.nickname || <span className="text-gray-400 italic font-normal">Sin titular</span>}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 truncate">
                        <span className="font-mono font-bold text-purple-700">{p.idPantalla}</span>
                        {[nombre && p.nickname, p.customerId && `ID ${p.customerId}`].filter(Boolean).map(t => `, ${t}`).join('')}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      <Badge variant={ESTADO_INFO[p._estado]?.badge}>{ESTADO_INFO[p._estado]?.label}</Badge>
                      <span className={cn('text-xs', diasLabelClass(p._dias))}>{diasLabel(p._dias)}</span>
                    </div>
                  </div>

                  <div className="mt-2.5"><Vigencia p={p} /></div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                    <TipoPlan p={p} />
                    <Deuda p={p} />
                  </div>

                  {mostrarCuenta && (
                    <dl className="mt-2.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-slate-50 px-3 py-2 text-xs">
                      <dt className="text-slate-500">Cuenta</dt>
                      <dd className="font-mono text-slate-700 truncate">
                        {p.cuentaId ? <strong className="text-brand-accent">{p.cuentaId}</strong> : '—'}{p.cuenta ? `, ${p.cuenta}` : ''}
                      </dd>
                      <dt className="text-slate-500">Clave</dt>
                      <dd><Clave p={p} showPwd={showPwd} passwords={passwords} /></dd>
                    </dl>
                  )}

                  <div className="mt-3">
                    <Acciones p={p} onComprobante={onComprobante} onRenovar={onRenovar} onEdit={onEdit} movil />
                  </div>
                </div>
              </li>
            )
          })}
          {filas.length === 0 && (
            <li className="px-4 py-12 text-center text-sm text-slate-500">
              <p>Ningún cliente coincide con esta búsqueda o filtro.</p>
              {hayFiltros && (
                <button type="button" onClick={limpiarFiltros} className="mt-3 min-h-[40px] px-4 rounded-lg text-purple-700 font-semibold bg-white border border-purple-200">
                  Ver todos los clientes
                </button>
              )}
            </li>
          )}
        </ul>

        {/* Pie: lo que se ve y la cartera pendiente de esa vista */}
        <div className="flex-shrink-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 sm:px-5 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:pb-2.5 border-t border-slate-200 bg-white sm:bg-slate-50 text-xs text-slate-500">
          <span>
            Mostrando <strong className="text-slate-700">{filas.length}</strong> de {total} pantallas
          </span>
          {(totales.cop > 0 || totales.usd > 0) && (
            <span className="flex items-center gap-1.5">
              <Wallet size={12} className="text-rose-500" />
              Por cobrar<span className="hidden sm:inline"> en esta vista</span>:
              {totales.cop > 0 && <strong className="text-rose-700">{formatCurrency(totales.cop)}</strong>}
              {totales.usd > 0 && <strong className="text-rose-700">US${totales.usd.toLocaleString('en-US')}</strong>}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
