import { useMemo, useState } from 'react'
import { Bar, Cell, ComposedChart, LabelList, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { cn } from '../../../utils/cn'
import { Panel, SelectorMedida } from '../../../components/ui/Panel'
import { ChartInsight } from '../dashboard/biShared'
import { Caja, EJE, Leyenda, Vacio, cuadricula } from '../inventario/GraficasInventario'
import { fmtPct, fmtPesos, fmtPesosCorto, nombreMes } from '../pagos/lecturas'
import { RotuloBarra, espaciados, tickMes } from './GraficasFinanciero'
import { COLOR } from './lecturas'
import { leerRitmo, nombreTramo, ritmoVentas } from './ritmoVentas'

const signo = (v, d = 1) => (v == null ? '—' : `${v > 0 ? '+' : ''}${fmtPct(v, d)}`)
const tono = (v) => (v == null || v === 0 ? 'text-slate-900' : v > 0 ? 'text-emerald-700' : 'text-red-700')

function Dato({ titulo, valor, nota, className }) {
  return (
    <div className="rounded-lg border border-ui-border bg-slate-50/60 p-3 min-w-0">
      <p className="text-xs font-semibold text-slate-600">{titulo}</p>
      <p className={cn('dash-num text-xl font-bold mt-0.5', className)}>{valor}</p>
      <p className="text-xs text-slate-600 mt-0.5">{nota}</p>
    </div>
  )
}

export function RitmoVentas({ porMes, movil, className }) {
  const [medida, setMedida] = useState('variacion')
  const [meses, setMeses] = useState('12')
  const r = useMemo(() => ritmoVentas(porMes, Number(meses)), [porMes, meses])
  const esPct = medida === 'variacion'
  const rotular = espaciados(r.serie.length, movil ? 6 : 14)
  const { reciente, anual, ultimoMes: u } = r
  return (
    <Panel titulo="¿Las ventas aceleran o frenan?" detalle="Ingresos de licencias por mes cerrado; el mes en curso no cuenta" className={className}
      accion={<div className="flex flex-wrap gap-2">
        <SelectorMedida opciones={[['variacion', 'Variación %'], ['ingresos', 'Ingresos']]} valor={medida} onChange={setMedida} />
        <SelectorMedida opciones={[['6', '6 meses'], ['12', '12 meses'], ['0', 'Todo']]} valor={meses} onChange={setMeses} />
      </div>}>
      {r.serie.length < 2 ? <Vacio>Se necesitan al menos dos meses cerrados con ventas.</Vacio> : (<>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          <Dato titulo="Últimos 3 meses" valor={signo(reciente?.pct)} className={tono(reciente?.pct)} nota={reciente ? `frente a ${nombreTramo(reciente)}` : 'faltan meses para comparar'} />
          <Dato titulo="Contra el año pasado" valor={signo(anual?.pct)} className={tono(anual?.pct)} nota={anual ? `frente a ${nombreTramo(anual)}` : 'faltan meses para comparar'} />
          <Dato titulo={`Último mes: ${nombreMes(u.mes, { corto: true })}`} valor={signo(u.variacion)} className={tono(u.variacion)} nota={`${fmtPesos(u.ingresos)}, contra el mes anterior`} />
          <Dato titulo="Vaivén de un mes" valor={r.vaiven == null ? '—' : `± ${r.vaiven}%`} className="text-slate-900" nota={`del promedio de ${fmtPesosCorto(r.promedio)} al mes`} />
        </div>
        <ResponsiveContainer width="100%" height={movil ? 250 : 290}>
          <ComposedChart key={medida} data={r.serie} margin={{ top: 22, right: 8, left: 0, bottom: 16 }}>
            {cuadricula({ vertical: false })}
            <XAxis dataKey="mes" tick={EJE} axisLine={false} tickLine={false} tickFormatter={tickMes} minTickGap={8} />
            <YAxis tick={EJE} tickFormatter={esPct ? (v) => signo(v, 0) : fmtPesosCorto} axisLine={false} tickLine={false} width={esPct ? 56 : 76} />
            <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => (<>
              <p className="font-bold text-slate-900">{nombreMes(d.mes)}</p>
              <p>Ingresos: {fmtPesos(d.ingresos)}</p>
              <p>Contra el mes anterior: {signo(d.variacion)}</p>
              {d.media != null && <p>Promedio de 3 meses: {fmtPesos(d.media)}</p>}
            </>)} />} />
            <ReferenceLine y={0} stroke="#94a3b8" />
            <Bar dataKey={medida} maxBarSize={34} isAnimationActive={false}>
              {r.serie.map(m => <Cell key={m.mes} fill={!esPct ? COLOR.licencias : m.variacion < 0 ? COLOR.perdida : COLOR.ganancia} />)}
              <LabelList dataKey={medida} content={(p) => (rotular(p.index) ? <RotuloBarra {...p} formato={esPct ? (v) => signo(v, 0) : undefined} /> : null)} />
            </Bar>
            {!esPct && <Line dataKey="media" stroke="#334155" strokeWidth={2} dot={false} isAnimationActive={false} />}
          </ComposedChart>
        </ResponsiveContainer>
        <Leyenda items={esPct ? [{ nombre: 'Subió contra el mes anterior', color: COLOR.ganancia }, { nombre: 'Bajó', color: COLOR.perdida }]
          : [{ nombre: 'Ingresos del mes', color: COLOR.licencias }, { nombre: 'Promedio de 3 meses', color: '#334155' }]} />
        <ChartInsight text={leerRitmo(r)} />
      </>)}
    </Panel>
  )
}
