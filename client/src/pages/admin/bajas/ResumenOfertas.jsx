// ¿Funcionan las ofertas de regreso? Cuenta clientes, no mensajes enviados.
import { fmtPesosCorto } from './lecturas'

const pct = (v) => (v == null ? '—' : `${String(v).replace('.', ',')} %`)
const nombre = (d) => (d == null ? 'Sin dato del descuento' : d === 0 ? 'Sin descuento' : `${d} % de descuento`)

export function ResumenOfertas({ r }) {
  if (!r?.clientes) {
    return <p className="mb-3 rounded-xl bg-white ring-1 ring-slate-200 px-3.5 py-2.5 text-sm text-slate-600">Cada oferta que envíes queda guardada aquí, y verás cuántos clientes volvieron.</p>
  }
  return (
    <div className="mb-3 rounded-xl bg-white ring-1 ring-slate-200 p-3.5 grid gap-3 md:grid-cols-[auto_minmax(0,1fr)] md:gap-6">
      <div>
        <p className="text-sm font-semibold text-slate-800">Resultado de las ofertas</p>
        <p className="dash-num text-2xl font-bold text-emerald-700 leading-tight">{r.volvieron} de {r.clientes} {r.clientes === 1 ? 'cliente volvió' : 'clientes volvieron'}</p>
        <p className="text-xs text-slate-600">{pct(r.pct)} · {fmtPesosCorto(r.valor)} en su primer pago · {r.esperando} por responder</p>
      </div>
      <ul className="space-y-1.5 self-center">
        {r.porDescuento.map(d => (
          <li key={d.descuento ?? 'x'} className="text-xs text-slate-700">
            <div className="flex justify-between gap-2"><span>{nombre(d.descuento)}</span><span className="tabular-nums font-semibold">{d.volvieron} de {d.clientes} · {pct(d.pct)}</span></div>
            <div aria-hidden="true" className="h-1.5 mt-0.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${d.pct}%` }} /></div>
          </li>
        ))}
      </ul>
    </div>
  )
}
