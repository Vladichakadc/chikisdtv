// Gráficas del Análisis de Inventario: barras desde cero, un solo eje de valores
// y rótulos en cada dato con halo blanco para que se lean sobre la cuadrícula.
import {
  BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, LabelList,
} from 'recharts'
import { useContext } from 'react'
import { AltoGrafica, ResponsiveContainer } from '../../../components/ui/Lienzo'
import { LeyendaPromedio, RESULTADO, lineaPromedio } from '../../../components/ui/Referencia'
import { enCurso, esMalo, promedioDe } from '../../../utils/referencias'
import { alTocar } from '../../../utils/toque'
import { HALO } from '../retencion/etiquetas'
import { fmtPesos, fmtPesosCorto, fmtPct, nombreMes } from '../pagos/lecturas'
import { ESTADOS } from './analisisInventario'

export const EJE = { fontSize: 11, fill: '#64748b' }
const EJE_NOMBRE = { fontSize: 11, fill: '#334155' }
const TEXTO = '#334155'
export const COSTO = '#475569'
export const GANANCIA = '#16a34a'
const COMPRA = '#c2500a'
const VENTA = '#2a6fd6'

const entero = (v) => Number(v).toLocaleString('es-CO')
const unidades = (n) => `${entero(n)} ${n === 1 ? 'unidad' : 'unidades'}`
const corto = (t, max) => (t.length > max ? `${t.slice(0, max - 1)}…` : t)

export function Vacio({ children }) {
  return <div className="h-44 flex items-center justify-center text-sm text-slate-500 text-center px-6">{children}</div>
}

export function Caja({ active, payload, render }) {
  if (!active || !payload?.length) return null
  return <div className="rounded-lg bg-white shadow-lg ring-1 ring-slate-200 px-3 py-2 text-xs text-slate-700 space-y-0.5">{render(payload[0].payload)}</div>
}

export function Leyenda({ items }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-slate-600" aria-label="Leyenda">
      {items.map(i => <li key={i.nombre} className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: i.color }} />{i.nombre}</li>)}
    </ul>
  )
}

export const rotuloDerecha = (formato) => function RotuloDerecha({ x, y, width, height, value }) {
  if (value == null || x == null) return null
  return <text x={Math.max(x, x + width) + 6} y={y + height / 2 + 4} fontSize={11} fontWeight={700} fill={TEXTO} {...HALO}>{formato(value)}</text>
}
export const rotuloArriba = (formato) => function RotuloArriba({ x, y, width, value }) {
  if (!value || x == null) return null
  return <text x={x + width / 2} y={y - 6} textAnchor="middle" fontSize={11} fontWeight={700} fill={TEXTO} {...HALO}>{formato(value)}</text>
}
// Dentro del segmento, solo si cabe; el valor completo sigue en el detalle y la tabla
const rotuloDentro = (color = '#fff') => function RotuloDentro({ x, y, width, height, value }) {
  if (!value || width < String(value).length * 7 + 3) return null
  return <text x={x + width / 2} y={y + height / 2 + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill={color}>{value}</text>
}

const Renglon = ({ onElegir, nombre, children }) => (onElegir
  ? <button type="button" title={`Filtrar por ${nombre}`} onClick={() => onElegir(nombre)} className="flex min-h-[36px] w-full items-center gap-2 text-left hover:bg-slate-50">{children}</button>
  : <div className="flex items-center gap-2 py-1.5">{children}</div>)

// Torta con rótulos: nombre y porcentaje junto a cada porción (solo el porcentaje
// en el celular o si es pequeña) y lista debajo con los valores completos
// `onElegir(nombre)`: tocar una porción o su renglón de la lista filtra la página
export function Torta({ datos, formato, centro, movil, onElegir }) {
  const ampliada = useContext(AltoGrafica)
  const k = ampliada > 240 ? Math.min(movil ? 1.15 : 1.9, ampliada / 240) : 1
  const total = datos.reduce((s, d) => s + d.valor, 0)
  if (!total) return <Vacio>Sin datos para esta gráfica con los filtros actuales.</Vacio>
  const rotulo = ({ cx, cy, midAngle, outerRadius, percent, name }) => {
    if (percent < 0.03) return null
    const a = (-midAngle * Math.PI) / 180
    const x = cx + (outerRadius + 12) * Math.cos(a)
    const y = cy + (outerRadius + 12) * Math.sin(a)
    const lado = Math.abs(Math.cos(a)) < 0.2 ? 'middle' : Math.cos(a) > 0 ? 'start' : 'end'
    return (
      <text x={x} y={y} textAnchor={lado} dominantBaseline="central" fontSize={11} fontWeight={700} fill={TEXTO} {...HALO}>
        {movil || percent < 0.08 ? fmtPct(percent * 100) : `${name} ${fmtPct(percent * 100)}`}
      </text>
    )
  }
  return (
    <div>
      <div className="relative">
        <ResponsiveContainer width="100%" height={240}>
          <PieChart>
            <Pie data={datos} dataKey="valor" nameKey="nombre" innerRadius={58 * k} outerRadius={88 * k} {...alTocar(onElegir)} startAngle={90} endAngle={-270}
              stroke="#fff" strokeWidth={2} label={rotulo} labelLine={false} isAnimationActive={false}>
              {datos.map(d => <Cell key={d.nombre} fill={d.color} />)}
            </Pie>
            <Tooltip content={<Caja render={(d) => <><p className="font-bold text-slate-900">{d.nombre}</p><p>{formato(d.valor)} · {fmtPct((d.valor / total) * 100, 1)}</p></>} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
          <span className="text-lg font-bold text-slate-900">{centro.valor}</span>
          <span className="text-[11px] text-slate-500">{centro.texto}</span>
        </div>
      </div>
      <ul className="mt-2 divide-y divide-slate-100 text-xs text-slate-700">
        {datos.map(d => (
          <li key={d.nombre}>
            <Renglon onElegir={onElegir} nombre={d.nombre}>
              <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: d.color }} />
              <span className="flex-1">{d.nombre}</span>
              <strong className="tabular-nums">{formato(d.valor)}</strong>
              <span className="w-12 text-right tabular-nums text-slate-500">{fmtPct((d.valor / total) * 100, 1)}</span>
            </Renglon>
          </li>
        ))}
      </ul>
    </div>
  )
}

