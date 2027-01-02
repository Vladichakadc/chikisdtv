// Gráficas del Análisis Financiero: un solo eje de valores (nunca dos escalas),
// barras desde cero y rótulos espaciados para que no se monten.
import {
  BarChart, ComposedChart, AreaChart, LineChart, Bar, Line, Area, Cell, XAxis, YAxis, Tooltip, LabelList, ReferenceLine,
} from 'recharts'
import { ResponsiveContainer } from '../../../components/ui/Lienzo'
import { LeyendaMeta, LeyendaPromedio, RESULTADO, lineaPromedio, marcaMeta } from '../../../components/ui/Referencia'
import { esMalo, promedioDe } from '../../../utils/referencias'
import { alTocar } from '../../../utils/toque'
import { HALO } from '../retencion/etiquetas'
import { Caja, EJE, Leyenda, Vacio, cuadricula } from '../inventario/GraficasInventario'
import { fmtCompacto, fmtPesos, fmtPesosCorto, fmtPct, nombreMes } from '../pagos/lecturas'
import { COLOR, PLANES_REPARTO } from './lecturas'

const TEXTO = '#334155'
const SERIES = {
  ingresos: [['ingLicencias', 'Licencias TV', COLOR.licencias], ['ingEquipos', 'Equipos', COLOR.equipos]],
  costos: [['recargas', 'Recargas', COLOR.recargas], ['costoEquipos', 'Equipos vendidos', COLOR.equipos], ['impuesto', 'Impuesto 4x1000', COLOR.otros]],
}
// El año aparece en el primer mes visible y en cada enero
export const tickMes = (m, i) => `${nombreMes(m, { corto: true, conAnio: false })}${i === 0 || m.endsWith('-01') ? ` ${m.slice(2, 4)}` : ''}`
export const espaciados = (n, max) => { const paso = Math.max(1, Math.ceil(n / max)); return (i) => i % paso === (n - 1) % paso }

// Rótulo de una barra vertical: arriba si es positiva, debajo si es negativa
export function RotuloBarra({ x, y, width, height, value, formato = fmtCompacto }) {
  if (!value || x == null) return null
  const yTexto = value < 0 ? Math.max(y, y + height) + 13 : Math.min(y, y + height) - 6
  return <text x={x + width / 2} y={yTexto} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={TEXTO} {...HALO}>{formato(value)}</text>
}

function DetalleMes({ d }) {
  return (<>
    <p className="font-bold text-slate-900">{nombreMes(d.mes)}{d.parcial ? ' · en curso' : ''}</p>
    <p>Ingresos: {fmtPesos(d.ingresos)}</p>
    <p>Costos: {fmtPesos(d.costos)}</p>
    {d.meta > 0 && <p>Meta de ingresos: {fmtPesos(d.meta)}</p>}
    <p>Ganancia: {fmtPesos(d.ganancia)}{d.margen != null && ` (${fmtPct(d.margen, 1)})`}</p>
  </>)
}

