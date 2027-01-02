// Gráficas para inversionistas y directivos: las usan el Resumen del Dashboard y
// la pestaña Inversionistas de Análisis Financiero. Un solo eje y barras desde cero.
import { Bar, BarChart, Cell, LabelList, Line, LineChart, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts'
import { ResponsiveContainer } from '../../../components/ui/Lienzo'
import { cn } from '../../../utils/cn'
import { HALO } from '../retencion/etiquetas'
import { Caja, EJE, Leyenda, Vacio, cuadricula } from '../inventario/GraficasInventario'
import { fmtCompacto, fmtPesos, fmtPesosCorto, fmtPct, nombreMes } from '../pagos/lecturas'
import { COLOR } from './lecturas'
import { RotuloBarra, tickMes } from './GraficasFinanciero'
import { FILAS_RESULTADOS } from './ejecutivo'

const TEXTO = '#334155'

// Suma de 12 meses en cada punto: ingresos y ganancia
export function DoceMesesMovil({ datos, movil }) {
  if (datos.length < 2) return <Vacio>Se necesitan al menos 13 meses.</Vacio>
  const filas = movil ? datos.slice(-13) : datos.slice(-25)
  const series = [['ingresos', 'Ingresos de 12 meses', COLOR.licencias], ['ganancia', 'Ganancia de 12 meses', COLOR.ganancia]]
  // Ingresos rotula arriba y ganancia abajo: nunca se montan
  const rotulo = (abajo) => ({ x, y, index, value }) => (x != null && (index === 0 || index === filas.length - 1)
    ? <text x={x} y={abajo ? y + 18 : y - 10} textAnchor={index ? 'end' : 'start'} fontSize={11} fontWeight={700} fill={TEXTO} {...HALO}>{fmtPesosCorto(value)}</text> : null)
  return (
    <>
      <ResponsiveContainer width="100%" height={270}>
        <LineChart data={filas} margin={{ top: 24, right: 14, left: 0, bottom: 0 }}>
          {cuadricula({ vertical: false })}
          <XAxis dataKey="mes" tick={EJE} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} tickFormatter={tickMes} minTickGap={14} />
          <YAxis tick={EJE} tickFormatter={fmtPesosCorto} axisLine={false} tickLine={false} width={76} />
          <Tooltip content={<Caja render={(d) => <><p className="font-bold text-slate-900">12 meses hasta {nombreMes(d.mes)}</p><p>Ingresos: {fmtPesos(d.ingresos)}</p><p>Ganancia: {fmtPesos(d.ganancia)} ({fmtPct(d.margen, 1)})</p></>} />} />
          <ReferenceLine y={0} stroke="#94a3b8" />
          {series.map(([k, , color]) => <Line key={k} dataKey={k} stroke={color} strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} isAnimationActive={false}><LabelList dataKey={k} content={rotulo(k === 'ganancia')} /></Line>)}
        </LineChart>
      </ResponsiveContainer>
      <Leyenda items={series.map(([, nombre, color]) => ({ nombre, color }))} />
    </>
  )
}

// De la ganancia anterior a la actual: qué sumó y qué restó
export function Puente({ pasos, movil }) {
  if (!pasos.length) return <Vacio>Se necesitan 24 meses para comparar un año con el anterior.</Vacio>
  const color = (p) => (p.total ? '#1e293b' : p.efecto >= 0 ? COLOR.ganancia : COLOR.perdida)
  // El texto viaja con cada barra: por posición se corría cuando una vale cero
  const texto = (p) => `${!p.total && p.efecto > 0 ? '+' : ''}${fmtCompacto(p.efecto)}`
  const rotulo = ({ x, y, width, height, value }) => {
    if (x == null || value == null) return null
    return <text x={x + width / 2} y={Math.min(y, y + height) - 6} textAnchor="middle" fontSize={movil ? 10 : 11} fontWeight={700} fill={TEXTO} {...HALO}>{value}</text>
  }
  return (
    <>
      <ResponsiveContainer width="100%" height={270}>
        <BarChart data={pasos} margin={{ top: 24, right: 6, left: 0, bottom: 0 }}>
          {cuadricula({ vertical: false })}
          <XAxis dataKey="nombre" tick={{ ...EJE, fontSize: movil ? 9.5 : 11 }} axisLine={false} tickLine={false} interval={0} tickFormatter={(n) => (movil ? n.replace('Costo equipos', 'C. equip.') : n)} />
          <YAxis tick={EJE} tickFormatter={movil ? fmtCompacto : fmtPesosCorto} axisLine={false} tickLine={false} width={movil ? 44 : 76} />
          <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => (d.total
            ? <><p className="font-bold text-slate-900">{d.nombre === 'Antes' ? 'Ganancia de los 12 meses anteriores' : 'Ganancia de los últimos 12 meses'}</p><p>{fmtPesos(d.efecto)}</p></>
            : <><p className="font-bold text-slate-900">{d.nombre}</p><p>Antes: {fmtPesos(d.antes)}</p><p>Ahora: {fmtPesos(d.ahora)}</p><p>{d.efecto >= 0 ? 'Suma' : 'Resta'} {fmtPesos(Math.abs(d.efecto))} de ganancia</p></>)} />} />
          <ReferenceLine y={0} stroke="#94a3b8" />
          <Bar dataKey="tramo" maxBarSize={52} radius={2} isAnimationActive={false}>
            {pasos.map(p => <Cell key={p.nombre} fill={color(p)} />)}
            <LabelList dataKey={texto} content={rotulo} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <Leyenda items={[{ nombre: 'Ganancia', color: '#1e293b' }, { nombre: 'Suma', color: COLOR.ganancia }, { nombre: 'Resta', color: COLOR.perdida }]} />
    </>
  )
}

