import { ChevronRight } from 'lucide-react'
import { formatCurrency } from '../../../utils/excelUtils'
import { cn } from '../../../utils/cn'

// Lo que hay que atender hoy, en orden de urgencia, con su acceso directo.

export const DASH_TIPOS = `
  .dash-num { font-family: 'Barlow Condensed', 'Barlow', system-ui, sans-serif; font-variant-numeric: tabular-nums; letter-spacing: -0.01em }
  .dash-txt { font-family: 'Barlow', system-ui, sans-serif }
`

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

// Una línea de la pauta: cifra grande, qué es y a dónde lleva
function Segmento({ valor, titulo, detalle, tono, onClick, accion }) {
  const color = {
    rojo: 'text-red-600', ambar: 'text-amber-600', naranja: 'text-brand-dark', verde: 'text-emerald-700', neutro: 'text-brand-accent',
  }[tono]
  return (
    <button type="button" onClick={onClick}
      className="group text-left flex sm:flex-col items-center sm:items-start gap-4 sm:gap-1 px-5 py-4 sm:py-5 hover:bg-slate-50 focus-visible:bg-slate-100 focus-visible:outline-none transition-colors min-w-0">
      <span className={cn('dash-num text-[2.4rem] sm:text-5xl font-bold leading-none w-[4.6rem] sm:w-auto flex-shrink-0', color)}>{valor}</span>
      <span className="min-w-0 flex-1">
        <span className="dash-txt block text-[15px] font-semibold text-brand-accent leading-snug">{titulo}</span>
        <span className="dash-txt block text-[13px] text-slate-500 leading-snug mt-0.5">{detalle}</span>
        <span className="dash-txt hidden sm:inline-flex items-center gap-0.5 text-[13px] font-semibold text-brand-dark mt-2 group-hover:gap-1.5 transition-[gap]">
          {accion} <ChevronRight size={14} />
        </span>
      </span>
      <ChevronRight size={18} className="sm:hidden text-slate-500 flex-shrink-0" />
    </button>
  )
}

export function AlAire({ operacion, stats, valorEnRiesgo, onAbrir }) {
  const v = operacion?.vencidas ?? { pantallas: 0, clientes: 0, venceHoy: 0 }
  const p = operacion?.porVencer ?? { pantallas: 0, clientes: 0 }
  const cap = operacion?.capacidad ?? { libres: 0, pctOcupacion: 0 }
  const deudaCOP = stats?.montoDeudaTotal ?? 0
  const deudaUSD = stats?.montoDeudaUSD ?? 0
  const clientesDeuda = stats?.clientesConDeuda ?? 0

  return (
    <section aria-label="Lo que hay que atender hoy" className="rounded-xl border border-ui-border bg-ui-surface shadow-card overflow-hidden">
      {/* Pauta del día */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 divide-slate-100 lg:divide-x [&>*]:border-slate-100 sm:[&>*:nth-child(n+3)]:border-t lg:[&>*:nth-child(n+3)]:border-t-0">
        <Segmento
          valor={v.venceHoy} tono={v.venceHoy ? 'rojo' : 'neutro'}
          titulo={v.venceHoy === 1 ? 'Pantalla vence hoy' : 'Pantallas vencen hoy'}
          detalle={v.venceHoy ? 'Escríbeles antes del corte de la señal' : 'Nadie vence hoy'}
          accion="Ver y renovar" onClick={() => onAbrir('vencido')}
        />
        <Segmento
          valor={v.clientes} tono={v.clientes ? 'rojo' : 'verde'}
          titulo="Clientes vencidos sin renovar"
          detalle={v.clientes ? `${plural(v.pantallas, 'pantalla', 'pantallas')} esperando renovación` : 'Cartera al día'}
          accion="Enviar recordatorios" onClick={() => onAbrir('vencido')}
        />
        <Segmento
          valor={p.clientes} tono={p.clientes ? 'ambar' : 'neutro'}
          titulo={`Vencen en ${operacion?.diasAlerta ?? 8} días`}
          detalle={p.clientes ? `${plural(p.pantallas, 'pantalla', 'pantallas')} para renovar a tiempo` : 'Sin vencimientos cercanos'}
          accion="Anticipar renovación" onClick={() => onAbrir('alerta')}
        />
        <Segmento
          valor={clientesDeuda} tono={clientesDeuda ? 'naranja' : 'neutro'}
          titulo="Por cobrar"
          detalle={clientesDeuda
            ? [deudaCOP > 0 || !deudaUSD ? formatCurrency(deudaCOP) : null, deudaUSD > 0 ? `US$${Number(deudaUSD).toLocaleString('en-US')}` : null].filter(Boolean).join(' + ')
            : 'Nadie tiene saldo pendiente'}
          accion="Ver deudores" onClick={() => onAbrir('deuda')}
        />
        <Segmento
          valor={cap.libres} tono={cap.libres <= 3 ? 'naranja' : 'verde'}
          titulo={cap.libres === 1 ? 'Cupo libre para vender' : 'Cupos libres para vender'}
          detalle={`Ocupación al ${cap.pctOcupacion}%${cap.libres <= 3 ? ' · compra otra cuenta padre' : ''}`}
          accion="Ver capacidad" onClick={() => onAbrir('libres')}
        />
      </div>

      {valorEnRiesgo > 0 && (
        <p className="dash-txt px-5 sm:px-6 py-3 text-[13px] text-slate-600 border-t border-slate-100 bg-slate-50">
          Lo que han pagado históricamente los clientes vencidos o por vencer: <span className="dash-num text-base font-semibold text-brand-accent">{formatCurrency(valorEnRiesgo)}</span>. Es lo que está en juego si no renuevan.
        </p>
      )}
    </section>
  )
}
