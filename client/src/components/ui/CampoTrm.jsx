import { Loader2 } from 'lucide-react'
import { cn } from '../../utils/cn'
import { todayStr } from '../../utils/dateUtils'
import { textoTrm } from '../../utils/trm'
import { CurrencyInput } from './CurrencyInput'

const BOTON = 'inline-flex min-h-[32px] items-center font-semibold text-sky-700 underline underline-offset-2'

// Campo de la TRM: viene con la del día (hooks/useTrm.js), se puede cambiar y dice de dónde salió
export function CampoTrm({ trm, etiqueta = 'TRM (pesos por dólar)', className }) {
  const nota = textoTrm(trm.info, todayStr())
  return (
    <div className={cn('flex flex-wrap items-end gap-x-3 gap-y-1', className)}>
      <label className="block w-36">
        <span className="mb-1 block text-xs font-semibold text-slate-700">{etiqueta}</span>
        <CurrencyInput decimals={2} value={trm.valor} placeholder={trm.estado === 'cargando' ? 'Consultando…' : ''} onChange={e => trm.escribir(e.target.value)} />
      </label>
      <p role="status" className={cn('min-w-[150px] flex-1 pb-2 text-xs', !trm.aMano && trm.estado !== 'cargando' && nota.tono === 'ojo' ? 'text-amber-800' : 'text-slate-600')}>
        {trm.aMano ? <>Escrita a mano.{trm.delDia && <> <button type="button" onClick={trm.usarDelDia} className={BOTON}>Usar la del día: ${trm.delDia.toLocaleString('es-CO')}</button></>}</>
          : trm.estado === 'cargando' ? <span className="inline-flex items-center gap-1.5"><Loader2 size={13} className="animate-spin" aria-hidden="true" /> Consultando la TRM del día…</span>
            : <>{nota.texto}{nota.tono === 'ojo' && <> <button type="button" onClick={trm.consultar} className={BOTON}>Consultar de nuevo</button></>}</>}
      </p>
    </div>
  )
}
