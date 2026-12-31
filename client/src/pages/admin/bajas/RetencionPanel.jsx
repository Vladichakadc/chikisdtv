// Plan de retención: clientes dados de baja que todavía no vuelven, con una
// oferta de regreso armada sobre su último plan y lista para WhatsApp.
// Datos: GET /admin/bajas/retencion (server/services/retencionBajas.js).
import { useEffect, useMemo, useState } from 'react'
import { Gift, Loader2, Search, Phone, PhoneOff, Send } from 'lucide-react'
import api from '../../../config/api'
import { cn } from '../../../utils/cn'
import { formatDate } from '../../../utils/excelUtils'
import { COLORES_MOTIVO, ESTADOS_OFERTA, fmtPesosCorto } from './lecturas'
import { estrategiaDe } from './ofertaRetencion'

import { RetencionModal } from './RetencionModal'
import { OfertasModal } from './OfertasModal'
import { ResumenOfertas } from './ResumenOfertas'
import { useUi } from '../../../context/UiContext'
import { GuardarFiltros } from '../../../components/ui/GuardarFiltros'
import { alternar, filtrosIniciales } from '../../../utils/filtrosGuardados'
import { usePorPartes } from '../../../hooks/usePorPartes'
import { VerMas } from '../../../components/ui/VerMas'

const EST = estrategiaDe()

// Antes las ofertas enviadas se marcaban solo en este navegador: la primera vez
// se pasan al servidor y se borran de aquí.
const CLAVE_ENVIADAS = 'bajas.retencion.enviadas'
async function pasarMarcas() {
  const guardadas = localStorage.getItem(CLAVE_ENVIADAS)
  if (!guardadas) return
  localStorage.removeItem(CLAVE_ENVIADAS) // antes de enviar: así nunca se pasan dos veces
  try { await api.post('/admin/ofertas-regreso/importar', { marcas: JSON.parse(guardadas) }) }
  catch { localStorage.setItem(CLAVE_ENVIADAS, guardadas) } // se reintenta al volver a entrar
}
const pesos = (v) => `$${Math.round(Number(v) || 0).toLocaleString('es-CO')}`
const hace = (dias) => (dias == null ? 'sin fecha registrada' : dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : dias < 60 ? `hace ${dias} días` : `hace ${Math.round(dias / 30)} meses`)

export const ESTADOS = {
  por_recuperar: { nombre: 'Por recuperar', cls: 'bg-amber-100 text-amber-800' },
  volvio: { nombre: 'Ya volvió', cls: 'bg-emerald-100 text-emerald-800' },
  activo: { nombre: 'Activo en otra pantalla', cls: 'bg-sky-100 text-sky-800' },
  interno: { nombre: 'Movimiento interno', cls: 'bg-slate-100 text-slate-700' },
  fallecimiento: { nombre: 'Fallecimiento', cls: 'bg-slate-200 text-slate-700' },
}

const VENTANAS = [
  { clave: 90, nombre: 'Últimos 90 días' },
  { clave: 365, nombre: 'Último año' },
  { clave: 0, nombre: 'Todos' },
]

const FILTROS_VACIOS = { ventana: 0, estado: [], motivo: [] }

// "Todos" queda marcado mientras no se elija nada
const elegido = (lista, clave) => (clave === 'todos' ? !lista.length : lista.includes(clave))

