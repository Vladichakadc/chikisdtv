// «¿A qué plan se pasan al renovar?»: reemplaza al diagrama de flujo (Sankey), que en
// el celular no se lee. Cálculo: cambiosDePlan en server/services/indicadoresSuscripcion.js
import { Panel } from '../../../components/ui/Panel'
import { total } from '../../../utils/totales'

const TIPOS = [['sube', 'A uno más largo', '#0b7a55'], ['igual', 'El mismo', '#94a3b8'], ['baja', 'A uno más corto', '#c98a04'], ['perdido', 'No renovaron', '#c2410c']]
const planes = (n) => `${n.toLocaleString('es-CO')} ${n === 1 ? 'plan' : 'planes'}`

export function CambiosPlan({ c }) {
  return (
    <Panel titulo="¿A qué plan se pasan al renovar?" totales={total(c.total, planes, 'Vencieron')} detalle="Lo que hicieron con cada plan que venció en los últimos 12 meses. Quien renovó varias veces cuenta cada vez.">
      {!c.total ? <p className="py-10 text-center text-sm text-slate-600">Aún no hay planes vencidos para comparar.</p> : (<>
        <ul className="space-y-4">
          {c.planes.map(p => (
            <li key={p.nombre}>
              <p className="flex items-baseline justify-between gap-3 text-[14px]"><span className="font-medium text-slate-800">{p.nombre}</span><span className="text-[13px] text-slate-600 tabular-nums">{planes(p.total)}</span></p>
              <div aria-hidden className="mt-1 flex h-5 gap-0.5 overflow-hidden rounded">
                {TIPOS.filter(([k]) => p[k]).map(([k, , color]) => <span key={k} style={{ width: `${(p[k] / p.total) * 100}%`, background: color }} />)}
              </div>
              <p className="mt-1 text-[13px] text-slate-600">{TIPOS.filter(([k]) => p[k]).map(([k, n]) => `${n}: ${p[k]} (${Math.round((p[k] / p.total) * 100)}%)`).join(' · ')}</p>
            </li>
          ))}
        </ul>
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-slate-600">
          {TIPOS.map(([k, n, color]) => <li key={k} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />{n}</li>)}
        </ul>
        <div className="mt-4 border-t border-ui-border pt-3 text-[14px] text-slate-700">
          {c.pasos.length ? (<>
            <h3 className="font-semibold text-brand-accent">Los cambios</h3>
            <ul className="mt-1 space-y-1">
              {c.pasos.slice(0, 8).map(p => <li key={`${p.de}-${p.a}`}>De {p.de} a {p.a}: <strong>{p.clientes} {p.clientes === 1 ? 'cliente' : 'clientes'}</strong></li>)}
            </ul>
          </>) : 'Nadie cambió de plan: quienes renovaron siguieron con el mismo.'}
        </div>
      </>)}
    </Panel>
  )
}