const ejeNombre = (campo, movil, extra, ancho = movil ? 112 : 160) => (
  <YAxis type="category" dataKey={campo} width={ancho} tick={EJE_NOMBRE} axisLine={false} tickLine={false} interval={0}
    tickFormatter={(v, i) => (extra ? extra(v, i) : corto(v, movil ? 17 : 25))} />
)
export const cuadricula = (props) => <CartesianGrid stroke="#eef2f7" {...props} />

// Barras apiladas por serie ({ nombre, color, texto? }), con el total junto al nombre
export function Apiladas({ datos, campo, total, series, unidad, movil, onElegir }) {
  const presentes = series.filter(e => datos.some(d => d[e.nombre] > 0))
  const filas = [...datos].sort((a, b) => b[total] - a[total])
  return (
    <>
      <ResponsiveContainer width="100%" height={datos.length * 34 + 34}>
        {/* key: Recharts apila en orden de montaje; sin ella el orden de las series cambia al filtrar */}
        <BarChart key={presentes.map(e => e.nombre).join()} data={filas} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
          {cuadricula({ horizontal: false })}
          <XAxis type="number" allowDecimals={false} tick={EJE} axisLine={false} tickLine={false} />
          {ejeNombre(campo, movil, (v) => `${corto(v, movil ? 12 : 20)} (${entero(datos.find(x => x[campo] === v)?.[total] || 0)})`)}
          <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => (<>
            <p className="font-bold text-slate-900">{d[campo]}</p>
            {presentes.filter(e => d[e.nombre] > 0).map(e => <p key={e.nombre}>{e.nombre}: {unidad(d[e.nombre])}</p>)}
          </>)} />} />
          {presentes.map(e => (
            <Bar key={e.nombre} dataKey={e.nombre} stackId="serie" fill={e.color} stroke="#fff" strokeWidth={1} maxBarSize={22} isAnimationActive={false} {...alTocar(onElegir, campo)}>
              <LabelList dataKey={e.nombre} content={rotuloDentro(e.texto)} />
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
      <Leyenda items={presentes} />
    </>
  )
}

export const ExistenciasPorReferencia = ({ datos, movil, onElegir }) =>
  <Apiladas datos={datos} campo="referencia" total="unidades" series={ESTADOS} unidad={unidades} movil={movil} onElegir={onElegir} />

export function CapitalYGanancia({ datos, movil, onElegir }) {
  const filas = datos.filter(d => d.capital > 0).sort((a, b) => b.capital - a.capital)
  if (!filas.length) return <Vacio>No hay equipos en bodega con los filtros actuales.</Vacio>
  return (
    <>
      <ResponsiveContainer width="100%" height={filas.length * 52 + 34}>
        <BarChart data={filas} layout="vertical" margin={{ top: 4, right: 64, left: 0, bottom: 0 }} barCategoryGap="22%" barGap={2}>
          {cuadricula({ horizontal: false })}
          <XAxis type="number" tick={EJE} tickFormatter={fmtPesosCorto} axisLine={false} tickLine={false} tickCount={movil ? 3 : 5} />
          {ejeNombre('referencia', movil)}
          <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => (<>
            <p className="font-bold text-slate-900">{d.referencia}</p>
            <p>En bodega: {unidades(d['En Bodega'])}</p>
            <p>Capital: {fmtPesos(d.capital)}</p>
            <p>Ganancia esperada: {fmtPesos(d.ganancia)}</p>
          </>)} />} />
          <Bar dataKey="capital" {...alTocar(onElegir, 'referencia')} fill={COSTO} radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false}><LabelList dataKey="capital" content={rotuloDerecha(fmtPesosCorto)} /></Bar>
          <Bar dataKey="ganancia" {...alTocar(onElegir, 'referencia')} fill={GANANCIA} radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false}><LabelList dataKey="ganancia" content={rotuloDerecha(fmtPesosCorto)} /></Bar>
        </BarChart>
      </ResponsiveContainer>
      <Leyenda items={[{ nombre: 'Capital en bodega', color: COSTO }, { nombre: 'Ganancia esperada a precio sugerido', color: GANANCIA }]} />
    </>
  )
}

