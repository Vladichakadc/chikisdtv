// "¿Cómo se vería el ingreso mes a mes?": cada pago de licencia repartido en los
// meses de servicio que cubre, con los de regalo. No cambia el ingreso del
// negocio, que se sigue contando completo en el mes en que se cobra.
import { Valor } from '../../../components/ui/Valor'
import { useState } from 'react'
import { Panel, SelectorMedida } from '../../../components/ui/Panel'
import { DataTable } from '../../../components/ui/DataTable'
import { fmtPesos, nombreMes } from '../pagos/lecturas'
import { IngresoRepartido } from './GraficasFinanciero'
import { sumaDe, total } from '../../../utils/totales'
import { PLANES_REPARTO, mesesDelReparto } from './lecturas'

const COLUMNAS = [
  { key: 'mes', label: 'Mes', render: (r) => <span className="font-medium text-slate-800 whitespace-nowrap capitalize">{nombreMes(r.mes)}{r.parcial ? ' *' : r.futuro ? ' **' : ''}</span> },
  ...[['cobrado', 'Cobrado'], ['repartido', 'Repartido'], ...PLANES_REPARTO].map(([key, label]) => ({
    key, label, suma: true, barra: key === 'repartido', className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap',
    render: (r) => (key === 'cobrado' && r.futuro && !r.cobrado ? '—' : key === 'repartido' ? <strong>{fmtPesos(r[key])}</strong> : fmtPesos(r[key])),
  })),
]

export function RepartoMensual({ datos, filtros, movil }) {
  const [vista, setVista] = useState('planes')
  const [tabla, setTabla] = useState(false)
  const { actual: a } = datos
  const meses = mesesDelReparto(datos.serie, filtros, movil)
  const cifras = [
    ['Cobrado este mes', fmtPesos(a?.cobrado || 0), 'lo que entró a caja, completo'],
    ['Le corresponde a este mes', fmtPesos(a?.repartido || 0), 'si cada pago se reparte en sus meses'],
    ['Ya cobrado de meses que vienen', fmtPesos(datos.porServir), datos.hasta ? `servicio por prestar hasta ${nombreMes(datos.hasta)}` : 'sin servicio pendiente'],
  ]
  return (
    <Panel titulo="¿Cómo se vería el ingreso mes a mes?" className="lg:col-span-2"
      detalle="Licencias: cada pago repartido en los meses que cubre, con los de regalo. El semestral en 7 (6 + 1), el anual en 14 (12 + 2) y las promociones igual. Es solo una vista: los ingresos de arriba no cambian."
      totales={[...total(sumaDe(meses, 'repartido'), fmtPesos, 'Repartido en estos meses'), ...(vista === 'cobrado' ? total(sumaDe(meses, 'cobrado'), fmtPesos, 'Cobrado en estos meses') : [])]}
      accion={<SelectorMedida opciones={[['planes', 'Por plan'], ['cobrado', 'Contra lo cobrado']]} valor={vista} onChange={setVista} />}>
      <dl className="grid gap-3 sm:grid-cols-3 mb-4">
        {cifras.map(([titulo, valor, nota]) => (
          <div key={titulo} className="rounded-xl bg-slate-50 px-4 py-3">
            <dt className="text-xs font-semibold text-slate-600">{titulo}</dt>
            <dd><Valor className="dash-num text-2xl font-bold text-slate-900 tabular-nums">{valor}</Valor></dd>
            <dd className="text-xs text-slate-500">{nota}</dd>
          </div>
        ))}
      </dl>
      <IngresoRepartido filas={meses} vista={vista} movil={movil} />
      <p className="text-[11px] text-slate-500 mt-1">Las tres cifras son de hoy y no cambian con el año ni el mes elegidos.</p>
      <button type="button" onClick={() => setTabla(t => !t)} aria-expanded={tabla} className="mt-3 text-sm font-semibold text-emerald-700 hover:underline">{tabla ? 'Ocultar detalle' : 'Ver detalle por mes'}</button>
      {tabla && (
        <div className="mt-3">
          <DataTable columns={COLUMNAS} data={datos.serie.map(m => ({ ...m, id: m.mes }))} defaultSortKey="mes" defaultSortDir="desc" />
          <p className="text-[11px] text-slate-500 mt-1">* Mes en curso. ** Mes por venir: solo lo ya cobrado.</p>
        </div>
      )}
    </Panel>
  )
}
