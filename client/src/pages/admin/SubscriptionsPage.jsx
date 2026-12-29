/**
 * SubscriptionsPage — Professional redesign
 * Skills applied: ui-ux-pro-max · huashu-design · taste-skill
 *
 * Tabla = PlanificadorTable (componente compartido con PlanificadorPage)
 * Solo consulta: no guarda nada
 */

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, SlidersHorizontal, Activity, RefreshCw, Monitor, CalendarClock } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { PlanificadorTable } from '../../components/ui/PlanificadorTable'
import { GuardarFiltros } from '../../components/ui/GuardarFiltros'
import { useApiResource } from '../../hooks/useApiResource'
import { alternar, filtrosIniciales } from '../../utils/filtrosGuardados'
import { usePlanificadorVista } from './planificador/usePlanificadorVista'

/* ══════════════════════════════════════════════════════════════
   DESIGN TOKENS
══════════════════════════════════════════════════════════════ */
const CSS = `
  @keyframes sp-fade-up  { from { opacity:0; transform:translateY(18px) } to { opacity:1; transform:translateY(0) } }
  @keyframes sp-fade-in  { from { opacity:0 }  to { opacity:1 } }
  @keyframes sp-scale-in { from { opacity:0; transform:scale(.94) translateY(10px) } to { opacity:1; transform:scale(1) translateY(0) } }
  @keyframes sp-slide-in { from { opacity:0; transform:translateX(100%) } to { opacity:1; transform:translateX(0) } }
  @keyframes sp-shimmer  { from { background-position:-200% 0 } to { background-position:200% 0 } }
  @keyframes sp-orb-1    { 0%,100% { transform:translate(0,0) scale(1) } 50% { transform:translate(30px,-20px) scale(1.08) } }
  @keyframes sp-orb-2    { 0%,100% { transform:translate(0,0) scale(1) } 50% { transform:translate(-25px,15px) scale(1.05) } }

  .sp-a1 { animation: sp-fade-up .45s cubic-bezier(.22,1,.36,1) both }
  .sp-a2 { animation: sp-fade-up .45s cubic-bezier(.22,1,.36,1) .06s both }
  .sp-a3 { animation: sp-fade-up .45s cubic-bezier(.22,1,.36,1) .12s both }
  .sp-a4 { animation: sp-fade-up .45s cubic-bezier(.22,1,.36,1) .18s both }
  .sp-a5 { animation: sp-fade-up .45s cubic-bezier(.22,1,.36,1) .24s both }
  .sp-a6 { animation: sp-fade-up .45s cubic-bezier(.22,1,.36,1) .30s both }

  .sp-skeleton {
    background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
    background-size: 200% 100%;
    animation: sp-shimmer 1.6s infinite;
    border-radius: 6px;
  }
  .sp-drawer  { animation: sp-slide-in .3s cubic-bezier(.22,1,.36,1) both }
  .sp-overlay { animation: sp-fade-in .2s ease both }
  .sp-confirm { animation: sp-scale-in .22s cubic-bezier(.22,1,.36,1) both }

  .sp-kpi { transition: transform .25s ease, box-shadow .25s ease }
  .sp-kpi:hover { transform: translateY(-3px); box-shadow: 0 12px 32px rgba(0,0,0,.1) }

  .sp-filter-btn { transition: all .18s ease }
  .sp-filter-btn:hover { transform: translateY(-1px) }

  .sp-cta {
    background: linear-gradient(135deg, #f97316, #fb923c);
    box-shadow: 0 4px 18px rgba(249,115,22,.35);
    transition: all .22s ease;
  }
  .sp-cta:hover  { box-shadow: 0 7px 24px rgba(249,115,22,.5); transform: translateY(-2px) }
  .sp-cta:active { transform: translateY(0) }

  .sp-btn-danger {
    background: linear-gradient(135deg,#ef4444,#f87171);
    box-shadow: 0 4px 14px rgba(239,68,68,.3);
    transition: all .2s ease;
  }
  .sp-btn-danger:hover { box-shadow: 0 6px 20px rgba(239,68,68,.45); transform: translateY(-1px) }

  .sp-orb-1 { animation: sp-orb-1 8s ease-in-out infinite }
  .sp-orb-2 { animation: sp-orb-2 11s ease-in-out infinite }
  .sp-search:focus { outline: none; box-shadow: 0 0 0 3px rgba(249,115,22,.18) }

  @media (prefers-reduced-motion: reduce) {
    .sp-a1,.sp-a2,.sp-a3,.sp-a4,.sp-a5,.sp-a6,
    .sp-drawer,.sp-overlay,.sp-confirm,
    .sp-orb-1,.sp-orb-2,.sp-skeleton { animation: none !important; transition: none !important }
  }
`