// `metas`: { '2026-07': ingreso esperado }, solo con las dos líneas de negocio juntas
export function MesAMes({ serie, medida, movil, onElegir, metas }) {
  const conMetas = medida === 'ingresos' && metas
  const filas = (movil ? serie.slice(-12) : serie).map(f => (conMetas ? { ...f, meta: metas[f.mes] || null } : f))
  const promedio = promedioDe(filas, medida)
  // Con series apiladas el color dice de qué es la plata: ahí el resultado lo da solo la línea
  const pinta = (f) => (promedio == null ? (f[medida] < 0 ? COLOR.perdida : COLOR.ganancia) : f.parcial ? RESULTADO.curso : esMalo(f[medida], promedio, 'abajo') ? RESULTADO.mal : RESULTADO.bien)
  if (!filas.some(f => f[medida])) return <Vacio>Sin movimientos con estos filtros.</Vacio>
  const rotular = espaciados(filas.length, movil ? 6 : 24)
  const rotulo = (p) => (rotular(p.index) ? <RotuloBarra {...p} /> : null)
  const apiladas = (SERIES[medida] || []).filter(([k]) => filas.some(f => f[k] > 0))
  return (
    <>
      <ResponsiveContainer width="100%" height={movil ? 260 : 310}>
        <ComposedChart key={medida + apiladas.map(s => s[0]).join()} data={filas} margin={{ top: 22, right: 8, left: 0, bottom: 4 }}>
          {cuadricula({ vertical: false })}
          <XAxis dataKey="mes" tick={EJE} axisLine={false} tickLine={false} tickFormatter={tickMes} minTickGap={movil ? 10 : 8} />
          <YAxis tick={EJE} tickFormatter={fmtPesosCorto} axisLine={false} tickLine={false} width={76} />
          <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => <DetalleMes d={d} />} />} />
          <ReferenceLine y={0} stroke="#94a3b8" />
          {lineaPromedio(promedio)}
          {apiladas.length ? apiladas.map(([k, , color], i) => (
            <Bar key={k} dataKey={k} stackId="m" {...alTocar(onElegir, 'mes')} fill={color} stroke="#fff" strokeWidth={1} maxBarSize={34} isAnimationActive={false}>
              {filas.map(f => <Cell key={f.mes} fillOpacity={f.parcial ? 0.45 : 1} />)}
              {/* El total va sobre la última serie apilada */}
              {i === apiladas.length - 1 && <LabelList dataKey={medida} content={rotulo} />}
            </Bar>
          )) : (
            <Bar dataKey={medida} {...alTocar(onElegir, 'mes')} maxBarSize={34} isAnimationActive={false}>
              {filas.map(f => <Cell key={f.mes} fill={pinta(f)} fillOpacity={promedio == null && f.parcial ? 0.45 : 1} />)}
              <LabelList dataKey={medida} content={rotulo} />
            </Bar>
          )}
          {conMetas && <Line dataKey="meta" stroke="none" dot={marcaMeta('ingresos')} activeDot={false} isAnimationActive={false} legendType="none" />}
        </ComposedChart>
      </ResponsiveContainer>
      {(apiladas.length > 0 || promedio == null) && <Leyenda items={apiladas.length ? apiladas.map(([, nombre, color]) => ({ nombre, color })) : [{ nombre: 'Ganancia', color: COLOR.ganancia }, ...(filas.some(f => f.ganancia < 0) ? [{ nombre: 'Pérdida', color: COLOR.perdida }] : [])]} />}
      <LeyendaPromedio valor={promedio} formato={fmtPesos} colores={!apiladas.length} enCurso={filas.some(f => f.parcial)} peor={filas.some(f => f[medida] < 0) ? 'Peor que el promedio (bajo cero, pérdida)' : undefined} />
      {conMetas && <LeyendaMeta filas={filas} campo="ingresos" />}
      <p className="text-[11px] text-slate-500 mt-1">M = millones y k = miles.{movil && serie.length > 12 ? ' Los últimos 12 meses del período.' : ''}{filas.some(f => f.parcial) && (apiladas.length || promedio == null) ? ' El mes en curso, incompleto, va en tono claro.' : ''}</p>
    </>
  )
}

export function PorAnio({ anual, movil, onElegir }) {
  if (!anual.length) return <Vacio>Sin datos por año.</Vacio>
  const barras = [['ingresos', 'Ingresos', COLOR.licencias], ['costos', 'Costos', COLOR.recargas], ['ganancia', 'Ganancia', COLOR.ganancia]]
  const visibles = movil ? anual.slice(-2) : anual
  return (
    <>
      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={visibles} margin={{ top: 22, right: 8, left: 0, bottom: 0 }} barGap={2} barCategoryGap="18%">
          {cuadricula({ vertical: false })}
          <XAxis dataKey="anio" tick={EJE} axisLine={false} tickLine={false} tickFormatter={(a) => `${a}${visibles.find(x => x.anio === a)?.parcial ? '*' : ''}`} />
          <YAxis tick={EJE} tickFormatter={fmtPesosCorto} axisLine={false} tickLine={false} width={66} />
          <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => (<>
            <p className="font-bold text-slate-900">{d.anio}{d.parcial ? ' · en curso' : ''}</p>
            {barras.map(([k, n]) => <p key={k}>{n}: {fmtPesos(d[k])}</p>)}
            <p>Margen: {fmtPct(d.margen, 1)}</p>
          </>)} />} />
          <ReferenceLine y={0} stroke="#94a3b8" />
          {barras.map(([k, , color]) => (
            <Bar key={k} dataKey={k} {...alTocar(onElegir, 'anio')} fill={color} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false}><LabelList dataKey={k} content={RotuloBarra} /></Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
      <Leyenda items={barras.map(([, nombre, color]) => ({ nombre, color }))} />
      {(visibles.length < anual.length || visibles.some(a => a.parcial)) && <p className="text-[11px] text-slate-500 mt-1">{visibles.length < anual.length && 'Los últimos 2 años del período. '}{visibles.some(a => a.parcial) && '* Año en curso, incompleto.'}</p>}
    </>
  )
}

