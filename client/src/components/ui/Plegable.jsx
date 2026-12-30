import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '../../utils/cn'

// Bloque secundario que se abre al tocarlo (metodología, tablas largas)
export function Plegable({ titulo, icon: Icon, className, children }) {
  const [abierto, setAbierto] = useState(false)
  // Se monta la primera vez que se abre y luego solo se pliega
  const [montado, setMontado] = useState(false)
  return (
    <section className={cn('rounded-xl border border-ui-border bg-ui-surface shadow-card', className)}>
      <button type="button" onClick={() => { setMontado(true); setAbierto(a => !a) }} aria-expanded={abierto}
        className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 text-left text-sm font-semibold text-brand-accent sm:px-5">
        <span className="inline-flex items-center gap-2">{Icon && <Icon size={15} aria-hidden />}{titulo}</span>
        <ChevronDown size={16} className={cn('shrink-0 text-slate-500 transition-transform duration-[250ms]', abierto && 'rotate-180')} />
      </button>
      <div className="t-plegable" data-abierto={abierto || undefined}><div>{montado && <div className="px-4 pb-5 text-sm text-slate-600 sm:px-5">{children}</div>}</div></div>
    </section>
  )
}
