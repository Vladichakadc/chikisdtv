// Clientes → "Contactos del celular": completa los teléfonos con los que
// WhatsApp abre el chat de cada cliente. Los cálculos están en contactos.js.
import { useEffect, useMemo, useRef, useState } from 'react'
import { X, Upload, ShieldCheck, Search, Check, Undo2, Loader2 } from 'lucide-react'
import { cn } from '../../../utils/cn'
import api from '../../../config/api'
import { useUi } from '../../../context/UiContext'
import { leerVcf, cruzar, buscarContactos, opcionesDe, armarCambio, invertir } from './contactos'

const MAX_MB = 80
const COMO = {
  iPhone: ['Abre la app Contactos y toca “Listas”, arriba a la izquierda.', 'Deja el dedo sobre la lista (por ejemplo “Todos los contactos”) y toca “Exportar”.', 'Guárdalo en Archivos y vuelve aquí a elegirlo.'],
  Android: ['Abre la app Contactos de Google y entra a “Organizar” o “Corregir y administrar”.', 'Toca “Exportar a archivo” y guárdalo.', 'Vuelve aquí y elige ese archivo .vcf.'],
}

const PRIMEROS = 4

function Fila({ f, elegido, onElegir, contactos, repetidos }) {
  const [cuantos, setCuantos] = useState(f.opciones.length ? 0 : PRIMEROS)
  const [buscar, setBuscar] = useState('')
  const [manuales, setManuales] = useState([])
  const fijas = [...f.opciones, ...manuales.filter(m => !f.opciones.some(o => o.numero === m.numero))]
  const posibles = f.posibles.filter(p => !fijas.some(o => o.numero === p.numero))
  // El elegido no se esconde aunque esté más abajo
  const opciones = [...fijas, ...posibles.filter((p, i) => i < cuantos || p.formato === elegido)]
  const faltan = posibles.length - (opciones.length - fijas.length)
  const otros = (repetidos.get(elegido) || []).filter(n => n.id !== f.id)
  const encontrados = useMemo(() => buscarContactos(contactos, buscar).flatMap(c => opcionesDe(c, f.pais)).filter(o => o.valido), [contactos, buscar, f.pais])
  const poner = (o) => { setManuales(l => [...l, o]); setBuscar(''); onElegir(o.formato) }
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-semibold text-slate-800 text-sm">{f.nombre}</span>
        <span className="text-xs text-slate-500">ID {f.id}{f.activo ? ' · con servicio' : ''}</span>
      </div>
      {f.actual && <p className="text-xs text-slate-500 mt-0.5">Hoy tiene {f.actual}</p>}
      {f.motivo && <p className="text-xs text-amber-700 mt-0.5">{f.motivo}</p>}
      <div className="mt-1.5 space-y-1">
        {opciones.map(o => {
          const activo = elegido === o.formato
          return (
            <label key={o.numero} className={cn('flex items-center gap-3 min-h-11 px-3 py-2 rounded-xl border cursor-pointer', activo ? 'border-teal-500 bg-teal-50' : 'border-slate-200')}>
              <input type="checkbox" checked={activo} onChange={() => onElegir(activo ? null : o.formato)} className="w-5 h-5 accent-teal-600 shrink-0" />
              <span className="min-w-0 text-sm">
                <span className="block font-semibold text-slate-800 tabular-nums">{o.formato}</span>
                <span className="block text-xs text-slate-500 break-words">En tu celular: {o.contacto}</span>
                {o.porque && <span className="block text-xs text-teal-700">{o.porque}</span>}
                {o.deOtro && <span className="block text-xs text-amber-700">Ese número ya es de {o.deOtro}</span>}
              </span>
            </label>
          )
        })}
      </div>
      {otros.length > 0 && <p className="text-xs text-amber-700 mt-1">También elegiste este número para {otros.map(o => o.nombre).join(', ')}.</p>}
      {faltan > 0 && (
        <button type="button" onClick={() => setCuantos(n => n + 10)} className="mt-1 min-h-11 text-sm font-semibold text-teal-700">
          {cuantos ? `Ver más posibles (${faltan})` : `Ver otros posibles (${faltan})`}
        </button>
      )}
      {!f.actual && (!f.opciones.length || cuantos > 0) && (
        <div className="mt-1.5">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={buscar} onChange={e => setBuscar(e.target.value)} aria-label={`Buscar a ${f.nombre} en tus contactos`} placeholder="Buscar otro contacto"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-300" />
          </div>
          {buscar.trim() && (encontrados.length
            ? encontrados.map((o, i) => (
              <button key={i} type="button" onClick={() => poner(o)} className="mt-1 w-full text-left min-h-11 px-3 py-2 rounded-xl bg-slate-50 hover:bg-teal-50 text-sm">
                <span className="font-semibold text-slate-800">{o.contacto}</span> <span className="text-slate-500 tabular-nums">{o.formato}</span>
              </button>))
            : <p className="mt-1 text-xs text-slate-500">No hay ningún contacto así con un número completo.</p>)}
        </div>
      )}
    </li>
  )
}

