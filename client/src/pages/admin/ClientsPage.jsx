/**
 * ClientsPage — Professional redesign
 * Skills applied: ui-ux-pro-max · huashu-design · taste-skill
 *
 * Interfaz profesional:
 *  – Hero header oscuro con orbs Teal/Emerald ambientales
 *  – KPI cards con gradientes y animaciones de entrada
 *  – Gráfica geográfica nativa integrada con diseño premium
 *  – Drawer lateral para edición de clientes
 *  – Confirm dialog custom
 *  – Skeleton shimmer loader
 *  – Búsqueda en tiempo real
 *  – Tabla con scroll horizontal y acciones hover
 */

import { propsOrden } from '../../utils/tabla'
import { useState, useMemo, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import {
  Search, Users, Globe, Repeat,
  ChevronUp, ChevronDown, ChevronsUpDown,
  Plus, Pencil, Trash2, X, Upload, MapPin, Phone, AlertTriangle, User,
  Activity, SlidersHorizontal, ClipboardCheck, UserPlus, MessageCircle, Megaphone, Contact
} from 'lucide-react'

import { EnlaceCliente } from '../../components/ui/EnlaceCliente'
import { KpiExplainModal } from '../../components/ui/KpiExplainModal'
import { cn } from '../../utils/cn'
import { formatDate } from '../../utils/excelUtils'
import { normalizarTelefono, abrirWhatsApp, modoWhatsApp, esDispositivoMovil } from '../../utils/telefono'
import { DASH_TIPOS } from './dashboard/AlAire'
import { FiltroMultiple } from './pagos/FiltroMultiple'
import { ContactosModal } from './clientes/ContactosModal'
import { TarjetasClientes } from './clientes/TarjetasClientes'
import { unirConServicio, resumenClientes, faltantes, formatoTelefono, ESTADOS, CAMPOS_CLAVE } from './clientes/resumenClientes'
import { BotonExcel } from '../../components/ui/BotonExcel'
import api from '../../config/api'
import { useApiResource } from '../../hooks/useApiResource'
import { useUi } from '../../context/UiContext'
import { PAISES } from '../../config/paises'
import { CANALES, SIN_CANAL } from '../../config/canales'
import { GuardarFiltros } from '../../components/ui/GuardarFiltros'
import { filtrosIniciales } from '../../utils/filtrosGuardados'
import { usePorPartes } from '../../hooks/usePorPartes'
import { VerMas } from '../../components/ui/VerMas'

/* ══════════════════════════════════════════════════════════════
   DESIGN TOKENS (Huashu — brand Teal/Emerald para Clientes)
══════════════════════════════════════════════════════════════ */
const CSS = `
  @keyframes cl-fade-up  { from { opacity:0; transform:translateY(12px) } to { opacity:1; transform:translateY(0) } }
  @keyframes cl-fade-in  { from { opacity:0 } to { opacity:1 } }
  @keyframes cl-scale-in { from { opacity:0; transform:scale(.96) translateY(8px) } to { opacity:1; transform:scale(1) translateY(0) } }
  @keyframes cl-slide-in { from { opacity:0; transform:translateX(100%) } to { opacity:1; transform:translateX(0) } }
  @keyframes cl-shimmer  { from { background-position:-200% 0 } to { background-position:200% 0 } }
  @keyframes cl-orb-1    { 0%,100% { transform:translate(0,0) scale(1) } 50% { transform:translate(30px,-20px) scale(1.08) } }
  @keyframes cl-orb-2    { 0%,100% { transform:translate(0,0) scale(1) } 50% { transform:translate(-25px,15px) scale(1.05) } }

  .cl-a1 { animation: cl-fade-up .45s cubic-bezier(.22,1,.36,1) both }
  .cl-a2 { animation: cl-fade-up .45s cubic-bezier(.22,1,.36,1) .06s both }
  .cl-a3 { animation: cl-fade-up .45s cubic-bezier(.22,1,.36,1) .12s both }
  .cl-a4 { animation: cl-fade-up .45s cubic-bezier(.22,1,.36,1) .18s both }
  .cl-a5 { animation: cl-fade-up .45s cubic-bezier(.22,1,.36,1) .24s both }

  .cl-skeleton {
    background: linear-gradient(90deg,#f1f5f9 25%,#e2e8f0 50%,#f1f5f9 75%);
    background-size: 200% 100%;
    animation: cl-shimmer 1.6s infinite;
    border-radius: 6px;
  }
  .cl-drawer  { animation: cl-slide-in .3s cubic-bezier(.22,1,.36,1) both }
  .cl-overlay { animation: cl-fade-in .2s ease both }
  .cl-confirm { animation: cl-scale-in .22s cubic-bezier(.22,1,.36,1) both }

  .cl-kpi { transition: transform .25s ease, box-shadow .25s ease }
  .cl-kpi:hover { transform: translateY(-3px); box-shadow: 0 12px 32px rgba(0,0,0,.12) }
  .cl-kpi.clickable { cursor: pointer }

  .cl-cta {
    background: linear-gradient(135deg, #14b8a6, #0ea5e9);
    box-shadow: 0 4px 18px rgba(20,184,166,.4);
    transition: all .22s ease;
  }
  .cl-cta:hover  { box-shadow: 0 7px 24px rgba(20,184,166,.55); transform: translateY(-2px) }
  .cl-cta:active { transform: translateY(0) }

  .cl-btn-ghost {
    transition: all .2s ease;
    border: 1px solid rgba(255,255,255,.2);
  }
  .cl-btn-ghost:hover { background: rgba(255,255,255,.1) }

  .cl-btn-danger {
    background: linear-gradient(135deg,#ef4444,#f87171);
    box-shadow: 0 4px 14px rgba(239,68,68,.3);
    transition: all .2s ease;
  }
  .cl-btn-danger:hover { box-shadow: 0 6px 20px rgba(239,68,68,.45); transform: translateY(-1px) }

  .cl-orb-1 { animation: cl-orb-1 8s ease-in-out infinite }
  .cl-orb-2 { animation: cl-orb-2 11s ease-in-out infinite }

  .cl-search:focus { outline: none; box-shadow: 0 0 0 3px rgba(20,184,166,.18) }

  .cl-action-btn { transition: all .18s ease; opacity: .8 }
  tr:hover .cl-action-btn, .cl-action-btn:focus-visible { opacity: 1 }
  /* En pantallas táctiles no hay "hover": las acciones siempre visibles */
  .cl-action-btn:hover { transform: scale(1.15) }

  @media (prefers-reduced-motion: reduce) {
    .cl-a1,.cl-a2,.cl-a3,.cl-a4,.cl-a5,
    .cl-drawer,.pl-overlay,.pl-confirm,
    .cl-orb-1,.cl-orb-2,.cl-skeleton { animation: none !important; transition: none !important }
  }
`

/* ══════════════════════════════════════════════════════════════
   CONSTANTS & UTILS
══════════════════════════════════════════════════════════════ */
const COLS = [
  { key: 'customerId',     label: 'ID' },
  { key: 'nombre',         label: 'Nombre' },
  { key: 'apellido',       label: 'Apellido' },
  { key: 'estadoServicio', label: 'Servicio' },
  { key: 'pantallas',      label: 'Pantallas', num: true },
  { key: 'ultimoPago',     label: 'Último pago' },
  { key: 'recaudo12m',     label: 'Pagado 12 m', num: true },
  { key: 'totalPagado',    label: 'Total pagado', num: true },
  { key: 'tipoCliente',    label: 'Tipo' },
  { key: 'pais',           label: 'País' },
  { key: 'ciudad',         label: 'Ciudad' },
  { key: 'movil',          label: 'Móvil' },
  { key: 'genero',         label: 'Género' },
  { key: 'canalLlegada',   label: 'Cómo llegó' },
  { key: 'referido',       label: 'Referido por' },
]
const ORDEN_ESTADO = { vencido: 0, por_vencer: 1, activo: 2, sin_servicio: 3 }

const EMPTY = {
  customerId: '', nombre: '', apellido: '', genero: '',
  pais: '', ciudad: '', tipoCliente: 'Final', concatenar: '', referido: '', movil: '', canal: '',
}

/* ══════════════════════════════════════════════════════════════
   SUB-COMPONENTS
══════════════════════════════════════════════════════════════ */

/** KPI card */

function SortIcon({ colKey, sortCol, sortDir }) {
  if (sortCol !== colKey) return <ChevronsUpDown size={12} className="opacity-30 shrink-0" />
  return sortDir === 'asc'
    ? <ChevronUp size={12} className="shrink-0 text-teal-200" />
    : <ChevronDown size={12} className="shrink-0 text-teal-200" />
}

function SkeletonTable() {
  return (
    <div className="divide-y divide-slate-100">
      {[...Array(7)].map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-6 py-4 animate-pulse">
          <div className="cl-skeleton h-4 w-12 rounded" />
          <div className="flex-1 space-y-2">
            <div className="cl-skeleton h-4 rounded w-1/3" />
            <div className="cl-skeleton h-3 rounded w-1/4" />
          </div>
          <div className="cl-skeleton w-20 h-5 rounded-full hidden sm:block" />
          <div className="cl-skeleton w-24 h-4 rounded hidden md:block" />
          <div className="cl-skeleton w-16 h-5 rounded-full hidden lg:block" />
        </div>
      ))}
    </div>
  )
}