export function LleganYSeVan({ c, movil }) {
  if (!c || c.ultimos.length < 2) return <Vacio>Se necesitan al menos dos meses.</Vacio>
  const filas = c.ultimos.map(m => ({ ...m, salen: -m.seVan }))
  const cifra = (p) => <RotuloBarra {...p} formato={(v) => Math.abs(v)} />
  return (
    <>
      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={filas} stackOffset="sign" margin={{ top: 22, right: 8, left: 0, bottom: 8 }}>
          {cuadricula({ vertical: false })}
          <XAxis dataKey="mes" tick={EJE} axisLine={false} tickLine={false} tickFormatter={tickMes} minTickGap={movil ? 10 : 6} />
          <YAxis tick={EJE} axisLine={false} tickLine={false} width={34} allowDecimals={false} tickFormatter={(v) => Math.abs(v)} />
          <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => <><p className="font-bold text-slate-900">{nombreMes(d.mes)}{d.parcial ? ' · en curso' : ''}</p><p>Llegaron: {d.llegan}</p><p>{d.parcial ? 'Sin renovar' : 'Se fueron'}: {d.seVan}</p>{d.porRenovar > 0 && <p>Aún por renovar: {d.porRenovar}</p>}<p>Con servicio {d.parcial ? 'hoy' : 'al cierre'}: {d.conServicio}</p></>} />} />
          <ReferenceLine y={0} stroke="#94a3b8" />
          <Bar dataKey="llegan" stackId="m" fill={COLOR.ganancia} maxBarSize={30} isAnimationActive={false}>{filas.map(f => <Cell key={f.mes} fillOpacity={f.parcial ? 0.5 : 1} />)}<LabelList dataKey="llegan" content={cifra} /></Bar>
          <Bar dataKey="salen" stackId="m" fill={COLOR.perdida} maxBarSize={30} isAnimationActive={false}>{filas.map(f => <Cell key={f.mes} fillOpacity={f.parcial ? 0.5 : 1} />)}<LabelList dataKey="salen" content={cifra} /></Bar>
        </BarChart>
      </ResponsiveContainer>
      <Leyenda items={[{ nombre: 'Llegan', color: COLOR.ganancia }, { nombre: 'Se van', color: COLOR.perdida }]} />
      {filas.at(-1).parcial && <p className="mt-1 text-[12px] text-slate-500">El mes en curso va en tono claro: cuenta a quienes ya se les pasó el día de renovar{filas.at(-1).porRenovar ? ` y deja aparte ${filas.at(-1).porRenovar} que aún no vencen` : ''}.</p>}
    </>
  )
}

// Economía de una pantalla ocupada, por mes
export function PorPantalla({ economia: e }) {
  if (!e?.ingreso) return <Vacio>Se necesitan ventas y pantallas ocupadas.</Vacio>
  const filas = [['Ingreso', e.ingreso, COLOR.licencias], ['Costo', e.costo, COLOR.recargas], ['Ganancia', e.contribucion, e.contribucion >= 0 ? COLOR.ganancia : COLOR.perdida]]
  const max = Math.max(...filas.map(f => Math.abs(f[1])))
  return (
    <dl className="space-y-4 py-2">
      {filas.map(([nombre, valor, color]) => (
        <div key={nombre}>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-sm text-slate-600">{nombre}</dt>
            <dd className="text-right"><span className="dash-num text-xl font-bold text-brand-accent">{fmtPesos(valor)}</span>
              {nombre !== 'Ingreso' && <span className="ml-2 text-[13px] text-slate-500">{fmtPct((valor / e.ingreso) * 100)} del ingreso</span>}</dd>
          </div>
          <div aria-hidden className="mt-1.5 h-3 rounded bg-slate-100"><div className="h-full rounded" style={{ width: `${(Math.abs(valor) / max) * 100}%`, background: color }} /></div>
        </div>
      ))}
      <p className="text-[13px] text-slate-600">{e.ocupadas} pantallas ocupadas{e.libres ? `. El costo de ${e.libres === 1 ? 'la pantalla libre' : `las ${e.libres} libres`} ya está incluido: venderlas mejora esta ganancia.` : '.'}</p>
    </dl>
  )
}

export function EstadoResultados({ columnas }) {
  return (
    <div className="overflow-x-auto">
      <table className="tabla w-full min-w-[560px] text-sm">
        <thead>
          <tr className="border-b border-slate-300 text-right text-[13px] text-slate-600">
            <th scope="col" className="py-2 px-3 text-left font-semibold">Concepto</th>
            {columnas.map(c => <th key={c.clave} scope="col" data-marca={c.clave === '12m' || undefined} className="px-3 py-2 font-semibold whitespace-nowrap">{c.titulo}</th>)}
          </tr>
        </thead>
        <tbody>
          {FILAS_RESULTADOS.map(([k, nombre, total]) => (
            <tr key={k} className={cn('border-b border-slate-100', total && 'border-slate-300 font-semibold text-brand-accent')}>
              <th scope="row" className={cn('py-2 px-3 text-left', total ? 'font-semibold' : 'pl-5 font-normal text-slate-600')}>{nombre}</th>
              {columnas.map(c => <td key={c.clave} data-marca={c.clave === '12m' || undefined} className={cn('px-3 py-2 text-right tabular-nums whitespace-nowrap', k === 'ganancia' && c[k] < 0 && 'text-red-700')}>{k === 'margen' ? fmtPct(c[k], 1) : fmtPesos(c[k])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