function Grupo({ titulo, ayuda, filas, elegidos, onElegir, contactos, repetidos, abierto }) {
  const [max, setMax] = useState(30)
  if (!filas.length) return null
  return (
    <details open={abierto} className="rounded-2xl border border-slate-200 px-4 py-3">
      <summary className="cursor-pointer font-bold text-slate-800">{titulo} ({filas.length})</summary>
      <p className="text-xs text-slate-500 mt-1">{ayuda}</p>
      <ul className="divide-y divide-slate-100">
        {filas.slice(0, max).map(f => <Fila key={f.id} f={f} elegido={elegidos[f.id] || null} onElegir={(v) => onElegir(f, v)} contactos={contactos} repetidos={repetidos} />)}
      </ul>
      {filas.length > max && <button type="button" onClick={() => setMax(m => m + 50)} className="w-full min-h-11 text-sm font-semibold text-teal-700">Ver más ({filas.length - max})</button>}
    </details>
  )
}

export function ContactosModal({ clientes, onCerrar, onGuardado }) {
  const { showToast } = useUi()
  const archivo = useRef(null)
  const [equipo, setEquipo] = useState(() => (/Android/i.test(navigator.userAgent) ? 'Android' : 'iPhone'))
  const [ocupado, setOcupado] = useState(false)
  const [contactos, setContactos] = useState(null)
  const [cruce, setCruce] = useState(null)
  const [elegidos, setElegidos] = useState({}) // id → número con formato
  const [hecho, setHecho] = useState(null) // { cambios, omitidos }

  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape' && !ocupado) onCerrar() }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [ocupado, onCerrar])

  const leer = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.size > MAX_MB * 1024 * 1024) return showToast(`El archivo pesa más de ${MAX_MB} MB. Expórtalo sin fotos.`, 'error')
    setOcupado(true)
    try {
      const lista = leerVcf(await f.text())
      if (!lista.length) return showToast('Ese archivo no trae contactos con teléfono. Debe ser el .vcf que exporta la app Contactos.', 'error')
      const { data } = await api.get('/admin/clients/tabla-clientes/telefonos')
      const r = cruzar(lista, clientes, data)
      setContactos(lista); setCruce(r)
      setElegidos(Object.fromEntries([...r.listos, ...r.distintos].filter(x => x.marcado).map(x => [x.id, x.opciones[0].formato])))
    } catch (err) {
      showToast(err.response?.data?.error || 'No se pudo leer el archivo. Vuelve a exportarlo.', 'error')
    } finally { setOcupado(false) }
  }

  const porId = useMemo(() => new Map(cruce ? [...cruce.listos, ...cruce.revisar, ...cruce.distintos, ...cruce.posibles, ...cruce.sin].map(f => [f.id, f]) : []), [cruce])
  const marcados = Object.entries(elegidos).filter(([, v]) => v)
  const repetidos = useMemo(() => {
    const m = new Map()
    for (const [id, v] of Object.entries(elegidos)) if (v && porId.has(id)) m.set(v, [...(m.get(v) || []), porId.get(id)])
    return m
  }, [elegidos, porId])
  const elegir = (f, v) => setElegidos(e => ({ ...e, [f.id]: v }))

  const enviar = async (cambios, deshacer) => {
    setOcupado(true)
    try {
      const { data } = await api.post('/admin/clients/tabla-clientes/telefonos', { cambios, deshacer })
      onGuardado()
      return data
    } catch (err) { showToast(err.response?.data?.error || err.message, 'error'); return null } finally { setOcupado(false) }
  }
  const guardar = async () => {
    const cambios = marcados.map(([id, v]) => armarCambio(porId.get(id), v))
    const r = await enviar(cambios, false)
    if (r) setHecho({ cambios: cambios.filter(c => r.hechos.includes(c.customerId)), omitidos: r.omitidos.length })
  }
  const deshacer = async () => {
    const r = await enviar(invertir(hecho.cambios), true)
    if (!r) return
    showToast(r.omitidos.length ? `Se deshizo, menos ${r.omitidos.length} que cambiaron después.` : 'Los teléfonos quedaron como estaban.', 'success')
    onCerrar()
  }

  const comunes = { elegidos, onElegir: elegir, contactos, repetidos }
  return (
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-slate-900/50 sm:p-4" role="dialog" aria-modal="true" aria-label="Contactos del celular">
      <div className="bg-white w-full sm:max-w-xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl shadow-2xl">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
          <h2 className="text-lg font-extrabold text-slate-900">Contactos del celular</h2>
          <button type="button" onClick={onCerrar} disabled={ocupado} aria-label="Cerrar" className="w-11 h-11 -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"><X size={20} /></button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-4">
          {hecho ? (
            <div className="text-center py-6">
              <span className="inline-flex w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 items-center justify-center"><Check size={28} /></span>
              <p className="mt-3 text-lg font-bold text-slate-900">{hecho.cambios.length === 1 ? 'Se guardó 1 teléfono' : `Se guardaron ${hecho.cambios.length} teléfonos`}</p>
              <p className="mt-1 text-sm text-slate-600">Los botones de WhatsApp ya abren el chat de estos clientes.</p>
              {hecho.omitidos > 0 && <p className="mt-1 text-sm text-amber-700">{hecho.omitidos} no se guardaron porque su teléfono cambió mientras revisabas.</p>}
              {hecho.cambios.length > 0 && <button type="button" onClick={deshacer} disabled={ocupado} className="mt-4 inline-flex items-center gap-2 min-h-11 px-4 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"><Undo2 size={16} /> Deshacer</button>}
            </div>
          ) : cruce ? (
            <>
              <p className="text-sm text-slate-600">
                Leí {contactos.length.toLocaleString('es-CO')} contactos con teléfono.
                {cruce.iguales > 0 && ` ${cruce.iguales} ${cruce.iguales === 1 ? 'cliente ya tiene' : 'clientes ya tienen'} el mismo número que tu celular.`}
              </p>
              <Grupo titulo="Listos" ayuda="Coinciden nombre y apellido, aunque en tu celular diga “Magistv” o “FlujoTV”. No tenían teléfono." filas={cruce.listos} abierto {...comunes} />
              <Grupo titulo="Para revisar" ayuda="Marca solo los que reconozcas." filas={cruce.revisar} abierto {...comunes} />
              <Grupo titulo="Posibles contactos" ayuda="No tienen teléfono. Estos contactos comparten el nombre, el apellido o las primeras letras: toca el correcto, o ninguno." filas={cruce.posibles} abierto {...comunes} />
              <Grupo titulo="Tienen otro número" ayuda="Los marcados cambian al número de tu celular, porque coinciden nombre y apellido. Desmarca el que no quieras cambiar." filas={cruce.distintos} abierto {...comunes} />
              <Grupo titulo="No los encontré" ayuda="No tienen teléfono y ningún contacto se parece. Búscalos como los guardaste." filas={cruce.sin} {...comunes} />
              {!porId.size && <p className="text-sm font-semibold text-emerald-700">No hay teléfonos por completar.</p>}
            </>
          ) : (
            <>
              <p className="text-sm text-slate-600">Completa el teléfono de tus clientes con los contactos de tu celular, para que WhatsApp abra directo en su chat.</p>
              <div className="flex gap-2" role="group" aria-label="Tu celular">
                {Object.keys(COMO).map(k => (
                  <button key={k} type="button" aria-pressed={equipo === k} onClick={() => setEquipo(k)}
                    className={cn('min-h-11 px-4 rounded-xl text-sm font-semibold border', equipo === k ? 'border-teal-600 bg-teal-50 text-teal-800' : 'border-slate-200 text-slate-600')}>{k}</button>
                ))}
              </div>
              <ol className="space-y-2">
                {COMO[equipo].map((p, i) => (
                  <li key={p} className="flex gap-3 text-sm text-slate-700"><span className="shrink-0 w-6 h-6 rounded-full bg-teal-600 text-white text-xs font-bold flex items-center justify-center">{i + 1}</span>{p}</li>
                ))}
              </ol>
              <p className="flex gap-2 text-xs text-slate-600 bg-slate-50 rounded-xl p-3"><ShieldCheck size={16} className="shrink-0 text-teal-600" /> El archivo se lee en este equipo. Solo se guardan los teléfonos que marques; el resto de tu agenda no se envía.</p>
            </>
          )}
        </div>

        {/* Sin "accept": el iPhone deja en gris los .vcf con algunos navegadores */}
        <input ref={archivo} type="file" onChange={leer} className="hidden" aria-hidden="true" tabIndex={-1} />
        <div className="px-5 py-4 border-t border-slate-100" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
          <button type="button" disabled={ocupado || (!!cruce && !hecho && !marcados.length)}
            onClick={hecho ? onCerrar : cruce ? guardar : () => archivo.current?.click()}
            className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold disabled:opacity-40">
            {ocupado ? <Loader2 size={18} className="animate-spin" /> : !cruce && <Upload size={18} />}
            {hecho ? 'Listo' : cruce ? (marcados.length === 1 ? 'Guardar 1 teléfono' : `Guardar ${marcados.length} teléfonos`) : 'Elegir archivo'}
          </button>
        </div>
      </div>
    </div>
  )
}