// Línea de una sola medida por mes (margen, dólar, acumulado)
export function LineaMensual({ datos, campo, formato, color, area, desdeCero, movil, vacio }) {
  const filas = datos.filter(d => d[campo] != null)
  if (filas.length < 2) return <Vacio>{vacio}</Vacio>
  // Solo se rotulan el punto más alto, el más bajo y el último
  const valores = filas.map(f => f[campo])
  const alto = valores.indexOf(Math.max(...valores)), bajo = valores.indexOf(Math.min(...valores)), fin = filas.length - 1
  const lejosDelFin = (i) => fin - i >= Math.ceil(filas.length * (movil ? 0.25 : 0.15))
  const rotular = (i) => i === fin || ((i === alto || i === bajo) && lejosDelFin(i))
  // Sin base en cero, aire abajo y arriba para que los rótulos no toquen el eje
  const aire = Math.max(50, (valores[alto] - valores[bajo]) * 0.2)
  const dominio = desdeCero ? undefined : [Math.floor((valores[bajo] - aire) / 100) * 100, Math.ceil((valores[alto] + aire) / 100) * 100]
  const Grafica = area ? AreaChart : LineChart
  const comun = {
    dataKey: campo, stroke: color, strokeWidth: 2, isAnimationActive: false, connectNulls: true,
    // El mes en curso va con el punto vacío: todavía puede cambiar
    dot: ({ key, cx, cy, payload }) => (cx == null || cy == null || (filas.length > 14 && !payload.parcial) ? <g key={key} />
      : <circle key={key} cx={cx} cy={cy} r={payload.parcial ? 4 : 3.5} fill={payload.parcial ? '#fff' : color} stroke={payload.parcial ? color : '#fff'} strokeWidth={payload.parcial ? 2 : 1.5} />),
    children: <LabelList dataKey={campo} content={({ x, y, index, value }) => (x == null || !rotular(index) ? null
      : <text x={x} y={index === bajo && bajo !== fin && !(desdeCero && value >= 0) ? y + 18 : y - 10} textAnchor={index === fin ? 'end' : index === 0 ? 'start' : 'middle'} fontSize={11} fontWeight={700} fill={TEXTO} {...HALO}>{formato(value)}</text>)} />,
  }
  return (<>
    <ResponsiveContainer width="100%" height={250}>
      <Grafica data={filas} margin={{ top: 24, right: 14, left: 0, bottom: 0 }}>
        {cuadricula({ vertical: false })}
        <XAxis dataKey="mes" tick={EJE} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} tickFormatter={tickMes} minTickGap={14} />
        <YAxis tick={EJE} tickFormatter={formato} axisLine={false} tickLine={false} width={76} domain={dominio} />
        <Tooltip content={<Caja render={(d) => <><p className="font-bold text-slate-900">{nombreMes(d.mes)}{d.parcial ? ' · en curso' : ''}</p><p>{formato(d[campo])}</p></>} />} />
        {desdeCero && <ReferenceLine y={0} stroke="#94a3b8" />}
        {area ? <Area {...comun} fill={color} fillOpacity={0.12} /> : <Line {...comun} />}
      </Grafica>
    </ResponsiveContainer>
    {filas.at(-1).parcial && <p className="text-[11px] text-slate-500 mt-1">El punto vacío es el mes en curso, hasta hoy.</p>}
  </>)
}

