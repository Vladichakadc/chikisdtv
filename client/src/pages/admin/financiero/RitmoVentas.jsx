import { useMemo, useState } from 'react'
import { Bar, Cell, ComposedChart, LabelList, Line, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts'
import { ResponsiveContainer } from '../../../components/ui/Lienzo'
import { cn } from '../../../utils/cn'
import { MultiSelect } from '../../../components/ui/MultiSelect'
import { Panel, SelectorMedida } from '../../../components/ui/Panel'
import { ChartInsight } from '../dashboard/biShared'
import { Caja, EJE, Leyenda, Vacio, cuadricula } from '../inventario/GraficasInventario'
import { fmtPesos, nombreMes } from '../pagos/lecturas'
import { RotuloBarra, espaciados, tickMes } from './GraficasFinanciero'
import { sumaDe } from '../../../utils/totales'
import { COLOR } from './lecturas'
import { FASES, VARIABLES, compararVariables, leerRitmo, nombreTramo, ritmoVentas, textoCambio, variable } from './ritmoVentas'

const VISTAS = [['valor', 'Cifras'], ['mensual', 'Mes a mes'], ['interanual', 'Año a año'], ['movil', 'Últimos 12']]
const NOTA_VISTA = {
  valor: 'Cada mes, con su promedio de 3 meses.',
  mensual: 'Cambio de cada mes frente al anterior.',
  interanual: 'Cambio frente al mismo mes del año anterior: descuenta los meses que siempre son altos o bajos.',
  movil: 'Los 12 meses que terminan en cada mes: muestra la tendencia de fondo, sin altibajos.',
}
const TONO_FASE = { bien: 'text-emerald-700', medio: 'text-amber-700', mal: 'text-red-700' }
const tono = (v, x) => (x == null || x === 0 ? 'text-slate-600' : (x > 0) !== !!v.alReves ? 'text-emerald-700' : 'text-red-700')
const conSigno = (v) => `${v > 0 ? '+' : ''}${fmtPesos(v)}`
const margenes = { top: 22, right: 10, left: 0, bottom: 16 }

function UnaVariable({ r, v, vista, movil }) {
  const filas = r.serie(v.clave)
  const esCambio = vista === 'mensual' || vista === 'interanual'
  if (!filas.some(f => f[vista] != null)) return <Vacio>{vista === 'interanual' ? 'Hacen falta más de 12 meses para comparar con el año anterior.' : 'Hacen falta 12 meses.'}</Vacio>
  const rotular = espaciados(filas.length, movil ? 6 : 14)
  const rotulo = esCambio ? (x) => textoCambio(v, Math.round(x)) : v.rotulo
  const color = (x) => (!esCambio ? (x < 0 ? COLOR.perdida : v.color) : (x > 0) !== !!v.alReves ? COLOR.ganancia : COLOR.perdida)
  // Solo se suma lo que se puede sumar: el ticket, el margen y los cambios no
  const suma = vista === 'valor' && v.suma ? sumaDe(filas, 'valor') : 0
  return (<>
    {suma !== 0 && <p className="mb-2 text-[13px] text-slate-600">Total de estos meses <strong className="dash-num ml-1 text-xl font-bold tabular-nums text-brand-accent">{v.formato(suma)}</strong></p>}
    <ResponsiveContainer width="100%" height={movil ? 250 : 290}>
      <ComposedChart key={v.clave + vista} data={filas} margin={margenes}>
        {cuadricula({ vertical: false })}
        <XAxis dataKey="mes" tick={EJE} axisLine={false} tickLine={false} tickFormatter={tickMes} minTickGap={8} />
        <YAxis tick={EJE} tickFormatter={esCambio ? (x) => textoCambio(v, x) : v.eje} axisLine={false} tickLine={false} width={76} />
        <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(d) => (<>
          <p className="font-bold text-slate-900">{nombreMes(d.mes)}{d.parcial ? ' · en curso' : ''}</p>
          <p>{v.nombre}: {d.valor == null ? '—' : v.formato(d.valor)}</p>
          <p>Mes anterior: {textoCambio(v, d.mensual)}</p>
          <p>Mismo mes del año pasado: {textoCambio(v, d.interanual)}</p>
          {d.movil != null && <p>12 meses: {v.formato(d.movil)}</p>}
        </>)} />} />
        <ReferenceLine y={0} stroke="#94a3b8" />
        <Bar dataKey={vista} maxBarSize={34} isAnimationActive={false}>
          {filas.map(f => <Cell key={f.mes} fill={color(f[vista])} fillOpacity={f.parcial ? 0.5 : 1} />)}
          <LabelList dataKey={vista} content={(p) => (rotular(p.index) ? <RotuloBarra {...p} formato={rotulo} /> : null)} />
        </Bar>
        {vista === 'valor' && <Line dataKey="media" stroke="#334155" strokeWidth={2} dot={false} isAnimationActive={false} />}
      </ComposedChart>
    </ResponsiveContainer>
    <Leyenda items={esCambio ? [{ nombre: 'Subió', color: v.alReves ? COLOR.perdida : COLOR.ganancia }, { nombre: 'Bajó', color: v.alReves ? COLOR.ganancia : COLOR.perdida }]
      : [{ nombre: v.nombre, color: v.color }, ...(vista === 'valor' ? [{ nombre: 'Promedio de 3 meses', color: '#334155' }] : [])]} />
    <p className="text-xs text-slate-500 mt-1">{NOTA_VISTA[vista]}{filas.at(-1)?.parcial ? ' El tono claro es el mes en curso.' : ''}</p>
  </>)
}

