import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { fmtPesos, nombreMes } from '../pagos/lecturas'
import { avance, lecturaMeta } from '../gastos/lecturas'

// Una franja con la meta del mes y lo que queda después de gastos. Solo sale
// cuando ya hay una meta de ventas o gastos registrados.
export function ResumenMeta({ plan }) {
  if (!plan || (!plan.meta?.ingresos && !plan.gastos.length)) return null
  const a = avance(plan.actual.ingresos, plan.meta?.ingresos, plan.actual.diasRestantes)
  const mes = nombreMes(plan.mes, { conAnio: false })
  const { real } = plan.actual
  return (
    <section aria-label="Meta del mes" className="dash-txt mb-8 rounded-[24px] bg-white ring-1 ring-slate-200/80 px-4 sm:px-6 py-4 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-center">
      <div className="min-w-0">
        {a && (<>
          <div className="flex items-baseline justify-between gap-3"><span className="text-[15px] font-semibold text-slate-800">Meta de {mes}: {fmtPesos(plan.meta.ingresos)}</span><span className="dash-num text-2xl font-bold text-slate-900">{a.pct}%</span></div>
          <div role="progressbar" aria-label={`Meta de ${mes}`} aria-valuenow={Math.min(100, a.pct)} aria-valuemin={0} aria-valuemax={100} className="h-2.5 rounded-full bg-slate-100 overflow-hidden mt-1.5">
            <div className={`h-full rounded-full ${a.cumplida ? 'bg-emerald-600' : 'bg-brand-primary'}`} style={{ width: `${Math.min(100, a.pct)}%` }} />
          </div>
          <p className="text-[13px] text-slate-600 mt-1.5">{lecturaMeta(plan)}</p>
        </>)}
        {plan.gastos.length > 0 && <p className="text-[13px] text-slate-600 mt-1.5">{real >= 0 ? <>Después de recargas, equipos y gastos van quedando <strong className="text-slate-900">{fmtPesos(real)}</strong>.</> : <>Faltan <strong className="text-red-700">{fmtPesos(-real)}</strong> para cubrir recargas, equipos y gastos de {mes}.</>}</p>}
      </div>
      <Link to="/admin/gastos-y-metas" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-dark hover:underline">Ver gastos y metas <ArrowRight size={15} /></Link>
    </section>
  )
}