// Qué parte del ingreso acumulan los clientes, contra un reparto parejo
export function Concentracion({ curva }) {
  if (!curva.length) return <Vacio>Se necesitan al menos 5 clientes con pagos para medir la concentración.</Vacio>
  const hitos = [20, 50, 80]
  return (
    <>
      <ResponsiveContainer width="100%" height={250}>
        <ComposedChart data={curva} margin={{ top: 24, right: 16, left: 0, bottom: 0 }}>
          {cuadricula({ vertical: false })}
          <XAxis dataKey="pctClientes" tick={EJE} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} tickFormatter={(v) => `${v}%`} />
          <YAxis domain={[0, 100]} tick={EJE} axisLine={false} tickLine={false} width={42} tickFormatter={(v) => `${v}%`} />
          <Tooltip content={<Caja render={(d) => <><p className="font-bold text-slate-900">{d.clientes} clientes ({d.pctClientes}%)</p><p>Aportan el {fmtPct(d.pctIngresos, 1)} del ingreso</p></>} />} />
          <Area dataKey="pctIngresos" stroke={COLOR.licencias} strokeWidth={2} fill={COLOR.licencias} fillOpacity={0.12} isAnimationActive={false}>
            <LabelList dataKey="pctIngresos" content={({ x, y, index, value }) => (x == null || !hitos.includes(curva[index]?.pctClientes) ? null
              : <g><circle cx={x} cy={y} r={4} fill={COLOR.licencias} stroke="#fff" strokeWidth={2} /><text x={x} y={y - 10} textAnchor="middle" fontSize={11} fontWeight={700} fill={TEXTO} {...HALO}>{fmtPct(value)}</text></g>)} />
          </Area>
          <Line dataKey="pctClientes" stroke="#94a3b8" strokeWidth={1.5} strokeDasharray="5 5" dot={false} activeDot={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
      <Leyenda items={[{ nombre: 'Ingreso acumulado', color: COLOR.licencias }, { nombre: 'Si todos pagaran igual', color: '#94a3b8' }]} />
    </>
  )
}

// Licencias repartidas en los meses que cubre cada pago (vista 'planes') o contra lo cobrado (vista 'cobrado')
export function IngresoRepartido({ filas, vista, movil }) {
  if (!filas.length) return <Vacio>Sin pagos de licencias con estos filtros.</Vacio>
  const series = vista === 'cobrado' ? [['cobrado', 'Cobrado en el mes', COLOR.ganancia], ['repartido', 'Repartido por meses', COLOR.licencias]]
    : PLANES_REPARTO.filter(([k]) => filas.some(f => f[k] > 0))
  const rotular = espaciados(filas.length, movil ? 6 : vista === 'cobrado' ? 13 : 28)
  return (
    <>
      <ResponsiveContainer width="100%" height={movil ? 260 : 310}>
        <BarChart key={vista + series.map(s => s[0]).join()} data={filas} margin={{ top: 22, right: 8, left: 0, bottom: 4 }} barGap={1}>
          {cuadricula({ vertical: false })}
          <XAxis dataKey="mes" tick={EJE} axisLine={false} tickLine={false} tickFormatter={tickMes} minTickGap={movil ? 10 : 8} />
          <YAxis tick={EJE} tickFormatter={fmtPesosCorto} axisLine={false} tickLine={false} width={66} />
          <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => (<>
            <p className="font-bold text-slate-900">{nombreMes(d.mes)}{d.parcial ? ' · en curso' : d.futuro ? ' · ya cobrado' : ''}</p>
            {!d.futuro && <p>Cobrado en el mes: {fmtPesos(d.cobrado)}</p>}
            <p>Repartido: {fmtPesos(d.repartido)}</p>
            {PLANES_REPARTO.filter(([k]) => d[k] > 0).map(([k, n]) => <p key={k}>· {n}: {fmtPesos(d[k])}</p>)}
          </>)} />} />
          {series.map(([k, , color], i) => (
            <Bar key={k} dataKey={k} stackId={vista === 'cobrado' ? k : 'm'} fill={color} stroke="#fff" strokeWidth={1} maxBarSize={34} isAnimationActive={false}>
              {filas.map(f => <Cell key={f.mes} fillOpacity={f.futuro || f.parcial ? 0.5 : 1} />)}
              {(vista === 'cobrado' || i === series.length - 1) && <LabelList dataKey={vista === 'cobrado' ? k : 'repartido'} content={(p) => (filas[p.index] && rotular(p.index) && (vista !== 'cobrado' || (k === 'cobrado') !== filas[p.index].futuro) ? <RotuloBarra {...p} /> : null)} />}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
      <Leyenda items={series.map(([, nombre, color]) => ({ nombre, color }))} />
      <p className="text-[11px] text-slate-500 mt-1">M = millones y k = miles. En tono claro, el mes en curso y los que vienen: solo incluyen lo que ya se cobró, sin renovaciones futuras.</p>
    </>
  )
}
