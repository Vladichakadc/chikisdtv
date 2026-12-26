import { useState } from 'react'
import { Bar, CartesianGrid, Cell, ComposedChart, LabelList, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BarChart3, Calendar, DollarSign, Filter, GitCompareArrows, Minus, Receipt, Trophy, Wallet } from 'lucide-react'
import { Card, CardBody, CardHeader, CardTitle } from '../../../components/ui/Card'
import { formatCurrency } from '../../../utils/excelUtils'
import { Caja, Leyenda } from '../inventario/GraficasInventario'
import { COLOR } from '../financiero/lecturas'
import { BiCard, ChartInsight, formatCompactCurrency, LABEL_STYLE, MES_LABELS } from './biShared'
import { TEXTOS, ventasDelAnio } from './filtroResultados'
import { narrarVentasAnio, narrarVentasComparativo, narrarVentasMes } from './narrativas'

function Boton({ activo, children, ...props }) {
  return <button type="button" aria-pressed={activo} className={`dash-chart-btn ${activo ? 'active' : ''}`} {...props}>{children}</button>
}

// Ventas de un año mes a mes. Sigue los filtros del Dashboard: la línea decide
// qué se suma, y los años y meses elegidos, qué se puede mostrar.
export function VentasPorMes({ historial, filtros, movil }) {
  const [anioElegido, setAnio] = useState(null)
  const [mesElegido, setMes] = useState(null)
  const [comparar, setComparar] = useState(false)
  const [medida, setMedida] = useState('ingresos')
  const [promedio, setPromedio] = useState(false)

  const t = TEXTOS[filtros.linea]
  const anios = [...new Set(historial.map(m => Number(m.anio)))].filter(a => !filtros.anios.length || filtros.anios.includes(String(a))).sort((a, b) => b - a)
  const anio = anios.includes(anioElegido) ? anioElegido : anios[0]
  const meses = MES_LABELS.map((label, i) => ({ label, n: i + 1 })).filter(m => !filtros.meses.length || filtros.meses.includes(String(m.n)))
  const mes = comparar ? null : meses.length === 1 ? meses[0].n : meses.some(m => m.n === mesElegido) ? mesElegido : null
  const r = ventasDelAnio(historial, anio, { meses: filtros.meses, mes })
  const d = r.mesDetalle
  const enCantidad = !comparar && medida === 'cantidad'
  const cuantas = (n) => `${n} ${n === 1 ? t.uno : t.varios}`

  // Todas: licencias y equipos apilados. Una sola línea: solo su color.
  const series = [['licencias', 'Licencias', enCantidad ? 'pagos' : 'ingLicencias', COLOR.licencias], ['equipos', 'Equipos', enCantidad ? 'unidades' : 'ingEquipos', COLOR.equipos]]
    .filter(([k]) => filtros.linea === 'todas' || filtros.linea === k)
  const opacidad = (m) => (mes != null ? (m.mes === mes ? 1 : 0.35) : m.parcial ? 0.45 : 1)
  const leyenda = [
    ...(series.length > 1 || comparar ? series.map(([, nombre, , color]) => ({ nombre: comparar ? `${nombre} ${anio}` : nombre, color })) : []),
    ...(comparar ? [{ nombre: `Total ${anio - 1} (línea punteada)`, color: '#64748b' }] : []),
  ]
  const vs = (v, contra) => (v != null ? `${contra}` : `sin ${anio - 1} para comparar`)

  return (
    <Card className="border-orange-100">
      <CardHeader className="border-orange-50">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <CardTitle>{t.titulo}</CardTitle>
            <p className="text-sm text-gray-500 mt-0.5">
              {comparar ? `Barras: ${anio}. Línea punteada: ${anio - 1}.` : enCantidad ? 'Cantidad por mes.' : 'Pesos que entraron por mes.'} {t.incluye}
            </p>
          </div>
          {anios.length > 0 && (
            <div className="flex flex-col items-stretch sm:items-end gap-2 w-full sm:w-auto sm:ml-auto min-w-0">
              {anios.length > 1 && (
                <div className="dash-filter-row">
                  <span className="dash-filter-tag"><Filter size={11} /> Año</span>
                  <div className="dash-chart-controls">
                    {anios.map(a => <Boton key={a} activo={anio === a} onClick={() => setAnio(a)}>{a}</Boton>)}
                  </div>
                </div>
              )}
              <div className="dash-chart-controls">
                <Boton activo={!comparar} onClick={() => setComparar(false)}><BarChart3 size={12} /> Mes a mes</Boton>
                <Boton activo={comparar} onClick={() => setComparar(true)}><GitCompareArrows size={12} /> Comparar vs. año anterior</Boton>
                <Boton activo={promedio} onClick={() => setPromedio(v => !v)}><Minus size={12} /> Promedio</Boton>
              </div>
              {!comparar && (
                <div className="dash-chart-controls">
                  <Boton activo={medida === 'ingresos'} onClick={() => setMedida('ingresos')}>Ingresos</Boton>
                  <Boton activo={medida === 'cantidad'} onClick={() => setMedida('cantidad')}>Cantidad</Boton>
                </div>
              )}
              {!comparar && meses.length > 1 && (
                <div className="dash-chart-controls">
                  <Boton activo={mes == null} onClick={() => setMes(null)}>{filtros.meses.length ? 'Todos los elegidos' : 'Todo el año'}</Boton>
                  {meses.map(m => <Boton key={m.n} activo={mes === m.n} onClick={() => setMes(m.n)}>{m.label}</Boton>)}
                </div>
              )}
            </div>
          )}
        </div>
      </CardHeader>
      <CardBody>
        {r.totalVentas > 0 ? (
          <>
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-4">
              {d ? (<>
                <BiCard icon={Receipt} variant="solid" label={`${t.contador} de ${d.label} ${anio}`} value={d.movimientos} growth={d.crecimientoVentasPct}
                  growthLabel={d.parcial ? 'mes en curso, aún no se compara' : vs(d.crecimientoVentasPct, `vs. ${d.label} ${anio - 1}`)} />
                <BiCard icon={DollarSign} variant="light" label="Ingresos del mes" value={formatCurrency(d.ingresos)} growth={d.crecimientoIngresosPct}
                  growthLabel={d.parcial ? 'mes en curso, aún no se compara' : vs(d.crecimientoIngresosPct, `vs. ${d.label} ${anio - 1}`)} />
                <BiCard icon={Wallet} variant="outline" label="Ticket promedio del mes" value={formatCurrency(d.ticket)}
                  sub={meses.length > 1 ? `${d.pctDelAnio.toLocaleString('es-CO')}% del ingreso ${filtros.meses.length ? 'de los meses elegidos' : `de ${anio}`}` : 'por venta'} />
                <BiCard icon={Calendar} variant="light" label={`${d.label} ${anio - 1}`} value={d.ingresosAnterior == null ? '—' : formatCurrency(d.ingresosAnterior)}
                  sub={d.ingresosAnterior == null ? `Sin datos de ${anio - 1}` : cuantas(d.movimientosAnterior)} />
              </>) : (<>
                <BiCard icon={Receipt} variant="solid" label={`${t.contador} ${anio}`} value={r.totalVentas} growth={r.crecimientoVentasPct} growthLabel={vs(r.crecimientoVentasPct, `${r.periodo}, vs. ${anio - 1}`)} />
                <BiCard icon={DollarSign} variant="light" label={`Ingresos ${anio}`} value={formatCurrency(r.totalIngresos)} growth={r.crecimientoIngresosPct} growthLabel={vs(r.crecimientoIngresosPct, `${r.periodo}, vs. ${anio - 1}`)} />
                <BiCard icon={Wallet} variant="outline" label="Ticket promedio" value={formatCurrency(r.ticketPromedio)} sub={`al mes: ${formatCurrency(r.promedioMensual)}`} />
                <BiCard icon={Trophy} variant="light" label="Mejor mes" value={r.mejorMes?.label || '—'} sub={r.mejorMes ? `${formatCurrency(r.mejorMes.ingresos)} · ${cuantas(r.mejorMes.movimientos)}` : 'Sin meses cerrados con ventas'} />
              </>)}
            </div>

            <ResponsiveContainer width="100%" height={movil ? 250 : 320}>
              <ComposedChart key={series.map(s => s[2]).join()} data={r.filas} margin={{ top: 24, right: movil ? 0 : 12, left: movil ? -14 : 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: movil ? 9 : 12, fill: '#64748b' }} interval={0} tickLine={false} />
                <YAxis domain={[0, (max) => Math.ceil(max * 1.1)]} allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false}
                  tickFormatter={(v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}K` : v)} />
                <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(m) => (<>
                  <p className="font-bold text-slate-900">{m.label} {anio}{m.parcial ? ' · en curso' : ''}</p>
                  {filtros.linea !== 'equipos' && <p>Licencias: {formatCurrency(m.ingLicencias)} · {m.pagos} {m.pagos === 1 ? 'pago' : 'pagos'}</p>}
                  {filtros.linea !== 'licencias' && <p>Equipos: {formatCurrency(m.ingEquipos)} · {m.unidades} {m.unidades === 1 ? 'unidad' : 'unidades'}</p>}
                  {filtros.linea === 'todas' && <p className="font-semibold">Total: {formatCurrency(m.ingresos)}</p>}
                  {comparar && <p>{m.label} {anio - 1}: {m.ingresosAnterior == null ? 'sin datos' : formatCurrency(m.ingresosAnterior)}</p>}
                </>)} />} />
                {series.map(([k, nombre, campo, color]) => (
                  <Bar key={k} dataKey={campo} name={nombre} stackId="v" fill={color} stroke="#fff" strokeWidth={1} maxBarSize={30} isAnimationActive={false}>
                    {r.filas.map(m => <Cell key={m.mes} fillOpacity={opacidad(m)} />)}
                  </Bar>
                ))}
                {/* El total va en una línea invisible: así aparece aunque el mes no tenga equipos */}
                {!movil && (
                  <Line dataKey={enCantidad ? 'movimientos' : 'ingresos'} stroke="none" dot={false} activeDot={false} isAnimationActive={false}>
                    <LabelList dataKey={enCantidad ? 'movimientos' : 'ingresos'} position="top" style={{ ...LABEL_STYLE, fontSize: 11 }}
                      formatter={(v) => (!v ? '' : enCantidad ? v : formatCompactCurrency(v))} />
                  </Line>
                )}
                {comparar && <Line type="linear" dataKey="ingresosAnterior" stroke="#64748b" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3, fill: '#64748b' }} isAnimationActive={false} />}
                {promedio && !enCantidad && r.promedioMensual > 0 && (
                  <ReferenceLine y={r.promedioMensual} stroke="#334155" strokeDasharray="4 3" strokeWidth={1.5}
                    label={{ value: `Promedio ${formatCompactCurrency(r.promedioMensual)}`, position: 'insideBottomLeft', fill: '#334155', fontSize: 11, fontWeight: 700 }} />
                )}
              </ComposedChart>
            </ResponsiveContainer>
            {leyenda.length > 0 && <Leyenda items={leyenda} />}
            <ChartInsight text={comparar ? narrarVentasComparativo(r.filas, anio) : d ? narrarVentasMes(d, anio, t) : narrarVentasAnio(r, anio, t)} />
          </>
        ) : (
          <p className="py-12 text-center text-sm text-gray-500">No hay ventas de {t.de} con estos filtros{anio ? ` en ${anio}` : ''}.</p>
        )}
      </CardBody>
    </Card>
  )
}