export function RetencionPanel() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [inicial] = useState(() => filtrosIniciales('plan-retencion', FILTROS_VACIOS))
  const [ventana, setVentana] = useState(inicial.ventana)
  const [estado, setEstado] = useState(inicial.estado)
  const [motivo, setMotivo] = useState(inicial.motivo)
  const [buscar, setBuscar] = useState('')
  const [abierto, setAbierto] = useState(null)
  const [historial, setHistorial] = useState(null) // id de la baja con el historial abierto
  const { showToast } = useUi()

  const cargar = () => api.get('/admin/bajas/retencion')
    .then(r => setData(r.data))
    .catch(e => setError(e.response?.data?.error || 'No se pudo cargar el plan de retención.'))
  useEffect(() => { pasarMarcas().then(cargar) }, [])

  const enVentana = useMemo(
    () => (data?.candidatos || []).filter(c => !ventana || (c.diasDesdeBaja != null && c.diasDesdeBaja <= ventana)),
    [data, ventana],
  )
  const motivos = useMemo(() => {
    const m = new Map()
    for (const c of enVentana) m.set(c.categoria, { clave: c.categoria, nombre: c.categoriaNombre, n: (m.get(c.categoria)?.n || 0) + 1 })
    return [...m.values()].sort((a, b) => b.n - a.n)
  }, [enVentana])
  const lista = useMemo(() => {
    const q = buscar.trim().toLowerCase()
    return enVentana.filter(c => (!motivo.length || motivo.includes(c.categoria))
      && (!estado.length || estado.includes(c.estado))
      && (!q || `${c.nombre || ''} ${c.nickname || ''} ${c.customerId || ''}`.toLowerCase().includes(q)))
  }, [enVentana, motivo, estado, buscar])
  const partes = usePorPartes(lista)
  const porRecuperar = enVentana.filter(c => c.estado === 'por_recuperar')
  const enJuego = porRecuperar.reduce((s, c) => s + (c.ingresoMensual || 0), 0)
  const estados = useMemo(() => {
    const n = {}
    for (const c of enVentana) n[c.estado] = (n[c.estado] || 0) + 1
    return Object.keys(ESTADOS).filter(k => n[k]).map(k => ({ clave: k, nombre: ESTADOS[k].nombre, n: n[k] }))
  }, [enVentana])

  const registrarOferta = (c, oferta) => api.post('/admin/ofertas-regreso', { ...oferta, idBaja: c.idBaja })
    .then(cargar)
    .catch(() => showToast('El mensaje salió, pero no se pudo guardar la oferta. Anótala desde "Ofertas".', 'error'))

  return (
    <section className="mb-5 rounded-xl border border-ui-border bg-ui-surface shadow-card p-4 sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div>
          <h2 className="text-lg font-semibold text-brand-accent leading-tight flex items-center gap-2"><Gift size={18} className="text-emerald-600" /> Plan de retención</h2>
          <p className="dash-txt text-[13px] text-slate-600 mt-0.5 max-w-2xl">
            Todas las bajas, de la más reciente a la más antigua, con su estado. A quienes no han vuelto se les envía la misma oferta agresiva sobre su último plan: <strong>{EST.descuento}% de descuento</strong>, y solo {EST.vigenciaDias} días para decidir. En cada una marcas qué planes ofrecerle: mensual, semestral, anual o varios.
          </p>
        </div>
        {data && (
          <div className="text-right">
            <p className="dash-num text-[26px] font-bold leading-none text-emerald-700">{porRecuperar.length}</p>
            <p className="text-xs text-slate-500">por recuperar de {enVentana.length} bajas · {fmtPesosCorto(enJuego)}/mes en juego</p>
          </div>
        )}
      </header>

      {!data && !error && <div className="py-8 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {data && (
        <>
          <ResumenOfertas r={data.resumenOfertas} />
          <div className="flex flex-col lg:flex-row gap-2 mb-3">
            <div role="radiogroup" aria-label="Desde cuándo" className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold self-start">
              {VENTANAS.map(v => (
                <button key={v.clave} role="radio" aria-checked={ventana === v.clave} onClick={() => setVentana(v.clave)}
                  className={cn('px-3 py-1.5 rounded-md transition-colors', ventana === v.clave ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700')}>
                  {v.nombre}
                </button>
              ))}
            </div>
            <label className="relative flex-1 lg:max-w-xs">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={buscar} onChange={e => setBuscar(e.target.value)} placeholder="Buscar cliente" aria-label="Buscar cliente"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-300" />
            </label>
            <GuardarFiltros modulo="plan-retencion" valores={{ ventana, estado, motivo }} vacios={FILTROS_VACIOS} className="self-start" />
          </div>
          <div className="flex flex-wrap gap-1.5 mb-2" aria-label="Filtrar por estado">
            {[{ clave: 'todos', nombre: 'Todas las bajas', n: enVentana.length }, ...estados].map(e => (
              <button key={e.clave} type="button" onClick={() => setEstado(l => (e.clave === 'todos' ? [] : alternar(l, e.clave)))} aria-pressed={elegido(estado, e.clave)}
                className={cn('px-2.5 py-1 rounded-full text-xs font-semibold ring-1 transition-colors',
                  elegido(estado, e.clave) ? 'bg-emerald-700 text-white ring-emerald-700' : 'bg-white text-slate-600 ring-slate-200 hover:ring-slate-300')}>
                {e.nombre} · {e.n}
              </button>
            ))}
          </div>
          {(motivos.length > 1 || motivo.length > 0) && (
            <div className="flex flex-wrap gap-1.5 mb-3" aria-label="Filtrar por motivo">
              {[{ clave: 'todos', nombre: 'Todos los motivos', n: enVentana.length }, ...motivos].map(m => (
                <button key={m.clave} type="button" onClick={() => setMotivo(l => (m.clave === 'todos' ? [] : alternar(l, m.clave)))} aria-pressed={elegido(motivo, m.clave)}
                  className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ring-1 transition-colors',
                    elegido(motivo, m.clave) ? 'bg-slate-800 text-white ring-slate-800' : 'bg-white text-slate-600 ring-slate-200 hover:ring-slate-300')}>
                  {m.clave !== 'todos' && <span className="w-2 h-2 rounded-full" style={{ background: COLORES_MOTIVO[m.clave] }} />}
                  {m.nombre} · {m.n}
                </button>
              ))}
            </div>
          )}

          {!lista.length ? (
            <p className="py-6 text-center text-sm text-slate-500">No hay clientes por recuperar con estos filtros.</p>
          ) : (
            <>
            <p className="text-xs text-slate-500 mb-2">{lista.length} baja{lista.length === 1 ? '' : 's'} · de la más reciente a la más antigua</p>
            <ul className="grid gap-2 md:grid-cols-2 md:max-h-[70dvh] overflow-y-auto pr-1 -mr-1 content-start">
              {partes.filas.map(c => {
                const enviada = c.ofertas[0]
                return (
                  <li key={c.idBaja} className="min-w-0 rounded-xl bg-white ring-1 ring-slate-200 p-3 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800 truncate">{c.nombre || c.nickname}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {c.idBaja} · {c.fechaBaja ? `Se fue ${hace(c.diasDesdeBaja)} (${formatDate(c.fechaBaja)})` : 'Sin fecha de baja'}
                          {c.ultimaVenta ? ` · ${c.ultimaVenta.tipoPlan || c.tipoPlan} ${pesos(c.ultimaVenta.precioVenta)}` : ''}
                          {` · ${c.pantallas} pant.`}
                        </p>
                      </div>
                      <span title={c.telefono ? 'Tiene teléfono registrado' : 'Sin teléfono registrado'} className={cn('shrink-0 mt-0.5', c.telefono ? 'text-emerald-600' : 'text-slate-300')}>
                        {c.telefono ? <Phone size={14} /> : <PhoneOff size={14} />}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: COLORES_MOTIVO[c.categoria] }} />{c.categoriaNombre}
                      </span>
                      <span className={cn('text-[11px] font-semibold px-2 py-0.5 rounded-full', ESTADOS[c.estado]?.cls)}>
                        {ESTADOS[c.estado]?.nombre}{c.estado === 'volvio' && c.fechaRegreso ? ` el ${formatDate(c.fechaRegreso)}` : ''}
                      </span>
                      {enviada && <span className={cn('text-[11px] font-semibold px-2 py-0.5 rounded-full', ESTADOS_OFERTA[enviada.estado].cls)}>Oferta del {formatDate(enviada.fecha)} · {ESTADOS_OFERTA[enviada.estado].nombre}</span>}
                    </div>
                    {c.estado !== 'fallecimiento' && (
                      <div className="flex flex-wrap gap-2">
                      <button onClick={() => setAbierto(c)}
                        className={cn('inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm',
                          c.estado === 'por_recuperar' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-white ring-1 ring-slate-300 text-slate-700 hover:bg-slate-50')}>
                        <Send size={13} /> {enviada ? 'Volver a ofrecer' : 'Armar oferta y enviar'}
                      </button>
                      <button onClick={() => setHistorial(c.id)} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 ring-1 ring-slate-300 bg-white hover:bg-slate-50">
                        {enviada ? `Ofertas (${c.ofertas.length})` : 'Anotar oferta'}
                      </button>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
            <VerMas {...partes} />
            </>
          )}
        </>
      )}

      {abierto && (
        <RetencionModal candidato={abierto} planes={data.planes} onClose={() => setAbierto(null)}
          onEnviada={registrarOferta} />
      )}
      {historial && <OfertasModal candidato={data.candidatos.find(c => c.id === historial)} onClose={() => setHistorial(null)} onCambio={cargar} />}
    </section>
  )
}
