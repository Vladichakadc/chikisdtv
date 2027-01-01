// ¿Qué equipo falla más? La barra es el porcentaje de sus clientes que reportó algo:
// contar reportes solo diría cuál es el equipo que más se usa.
import { POCOS, SIN_EQUIPO } from './resumen'

const plural = (n, uno, varios) => `${n.toLocaleString('es-CO')} ${n === 1 ? uno : varios}`
const pct = (v) => `${String(v).replace('.', ',')} %`

export function PorEquipo({ filas }) {
  if (!filas.some(f => f.nombre !== SIN_EQUIPO)) return <p className="py-10 text-center text-sm text-slate-600">{filas.length ? 'Quienes reportaron fallas no tienen el equipo anotado en sus pagos.' : 'Ningún cliente reportó fallas con estos filtros.'}</p>
  return (
    <>
      <ul className="space-y-3">
        {filas.map(f => {
          const comparable = f.nombre !== SIN_EQUIPO && f.clientes >= POCOS
          return (
            <li key={f.nombre}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 text-[14px] font-medium text-slate-800">{f.nombre}</span>
                <span className="shrink-0 text-[13px] text-slate-600 tabular-nums">{f.pct != null && <><strong className="text-[15px] text-brand-accent">{pct(f.pct)}</strong> · {f.conFalla} de {plural(f.clientes, 'cliente', 'clientes')}</>}</span>
              </div>
              <div className="mt-1 h-2.5 rounded-full bg-slate-100"><div className={`h-full rounded-full ${comparable ? 'bg-red-600' : 'bg-slate-400'}`} style={{ width: `${f.pct || 0}%` }} /></div>
              <p className="mt-0.5 text-[12px] text-slate-500">{plural(f.reportes, 'reporte', 'reportes')} · lo más común: {f.tipoFrecuente.charAt(0).toLowerCase() + f.tipoFrecuente.slice(1)}{f.nombre !== SIN_EQUIPO && f.clientes < POCOS && ' · muy pocos clientes para comparar'}</p>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-[12px] text-slate-500">Solo lo que reportó un cliente, no las caídas de toda la cuenta. El equipo es el de su último pago o, si no lo dice, el que te compró.</p>
    </>
  )
}
