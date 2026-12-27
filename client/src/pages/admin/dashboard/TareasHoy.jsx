import { useState } from 'react'
import { ChevronDown, ListChecks, MessageCircle, Wallet, Check, CheckCircle2, Undo2 } from 'lucide-react'
import api from '../../../config/api'
import { useUi } from '../../../context/UiContext'
import { formatCurrency } from '../../../utils/excelUtils'
import { cn } from '../../../utils/cn'
import { RecordatorioLote } from '../planificador/RecordatorioLote'
import { haceTexto } from '../planificador/rowHelpers'
import { CobroModal } from './CobroModal'
import { usePlegable } from './usePlegable'
import { alternar as alternarOpcion } from '../../../utils/filtrosGuardados'
import { TIPOS, PRIORIDADES, CANAL, textoMotivo, montoDeuda, filtrarTareas, deRenovacion, deDeuda, contactosDe } from './tareas'

const VISIBLES = 8
const MOTIVOS_VISIBLES = 3
const COLOR = { llamar: 'bg-red-500', recordar: 'bg-amber-500', cobrar: 'bg-orange-500' }
// Lo que espera RecordatorioLote de cada pantalla
const pantallasDe = (tareas) => tareas.flatMap(deRenovacion).map(m => ({ ...m, _dias: m.dias }))

