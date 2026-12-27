import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { cn } from '../../utils/cn'
import { Valor } from './Valor'

const TONO = {
  bueno: ['bg-emerald-500', 'text-emerald-700', 'Bien'],
  atencion: ['bg-amber-500', 'text-amber-700', 'Atención'],
  alerta: ['bg-red-500', 'text-red-700', 'Alerta'],
}

// Línea de tendencia sin ejes: solo dice hacia dónde va la cifra
function Tendencia({ valores }) {
  const min = Math.min(...valores), rango = Math.max(...valores) - min || 1
  const puntos = valores.map((v, i) => `${(i / (valores.length - 1)) * 100},${26 - ((v - min) / rango) * 24}`).join(' ')
  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true" className="mt-auto pt-2 h-9 w-full text-slate-400">
      <polyline points={puntos} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function Cambio({ valor, puntos, invertido, texto }) {
  const Icon = valor === 0 ? Minus : valor > 0 ? ArrowUpRight : ArrowDownRight
  const color = valor === 0 ? 'text-slate-600' : (invertido ? valor < 0 : valor > 0) ? 'text-emerald-700' : 'text-red-700'
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 text-[12.5px] leading-snug">
      <span className={cn('inline-flex items-center font-semibold tabular-nums', color)}><Icon size={14} aria-hidden />{valor > 0 ? '+' : ''}{Number(valor).toLocaleString('es-CO', { maximumFractionDigits: 1 })}{puntos ? ' pts' : '%'}</span>
      {texto && <span className="text-slate-500">{texto}</span>}
    </span>
  )
}

// La tarjeta de cifra del Dashboard y de Análisis Financiero: cifra, cambio,
// contexto y tendencia. `cambio`: { valor, puntos, invertido, texto }.
export function TarjetaIndicador({ titulo, valor, cambio, detalle, tono, serie, onClick, className, children }) {
  const [punto, texto, etiqueta] = TONO[tono] || []
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag {...(onClick ? { type: 'button', onClick, title: 'Ver cómo se calcula' } : {})}
      className={cn('flex min-w-0 flex-col rounded-xl border border-ui-border bg-ui-surface p-4 text-left shadow-card',
        onClick && 'transition-colors hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary', className)}>
      <span className="flex items-start justify-between gap-2">
        <span className="text-[13px] font-medium leading-snug text-slate-600">{titulo}</span>
        {etiqueta && <span className={cn('inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold', texto)}><span className={cn('h-2 w-2 rounded-full', punto)} />{etiqueta}</span>}
      </span>
      <Valor condensada className="dash-num mt-1 text-[30px] font-bold leading-tight text-brand-accent">{valor}</Valor>
      {cambio?.valor != null && <Cambio {...cambio} />}
      {detalle && <span className="mt-0.5 text-[12.5px] leading-snug text-slate-500">{detalle}</span>}
      {children}
      {serie?.length > 2 && <Tendencia valores={serie} />}
    </Tag>
  )
}
