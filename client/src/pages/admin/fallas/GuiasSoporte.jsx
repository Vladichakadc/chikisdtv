import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import SoporteNivel1 from '../../../components/asistente/SoporteNivel1'
import { Panel } from '../../../components/ui/Panel'
import { comoHacer, esComo } from './nivel1'

// Cualquier guía, sin tener que registrar una falla: las mismas que se envían
// al avisar y que usa Chiki.
const INICIAL = comoHacer[0]
const DE_INSTALAR = /^Downloader:/

const Lista = ({ children }) => <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">{children}</ul>

export function GuiasSoporte({ datos }) {
  const [tipo, setTipo] = useState(INICIAL)
  const como = esComo(tipo), causas = datos.causasProbables[tipo] || [], notas = datos.guias[tipo] || []
  const fallas = tipo === INICIAL || DE_INSTALAR.test(tipo) ? datos.tipos.filter(t => DE_INSTALAR.test(t) && t !== tipo) : []
  const abrir = (t) => { setTipo(t); document.getElementById('guia-elegida')?.focus() }

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      {/* En el celular los pasos van enseguida de elegir la guía */}
      <div className="contents lg:block lg:space-y-5">
        <Panel className="order-1" titulo="Guías paso a paso" detalle="Para consultarlas o enviarlas sin registrar una falla">
          <label htmlFor="guia-elegida" className="mb-1 block text-sm font-medium text-slate-700">¿Qué necesita el cliente?</label>
          <select id="guia-elegida" value={tipo} onChange={e => setTipo(e.target.value)} className="min-h-[44px] w-full rounded-lg border border-ui-border bg-ui-surface px-3 text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-primary md:text-sm">
            <optgroup label="Cómo se hace">{comoHacer.map(t => <option key={t} value={t}>{t}</option>)}</optgroup>
            {datos.gruposTipos.filter(g => g.grupo !== 'Otra').map(g => <optgroup key={g.grupo} label={`Falla · ${g.grupo}`}>{g.tipos.map(t => <option key={t} value={t}>{t}</option>)}</optgroup>)}
          </select>
          {tipo === INICIAL && (
            <div className="mt-4 space-y-1.5 text-sm leading-relaxed text-slate-700">
              <p><strong>Antes de empezar, pregunta el modelo.</strong> Estos no aceptan Downloader ni aplicaciones de fuera de la tienda: Fire TV Stick 4K Select, Fire TV Stick HD de 2026 y Fire TV Stick 4K de 2026.</p>
              <p>El código no va en la guía: envíaselo tú y pruébalo antes.</p>
              <p>Si Amazon bloqueó la aplicación, instalarla otra vez no lo arregla.</p>
            </div>
          )}
        </Panel>
        {fallas.length > 0 && (
          <Panel className="order-3" titulo="Qué puede fallar" detalle="Toca una para ver sus causas y qué hacer">
            <ul className="divide-y divide-ui-border">
              {fallas.map(t => (
                <li key={t}>
                  <button type="button" onClick={() => abrir(t)} className="flex min-h-[48px] w-full items-center gap-3 py-2.5 text-left hover:bg-ui-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary">
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-800 first-letter:uppercase">{t.replace(DE_INSTALAR, '').trim()}</span><span className="block text-[13px] text-slate-600">{(datos.causasProbables[t] || []).slice(0, 2).join(' · ')}</span></span>
                    <ChevronRight size={16} aria-hidden className="shrink-0 text-slate-400" />
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        {causas.length > 0 && <Panel className="order-3" titulo="Causas más comunes" detalle="Las que se ofrecen primero al registrar la falla"><Lista>{causas.map(c => <li key={c}>{c}</li>)}</Lista></Panel>}
        {notas.length > 0 && <Panel className="order-3" titulo="Para quien atiende" detalle="No se le envía al cliente"><Lista>{notas.map(n => <li key={n}>{n}</li>)}</Lista></Panel>}
      </div>
      <div className="order-2 min-w-0"><SoporteNivel1 key={tipo} s={{ tipo, como, equipo: 'fire', deCuenta: false, cliente: null }} /></div>
    </div>
  )
}
