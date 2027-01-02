// Gráficas de Gastos y Metas: un solo eje en pesos y barras desde cero.
import { ComposedChart, BarChart, Bar, Line, Cell, XAxis, YAxis, Tooltip, LabelList, ReferenceLine } from 'recharts'
import { ResponsiveContainer } from '../../../components/ui/Lienzo'
import { Caja, EJE, Leyenda, cuadricula } from '../inventario/GraficasInventario'
import { HALO } from '../retencion/etiquetas'
import { fmtCompacto, fmtPesos, fmtPesosCorto, nombreMes } from '../pagos/lecturas'
import { COLOR, fechaCorta } from './lecturas'

const rotulo = (cada = 1, total = 0) => function Rotulo({ x, y, width, height, value, index }) {
  if (!value || x == null || index % cada !== (total - 1) % cada) return null
  const abajo = value < 0
  return <text x={x + (width || 0) / 2} y={abajo ? Math.max(y, y + (height || 0)) + 13 : Math.min(y, y + (height || 0)) - 7} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#334155" {...HALO}>{fmtCompacto(value)}</text>
}

export function CajaSemanal({ semanas, vista, conSaldo, movil }) {
  const cada = movil ? 4 : 1
  const hayNegativos = vista === 'saldo' && semanas.some(x => x.saldo < 0)
  return (
    <>
      <ResponsiveContainer width="100%" height={movil ? 250 : 290}>
        <ComposedChart key={vista} data={semanas} margin={{ top: 22, right: 14, left: 0, bottom: 4 }} barGap={2} barCategoryGap="16%">
          {cuadricula({ vertical: false })}
          <XAxis dataKey="desde" tick={EJE} axisLine={false} tickLine={false} tickFormatter={fechaCorta} minTickGap={8} padding={vista === 'saldo' ? { left: 18, right: 10 } : undefined} />
          <YAxis tick={EJE} tickFormatter={fmtPesosCorto} axisLine={false} tickLine={false} width={76} padding={{ bottom: hayNegativos ? 18 : 0 }} />
          <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(s) => (<>
            <p className="font-bold text-slate-900">Del {fechaCorta(s.desde)} al {fechaCorta(s.hasta)}</p>
            <p>Entra: {fmtPesos(s.entra)}</p>
            <p>Gastos: {fmtPesos(s.gastos)}</p>
            <p>Recargas: {fmtPesos(s.recargas)}</p>
            <p>{conSaldo ? 'Quedaría' : 'Acumulado'}: {fmtPesos(s.saldo)}</p>
          </>)} />} />
          <ReferenceLine y={0} stroke="#94a3b8" />
          {vista === 'saldo' ? (
            <Line dataKey="saldo" stroke={COLOR.entra} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false}><LabelList dataKey="saldo" content={rotulo(movil ? 4 : 2, semanas.length)} /></Line>
          ) : [
            <Bar key="entra" dataKey="entra" stackId="entra" fill={COLOR.entra} maxBarSize={26} isAnimationActive={false}><LabelList dataKey="entra" content={rotulo(cada, semanas.length)} /></Bar>,
            <Bar key="gastos" dataKey="gastos" stackId="sale" fill={COLOR.gastos} stroke="#fff" strokeWidth={1} maxBarSize={26} isAnimationActive={false} />,
            <Bar key="recargas" dataKey="recargas" stackId="sale" fill={COLOR.recargas} stroke="#fff" strokeWidth={1} maxBarSize={26} isAnimationActive={false} />,
          ]}
        </ComposedChart>
      </ResponsiveContainer>
      <Leyenda items={vista === 'saldo' ? [{ nombre: conSaldo ? 'Dinero disponible al final de cada semana' : 'Acumulado desde hoy, sin contar lo que ya tienes', color: COLOR.entra }]
        : [{ nombre: 'Entra (renovaciones)', color: COLOR.entra }, { nombre: 'Sale: gastos', color: COLOR.gastos }, { nombre: 'Sale: recargas', color: COLOR.recargas }]} />
      <p className="text-[11px] text-slate-500 mt-1">Cada fecha es el inicio de la semana. M = millones y k = miles.</p>
    </>
  )
}

export function RealPorMes({ meses, movil }) {
  const hayNegativos = meses.some(m => m.real < 0)
  return (
    <ResponsiveContainer width="100%" height={230}>
      <BarChart data={meses} margin={{ top: 22, right: 8, left: 0, bottom: 14 }}>
        {cuadricula({ vertical: false })}
        <XAxis dataKey="mes" tick={EJE} axisLine={false} tickLine={false} tickFormatter={(m) => nombreMes(m, { corto: true, conAnio: false })} />
        <YAxis tick={EJE} tickFormatter={fmtPesosCorto} axisLine={false} tickLine={false} width={76} padding={{ bottom: hayNegativos ? 18 : 0 }} />
        <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(m) => (<>
          <p className="font-bold text-slate-900">{nombreMes(m.mes)}{m.parcial ? ' · en curso' : ''}</p>
          <p>Ganancia: {fmtPesos(m.ganancia)}</p><p>Gastos: {fmtPesos(m.gastos)}</p><p>Queda: {fmtPesos(m.real)}</p>
        </>)} />} />
        <ReferenceLine y={0} stroke="#94a3b8" />
        <Bar dataKey="real" maxBarSize={34} isAnimationActive={false}>
          {meses.map(m => <Cell key={m.mes} fill={m.real < 0 ? COLOR.perdida : COLOR.entra} fillOpacity={m.parcial ? 0.45 : 1} />)}
          <LabelList dataKey="real" content={rotulo(movil && meses.length > 6 ? 2 : 1, meses.length)} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
