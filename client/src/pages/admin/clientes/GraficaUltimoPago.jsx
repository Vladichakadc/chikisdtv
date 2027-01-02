import { BarChart, Bar, XAxis, YAxis, Tooltip, LabelList } from 'recharts'
import { ResponsiveContainer } from '../../../components/ui/Lienzo'
import { Caja, rotuloArriba, cuadricula, EJE } from '../inventario/GraficasInventario'

const entero = (v) => Number(v).toLocaleString('es-CO')
const corto = (t) => t.replace(' días', ' d').replace('Más de ', '+').replace(' a ', '–')

export function GraficaUltimoPago({ datos }) {
  return (
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={datos} margin={{ top: 22, right: 8, left: -18, bottom: 0 }}>
        {cuadricula({ vertical: false })}
        <XAxis dataKey="tramo" tick={EJE} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} interval={0} tickFormatter={corto} />
        <YAxis allowDecimals={false} tick={EJE} axisLine={false} tickLine={false} />
        <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => <><p className="font-bold text-slate-900">{d.tramo}</p><p>{entero(d.clientes)} clientes</p></>} />} />
        <Bar dataKey="clientes" fill="#2a6fd6" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}><LabelList dataKey="clientes" content={rotuloArriba(entero)} /></Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