function VariasVariables({ r, claves, movil }) {
  const { filas, usadas, sinBase } = compararVariables(r, claves)
  if (filas.length < 2) return <Vacio>Hacen falta al menos cuatro meses para comparar variables.</Vacio>
  return (<>
    <ResponsiveContainer width="100%" height={movil ? 250 : 290}>
      <ComposedChart key={claves.join()} data={filas} margin={margenes}>
        {cuadricula({ vertical: false })}
        <XAxis dataKey="mes" tick={EJE} axisLine={false} tickLine={false} tickFormatter={tickMes} minTickGap={8} />
        <YAxis tick={EJE} axisLine={false} tickLine={false} width={44} domain={['auto', 'auto']} />
        <Tooltip content={<Caja render={(d) => (<>
          <p className="font-bold text-slate-900">{nombreMes(d.mes)}</p>
          {usadas.map(v => <p key={v.clave}>{v.nombre}: {d[v.clave] == null ? '—' : d[v.clave].toLocaleString('es-CO')}</p>)}
        </>)} />} />
        <ReferenceLine y={100} stroke="#94a3b8" strokeDasharray="4 4" />
        {usadas.map(v => <Line key={v.clave} dataKey={v.clave} stroke={v.color} strokeWidth={2.25} dot={false} isAnimationActive={false} />)}
      </ComposedChart>
    </ResponsiveContainer>
    <Leyenda items={usadas} />
    <p className="text-xs text-slate-500 mt-1">
      Todas empiezan en 100 para poder compararlas: 120 es 20% más que al inicio y 80 es 20% menos. Promedio de 3 meses.
      {sinBase.length > 0 && ` No se dibuja ${sinBase.map(v => v.nombre).join(' ni ')}: empieza en cero o en pérdida.`}
    </p>
  </>)
}