// Barras horizontales de una sola medida, ordenadas de mayor a menor
// `nombresLargos`: el nombre va completo en varias líneas, sin recortar
export function Ranking({ datos, campo, valor, formato, eje = formato, color, detalle, movil, vacio, nombresLargos, onElegir }) {
  if (!datos.length) return <Vacio>{vacio}</Vacio>
  return (
    <ResponsiveContainer width="100%" height={datos.length * (nombresLargos && movil ? 44 : 34) + 34}>
      <BarChart data={datos} layout="vertical" margin={{ top: 4, right: 64, left: 0, bottom: 0 }}>
        {cuadricula({ horizontal: false })}
        <XAxis type="number" allowDecimals={false} tick={EJE} tickFormatter={eje} axisLine={false} tickLine={false} tickCount={movil ? 3 : 5} />
        {nombresLargos ? ejeNombre(campo, movil, (v) => v, movil ? 160 : 200) : ejeNombre(campo, movil)}
        <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => <><p className="font-bold text-slate-900">{d[campo]}</p>{detalle(d).map(t => <p key={t}>{t}</p>)}</>} />} />
        <Bar dataKey={valor} {...alTocar(onElegir, campo)} fill={color} radius={[0, 4, 4, 0]} maxBarSize={20} minPointSize={1} isAnimationActive={false}><LabelList dataKey={valor} content={rotuloDerecha(formato)} /></Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export function ComprasYVentas({ datos, onElegir }) {
  if (!datos.length) return <Vacio>Ningún equipo filtrado tiene fecha de compra o de venta.</Vacio>
  return (
    <>
      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={datos} margin={{ top: 22, right: 8, left: -18, bottom: 0 }} barGap={2} barCategoryGap="24%">
          {cuadricula({ vertical: false })}
          <XAxis dataKey="mes" tick={EJE} axisLine={{ stroke: '#cbd5e1' }} tickLine={false}
            tickFormatter={(m, i) => (i === 0 || m.endsWith('-01') ? `${nombreMes(m, { corto: true, conAnio: false })} ${m.slice(2, 4)}` : nombreMes(m, { corto: true, conAnio: false }))} />
          <YAxis allowDecimals={false} tick={EJE} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => <><p className="font-bold text-slate-900">{nombreMes(d.mes)}</p><p>Compradas: {unidades(d.compradas)}</p><p>Vendidas: {unidades(d.vendidas)}</p></>} />} />
          <Bar dataKey="compradas" {...alTocar(onElegir, 'mes')} fill={COMPRA} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}><LabelList dataKey="compradas" content={rotuloArriba(entero)} /></Bar>
          <Bar dataKey="vendidas" fill={VENTA} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}><LabelList dataKey="vendidas" content={rotuloArriba(entero)} /></Bar>
        </BarChart>
      </ResponsiveContainer>
      <Leyenda items={[{ nombre: 'Compradas', color: COMPRA }, { nombre: 'Vendidas', color: VENTA }]} />
    </>
  )
}

