import { BarChart, Bar, Cell, XAxis, YAxis, Tooltip, LabelList } from 'recharts'
import { ResponsiveContainer } from '../../../components/ui/Lienzo'
import { LeyendaPromedio, RESULTADO, lineaPromedio } from '../../../components/ui/Referencia'
import { enCurso, esMalo, promedioDe } from '../../../utils/referencias'
import { alTocar } from '../../../utils/toque'
import { fmtPesos, fmtPesosCorto, fmtCompacto, nombreMes } from '../pagos/lecturas'
import { Caja, Leyenda, Vacio, rotuloArriba, rotuloDerecha, cuadricula, EJE, COSTO, GANANCIA } from '../inventario/GraficasInventario'

const VENTA = '#2a6fd6'
const entero = (v) => Number(v).toLocaleString('es-CO')
const tickMes = (m, i) => `${nombreMes(m, { corto: true, conAnio: false })}${i === 0 || m.endsWith('-01') ? ` ${m.slice(2, 4)}` : ''}`
const EJE_X = { tick: EJE, axisLine: { stroke: '#cbd5e1' }, tickLine: false }
const EJE_PESOS = { tick: EJE, tickFormatter: fmtCompacto, axisLine: false, tickLine: false, width: 44 }

export function UnidadesPorMes({ datos, onElegir }) {
  if (!datos.length) return <Vacio>Ninguna venta filtrada tiene fecha.</Vacio>
  const p = promedioDe(datos, 'unidades')
  return (
    <>
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={datos} margin={{ top: 22, right: 8, left: -18, bottom: 0 }}>
        {cuadricula({ vertical: false })}
        <XAxis dataKey="mes" {...EJE_X} tickFormatter={tickMes} />
        <YAxis allowDecimals={false} tick={EJE} axisLine={false} tickLine={false} />
        <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => <><p className="font-bold text-slate-900">{nombreMes(d.mes)}</p><p>{entero(d.unidades)} equipos vendidos</p></>} />} />
        {lineaPromedio(p)}
        <Bar dataKey="unidades" {...alTocar(onElegir, 'mes')} fill={VENTA} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
          {datos.map(d => <Cell key={d.mes} fill={p == null ? VENTA : enCurso(d) ? RESULTADO.curso : esMalo(d.unidades, p, 'abajo') ? RESULTADO.mal : RESULTADO.bien} fillOpacity={p == null && enCurso(d) ? 0.45 : 1} />)}
          <LabelList dataKey="unidades" content={rotuloArriba(entero)} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
    <LeyendaPromedio valor={p} formato={(v) => v.toLocaleString('es-CO', { maximumFractionDigits: 1 })} colores enCurso={datos.some(d => enCurso(d))} />
    </>
  )
}

// En el celular las barras van horizontales para que los rótulos no se monten
export function IngresosYCosto({ datos, movil, onElegir }) {
  if (!datos.length) return <Vacio>Ninguna venta filtrada tiene fecha.</Vacio>
  const rotulo = movil ? rotuloDerecha : rotuloArriba
  return (
    <>
      <ResponsiveContainer width="100%" height={movil ? datos.length * 50 + 34 : 280}>
        <BarChart key={movil ? 'h' : 'v'} data={datos} layout={movil ? 'vertical' : 'horizontal'} barGap={2} barCategoryGap="16%"
          margin={movil ? { top: 4, right: 48, left: 0, bottom: 0 } : { top: 22, right: 8, left: 0, bottom: 0 }}>
          {cuadricula(movil ? { horizontal: false } : { vertical: false })}
          {movil
            ? <XAxis type="number" tick={EJE} tickFormatter={fmtCompacto} axisLine={false} tickLine={false} tickCount={4} />
            : <XAxis dataKey="mes" {...EJE_X} tickFormatter={tickMes} />}
          {movil
            ? <YAxis type="category" dataKey="mes" width={52} tick={EJE} tickFormatter={tickMes} axisLine={false} tickLine={false} interval={0} />
            : <YAxis {...EJE_PESOS} />}
          <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => (<>
            <p className="font-bold text-slate-900">{nombreMes(d.mes)}</p>
            <p>Ingresos: {fmtPesos(d.ingresos)}</p>
            <p>Costo: {fmtPesos(d.costo)}</p>
            <p>Diferencia: {fmtPesos(d.ingresos - d.costo)}</p>
          </>)} />} />
          <Bar dataKey="ingresos" {...alTocar(onElegir, 'mes')} fill={GANANCIA} radius={movil ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={movil ? 18 : 32} isAnimationActive={false}><LabelList dataKey="ingresos" content={rotulo(fmtCompacto)} /></Bar>
          <Bar dataKey="costo" {...alTocar(onElegir, 'mes')} fill={COSTO} radius={movil ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={movil ? 18 : 32} isAnimationActive={false}><LabelList dataKey="costo" content={rotulo(fmtCompacto)} /></Bar>
        </BarChart>
      </ResponsiveContainer>
      <Leyenda items={[{ nombre: 'Ingresos', color: GANANCIA }, { nombre: 'Costo de los equipos', color: COSTO }]} />
    </>
  )
}

export function IngresosPorAnio({ datos, onElegir }) {
  if (!datos.length) return <Vacio>Ninguna venta filtrada tiene fecha.</Vacio>
  return (
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={datos} margin={{ top: 22, right: 8, left: 0, bottom: 0 }}>
        {cuadricula({ vertical: false })}
        <XAxis dataKey="nombre" {...EJE_X} />
        <YAxis {...EJE_PESOS} />
        <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => <><p className="font-bold text-slate-900">{d.nombre}</p><p>{fmtPesos(d.ingresos)}</p><p>{entero(d.unidades)} equipos</p></>} />} />
        <Bar dataKey="ingresos" {...alTocar(onElegir)} fill={GANANCIA} radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}><LabelList dataKey="ingresos" content={rotuloArriba(fmtPesosCorto)} /></Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