function Tablero({ r }) {
  return (
    <div className="mt-5">
      <h3 className="text-sm font-semibold text-brand-accent">Todas las variables: {nombreTramo(r.ultimos)}</h3>
      <div className="mt-2 overflow-x-auto">
      <table className="tabla w-full text-[13px]">
        <thead>
          <tr className="text-left text-slate-600 border-b border-ui-border">
            <th scope="col" className="py-2 px-2.5 font-semibold">Variable</th>
            <th scope="col" className="py-2 px-2 font-semibold text-right">3 meses</th>
            <th scope="col" className="py-2 px-2 font-semibold text-right">vs. 3 anteriores</th>
            <th scope="col" className="py-2 px-2.5 font-semibold text-right">vs. año pasado</th>
          </tr>
        </thead>
        <tbody>
          {r.tablero.map(v => (
            <tr key={v.clave} className="border-b border-slate-100">
              <th scope="row" className="py-2 px-2.5 text-left font-medium text-slate-800">{v.nombre}</th>
              <td className="py-2 px-2 text-right tabular-nums font-semibold text-slate-900">{v.ahora == null ? '—' : v.formato(v.ahora)}</td>
              {[v.reciente, v.anual].map((x, i) => <td key={i} className={cn('py-2 px-2 text-right tabular-nums font-semibold whitespace-nowrap', tono(v, x))}>{textoCambio(v, x)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <p className="text-xs text-slate-500 mt-1.5">
        {r.previos && `3 anteriores: ${nombreTramo(r.previos)}.`}{r.anio && ` Año pasado: ${nombreTramo(r.anio)}.`} El margen cambia en puntos (pts). Costos: solo recargas de licencias.
      </p>
    </div>
  )
}

function PorQue({ causa }) {
  const filas = [
    ['Por la cantidad de pagos', causa.porPagos, `de ${causa.pagos[0]} a ${causa.pagos[1]} pagos`],
    ['Por el valor de cada pago', causa.porValor, `de ${fmtPesos(causa.valor[0])} a ${fmtPesos(causa.valor[1])}`],
  ]
  const mayor = Math.max(1, ...filas.map(f => Math.abs(f[1])))
  return (
    <div className="mt-5">
      <h3 className="text-sm font-semibold text-brand-accent">¿Por qué cambiaron los ingresos?</h3>
      <p className="text-xs text-slate-600 mt-0.5">Entraron <strong>{conSigno(causa.total)}</strong> frente a los 3 meses anteriores.</p>
      <ul className="mt-3 space-y-3">
        {filas.map(([texto, valor, nota]) => (
          <li key={texto}>
            <div className="flex justify-between gap-2 text-[13px]"><span className="font-medium text-slate-800">{texto}</span><span className={cn('font-bold tabular-nums', tono({}, valor))}>{conSigno(valor)}</span></div>
            <div className="h-2 rounded-full bg-slate-100 mt-1"><div className="h-2 rounded-full" style={{ width: `${(Math.abs(valor) / mayor) * 100}%`, background: valor < 0 ? COLOR.perdida : COLOR.ganancia }} /></div>
            <p className="text-xs text-slate-600 mt-1">{nota}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function RitmoVentas({ porMes, movil, className }) {
  const [claves, setClaves] = useState(['ingresos'])
  const [vista, setVista] = useState('valor')
  const [meses, setMeses] = useState('12')
  const r = useMemo(() => ritmoVentas(porMes, Number(meses)), [porMes, meses])
  const elegidas = claves.length ? VARIABLES.filter(v => claves.includes(v.clave)).map(v => v.clave) : ['ingresos']
  const fase = FASES[r.fase]
  return (
    <Panel titulo="¿Las ventas aceleran o frenan?" detalle="Solo licencias. El mes en curso cuenta y se compara al mismo día" className={className}
      accion={fase && <p className="text-right"><span className={cn('dash-num block text-xl font-bold leading-tight', TONO_FASE[fase.tono])}>{fase.nombre}</span><span className="text-xs text-slate-600">{fase.nota}</span></p>}>
      {r.meses.length < 2 ? <Vacio>Se necesitan al menos dos meses con ventas.</Vacio> : (<>
        <ChartInsight text={leerRitmo(r)} />
        <div className="flex flex-wrap items-end gap-3 my-4">
          <div className="w-full sm:w-56"><MultiSelect label="Variables" placeholder="Ingresos" selected={claves} onChange={setClaves} options={VARIABLES.map(v => ({ value: v.clave, label: v.nombre }))} /></div>
          {elegidas.length === 1 && <SelectorMedida opciones={VISTAS} valor={vista} onChange={setVista} />}
          <SelectorMedida opciones={[['6', '6 meses'], ['12', '12 meses'], ['0', 'Todo']]} valor={meses} onChange={setMeses} />
        </div>
        {elegidas.length === 1 ? <UnaVariable r={r} v={variable(elegidas[0])} vista={vista} movil={movil} /> : <VariasVariables r={r} claves={elegidas} movil={movil} />}
        <div className="grid gap-x-8 lg:grid-cols-5">
          {r.tablero.length > 0 && <div className="lg:col-span-3 min-w-0"><Tablero r={r} /></div>}
          {r.causa && <div className="lg:col-span-2 min-w-0"><PorQue causa={r.causa} /></div>}
        </div>
      </>)}
    </Panel>
  )
}