export function Antiguedad({ tramos }) {
  return (
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={tramos} margin={{ top: 22, right: 8, left: 4, bottom: 0 }}>
        {cuadricula({ vertical: false })}
        <XAxis dataKey="tramo" tick={EJE} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} interval={0} tickFormatter={(t) => t.replace(' días', ' d').replace('Más de', '+').replace(' a ', '–')} />
        <YAxis tick={EJE} tickFormatter={fmtPesosCorto} axisLine={false} tickLine={false} width={58} />
        <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => <><p className="font-bold text-slate-900">{d.tramo}</p><p>{fmtPesos(d.capital)}</p><p>{unidades(d.unidades)}</p></>} />} />
        <Bar dataKey="capital" fill={COSTO} radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}><LabelList dataKey="capital" content={rotuloArriba(fmtPesosCorto)} /></Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

// Columnas de una sola medida en el orden recibido (meses, años, tramos).
// `promedio` ('abajo' o 'arriba': el lado malo) traza el promedio de los meses completos y
// pinta cada mes según el lado en que quedó; el mes en curso va en gris, sin juzgar.
export function Columnas({ datos, campo, valor, formato, eje = formato, color, detalle, etiqueta = (v) => v, anchoEje = 40, vacio, onElegir, promedio }) {
  if (!datos.some(d => d[valor] > 0)) return <Vacio>{vacio}</Vacio>
  const p = promedio ? promedioDe(datos, valor) : null
  const pinta = (d) => (p == null ? color : enCurso(d) ? RESULTADO.curso : esMalo(d[valor], p, promedio) ? RESULTADO.mal : RESULTADO.bien)
  return (
    <>
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={datos} margin={{ top: 22, right: 8, left: 0, bottom: 0 }}>
        {cuadricula({ vertical: false })}
        <XAxis dataKey={campo} tick={EJE} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} tickFormatter={etiqueta} />
        <YAxis allowDecimals={false} tick={EJE} tickFormatter={eje} axisLine={false} tickLine={false} width={anchoEje} />
        <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => detalle(d).map((t, i) => <p key={t} className={i === 0 ? 'font-bold text-slate-900' : undefined}>{t}</p>)} />} />
        {lineaPromedio(p)}
        <Bar dataKey={valor} {...alTocar(onElegir, campo)} fill={color} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false}>
          {promedio && datos.map(d => <Cell key={d[campo]} fill={pinta(d)} fillOpacity={p == null && enCurso(d) ? 0.45 : 1} />)}
          <LabelList dataKey={valor} content={rotuloArriba(formato)} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
    <LeyendaPromedio valor={p} formato={formato} colores enCurso={datos.some(d => enCurso(d))} />
    </>
  )
}

// Columnas apiladas por serie ({ nombre, color }), en el orden recibido. El total va
// arriba y el reparto, en el detalle; `campo` es el rótulo del eje.
export function ColumnasApiladas({ datos, campo, total, series, unidad, etiqueta = (v) => v, vacio }) {
  if (!datos.some(d => d[total] > 0)) return <Vacio>{vacio}</Vacio>
  const presentes = series.filter(e => datos.some(d => d[e.nombre] > 0))
  return (
    <>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart key={presentes.map(e => e.nombre).join()} data={datos} margin={{ top: 22, right: 8, left: 0, bottom: 0 }}>
          {cuadricula({ vertical: false })}
          <XAxis dataKey={campo} tick={EJE} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} tickFormatter={etiqueta} />
          <YAxis allowDecimals={false} tick={EJE} axisLine={false} tickLine={false} width={34} />
          <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => (<>
            <p className="font-bold text-slate-900 first-letter:uppercase">{etiqueta(d[campo])}</p>
            {presentes.map(e => <p key={e.nombre}>{e.nombre}: {unidad(d[e.nombre])}</p>)}
          </>)} />} />
          {presentes.map((e, i) => (
            <Bar key={e.nombre} dataKey={e.nombre} stackId="serie" fill={e.color} stroke="#fff" strokeWidth={1} maxBarSize={40} isAnimationActive={false}>
              {/* El total va sobre la última serie que tenga algo en esa columna */}
              <LabelList dataKey={(d) => (d[e.nombre] > 0 && !presentes.slice(i + 1).some(o => d[o.nombre] > 0) ? d[total] : null)} content={rotuloArriba(entero)} />
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
      <Leyenda items={presentes} />
    </>
  )
}
