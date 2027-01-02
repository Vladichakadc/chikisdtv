// Gráficas propias del Análisis de Costo Pantalla: barras desde cero y una sola
// escala por gráfica. Las demás se reutilizan de inventario/GraficasInventario.
import { BarChart, LineChart, Bar, Line, Cell, XAxis, YAxis, Tooltip, LabelList } from 'recharts'
import { ResponsiveContainer } from '../../../components/ui/Lienzo'
import { LeyendaPromedio, RESULTADO, lineaPromedio } from '../../../components/ui/Referencia'
import { esMalo, promedioDe } from '../../../utils/referencias'
import { alTocar } from '../../../utils/toque'
import { HALO } from '../retencion/etiquetas'
import { Caja, EJE, Leyenda, Vacio, cuadricula, rotuloArriba } from '../inventario/GraficasInventario'
import { fmtCompacto, fmtPesos, fmtPesosCorto, fmtPct, nombreMes } from '../pagos/lecturas'

const TEXTO = '#334155'
export const COLOR = { costo: '#c2500a', dolar: '#2a6fd6', cuentas: '#7c4ddb', bien: '#0b7a55', creditos: '#0f766e', contexto: '#94a3b8' }
const tickMes = (m, i) => `${nombreMes(m, { corto: true, conAnio: false })}${i === 0 || m.endsWith('-01') ? ` ${m.slice(2, 4)}` : ''}`
const entero = (v) => Math.round(v).toLocaleString('es-CO')

// `malo`: de qué lado del promedio queda un mes malo. Recargar más créditos o cuentas no es ni bueno ni malo
const MEDIDAS = {
  porPantalla: { malo: 'arriba', color: COLOR.costo, eje: fmtPesosCorto, rotulo: (v) => `${(v / 1000).toLocaleString('es-CO', { maximumFractionDigits: 1 })}k` },
  gasto: { malo: 'arriba', color: COLOR.costo, eje: fmtPesosCorto, rotulo: fmtCompacto },
  creditos: { color: COLOR.creditos, eje: entero, rotulo: entero },
  cuentas: { color: COLOR.cuentas, eje: entero, rotulo: entero },
}

export function MesAMes({ serie, medida, movil, onElegir }) {
  const filas = movil ? serie.slice(-12) : serie
  if (!filas.some(f => f[medida] > 0)) return <Vacio>Sin datos con estos filtros.</Vacio>
  const { color, eje, rotulo, malo } = MEDIDAS[medida]
  // Un mes sin recargas no tiene costo por pantalla: no cuenta en el promedio
  const promedio = promedioDe(filas.map(f => ({ ...f, v: f[medida] > 0 ? f[medida] : medida === 'porPantalla' ? null : 0 })), 'v')
  const paso = Math.max(1, Math.ceil(filas.length / (movil ? 6 : 20)))
  const Rotulo = rotuloArriba(rotulo)
  return (
    <>
      <ResponsiveContainer width="100%" height={movil ? 250 : 300}>
        <BarChart data={filas} margin={{ top: 22, right: 8, left: 0, bottom: 4 }}>
          {cuadricula({ vertical: false })}
          <XAxis dataKey="mes" tick={EJE} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} tickFormatter={tickMes} minTickGap={movil ? 10 : 4} />
          <YAxis tick={EJE} tickFormatter={eje} axisLine={false} tickLine={false} width={66} allowDecimals={false} />
          <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => (<>
            <p className="font-bold text-slate-900">{nombreMes(d.mes)}{d.parcial ? ' · en curso' : ''}</p>
            <p>Por pantalla: {d.porPantalla ? fmtPesos(d.porPantalla) : 'sin dato'}</p>
            <p>Gasto: {fmtPesos(d.gasto)}</p>
            <p>{d.recargas} {d.recargas === 1 ? 'recarga' : 'recargas'} · {entero(d.creditos)} créditos · {entero(d.cuentas)} cuentas</p>
          </>)} />} />
          {lineaPromedio(promedio)}
          <Bar dataKey={medida} {...alTocar(onElegir, 'mes')} fill={color} radius={[4, 4, 0, 0]} maxBarSize={34} isAnimationActive={false}>
            {filas.map(f => <Cell key={f.mes} fill={promedio == null || !malo ? color : f.parcial ? RESULTADO.curso : esMalo(f[medida], promedio, malo) ? RESULTADO.mal : RESULTADO.bien} fillOpacity={f.parcial && (promedio == null || !malo) ? 0.45 : 1} />)}
            <LabelList dataKey={medida} content={(p) => (p.index % paso === (filas.length - 1) % paso ? <Rotulo {...p} /> : null)} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <LeyendaPromedio valor={promedio} formato={['porPantalla', 'gasto'].includes(medida) ? fmtPesos : entero} colores={!!malo} enCurso={filas.some(f => f.parcial)} />
      <p className="text-[11px] text-slate-500 mt-1">Solo aparecen los meses con recargas y el que va en curso{filas.at(-1).parcial && !filas.at(-1).recargas ? ', que aún no tiene' : ''}.{['porPantalla', 'gasto'].includes(medida) && ' M = millones y k = miles.'}{movil && serie.length > 12 && ` Se ven los últimos 12 meses con recargas; el ${medida === 'porPantalla' ? 'promedio' : 'total'} incluye los ${serie.length}.`}{filas.some(f => f.parcial) && ' El mes en curso va aparte.'}</p>
    </>
  )
}

