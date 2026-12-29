import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react'
import api from '../config/api'

const RESULTADO = {
  clave: 'Contraseña equivocada', desconocida: 'Correo que no existe', sin_permiso: 'Cuenta sin permiso',
  inactiva: 'Cuenta inactiva', bloqueado: 'Bloqueado 15 minutos por muchos intentos',
}
const quePaso = (x) => (x.fallo ? `${RESULTADO[x.resultado] || 'No pudo entrar'}${x.accion === 'cambiar_clave' ? ', al cambiar la contraseña' : ''}` : x.accion === 'cambiar_clave' ? 'Cambió la contraseña' : 'Entró')
const cuando = (f) => new Date(f).toLocaleString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).replace(/\s(?=[ap]\.|m\.)/g, '\u00a0') // "3:11 p. m." no se parte en dos
const PRIMEROS = 8

// Va debajo del cambio de contraseña. Con la contraseña vencida el servidor no
// entrega la lista, y entonces no se muestra nada.
export default function IngresosRecientes() {
  const [datos, setDatos] = useState(null)
  const [todos, setTodos] = useState(false)
  useEffect(() => { api.get('/admin/ingresos-sesion', { silent: true }).then(r => setDatos(r.data)).catch(() => {}) }, [])
  if (!datos) return null
  const l = datos.ingresos, ver = todos ? l : l.slice(0, PRIMEROS)
  return (
    <section aria-label="Ingresos recientes" className="relative z-10 w-full max-w-[460px] rounded-[28px] border border-white/[.07] bg-[rgba(18,18,30,.85)] p-6 text-[#f0f0fa]">
      <h2 className="text-lg font-bold">Ingresos recientes</h2>
      <p className="mt-1 text-[13px] text-[#a3a3c2]">Quién ha entrado y los intentos fallidos. Se guardan 180 días.</p>
      {datos.alerta && (
        <p role="alert" className="mt-4 flex gap-2.5 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2.5 text-[13px] text-amber-200">
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 flex-shrink-0" />
          Hubo {datos.fallidos} intentos fallidos en 24 horas. Si no fue nadie del equipo, cambia la contraseña.
        </p>
      )}
      {!l.length && <p className="mt-4 text-sm text-[#a3a3c2]">Todavía no hay registros. Aparecerán desde el próximo ingreso.</p>}
      <ul className="mt-3 divide-y divide-white/[.07]">
        {ver.map(x => (
          <li key={x.id} className="flex gap-3 py-3">
            {x.fallo ? <XCircle size={18} aria-hidden="true" className="mt-0.5 flex-shrink-0 text-red-400" /> : <CheckCircle2 size={18} aria-hidden="true" className="mt-0.5 flex-shrink-0 text-emerald-400" />}
            <div className="min-w-0 flex-1 text-[13px]">
              <p className="text-sm font-semibold">{quePaso(x)}</p>
              <p className="break-words text-[#a3a3c2]">{x.email || 'Cuenta desconocida'}</p>
              <p className="text-[#a3a3c2]">{x.equipo}{x.ip ? `. IP ${x.ip}` : ''}</p>
            </div>
            <time dateTime={x.createdAt} className="max-w-[35%] flex-shrink-0 text-right text-[13px] text-[#a3a3c2]">{cuando(x.createdAt)}</time>
          </li>
        ))}
      </ul>
      {l.length > PRIMEROS && <button type="button" onClick={() => setTodos(v => !v)} className="mt-2 min-h-[40px] text-sm font-semibold text-cyan-300 hover:underline">{todos ? 'Ver menos' : `Ver los ${l.length} más recientes`}</button>}
    </section>
  )
}
