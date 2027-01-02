// «¿Cómo cambió el número de clientes?»: con cuántos empezó el período, cuántos
// llegaron, volvieron y se fueron. Cálculo: server/services/movimientoClientes.js
import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Bar, BarChart, Cell, LabelList, Tooltip, XAxis, YAxis } from 'recharts'
import { ResponsiveContainer } from '../../../components/ui/Lienzo'
import api from '../../../config/api'
import { cn } from '../../../utils/cn'
import { Panel, SelectorMedida } from '../../../components/ui/Panel'
import { Caja, EJE, cuadricula } from '../inventario/GraficasInventario'
import { HALO } from './etiquetas'
import { PERIODOS, escalones, lecturaCascada } from './cascada'

const color = (p) => (p.total ? '#1e293b' : p.efecto < 0 ? '#c2410c' : p.nombre === 'Volvieron' ? '#2a6fd6' : '#0b7a55')
const conSigno = (p) => `${!p.total && p.efecto > 0 ? '+' : ''}${(p.efecto || 0).toLocaleString('es-CO')}`
// El texto viaja con cada barra: por posición se corría cuando una vale cero, porque
// esa no se dibuja
const rotulo = ({ x, y, width, height, value }) => (x == null || value == null ? null
  : <text x={x + width / 2} y={Math.min(y, y + height) - 6} textAnchor="middle" fontSize={12} fontWeight={700} fill="#334155" {...HALO}>{value}</text>)

export function CascadaClientes({ filtros, movil }) {
  const [periodo, setPeriodo] = useState('mes')
  const [d, setD] = useState(null)
  const [error, setError] = useState(false)
  const [cargando, setCargando] = useState(true)
  const pedido = useRef(0)
  useEffect(() => {
    const n = ++pedido.current
    setCargando(true)
    api.get('/admin/dashboard-bi/movimiento-clientes', { params: { filtros: JSON.stringify(filtros) } })
      .then(r => { if (n === pedido.current) { setD(r.data); setError(false) } })
      .catch(() => { if (n === pedido.current) setError(true) })
      .finally(() => { if (n === pedido.current) setCargando(false) })
  }, [filtros])
  const e = d && escalones(d.meses, periodo), l = e && lecturaCascada(e)
  return (
    <Panel titulo="¿Cómo cambió el número de clientes?" detalle="De los que tenías al empezar a los que tienes al final."
      accion={<SelectorMedida etiqueta="Período" opciones={PERIODOS} valor={periodo} onChange={setPeriodo} />}>
      {error ? <p role="alert" className="text-sm text-red-700">No se pudo cargar esta gráfica. Recarga la página para intentarlo de nuevo.</p>
        : !d ? <div className="flex h-[260px] items-center justify-center text-slate-400"><Loader2 className="animate-spin" aria-label="Cargando" /></div>
          : !e ? <p className="py-10 text-center text-sm text-slate-600">No hay meses para mostrar con estos filtros.</p> : (
            <div className={cn('transition-opacity', cargando && 'opacity-60')}>
              <p className="dash-num text-[22px] font-bold leading-tight text-brand-accent">{l.titulo}</p>
              <p className="mb-2 mt-1 text-[14px] text-slate-600">{l.detalle}</p>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={e.pasos} margin={{ top: 24, right: 6, left: 0, bottom: 0 }}>
                  {cuadricula({ vertical: false })}
                  <XAxis dataKey="nombre" tick={{ ...EJE, fontSize: movil ? 10.5 : 12 }} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} interval={0} />
                  <YAxis tick={EJE} axisLine={false} tickLine={false} allowDecimals={false} width={36} />
                  <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(p) => <><p className="font-bold text-slate-900">{p.nombre}</p><p>{conSigno(p)} {Math.abs(p.efecto) === 1 ? 'cliente' : 'clientes'}</p></>} />} />
                  <Bar dataKey="tramo" maxBarSize={64} radius={2} minPointSize={2} isAnimationActive={false}>
                    {e.pasos.map(p => <Cell key={p.nombre} fill={color(p)} />)}
                    <LabelList dataKey={conSigno} content={rotulo} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <p className="mt-2 text-[12px] text-slate-500">Volvió quien pasó más de 60 días sin plan y pagó otra vez. Mientras no pagó no cuenta, por eso un mes pasado puede dar un poco menos que en la gráfica de arriba.</p>
            </div>
          )}
    </Panel>
  )
}