function Accion({ icon: Icon, children, primaria, ...props }) {
  return (
    <button type="button" {...props}
      className={cn('min-h-[44px] sm:min-h-[36px] px-3 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50',
        primaria ? 'bg-emerald-700 text-white hover:bg-emerald-800' : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100')}>
      <Icon size={15} /> {children}
    </button>
  )
}

function Tarea({ tarea, onCliente, onRecordar, onCobrar, onHecha, ocupada }) {
  const deuda = montoDeuda(tarea.deudaCOP, tarea.deudaUSD)
  const extra = tarea.motivos.length - MOTIVOS_VISIBLES
  const varias = tarea.motivos.length > 1
  return (
    <li className="py-3.5 grid gap-x-4 gap-y-2.5 sm:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_170px_auto] sm:items-center">
      <div className="min-w-0">
        <button type="button" onClick={() => onCliente(tarea)} title="Ver en el Planificador"
          className="text-left text-[15px] font-semibold text-slate-900 hover:text-brand-primary hover:underline underline-offset-2 break-words">{tarea.nombre}</button>
        <ul className="mt-0.5 space-y-0.5">
          {tarea.motivos.slice(0, MOTIVOS_VISIBLES).map(m => (
            <li key={`${m.idPantalla}-${m.tipo}`} className="text-sm text-slate-600 flex items-baseline gap-2">
              <span className={cn('w-2 h-2 rounded-full flex-shrink-0 translate-y-[-1px]', COLOR[m.tipo])} aria-hidden="true" />
              <span className="min-w-0 break-words">
                {textoMotivo(m)}
                {varias && m.nickname ? <span className="text-slate-500"> · {m.nickname}</span> : null}
                {m.pantallas > 1 && m.tipo !== 'cobrar' ? <span className="text-slate-500"> · {m.pantallas} pantallas</span> : null}
              </span>
            </li>
          ))}
          {extra > 0 && <li className="text-sm text-slate-500 pl-4">y {extra} más</li>}
        </ul>
        {tarea.ultimoContacto && (
          <p className="text-xs text-slate-500 mt-1">Último contacto: {haceTexto(tarea.ultimoContacto.fecha)}, {CANAL[tarea.ultimoContacto.canal] || tarea.ultimoContacto.canal}</p>
        )}
      </div>
      <div className="flex flex-wrap gap-x-4 sm:block sm:text-right">
        {tarea.renovacion > 0 && <p><span className="dash-num text-xl font-bold text-slate-900">{formatCurrency(tarea.renovacion)}</span> <span className="text-xs text-slate-500">si renueva</span></p>}
        {deuda && <p><span className="dash-num text-xl font-bold text-slate-900">{deuda}</span> <span className="text-xs text-slate-500">debe</span></p>}
        {!tarea.renovacion && !deuda && <p className="text-xs text-slate-500">{tarea.sinPago ? 'Sin pago anterior registrado' : 'Sin monto registrado'}</p>}
      </div>
      <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-1 lg:justify-end">
        {deRenovacion(tarea).some(m => m.nickname) && <Accion icon={MessageCircle} primaria onClick={() => onRecordar(tarea)}>Recordar</Accion>}
        {deDeuda(tarea).length > 0 && <Accion icon={Wallet} primaria onClick={() => onCobrar(tarea)}>Cobrar</Accion>}
        <Accion icon={Check} disabled={ocupada} onClick={() => onHecha(tarea)} title="Ya lo llamé o le escribí por otro medio" aria-label={`Marcar como hecha la tarea de ${tarea.nombre}`}>Hecha</Accion>
      </div>
    </li>
  )
}

// "Tareas de hoy": a quién contactar, en qué orden y cuánto hay en juego.
export function TareasHoy({ tareas, onCambio, onCliente }) {
  const { showToast } = useUi()
  const [abierta, alternar] = usePlegable('dashboard.tareasHoy.abierta', true)
  const [tipos, setTipos] = useState([])
  const [todas, setTodas] = useState(false)
  const [lote, setLote] = useState(null)    // { titulo, screens }
  const [cobro, setCobro] = useState(null)  // tarea
  const [ocupada, setOcupada] = useState(null)
  if (!tareas) return null

  const { pendientes, hechasHoy, enEspera, totales, diasSeguimiento } = tareas
  // Un tipo que se quedó sin tareas deja de filtrar
  const filtro = tipos.filter(k => totales[k])
  const lista = filtrarTareas(pendientes, filtro)
  const visibles = todas ? lista : lista.slice(0, VISIBLES)
  const porRecordar = pantallasDe(lista).filter(p => p.nickname)
  const deudaTotal = montoDeuda(totales.deudaCOP, totales.deudaUSD)

  const guardar = async (clave, peticiones, mensaje) => {
    setOcupada(clave)
    try {
      await Promise.all(peticiones())
      showToast(mensaje, 'success')
    } catch (e) {
      showToast(e.response?.data?.error || 'No se pudo guardar el cambio. Intenta de nuevo.', 'error')
    } finally {
      await onCambio()
      setOcupada(null)
    }
  }
  const marcar = (t) => guardar(t.clave, () => contactosDe(t.motivos, 'manual').map(c => api.post('/admin/planificador/recordatorios', c)), `Tarea de ${t.nombre} hecha.`)
  const desmarcar = (t) => guardar(t.clave, () => t.motivos.filter(m => m.contactoId).map(m => api.delete(`/admin/planificador/recordatorios/${m.contactoId}`)), `Tarea de ${t.nombre} pendiente de nuevo.`)

  return (
    <section aria-labelledby="tareas-titulo" className="dash-txt rounded-xl border border-ui-border bg-ui-surface shadow-card p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="tareas-titulo" className="dash-num text-[24px] sm:text-[26px] font-bold text-slate-900 leading-none flex items-center gap-2">
            <ListChecks size={22} className="text-brand-primary flex-shrink-0" /> Tareas de hoy
          </h2>
          <p className="text-sm text-slate-600 mt-1.5">
            {pendientes.length
              ? <>{totales.clientes} {totales.clientes === 1 ? 'cliente por contactar' : 'clientes por contactar'}
                {totales.renovacion > 0 && <> · <b className="text-slate-900">{formatCurrency(totales.renovacion)}</b> si todos renuevan igual que la última vez</>}
                {deudaTotal && <> · <b className="text-slate-900">{deudaTotal}</b> en deudas</>}</>
              : 'No queda nadie por contactar hoy.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {abierta && porRecordar.length > 1 && (
            <Accion icon={MessageCircle} primaria onClick={() => setLote({ titulo: 'Recordar uno por uno', screens: porRecordar })}>Recordar uno por uno ({porRecordar.length})</Accion>
          )}
          <button type="button" onClick={alternar} aria-expanded={abierta} aria-controls="tareas-contenido"
            className="min-h-[44px] sm:min-h-[36px] px-2 flex items-center gap-1.5 text-sm font-semibold text-brand-primary hover:underline">
            {abierta ? 'Ocultar' : 'Ver tareas'} <ChevronDown size={20} className={cn('transition-transform', abierta && 'rotate-180')} />
          </button>
        </div>
      </div>

      {abierta && <div id="tareas-contenido">
      {pendientes.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-4" role="group" aria-label="Filtrar tareas">
          {[['todas', 'Todas', totales.clientes], ...Object.entries(TIPOS).map(([k, v]) => [k, v.filtro, totales[k]])].map(([k, t, n]) => {
            const activo = k === 'todas' ? !filtro.length : filtro.includes(k)
            return (
            <button key={k} type="button" aria-pressed={activo} disabled={!n} onClick={() => { setTipos(k === 'todas' ? [] : alternarOpcion(filtro, k)); setTodas(false) }}
              className={cn('min-h-[40px] px-3.5 rounded-full text-sm font-semibold border transition-colors disabled:opacity-40',
                activo ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100')}>
              {t} <span className="tabular-nums">{n}</span>
            </button>
            )
          })}
        </div>
      )}

      {[1, 2, 3].map(p => {
        const grupo = visibles.filter(t => t.prioridad === p)
        if (!grupo.length) return null
        return (
          <div key={p} className="mt-5">
            <h3 className="text-sm text-slate-500"><b className="text-slate-900">{PRIORIDADES[p].titulo}</b> · {PRIORIDADES[p].detalle}</h3>
            <ul className="divide-y divide-slate-200">
              {grupo.map(t => (
                <Tarea key={t.clave} tarea={t} onCliente={onCliente} ocupada={ocupada === t.clave} onHecha={marcar} onCobrar={setCobro}
                  onRecordar={x => setLote({ titulo: `Recordar a ${x.nombre}`, screens: pantallasDe([x]).filter(s => s.nickname) })} />
              ))}
            </ul>
          </div>
        )
      })}
      {lista.length > VISIBLES && (
        <button type="button" onClick={() => setTodas(v => !v)} className="mt-2 min-h-[44px] text-sm font-semibold text-brand-primary hover:underline">
          {todas ? 'Ver menos' : `Ver las ${lista.length} tareas`}
        </button>
      )}

      {hechasHoy.length > 0 && (
        <details className="mt-4 border-t border-slate-200 pt-2">
          <summary className="min-h-[44px] flex items-center gap-2 cursor-pointer text-sm font-semibold text-emerald-700">
            <CheckCircle2 size={16} /> {hechasHoy.length} {hechasHoy.length === 1 ? 'hecha hoy' : 'hechas hoy'}
          </summary>
          <ul className="divide-y divide-slate-100">
            {hechasHoy.map(t => (
              <li key={t.clave} className="py-2 flex items-center justify-between gap-3 text-sm text-slate-600">
                <span className="min-w-0 break-words"><span className="font-semibold text-slate-800">{t.nombre}</span> · {CANAL[t.ultimoContacto?.canal] || 'contactado'}</span>
                {t.motivos.some(m => m.contactoId) && <Accion icon={Undo2} disabled={ocupada === t.clave} onClick={() => desmarcar(t)}>Deshacer</Accion>}
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="text-xs text-slate-500 mt-3">
        Al enviar un mensaje o marcar «Hecha», el cliente sale de la lista. Si sigue vencido o debiendo, vuelve a los {diasSeguimiento} días.
        {enEspera > 0 && ` Ahora hay ${enEspera} en espera.`}
      </p>
      </div>}

      {lote && <RecordatorioLote directo titulo={lote.titulo} screens={lote.screens} recordatorios={null} onClose={() => setLote(null)} onRegistrado={onCambio} />}
      {cobro && <CobroModal tarea={cobro} onClose={() => setCobro(null)} onRegistrado={onCambio} />}
    </section>
  )
}