/* ══════════════════════════════════════════════════════════════
   SUB-COMPONENTS
══════════════════════════════════════════════════════════════ */

/** Section label divider */
function SectionLabel({ children }) {
  return (
    <div className="flex items-center gap-3 mb-3">
      <span className="text-[10px] font-bold tracking-[.15em] uppercase text-slate-400">{children}</span>
      <div className="flex-1 h-px bg-slate-200" />
    </div>
  )
}

/** Skeleton rows */
function SkeletonTable() {
  return (
    <div className="divide-y divide-slate-100">
      {[...Array(6)].map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-6 py-4 animate-pulse">
          <div className="sp-skeleton w-9 h-9 rounded-full shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="sp-skeleton h-3.5 rounded w-1/3" />
            <div className="sp-skeleton h-3 rounded w-1/5" />
          </div>
          <div className="sp-skeleton h-3.5 rounded w-24 hidden sm:block" />
          <div className="sp-skeleton h-6 rounded-full w-20" />
        </div>
      ))}
    </div>
  )
}

/** Empty state */
function EmptyState({ hasFilters, onClear }) {
  return (
    <div className="py-20 flex flex-col items-center gap-5 text-center px-4">
      <div className="relative">
        <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-orange-100 to-amber-50 flex items-center justify-center shadow-inner">
          <Monitor size={36} className="text-orange-400" />
        </div>
      </div>
      <div className="max-w-xs">
        <p className="text-lg font-semibold text-slate-700">{hasFilters ? 'Sin resultados' : 'Sin datos del planificador'}</p>
        <p className="text-slate-400 text-sm mt-1.5 leading-relaxed">
          {hasFilters ? 'Ningún registro coincide con los filtros actuales.' : 'No hay pantallas en el planificador todavía.'}
        </p>
      </div>
      <div className="flex gap-3 flex-wrap justify-center">
        {hasFilters && (
          <button onClick={onClear} className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 border border-slate-200 hover:bg-slate-50 transition-colors">
            Limpiar filtros
          </button>
        )}
      </div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════════ */
const FILTROS_VACIOS = { estado: [] }

// Consulta de clientes y planes del Planificador, sin los datos de la cuenta.
// Aquí no se cambia nada: todo se edita en el Planificador.
export default function SubscriptionsPage() {
  const { data, loading, error, reload } = useApiResource('/admin/planificador', { initialData: null })
  const [search, setSearch]             = useState('')
  const [filterEstado, setFilterEstado] = useState(() => filtrosIniciales('suscripciones', FILTROS_VACIOS).estado)
  const [sortConfig, setSortConfig]     = useState({ key: 'cuentaId', dir: 'asc' })
  const { rows, stats } = usePlanificadorVista(data, { search: search.trim(), filterStatus: filterEstado, sortConfig })

  const onSort = (key) => setSortConfig(prev =>
    prev.key === key
      ? prev.dir === 'asc' ? { key, dir: 'desc' } : { key: null, dir: 'asc' }
      : { key, dir: 'asc' }
  )

  const hasFilters = search.trim() !== '' || filterEstado.length > 0

  /* ════════════════════════════════════════════════════════════
     RENDER
  ════════════════════════════════════════════════════════════ */
  return (
    <>
      <style>{CSS}</style>

      <div className="space-y-6 pb-8">

        {/* ── HERO HEADER ── */}
        <div className="encabezado sp-a1 relative rounded-3xl overflow-hidden"
             style={{ background: 'linear-gradient(135deg,#1e293b 0%,#0f172a 100%)' }}>
          <div className="sp-orb-1 absolute -top-12 -left-12 w-64 h-64 rounded-full opacity-[.15] pointer-events-none"
               style={{ background: 'radial-gradient(circle,#f97316,transparent 70%)' }} />
          <div className="sp-orb-2 absolute -bottom-16 right-0 w-72 h-72 rounded-full opacity-[.10] pointer-events-none"
               style={{ background: 'radial-gradient(circle,#7c3aed,transparent 70%)' }} />
          <div className="absolute inset-0 opacity-[.03] pointer-events-none"
               style={{ backgroundImage: 'linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)', backgroundSize: '32px 32px' }} />
          <div className="relative px-7 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/15 border border-orange-500/25 mb-4">
                <Activity size={12} className="text-orange-400" />
                <span className="text-orange-400 text-xs font-semibold tracking-widest uppercase">Gestión</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-white leading-tight"
                  style={{ fontFamily: "'Plus Jakarta Sans',sans-serif", letterSpacing: '-0.02em' }}>
                Suscripciones
              </h1>
              <p className="text-slate-400 text-sm mt-2 max-w-sm">
                Consulta de los clientes y planes del Planificador
                {stats.total != null && !loading && (
                  <span className="text-slate-500"> · {stats.total} pantallas</span>
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={reload}
                className="shrink-0 px-4 py-2.5 rounded-2xl text-sm font-semibold text-white/80
                           border border-white/20 hover:bg-white/10 transition-colors flex items-center gap-2">
                <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                Actualizar
              </button>
              <Link to="/admin/planificador" className="sp-cta shrink-0 px-5 py-3 rounded-2xl text-sm font-bold text-white flex items-center gap-2">
                <CalendarClock size={17} />Editar en el Planificador
              </Link>
            </div>
          </div>
        </div>
        {/* ── FILTROS + TABLA ── */}
        <div className="sp-a4">
          <SectionLabel>Vista de pantallas — sincronizada con Planificador</SectionLabel>

          {/* Filtros */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center mb-4">
            <div className="relative flex-1 max-w-sm">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input type="search" placeholder="Buscar nombre, cuenta, nickname…"
                value={search} onChange={e => setSearch(e.target.value)}
                data-testid="search-input"
                className="sp-search w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200
                           bg-white text-sm text-slate-700 placeholder:text-slate-400 transition-shadow" />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <SlidersHorizontal size={14} className="text-slate-400 shrink-0" />
              {[
                { key: 'Todos',   active: 'bg-slate-800 text-white border-slate-800'    },
                { key: 'vigente', active: 'bg-emerald-500 text-white border-emerald-500' },
                { key: 'alerta',  active: 'bg-amber-500 text-white border-amber-500'     },
                { key: 'vencido', active: 'bg-red-500 text-white border-red-500'         },
                { key: 'libre',   active: 'bg-slate-400 text-white border-slate-400'     },
              ].map(({ key, active }) => {
                const activo = key === 'Todos' ? !filterEstado.length : filterEstado.includes(key)
                return (
                <button key={key} type="button" aria-pressed={activo}
                  onClick={() => setFilterEstado(l => (key === 'Todos' ? [] : alternar(l, key)))}
                  data-testid={`filter-${key}`}
                  className={`sp-filter-btn px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all
                    ${activo ? active : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>
                  {key === 'Todos' ? 'Todos' : key.charAt(0).toUpperCase() + key.slice(1)}
                </button>
                )
              })}
              <GuardarFiltros modulo="suscripciones" valores={{ estado: filterEstado }} vacios={FILTROS_VACIOS} />
              {!loading && rows.length > 0 && (
                <span className="text-xs text-slate-400 ml-1">{rows.length} filas</span>
              )}
            </div>
          </div>

          {/* Tabla compartida */}
          <Card className="overflow-hidden border-slate-200/80">
            {error ? <p role="alert" className="p-8 text-center text-red-600">{error}</p> : loading
              ? <SkeletonTable />
              : rows.length === 0
                ? <EmptyState
                    hasFilters={hasFilters}
                    onClear={() => { setSearch(''); setFilterEstado([]) }}
                  />
                : <PlanificadorTable
                    rows={rows}
                    stats={stats}
                    sortConfig={sortConfig}
                    onSort={onSort}
                    readOnly={true}
                  />
            }
          </Card>
        </div>

      </div>
    </>
  )
}
