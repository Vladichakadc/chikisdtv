import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { Ventana } from '../gastos/GastoModal'

const OPCIONES = [
  ['cambio', 'Es la misma cuenta', 'Cambió de usuario. Conserva su ID y sus clientes.'],
  ['nueva', 'Es una cuenta nueva', 'Se crea con otro ID y pantallas libres. La anterior queda igual.'],
]

// El Excel trae un ID que ya existe con otro usuario: se pregunta antes de guardar.
// `onConfirmar` recibe { [clave]: 'cambio' | 'nueva' }
export function ConfirmarUsuariosModal({ cuentas, guardando, onConfirmar, onClose }) {
  const [r, setR] = useState({})
  const faltan = cuentas.filter(c => !r[c.clave]).length
  return (
    <Ventana titulo="Confirma antes de guardar" onClose={onClose}>
      <p className="text-sm text-slate-600 mb-3">En el Excel, {cuentas.length === 1 ? 'esta cuenta tiene' : `estas ${cuentas.length} cuentas tienen`} un usuario distinto al guardado. Todavía no se ha guardado nada.</p>
      <div className="space-y-3 max-h-[55vh] overflow-y-auto">
        {cuentas.map(c => (
          <fieldset key={c.clave} className="rounded-xl border border-slate-200 p-3">
            <legend className="px-1 text-sm font-bold text-brand-accent">Cuenta {c.cuentaId}</legend>
            <p className="text-sm text-slate-700 break-words"><span className="text-slate-500">Guardado:</span> {c.usuarioActual || 'sin usuario'}<br /><span className="text-slate-500">En el Excel:</span> <strong>{c.usuarioNuevo}</strong></p>
            <p className="text-xs text-slate-500 mt-1">{c.pantallas ? `Tiene ${c.pantallas} ${c.pantallas === 1 ? 'pantalla' : 'pantallas'} con clientes.` : 'No tiene clientes asignados.'}</p>
            <div className="mt-2 space-y-1">
              {OPCIONES.map(([v, t, ayuda]) => (
                <label key={v} className="flex items-start gap-2 min-h-[40px] cursor-pointer rounded-lg px-2 py-1.5 hover:bg-slate-50">
                  <input type="radio" name={c.clave} className="mt-1 accent-orange-600" checked={r[c.clave] === v} onChange={() => setR(x => ({ ...x, [c.clave]: v }))} />
                  <span className="text-sm text-slate-800"><strong>{t}</strong><span className="block text-xs text-slate-500">{ayuda}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="flex gap-2 mt-4">
        <Button type="button" variant="secondary" className="flex-1" onClick={onClose} disabled={guardando}>Cancelar la carga</Button>
        <Button type="button" className="flex-1" onClick={() => onConfirmar(r)} disabled={guardando || faltan > 0}>{guardando ? 'Guardando…' : 'Guardar'}</Button>
      </div>
    </Ventana>
  )
}
