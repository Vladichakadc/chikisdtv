import { useEffect, useRef, useState } from 'react'
import { Check, Copy, KeyRound, MessageCircle } from 'lucide-react'
import api from '../../config/api'
import { abrirWhatsApp, avisoWhatsApp, normalizarTelefono } from '../../utils/telefono'
import { Button } from '../ui/Button'
import { ModoWhatsApp } from '../ui/ModoWhatsApp'
import { datosDe, mensajeAccesos } from './mensajeAccesos'

const mostradas = new WeakSet() // al cerrar y volver a abrir el panel hay que pedirla otra vez
const COPIABLES = ['Usuario', 'Contraseña']

// Usuario y contraseña de una cuenta padre. Se piden aparte de la conversación,
// queda registrado quién los vio, y se borran de aquí al cerrar el panel.
export default function AccesosCuenta({ a }) {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState(null)
  const [cargando, setCargando] = useState(false)
  const [para, setPara] = useState('') // clave del cliente; '' = la cuenta
  const [copiado, setCopiado] = useState(null)
  const [estado, setEstado] = useState(null)
  const vivo = useRef(true)

  const mostrar = async () => {
    setCargando(true); setError(null); setEstado(null)
    try {
      const { data } = await api.post('/admin/asistente/accesos', { cuentaId: a.cuentaId })
      if (!vivo.current) return
      setDatos(data)
      setPara(data.clientes.find(c => a.customerId && c.customerId === a.customerId)?.clave || '')
    } catch (e) { if (vivo.current) setError(e.response?.data?.error || 'No se pudieron traer los datos. Revisa tu conexión.') } finally { if (vivo.current) setCargando(false) }
  }
  useEffect(() => {
    vivo.current = true
    if (!mostradas.has(a)) { mostradas.add(a); mostrar() }
    return () => { vivo.current = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Llega después de la respuesta: se baja para que se vea completa
  const tarjeta = useRef(null)
  useEffect(() => { if (datos) tarjeta.current?.scrollIntoView({ block: 'nearest' }) }, [datos])

  const copiar = async (que, texto) => {
    try { await navigator.clipboard.writeText(texto) } catch { setEstado('No se pudo copiar. Mantén presionado el dato para copiarlo.'); return }
    setCopiado(que)
    setEstado(que === 'todo' ? 'Datos copiados.' : `${que} copiad${que === 'Usuario' ? 'o' : 'a'}.`)
    setTimeout(() => vivo.current && setCopiado(null), 1500)
  }

  if (!datos) {
    return (
      <div className="w-full rounded-xl border border-ui-border bg-ui-surface p-3">
        {error && <p role="alert" className="mb-2 text-[13px] text-red-700">{error}</p>}
        {cargando ? <p role="status" className="text-[13px] text-slate-600">Trayendo los datos…</p>
          : <Button size="sm" variant="secondary" onClick={mostrar}><KeyRound size={15} /> Mostrar datos de {a.cuentaId}</Button>}
      </div>
    )
  }
  const cliente = datos.clientes.find(c => c.clave === para) || null, tel = normalizarTelefono(cliente?.telefono, cliente?.pais), completo = datos.usuario && datos.contrasena
  const enviar = () => setEstado(avisoWhatsApp(abrirWhatsApp(tel.numero, mensajeAccesos(datos, cliente), { siempre: true }), { numero: tel.numero }).texto)

  return (
    <section ref={tarjeta} aria-label={`Accesos de la cuenta ${datos.cuentaId}`} className="w-full scroll-my-3 rounded-xl border border-ui-border bg-ui-surface p-3">
      {datos.clientes.length > 0 && (
        <label className="mb-2 block text-[13px] text-slate-600">¿Para quién?
          <select value={para} onChange={e => { setPara(e.target.value); setEstado(null) }} className="mt-1 h-11 w-full rounded-lg border border-ui-border bg-ui-background px-2.5 text-base text-slate-800 md:text-sm">
            <option value="">Solo los datos de la cuenta</option>
            {datos.clientes.map(c => <option key={c.clave} value={c.clave}>{c.nombre || c.pantallas[0]?.nickname}</option>)}
          </select>
        </label>
      )}
      <dl className="divide-y divide-ui-border">
        {datosDe(datos, cliente).map(([t, v]) => (
          <div key={t} className="flex min-h-[44px] items-center gap-3 py-1">
            <dt className="w-[84px] flex-shrink-0 text-[13px] text-slate-600">{t}</dt>
            <dd translate="no" className="flex min-w-0 flex-1 items-center gap-2">
              <span className={`min-w-0 flex-1 select-text break-all font-semibold text-slate-900 ${COPIABLES.includes(t) ? 'font-mono' : ''}`}>{v || <span className="font-sans font-normal text-red-700">Sin registrar</span>}</span>
              {COPIABLES.includes(t) && v && <button type="button" onClick={() => copiar(t, v)} aria-label={`Copiar ${t.toLowerCase()}`} className="grid h-11 w-11 flex-shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100">{copiado === t ? <Check size={17} className="text-emerald-700" /> : <Copy size={17} />}</button>}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-1.5 text-[13px] text-slate-600">{tel.numero ? `Chat: +${tel.numero}` : cliente ? 'No tiene teléfono guardado: elige el chat en WhatsApp.' : 'Al enviar, elige el chat en WhatsApp.'}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" disabled={!completo} onClick={enviar}><MessageCircle size={15} /> Abrir WhatsApp</Button>
        <Button size="sm" variant="secondary" disabled={!completo} onClick={() => copiar('todo', mensajeAccesos(datos, cliente))}><Copy size={15} /> Copiar todo</Button>
      </div>
      <ModoWhatsApp sinCopiar className="mt-2" />
      {estado && <p role="status" className="mt-2 text-[13px] text-slate-700">{estado}</p>}
    </section>
  )
}