export function LineaDolar({ serie, movil }) {
  const filas = serie.filter(f => f.trm)
  if (filas.length < 2) return <Vacio>Se necesitan recargas con TRM en al menos dos meses.</Vacio>
  const valores = filas.map(f => f.trm)
  const fin = filas.length - 1
  const alto = valores.indexOf(Math.max(...valores)), bajo = valores.indexOf(Math.min(...valores))
  // Aire abajo y arriba para que los rótulos no toquen el eje
  const aire = Math.max(50, (valores[alto] - valores[bajo]) * 0.2)
  const dominio = [Math.floor((valores[bajo] - aire) / 100) * 100, Math.ceil((valores[alto] + aire) / 100) * 100]
  const rotular = (i) => i === fin || ((i === alto || i === bajo) && fin - i >= filas.length * (movil ? 0.25 : 0.15))
  return (
    <ResponsiveContainer width="100%" height={250}>
      <LineChart data={filas} margin={{ top: 24, right: 14, left: 0, bottom: 8 }}>
        {cuadricula({ vertical: false })}
        <XAxis dataKey="mes" tick={EJE} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} tickFormatter={tickMes} minTickGap={14} />
        <YAxis tick={EJE} tickFormatter={fmtPesos} axisLine={false} tickLine={false} width={58} domain={dominio} />
        <Tooltip content={<Caja render={(d) => <><p className="font-bold text-slate-900">{nombreMes(d.mes)}</p><p>TRM: {fmtPesos(d.trm)}</p><p>{entero(d.usd)} dólares</p></>} />} />
        <Line dataKey="trm" stroke={COLOR.dolar} strokeWidth={2} isAnimationActive={false} dot={filas.length <= 14 ? { r: 3.5, fill: COLOR.dolar, stroke: '#fff', strokeWidth: 1.5 } : false}>
          <LabelList dataKey="trm" content={({ x, y, index, value }) => (x == null || !rotular(index) ? null
            : <text x={x} y={index === bajo && bajo !== fin ? y + 18 : y - 10} textAnchor={index === fin ? 'end' : index === 0 ? 'start' : 'middle'} fontSize={11} fontWeight={700} fill={TEXTO} {...HALO}>{fmtPesos(value)}</text>)} />
        </Line>
      </LineChart>
    </ResponsiveContainer>
  )
}

export function IngresoVsCosto({ planes }) {
  if (!planes.length) return <Vacio>Sin planes con costo estimado.</Vacio>
  const barras = [['ingresos', 'Ingresos', COLOR.dolar], ['costo', 'Costo estimado', COLOR.costo]]
  return (
    <>
      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={[...planes].sort((a, b) => b.ingresos - a.ingresos)} margin={{ top: 22, right: 8, left: 0, bottom: 0 }} barGap={2}>
          {cuadricula({ vertical: false })}
          <XAxis dataKey="plan" tick={EJE} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} interval={0} tickFormatter={(p) => (p.length > 11 ? `${p.slice(0, 10)}…` : p)} />
          <YAxis tick={EJE} tickFormatter={fmtPesosCorto} axisLine={false} tickLine={false} width={66} />
          <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => <><p className="font-bold text-slate-900">{d.plan}</p><p>Ingresos: {fmtPesos(d.ingresos)}</p><p>Costo estimado: {fmtPesos(d.costo)}</p><p>Margen: {fmtPct(d.margen, 1)}</p></>} />} />
          {barras.map(([k, , color]) => <Bar key={k} dataKey={k} fill={color} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false}><LabelList dataKey={k} content={rotuloArriba(fmtCompacto)} /></Bar>)}
        </BarChart>
      </ResponsiveContainer>
      <Leyenda items={barras.map(([, nombre, color]) => ({ nombre, color }))} />
    </>
  )
}

const conSigno = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmtPesos(Math.abs(v))}`

// Meta del año: costo por pantalla de este año contra el anterior y qué lo movió
export function MetaDelAnio({ meta: m }) {
  const max = Math.max(m.actual.porPantalla, m.previo.porPantalla)
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-4">
        {[[m.antes, m.previo.porPantalla, COLOR.contexto], [m.anio, m.actual.porPantalla, m.baja ? COLOR.bien : COLOR.costo]].map(([a, v, color]) => (
          <div key={a}>
            <p className="flex justify-between text-sm text-slate-600"><span>{a}</span><strong className="text-slate-900 tabular-nums">{fmtPesos(v)}</strong></p>
            <div className="mt-1 h-4 rounded bg-slate-100"><div className="h-4 rounded" style={{ width: `${(v / max) * 100}%`, background: color }} /></div>
          </div>
        ))}
        <p className="text-sm text-slate-600">{m.baja ? 'Baja' : 'Sube'} <strong className="text-slate-900">{fmtPesos(Math.abs(m.cambio))}</strong> por pantalla ({fmtPct(Math.abs(m.varPct), 1)}).</p>
      </div>
      {m.porDolar != null && (
        <div>
          <h3 className="text-sm font-semibold text-slate-800">¿Qué movió el costo?</h3>
          <dl className="mt-2 divide-y divide-slate-100 text-sm">
            {[['El dólar', m.porDolar, `TRM de ${fmtPesos(m.previo.trm)} a ${fmtPesos(m.actual.trm)}`], ['El precio del proveedor', m.porProveedor, 'costo por pantalla en dólares'], ['Cambio total', m.cambio, 'por pantalla al mes']].map(([n, v, nota]) => (
              <div key={n} className="flex items-center justify-between gap-3 py-2">
                <dt className="text-slate-700">{n}<span className="block text-xs text-slate-500">{nota}</span></dt>
                <dd className={`font-semibold tabular-nums ${v > 0 ? 'text-red-700' : 'text-emerald-700'}`}>{conSigno(v)}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  )
}