function EmptyState({ onNew, hasSearch }) {
  return (
    <div className="py-20 flex flex-col items-center gap-5 text-center px-4">
      <div className="relative">
        <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-teal-100 to-emerald-50
                        flex items-center justify-center shadow-inner">
          <Users size={36} className="text-teal-400" />
        </div>
        <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-teal-500
                        flex items-center justify-center shadow-md">
          <Plus size={14} className="text-white" />
        </div>
      </div>
      <div className="max-w-xs">
        <p className="text-lg font-semibold text-slate-700">
          {hasSearch ? 'Sin resultados' : 'No hay clientes'}
        </p>
        <p className="text-slate-400 text-sm mt-1.5">
          {hasSearch ? 'No se encontraron clientes con esa búsqueda.' : 'Aún no has registrado ningún cliente en el sistema.'}
        </p>
      </div>
      {!hasSearch && (
        <button onClick={onNew}
          className="cl-cta px-5 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center gap-2">
          <Plus size={15} /> Nuevo Cliente
        </button>
      )}
    </div>
  )
}

function ConfirmDialog({ id, name, onConfirm, onCancel }) {
  return (
    <div className="cl-overlay fixed inset-0 bg-black/50 backdrop-blur-[3px] flex items-center justify-center z-[70] p-4" onClick={onCancel}>
      <div className="cl-confirm bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="p-6">
          <div className="flex gap-4 items-start">
            <div className="w-11 h-11 rounded-2xl bg-red-50 flex items-center justify-center shrink-0">
              <AlertTriangle size={22} className="text-red-500" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-800 text-base">¿Eliminar cliente?</h3>
              <p className="text-slate-500 text-sm mt-0.5">Se eliminará a <strong className="text-slate-700">{name}</strong> (ID: {id}).</p>
              <p className="text-slate-400 text-xs mt-1">Esta acción es permanente y no se puede deshacer.</p>
            </div>
          </div>
        </div>
        <div className="px-6 pb-5 flex justify-end gap-3">
          <button onClick={onCancel} className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors">Cancelar</button>
          <button onClick={onConfirm} className="cl-btn-danger px-4 py-2 text-sm font-semibold text-white rounded-xl">Sí, eliminar</button>
        </div>
      </div>
    </div>
  )
}

function FieldLabel({ children }) {
  return <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide">{children}</label>
}

const inputCls = "w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-teal-400 transition"
const selectCls = inputCls

function DrawerSection({ children, icon: Icon }) {
  return (
    <div className="flex items-center gap-3 pt-2 mb-1">
      {Icon && <Icon size={14} className="text-teal-500" />}
      <span className="text-[10px] font-bold tracking-[.14em] uppercase text-slate-400">{children}</span>
      <div className="flex-1 h-px bg-slate-100" />
    </div>
  )
}

/** Slide-in drawer form */
function ClientDrawer({ editing, form, f, rows, onSubmit, onClose }) {
  const [saving, setSaving] = useState(false)
  const submit = async (e) => { e.preventDefault(); setSaving(true); await onSubmit(e); setSaving(false) }

  return (
    <>
      <div className="cl-overlay fixed inset-0 bg-black/40 backdrop-blur-[2px] z-50" onClick={onClose} />
      <div className="cl-drawer fixed inset-y-0 right-0 z-50 w-full max-w-lg bg-white shadow-2xl flex flex-col overflow-hidden">

        {/* Header */}
        <div className="relative px-6 py-5 border-b border-slate-100 flex-shrink-0">
          <div className="absolute top-0 left-0 right-0 h-[3px]"
               style={{ background: 'linear-gradient(90deg,#14b8a6,#0ea5e9)' }} />
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-bold tracking-[.14em] uppercase text-teal-600 mb-0.5">
                {editing ? 'Editar registro' : 'Nuevo registro'}
              </p>
              <h2 className="text-xl font-bold text-slate-800" style={{ fontFamily: "'Plus Jakarta Sans',sans-serif" }}>
                {editing ? 'Editar Cliente' : 'Nuevo Cliente'}
              </h2>
              <p className="text-slate-400 text-xs mt-0.5">Gestión de datos demográficos y de contacto.</p>
            </div>
            <button onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition mt-0.5">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={submit} className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

            <DrawerSection icon={User}>Identificación y Perfil</DrawerSection>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>ID Cliente (auto)</FieldLabel>
                <input value={form.customerId || 'Generando…'} readOnly disabled
                  className="w-full px-3 py-2.5 border border-slate-100 rounded-xl bg-slate-50 text-slate-400 text-sm font-mono font-bold" />
              </div>
              <div>
                <FieldLabel>Tipo de Cliente</FieldLabel>
                <select value={form.tipoCliente} onChange={f('tipoCliente')} className={selectCls}>
                  {/* El tipo guardado siempre sale en la lista: si no, el campo mostraba "Final" sin serlo */}
                  {[...new Set(['Final', 'Revendedor', form.tipoCliente || ''])].map(t => <option key={t} value={t}>{t || 'Sin tipo'}</option>)}
                </select>
              </div>
              <div>
                <FieldLabel>Nombre *</FieldLabel>
                <input value={form.nombre} onChange={f('nombre')} required className={inputCls} />
              </div>
              <div>
                <FieldLabel>Apellido</FieldLabel>
                <input value={form.apellido} onChange={f('apellido')} className={inputCls} />
              </div>
              <div>
                <FieldLabel>Género</FieldLabel>
                <select value={form.genero} onChange={f('genero')} className={selectCls}>
                  <option value="">-- Seleccionar --</option>
                  <option value="M">Masculino</option>
                  <option value="F">Femenino</option>
                </select>
              </div>
              <div>
                <FieldLabel>¿Cómo llegó?</FieldLabel>
                <select aria-label="¿Cómo llegó?" value={form.canal || ''} onChange={f('canal')} className={selectCls}>
                  <option value="">-- Sin registrar --</option>
                  {CANALES.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div className="col-span-2">
                <FieldLabel>Referido por</FieldLabel>
                <select value={form.referido || ''} onChange={e => f('referido')(e.target.value)} className={selectCls}>
                  <option value="">-- Sin referido --</option>
                  {[...rows].filter(r => r.customerId !== form.customerId).sort((a, b) => Number(a.customerId) - Number(b.customerId)).map(r => (
                    <option key={r.customerId} value={r.customerId}>{r.customerId} — {r.nombre} {r.apellido}</option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <FieldLabel>Nombre Completo (auto)</FieldLabel>
                <input value={form.concatenar || ''} readOnly disabled
                  placeholder="Generado automáticamente"
                  className="w-full px-3 py-2.5 border border-slate-100 rounded-xl bg-slate-50 text-slate-500 text-sm" />
              </div>
            </div>

            <DrawerSection icon={MapPin}>Ubicación y Contacto</DrawerSection>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <FieldLabel>País</FieldLabel>
                <input list="paises-list" value={form.pais || ''} onChange={f('pais')} placeholder="Seleccionar o escribir país..." className={inputCls} />
                <datalist id="paises-list">
                  {PAISES.map(p => <option key={p.nombre} value={p.nombre}>{p.nombre} ({p.codigo})</option>)}
                </datalist>
              </div>
              <div>
                <FieldLabel>Ciudad</FieldLabel>
                <input value={form.ciudad || ''} onChange={f('ciudad')} placeholder="Ej: Bogotá" className={inputCls} />
              </div>
              <div>
                <FieldLabel>Móvil</FieldLabel>
                <input value={form.movil || ''} onChange={f('movil')} placeholder="Ej: +57 300 123 4567" inputMode="tel" className={inputCls}
                  onBlur={() => { const t = formatoTelefono(form.movil, form.pais); if (t && t !== form.movil) f('movil')(t) }} />
                {form.movil && String(form.movil).replace(/\D/g, '').length > 4 && !normalizarTelefono(form.movil, form.pais).conIndicativo && (
                  <p className="text-[11px] text-amber-700 mt-1">Revisa el número: sin indicativo de país no se podrá abrir WhatsApp.</p>
                )}
              </div>
            </div>

          </div>

          {/* Footer */}
          <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-100 flex gap-3 flex-shrink-0">
            <button type="button" onClick={onClose} disabled={saving}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-slate-600 border border-slate-200 hover:bg-slate-100 transition-colors disabled:opacity-50">
              Cancelar
            </button>
            <button type="submit" disabled={saving}
              className="cl-cta flex-1 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-60">
              {saving ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Guardando…</> : editing ? 'Guardar cambios' : <><Plus size={15} />Crear cliente</>}
            </button>
          </div>
        </form>
      </div>
    </>
  )
}

/* ══════════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════════ */
const VACIOS = { estados: [], tipos: [], paises: [], generos: [], faltan: [], referido: [], canales: [] }

export default function ClientsPage() {
  const { showToast } = useUi()
  const { data: rows, setData: setRows, loading, error, reload: load } = useApiResource('/admin/clients/tabla-clientes')

  const [search, setSearch]     = useState('')
  const [sortCol, setSortCol]   = useState('customerId')
  const [sortDir, setSortDir]   = useState('desc')

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing]   = useState(null)
  const [form, setForm]         = useState(EMPTY)

  const [explain, setExplain] = useState(null)
  const [verContactos, setVerContactos] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)

  // Estado del servicio de cada cliente (pantallas, vencimiento, pagos y bajas)
  const [servicio, setServicio] = useState({})
  const cargarServicio = () => api.get('/admin/clients/tabla-clientes/servicio')
    .then(r => setServicio(r.data?.clientes || {}))
    .catch(() => {})
  useEffect(() => { cargarServicio() }, [])

  // Filtros (también se activan tocando las tarjetas)
  const [filtros, setFiltros] = useState(() => filtrosIniciales('clientes', VACIOS))
  const [masFiltros, setMasFiltros] = useState(false)
  const setF = (k) => (v) => setFiltros(f => ({ ...f, [k]: v }))
  const alternarF = (k) => (v) => setFiltros(f => ({ ...f, [k]: f[k].includes(v) ? f[k].filter(x => x !== v) : [...f[k], v] }))
  const hayFiltro = !!(search || Object.values(filtros).some(l => l.length))
  const nMasFiltros = filtros.generos.length + filtros.faltan.length + filtros.referido.length + filtros.canales.length
  const limpiarFiltros = () => { setSearch(''); setFiltros(VACIOS) }

  const datos = useMemo(() => unirConServicio(rows, servicio), [rows, servicio])
  const nombrePorId = useMemo(() => new Map(rows.map(r => [String(r.customerId), [r.nombre, r.apellido].filter(Boolean).join(' ')])), [rows])
  const conteo = (fn) => {
    const m = new Map()
    for (const r of datos) { const k = fn(r); m.set(k, (m.get(k) || 0) + 1) }
    return m
  }
  const cTipos = useMemo(() => conteo(r => String(r.tipoCliente || '').trim() || 'Sin tipo'), [datos]) // eslint-disable-line react-hooks/exhaustive-deps
  const cPaises = useMemo(() => conteo(r => String(r.pais || '').trim() || 'Sin país'), [datos]) // eslint-disable-line react-hooks/exhaustive-deps
  const cEstados = useMemo(() => conteo(r => r.estadoServicio), [datos]) // eslint-disable-line react-hooks/exhaustive-deps
  const cGeneros = useMemo(() => conteo(r => r.genero === 'F' ? 'F' : r.genero === 'M' ? 'M' : 'Sin dato'), [datos]) // eslint-disable-line react-hooks/exhaustive-deps
  const cCanales = useMemo(() => conteo(r => r.canalLlegada), [datos]) // eslint-disable-line react-hooks/exhaustive-deps
  const ordenar = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k)

  const seleccion = useMemo(() => {
    let result = datos
    const { estados, tipos, paises, generos, faltan, referido, canales } = filtros
    if (estados.length) result = result.filter(r => estados.includes(r.estadoServicio))
    if (tipos.length) result = result.filter(r => tipos.includes(String(r.tipoCliente || '').trim() || 'Sin tipo'))
    if (paises.length) result = result.filter(r => paises.includes(String(r.pais || '').trim() || 'Sin país'))
    if (generos.length) result = result.filter(r => generos.includes(r.genero === 'F' ? 'F' : r.genero === 'M' ? 'M' : 'Sin dato'))
    if (faltan.length) result = result.filter(r => { const f = faltantes(r); return faltan.some(k => f.includes(k)) })
    if (referido.length === 1) result = result.filter(r => (referido[0] === 'con') === !!String(r.referido || '').trim())
    if (canales.length) result = result.filter(r => canales.includes(r.canalLlegada))
    if (search) {
      const s = search.toLowerCase()
      result = result.filter(r =>
        (r.customerId || '').toString().toLowerCase().includes(s) ||
        (r.nombre    || '').toLowerCase().includes(s) ||
        (r.apellido  || '').toLowerCase().includes(s) ||
        (r.pais      || '').toLowerCase().includes(s) ||
        (r.ciudad    || '').toLowerCase().includes(s) ||
        (r.referido  || '').toLowerCase().includes(s) ||
        (r.movil     || '').replace(/\D/g, '').includes(s.replace(/\D/g, '') || '§')
      )
    }
    return result
  }, [datos, search, filtros])

  const resumen = useMemo(() => resumenClientes(seleccion), [seleccion])

  const filtered = useMemo(() => {
    const valor = (r, k) => (k === 'estadoServicio' ? ORDEN_ESTADO[r[k]] : k === 'customerId' && /^\d+$/.test(String(r[k])) ? Number(r[k]) : r[k])
    return [...seleccion].sort((a, b) => {
      let va = valor(a, sortCol) ?? '', vb = valor(b, sortCol) ?? ''
      if (typeof va === 'number' && typeof vb === 'number') return sortDir === 'asc' ? va - vb : vb - va
      va = String(va).toLowerCase(); vb = String(vb).toLowerCase()
      if (va < vb) return sortDir === 'asc' ? -1 : 1
      if (va > vb) return sortDir === 'asc' ? 1 : -1
      return 0
    })
  }, [seleccion, sortCol, sortDir])
  const partes = usePorPartes(filtered)

  /* ── Handlers ── */
  const handleSort = (key) => {
    if (sortCol === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortCol(key); setSortDir('asc') }
  }

  const handleImport = async () => {
    if (!confirm('¿Re-importar todos los clientes desde el Excel? Los cambios manuales se conservan si el ID ya existe.')) return
    try {
      const { data } = await api.post('/admin/clients/tabla-clientes/import')
      showToast(data.message, 'success')
      load()
    } catch (e) { showToast(e.response?.data?.error || e.message, 'error') }
  }

  const openNew = async () => {
    setEditing(null); setForm(EMPTY); setShowForm(true)
    try {
      const { data } = await api.get('/admin/clients/tabla-clientes/next-id')
      setForm(prev => ({ ...prev, customerId: data.nextId }))
    } catch (e) {
      console.error(e)
      showToast('No se pudo generar el ID del cliente. Vuelve a abrir el formulario.', 'error')
    }
  }
  const openEdit = (r) => { setEditing(r); setForm({ ...r, canal: r.canalLlegada === SIN_CANAL ? '' : r.canalLlegada }); setShowForm(true) }

  // "Editar datos" desde la ficha del cliente
  const { state } = useLocation()
  useEffect(() => {
    const r = state?.editar && !loading && datos.find(x => String(x.customerId).trim() === state.editar)
    if (!r) return
    openEdit(r)
    window.history.replaceState({ ...window.history.state, usr: null }, '') // al recargar no se reabre
  }, [state, loading]) // eslint-disable-line react-hooks/exhaustive-deps

  const f = (field) => (e) => {
    const val = e?.target ? e.target.value : e
    setForm(prev => {
      const next = { ...prev, [field]: val }
      if (field === 'nombre' || field === 'apellido') {
        next.concatenar = `${next.nombre || ''}${next.apellido || ''}`
      }
      // Quien tiene referido llegó por referido, salvo que se anote otro medio
      if (field === 'referido' && val && !prev.canal) next.canal = 'Referido'
      // Al elegir el país se pone su indicativo solo si el móvil está vacío
      // (antes se borraba el número ya escrito)
      if (field === 'pais') {
        const pais = PAISES.find(p => p.nombre === val)
        const soloPrefijo = !String(prev.movil || '').replace(/^\+?\d{1,4}\s*$/, '').trim()
        if (pais && soloPrefijo) next.movil = pais.codigo + ' '
      }
      return next
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    // Sin ID (el siguiente no llegó) o con nombre en blanco no se guarda
    if (!String(form.customerId || '').trim()) {
      showToast('Falta el ID del cliente. Cierra y vuelve a abrir el formulario para generarlo.', 'error')
      return
    }
    if (!String(form.nombre || '').trim()) {
      showToast('El nombre del cliente es obligatorio.', 'error')
      return
    }
    try {
      if (editing) {
        await api.put(`/admin/clients/tabla-clientes/${editing.customerId}`, form)
        showToast('Cliente actualizado correctamente.', 'success')
      } else {
        await api.post('/admin/clients/tabla-clientes', form)
        showToast('Cliente creado correctamente.', 'success')
      }
      setShowForm(false); load(); cargarServicio()
    } catch (err) {
      showToast(err.response?.data?.error || err.message, 'error')
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await api.delete(`/admin/clients/tabla-clientes/${deleteTarget.customerId}`)
      setRows(prev => prev.filter(r => r.customerId !== deleteTarget.customerId))
      showToast('Cliente eliminado correctamente.', 'success')
    } catch (e) { showToast(e.response?.data?.error || e.message, 'error') }
    finally { setDeleteTarget(null) }
  }

  /* ── Render Cell ── */
  const renderCell = (row, key) => {
    const v = row[key]
    switch (key) {
      case 'customerId':
        return <span className="font-mono text-xs font-bold text-teal-700">{v}</span>
      case 'nombre':
      case 'apellido':
        return <span className="font-medium text-slate-700"><EnlaceCliente id={row.customerId}>{v}</EnlaceCliente></span>
      case 'genero':
        return v ? (
          <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold
            ${v === 'F' ? 'bg-pink-50 text-pink-700 ring-1 ring-pink-200' : 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'}`}>
            {v === 'F' ? 'Femenino' : 'Masculino'}
          </span>
        ) : <span className="text-slate-400">—</span>
      case 'tipoCliente':
        return v ? (
          <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold
            ${v === 'Final' ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'}`}>
            {v}
          </span>
        ) : <span className="text-slate-400">—</span>
      case 'pais':
        return <span className="text-slate-600 flex items-center gap-1.5"><Globe size={13} className="text-slate-400" />{v || '—'}</span>
      case 'movil': {
        const t = formatoTelefono(v, row.pais)
        return t
          ? <span className="text-slate-700 flex items-center gap-1.5 tabular-nums"><Phone size={13} className="text-slate-400" />{t}</span>
          : <span className="text-slate-400">—</span>
      }
      case 'estadoServicio': {
        const e = ESTADOS[v] || ESTADOS.sin_servicio
        const detalle = v === 'vencido' ? `hace ${Math.abs(row.diasVence)} d` : v === 'por_vencer' ? (row.diasVence === 0 ? 'hoy' : `en ${row.diasVence} d`) : v === 'activo' && row.proximoVence ? `hasta ${formatDate(row.proximoVence)}` : row.bajas ? 'dado de baja' : ''
        return (
          <span className="flex items-center gap-1.5">
            <span className={cn('inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ring-1', e.cls)}>{e.singular}</span>
            {detalle && <span className="text-[11px] text-slate-400">{detalle}</span>}
          </span>
        )
      }
      case 'pantallas':
        return <span className="block text-right tabular-nums text-slate-700">{v || '—'}</span>
      case 'ultimoPago':
        return v
          ? <span className="text-slate-600 whitespace-nowrap">{formatDate(v)} <span className="text-[11px] text-slate-400">· hace {row.diasSinPagar} d</span></span>
          : <span className="text-slate-400">—</span>
      case 'recaudo12m':
      case 'totalPagado':
        return <span className={cn('block text-right tabular-nums font-semibold', v ? 'text-slate-800' : 'text-slate-300')}>{v ? `$${Number(v).toLocaleString('es-CO')}` : '$0'}</span>
      case 'referido':
        return v ? <span className="text-slate-600"><span className="font-mono text-xs text-teal-700">{v}</span>{nombrePorId.get(String(v)) ? ` · ${nombrePorId.get(String(v))}` : ''}</span> : <span className="text-slate-400">—</span>
      case 'ciudad':
        return <span className="text-slate-600">{v ? String(v).trim().replace(/(^|\s)\S/g, c => c.toUpperCase()) : '—'}</span>
      default:
        return <span className="text-slate-600">{v || '—'}</span>
    }
  }

  return (
    <>
      <style>{CSS}</style>
      <style>{DASH_TIPOS}</style>
      <KpiExplainModal info={explain} onClose={() => setExplain(null)} />

      {verContactos && <ContactosModal clientes={datos} onCerrar={() => setVerContactos(false)} onGuardado={load} />}

      <div className="space-y-6 pb-8">

        {/* ── HERO HEADER ── */}
        <div className="encabezado cl-a1 relative rounded-3xl overflow-hidden"
             style={{ background: 'linear-gradient(135deg,#064e3b 0%,#022c22 100%)' }}>
          <div className="cl-orb-1 absolute -top-12 -left-12 w-64 h-64 rounded-full opacity-[.15] pointer-events-none"
               style={{ background: 'radial-gradient(circle,#14b8a6,transparent 70%)' }} />
          <div className="cl-orb-2 absolute -bottom-16 right-0 w-72 h-72 rounded-full opacity-[.10] pointer-events-none"
               style={{ background: 'radial-gradient(circle,#0ea5e9,transparent 70%)' }} />
          <div className="absolute inset-0 opacity-[.03] pointer-events-none"
               style={{ backgroundImage: 'linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)', backgroundSize: '32px 32px' }} />

          <div className="relative px-7 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/15 border border-teal-500/25 mb-4">
                <Users size={12} className="text-teal-400" />
                <span className="text-teal-400 text-xs font-semibold tracking-widest uppercase">Directorio</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-white leading-tight"
                  style={{ fontFamily: "'Plus Jakarta Sans',sans-serif", letterSpacing: '-0.02em' }}>
                Clientes
              </h1>
              <p className="text-teal-100/70 text-sm mt-2">
                Base de suscriptores y clientes históricos IPTV
                {!loading && <span className="text-teal-400/50"> · {rows.length.toLocaleString('es-CO')} registros</span>}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={handleImport}
                className="cl-btn-ghost shrink-0 px-4 py-2.5 rounded-2xl text-sm font-semibold text-white/80
                           flex items-center gap-2 transition-colors">
                <Upload size={15} /> Importar Excel
              </button>
              <button onClick={() => setVerContactos(true)} disabled={loading || !!error}
                className="cl-btn-ghost shrink-0 px-4 py-2.5 rounded-2xl text-sm font-semibold text-white/80
                           flex items-center gap-2 transition-colors disabled:opacity-50">
                <Contact size={15} /> Contactos del celular
              </button>
              <BotonExcel modulo="clientes" nombre="Clientes" hojas={[filtered.map(r => ({ ...r, referidoNombre: nombrePorId.get(String(r.referido)) }))]} total={rows.length} />
              <button onClick={openNew}
                className="cl-cta shrink-0 px-5 py-3 rounded-2xl text-sm font-bold text-white flex items-center gap-2">
                <Plus size={17} /> Nuevo Cliente
              </button>
            </div>
          </div>
        </div>

        {/* ── TARJETAS (reflejan los filtros y filtran al tocarlas) ── */}
        {!loading && !error && (
          <TarjetasClientes r={resumen} filtros={filtros} hayFiltro={hayFiltro}
            onEstado={alternarF('estados')} onTipo={alternarF('tipos')} onPais={alternarF('paises')} onFalta={alternarF('faltan')}
            onExplicar={setExplain} />
        )}

        {/* ── SEARCH & TABLE ── */}
        <div className="cl-a5">
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <div className="relative flex-1 min-w-[240px] max-w-sm">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input type="search" placeholder="Buscar por ID, nombre, móvil, país, referido…"
                value={search} onChange={e => setSearch(e.target.value)}
                className="cl-search w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200
                           bg-white text-sm text-slate-700 placeholder:text-slate-400 transition-shadow" />
            </div>
            <FiltroMultiple etiqueta="Servicio" icono={Activity} opciones={Object.keys(ESTADOS).filter(k => cEstados.get(k))} seleccion={filtros.estados}
              onCambio={setF('estados')} nombre={(k) => ESTADOS[k].nombre} contar={(k) => cEstados.get(k) || 0} />
            <FiltroMultiple etiqueta="Tipo" icono={Repeat} opciones={ordenar(cTipos)} seleccion={filtros.tipos}
              onCambio={setF('tipos')} contar={(k) => cTipos.get(k) || 0} />
            <FiltroMultiple etiqueta="País" icono={Globe} opciones={ordenar(cPaises)} seleccion={filtros.paises}
              onCambio={setF('paises')} contar={(k) => cPaises.get(k) || 0} />
            <button type="button" onClick={() => setMasFiltros(v => !v)} aria-expanded={masFiltros}
              className={cn('flex items-center gap-2 px-3.5 py-2.5 border rounded-xl bg-white shadow-sm text-sm font-medium transition-colors',
                nMasFiltros ? 'border-emerald-500 text-emerald-800 bg-emerald-50/60' : 'border-emerald-200 text-gray-700 hover:bg-emerald-50')}>
              <SlidersHorizontal size={16} className="text-emerald-500" /> Más filtros
              {nMasFiltros > 0 && ` (${nMasFiltros})`}
              <ChevronDown size={14} className={cn('text-gray-400 transition-transform', masFiltros && 'rotate-180')} />
            </button>
            <GuardarFiltros modulo="clientes" valores={filtros} vacios={VACIOS} />
            {masFiltros && (
              <div className="w-full flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/40 p-3">
                <FiltroMultiple etiqueta="Datos faltantes" icono={ClipboardCheck} opciones={Object.keys(CAMPOS_CLAVE)} seleccion={filtros.faltan}
                  onCambio={setF('faltan')} nombre={(k) => CAMPOS_CLAVE[k]} contar={(k) => datos.filter(r => faltantes(r).includes(k)).length} />
                <FiltroMultiple etiqueta="Género" icono={User} opciones={ordenar(cGeneros)} seleccion={filtros.generos}
                  onCambio={setF('generos')} nombre={(g) => (g === 'F' ? 'Femenino' : g === 'M' ? 'Masculino' : 'Sin dato')} contar={(g) => cGeneros.get(g) || 0} />
                <FiltroMultiple etiqueta="Cómo llegó" icono={Megaphone} opciones={ordenar(cCanales)} seleccion={filtros.canales}
                  onCambio={setF('canales')} contar={(k) => cCanales.get(k) || 0} />
                <FiltroMultiple etiqueta="Referido" icono={UserPlus} opciones={['con', 'sin']} seleccion={filtros.referido}
                  onCambio={setF('referido')} nombre={(v) => (v === 'con' ? 'Llegó referido' : 'Sin referido')} />
              </div>
            )}
          </div>

          {hayFiltro && (
            <div className="mb-3 flex flex-wrap items-center gap-1.5" aria-label="Filtros activos">
              {[
                search && { k: 's', t: `“${search}”`, quitar: () => setSearch('') },
                ...filtros.estados.map(v => ({ k: `e${v}`, t: ESTADOS[v].nombre, quitar: () => alternarF('estados')(v) })),
                ...filtros.tipos.map(v => ({ k: `t${v}`, t: v, quitar: () => alternarF('tipos')(v) })),
                ...filtros.paises.map(v => ({ k: `p${v}`, t: v, quitar: () => alternarF('paises')(v) })),
                ...filtros.faltan.map(v => ({ k: `f${v}`, t: CAMPOS_CLAVE[v], quitar: () => alternarF('faltan')(v) })),
                ...filtros.generos.map(v => ({ k: `g${v}`, t: v === 'F' ? 'Femenino' : v === 'M' ? 'Masculino' : 'Género sin dato', quitar: () => alternarF('generos')(v) })),
                ...filtros.canales.map(v => ({ k: `c${v}`, t: v === SIN_CANAL ? 'Sin registrar cómo llegó' : v, quitar: () => alternarF('canales')(v) })),
                ...filtros.referido.map(v => ({ k: `r${v}`, t: v === 'con' ? 'Llegó referido' : 'Sin referido', quitar: () => setF('referido')(filtros.referido.filter(x => x !== v)) })),
              ].filter(Boolean).map(c => (
                <button key={c.k} type="button" onClick={c.quitar} className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-0.5 rounded-full bg-teal-50 text-teal-800 ring-1 ring-teal-200 text-xs font-semibold hover:bg-teal-100">
                  {c.t} <X size={12} aria-label={`Quitar ${c.t}`} />
                </button>
              ))}
              <button type="button" onClick={limpiarFiltros} className="text-xs font-semibold text-rose-600 hover:underline ml-1">Limpiar filtros</button>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-sm">
            {loading
              ? <SkeletonTable />
              : error
                ? (
                  <div className="py-16 text-center">
                    <AlertTriangle size={32} className="text-red-400 mx-auto mb-3" />
                    <p className="text-red-500 text-sm">{error}</p>
                    <button onClick={load} className="mt-4 px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600 hover:bg-slate-50 transition-colors">Reintentar</button>
                  </div>
                )
                : filtered.length === 0
                  ? <EmptyState onNew={openNew} hasSearch={hayFiltro} />
                  : (
                    <>
                      <div className="overflow-x-auto md:max-h-[36rem] [&::-webkit-scrollbar]:h-2.5 [&::-webkit-scrollbar]:w-2.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-200 hover:[&::-webkit-scrollbar-thumb]:bg-slate-300">
                        <table className="tabla w-full text-sm">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-100 text-left text-xs uppercase tracking-wider text-slate-500 font-semibold sticky top-0 z-10 shadow-[0_1px_0_0_rgba(0,0,0,0.05)]">
                              {COLS.map(col => (
                                <th key={col.key} {...propsOrden(sortCol === col.key, sortDir, () => handleSort(col.key))}
                                  className="px-4 py-3.5 cursor-pointer whitespace-nowrap">
                                  <div className={cn('flex items-center gap-1', col.num && 'justify-end')}>
                                    {col.label}
                                    <SortIcon colKey={col.key} sortCol={sortCol} sortDir={sortDir} />
                                  </div>
                                </th>
                              ))}
                              <th className="px-4 py-3.5 w-24 text-center sticky right-0 bg-slate-50 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.05)]"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {partes.filas.map(row => (
                              <tr key={row.customerId} className="hover:bg-slate-50/50 group">
                                {COLS.map(col => (
                                  <td key={col.key} className="px-4 py-3 whitespace-nowrap">
                                    {renderCell(row, col.key)}
                                  </td>
                                ))}
                                <td className="px-2 py-3 whitespace-nowrap text-center sticky right-0 bg-white shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.05)] z-10 transition-colors">
                                  <div className="flex items-center justify-center gap-1">
                                    {normalizarTelefono(row.movil, row.pais).conIndicativo && (
                                      <button onClick={() => {
                                        const num = normalizarTelefono(row.movil, row.pais).numero
                                        if (!esDispositivoMovil() && modoWhatsApp() === 'abierta') {
                                          navigator.clipboard?.writeText('+' + num).catch(() => {})
                                          showToast(`Número +${num} copiado — búscalo en tu pestaña de WhatsApp (Ctrl+V en el buscador).`, 'success')
                                        } else abrirWhatsApp(num, '')
                                      }}
                                        className="cl-action-btn w-7 h-7 rounded-lg flex items-center justify-center text-emerald-600 hover:bg-emerald-50" title="Abrir chat de WhatsApp" aria-label={`WhatsApp de ${row.nombre || row.customerId}`}>
                                        <MessageCircle size={13} />
                                      </button>
                                    )}
                                    <button onClick={() => openEdit(row)}
                                      className="cl-action-btn w-7 h-7 rounded-lg flex items-center justify-center text-teal-600 hover:bg-teal-50" title="Editar">
                                      <Pencil size={13} />
                                    </button>
                                    <button onClick={() => setDeleteTarget(row)}
                                      className="cl-action-btn w-7 h-7 rounded-lg flex items-center justify-center text-red-400 hover:bg-red-50" title="Eliminar">
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <VerMas {...partes} />

                      {/* Footer tabla */}
                      <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100 bg-slate-50/60">
                        <span className="text-xs text-slate-400">{filtered.length.toLocaleString('es-CO')} de {rows.length.toLocaleString('es-CO')} clientes</span>
                        <span className="text-xs text-slate-400">Ordenado por <strong className="text-teal-600">{COLS.find(c => c.key === sortCol)?.label ?? sortCol}</strong> ({sortDir === 'asc' ? '↑ asc' : '↓ desc'})</span>
                      </div>
                    </>
                  )
            }
          </div>
        </div>

      </div>

      {/* ── DRAWER ── */}
      {showForm && (
        <ClientDrawer
          editing={editing} form={form} f={f} rows={rows}
          onSubmit={handleSubmit} onClose={() => setShowForm(false)}
        />
      )}

      {/* ── CONFIRM DELETE ── */}
      {deleteTarget && (
        <ConfirmDialog
          id={deleteTarget.customerId} name={`${deleteTarget.nombre || ''} ${deleteTarget.apellido || ''}`.trim()}
          onConfirm={confirmDelete} onCancel={() => setDeleteTarget(null)}
        />
      )}
    </>
  )
}
