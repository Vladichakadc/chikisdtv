import { useState } from 'react'
import { Bar, CartesianGrid, Cell, ComposedChart, LabelList, Line, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts'
import { ResponsiveContainer } from '../../../components/ui/Lienzo'
import { Card, CardBody, CardHeader, CardTitle } from '../../../components/ui/Card'
import { GuardarFiltros } from '../../../components/ui/GuardarFiltros'
import { Ampliar } from '../../../components/ui/Ampliar'
import { LeyendaMeta, marcaMeta } from '../../../components/ui/Referencia'
import { MultiSelect } from '../../../components/ui/MultiSelect'
import { SelectorMedida } from '../../../components/ui/Panel'
import { filtrosIniciales, mismosFiltros } from '../../../utils/filtrosGuardados'
import { formatCurrency } from '../../../utils/excelUtils'
import { Caja, Leyenda } from '../inventario/GraficasInventario'
import { COLOR, NOMBRES_MES } from '../financiero/lecturas'
import { BiCard, ChartInsight, formatCompactCurrency, LABEL_STYLE, MES_LABELS } from './biShared'
import { TEXTOS, ventasDeAnios, ventasDelAnio } from './filtroResultados'
import { narrarVentasAnio, narrarVentasAnios, narrarVentasComparativo, narrarVentasMes } from './narrativas'

// anio vacío = el más reciente
const VACIOS = { anio: [], meses: [], medida: 'ingresos', comparar: [] }
// Del año más reciente al más antiguo; cada año conserva su color aunque se quite otro
const COLOR_ANIO = ['#c2500a', '#475569', '#f0a868', '#a8b3c4', '#7c2d12']

// Ventas mes a mes de uno o varios años. Sigue los filtros del Dashboard: la línea decide
// qué se suma, y los años y meses elegidos, qué se puede mostrar. `metas`: ingreso esperado
// por mes ('2026-07'), que es de las dos líneas juntas.
export function VentasPorMes({ historial, filtros, metas, movil }) {
  const [propios, setPropios] = useState(() => filtrosIniciales('dashboard-ventas', VACIOS))
  const poner = (k) => (v) => setPropios(f => ({ ...f, [k]: v }))

  const t = TEXTOS[filtros.linea]
  const anios = [...new Set(historial.map(m => Number(m.anio)))].filter(a => !filtros.anios.length || filtros.anios.includes(String(a))).sort((a, b) => b - a)
  const aniosElegidos = propios.anio.filter(a => anios.includes(Number(a)))
  const vistos = aniosElegidos.length ? aniosElegidos.map(Number).sort((a, b) => a - b) : anios.slice(0, 1)
  const anio = vistos.at(-1)
  const varios = vistos.length > 1
  const meses = MES_LABELS.map((label, i) => ({ label, n: i + 1 })).filter(m => !filtros.meses.length || filtros.meses.includes(String(m.n)))
  const elegidos = propios.meses.filter(m => meses.some(x => String(x.n) === m))
  const mes = meses.length === 1 ? meses[0].n : elegidos.length === 1 ? Number(elegidos[0]) : null
  // La gráfica conserva todos los meses y resalta los elegidos; las cifras son de los elegidos
  const deMeses = elegidos.length ? elegidos : filtros.meses
  const base = ventasDelAnio(historial, anio, { meses: filtros.meses, mes })
  const r = varios ? ventasDeAnios(historial, vistos, { meses: deMeses }) : elegidos.length > 1 ? ventasDelAnio(historial, anio, { meses: elegidos }) : base
  const d = r.mesDetalle
  const enCantidad = propios.medida === 'cantidad'
  const comparar = !varios && propios.comparar.includes('anterior') // con varios años ya se comparan entre sí
  const promedio = !propios.comparar.includes('promedio') ? 0 : enCantidad ? r.promedioVentas : r.promedioMensual
  const textoAnios = varios ? `${vistos.slice(0, -1).join(', ')} y ${anio}` : anio
  const cuando = deMeses.length === 1 ? `${NOMBRES_MES[deMeses[0] - 1]} de ${textoAnios}` : deMeses.length ? `${deMeses.length} meses de ${textoAnios}` : textoAnios
  const campo = enCantidad ? 'movimientos' : 'ingresos'
  const anual = varios && ventasDeAnios(historial, vistos, { meses: filtros.meses }).porAnio
  const conMetas = metas && !varios && !enCantidad && filtros.linea === 'todas'
  const datos = varios ? base.filas.map((m, i) => ({ ...m, ...Object.fromEntries(anual.map(a => [`a${a.anio}`, a.filas[i][campo]])), anios: anual.map(a => ({ anio: a.anio, ...a.filas[i] })) })) : conMetas ? base.filas.map(m => ({ ...m, meta: metas[`${anio}-${String(m.mes).padStart(2, '0')}`] || null })) : base.filas
  const colorAnio = (a) => COLOR_ANIO[anios.indexOf(a) % COLOR_ANIO.length]
  const cifras = (d2) => (enCantidad ? cuantas(d2.movimientos) : formatCurrency(d2.ingresos))
  const cuantas = (n) => `${n} ${n === 1 ? t.uno : t.varios}`

  // Todas: licencias y equipos apilados. Una sola línea: solo su color.
  const series = [['licencias', 'Licencias', enCantidad ? 'pagos' : 'ingLicencias', COLOR.licencias], ['equipos', 'Equipos', enCantidad ? 'unidades' : 'ingEquipos', COLOR.equipos]]
    .filter(([k]) => filtros.linea === 'todas' || filtros.linea === k)
  const opacidad = (m) => (elegidos.length && !elegidos.includes(String(m.mes)) ? 0.3 : m.parcial ? 0.45 : 1)
  const leyenda = [
    ...(varios ? vistos.map(a => ({ nombre: String(a), color: colorAnio(a) })) : [
    ...(series.length > 1 || comparar ? series.map(([, nombre, , color]) => ({ nombre: comparar ? `${nombre} ${anio}` : nombre, color })) : []),
    ...(comparar ? [{ nombre: `Total ${anio - 1} (línea punteada)`, color: '#64748b' }] : []),
  ]),
    ...(promedio > 0 ? [{ nombre: `Promedio mensual: ${enCantidad ? promedio.toLocaleString('es-CO') : formatCurrency(promedio)}`, color: '#334155' }] : []),
  ]
  const vs = (v, contra) => (v != null ? `${contra}` : `sin ${anio - 1} para comparar`)

  const grafica = (
    <>
      <ResponsiveContainer width="100%" height={movil ? 250 : 320}>
        <ComposedChart key={varios ? vistos.join() : series.map(s => s[2]).join()} data={datos} margin={{ top: 24, right: movil ? 0 : 12, left: movil ? -14 : 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: movil ? 9 : 12, fill: '#64748b' }} interval={0} tickLine={false} />
          <YAxis domain={[0, (max) => Math.ceil(max * 1.1)]} allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false}
            tickFormatter={(v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}K` : v)} />
          <Tooltip cursor={{ fill: '#f8fafc' }} content={<Caja render={(m) => (varios ? (<>
            <p className="font-bold text-slate-900">{m.label}</p>
            {m.anios.map(a => <p key={a.anio}>{a.anio}: {cifras(a)}{a.parcial ? ' · en curso' : ''}</p>)}
          </>) : (<>
            <p className="font-bold text-slate-900">{m.label} {anio}{m.parcial ? ' · en curso' : ''}</p>
            {filtros.linea !== 'equipos' && <p>Licencias: {formatCurrency(m.ingLicencias)} · {m.pagos} {m.pagos === 1 ? 'pago' : 'pagos'}</p>}
            {filtros.linea !== 'licencias' && <p>Equipos: {formatCurrency(m.ingEquipos)} · {m.unidades} {m.unidades === 1 ? 'unidad' : 'unidades'}</p>}
            {filtros.linea === 'todas' && <p className="font-semibold">Total: {formatCurrency(m.ingresos)}</p>}
            {m.meta > 0 && <p>Meta: {formatCurrency(m.meta)}</p>}
            {comparar && <p>{m.label} {anio - 1}: {m.ingresosAnterior == null ? 'sin datos' : enCantidad ? cuantas(m.movimientosAnterior) : formatCurrency(m.ingresosAnterior)}{m.parcial && m.ingresosRef != null ? ` (al mismo día: ${enCantidad ? cuantas(m.movimientosRef) : formatCurrency(m.ingresosRef)})` : ''}</p>}
          </>))} />} />
          {varios && vistos.map(a => (
            <Bar key={a} dataKey={`a${a}`} name={String(a)} fill={colorAnio(a)} maxBarSize={24} isAnimationActive={false}>
              {datos.map(m => <Cell key={m.mes} fillOpacity={opacidad(m.anios.find(x => x.anio === a))} />)}
              {!movil && vistos.length * datos.length <= 24 && (
                <LabelList dataKey={`a${a}`} position="top" style={{ ...LABEL_STYLE, fontSize: 10 }} formatter={(v) => (!v ? '' : enCantidad ? v : formatCompactCurrency(v))} />
              )}
            </Bar>
          ))}
          {!varios && series.map(([k, nombre, dato, color]) => (
            <Bar key={k} dataKey={dato} name={nombre} stackId="v" fill={color} stroke="#fff" strokeWidth={1} maxBarSize={30} isAnimationActive={false}>
              {base.filas.map(m => <Cell key={m.mes} fillOpacity={opacidad(m)} />)}
            </Bar>
          ))}
          {/* El total va en una línea invisible: así aparece aunque el mes no tenga equipos */}
          {!movil && !varios && (
            <Line dataKey={enCantidad ? 'movimientos' : 'ingresos'} stroke="none" dot={false} activeDot={false} isAnimationActive={false}>
              <LabelList dataKey={enCantidad ? 'movimientos' : 'ingresos'} position="top" style={{ ...LABEL_STYLE, fontSize: 11 }}
                formatter={(v) => (!v ? '' : enCantidad ? v : formatCompactCurrency(v))} />
            </Line>
          )}
          {comparar && <Line type="linear" dataKey={enCantidad ? 'movimientosAnterior' : 'ingresosAnterior'} stroke="#64748b" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3, fill: '#64748b' }} isAnimationActive={false} />}
          {conMetas && <Line dataKey="meta" stroke="none" dot={marcaMeta('ingresos')} activeDot={false} isAnimationActive={false} />}
          {promedio > 0 && (
            <ReferenceLine y={promedio} stroke="#334155" strokeDasharray="4 3" strokeWidth={1.5} />
          )}
        </ComposedChart>
      </ResponsiveContainer>
      {leyenda.length > 0 && <Leyenda items={leyenda} />}
      {conMetas && <LeyendaMeta filas={datos} campo="ingresos" />}
    </>
  )
  return (
    <Card className="border-ui-border">
      <CardHeader className="border-slate-100">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <CardTitle>{t.titulo}</CardTitle>
          <div className="flex items-center gap-1">
            <SelectorMedida opciones={[['ingresos', 'Ingresos'], ['cantidad', 'Cantidad']]} valor={propios.medida} onChange={poner('medida')} />
            {r.totalVentas > 0 && <Ampliar titulo={`${t.titulo} · ${cuando}`} detalle={`${enCantidad ? 'Cantidad por mes.' : 'Pesos que entraron por mes.'} ${t.incluye}`}>{grafica}</Ampliar>}
          </div>
        </div>
        <p className="text-sm text-gray-500 mt-0.5">
          {enCantidad ? 'Cantidad por mes.' : 'Pesos que entraron por mes.'}{comparar && ` Barras: ${anio}. Línea punteada: ${anio - 1}.`} {t.incluye}
        </p>
        {anios.length > 0 && (
          <div role="group" aria-label={`Filtros de ${t.titulo.toLowerCase()}`}>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <MultiSelect label="Año" placeholder={`${anios[0]} (el más reciente)`} selected={aniosElegidos} onChange={poner('anio')}
                options={anios.map(a => ({ value: String(a), label: String(a) }))} />
              <MultiSelect label="Mes" placeholder={filtros.meses.length ? 'Todos los elegidos arriba' : 'Todos'} selected={elegidos} onChange={poner('meses')}
                options={meses.map(m => ({ value: String(m.n), label: NOMBRES_MES[m.n - 1] }))} />
              <MultiSelect label="Comparar con" placeholder="Sin comparar" selected={propios.comparar.filter(c => !varios || c !== 'anterior')} onChange={poner('comparar')}
                options={[...(varios ? [] : [{ value: 'anterior', label: 'Año anterior' }]), { value: 'promedio', label: 'Promedio mensual' }]} />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-end gap-3 text-sm">
              {!mismosFiltros(VACIOS, propios) && <button type="button" onClick={() => setPropios(VACIOS)} className="font-semibold text-orange-700 hover:underline">Limpiar filtros</button>}
              <GuardarFiltros modulo="dashboard-ventas" valores={propios} vacios={VACIOS} />
            </div>
          </div>
        )}
      </CardHeader>
      <CardBody>
        {r.totalVentas > 0 ? (
          <>
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-4">
              {d ? (<>
                <BiCard label={`${t.contador} de ${d.label} ${anio}`} value={d.movimientos} growth={d.crecimientoVentasPct}
                  growthLabel={vs(d.crecimientoVentasPct, `vs. ${d.label} ${anio - 1}${d.parcial ? ', al mismo día' : ''}`)} />
                <BiCard label="Ingresos del mes" value={formatCurrency(d.ingresos)} growth={d.crecimientoIngresosPct}
                  growthLabel={vs(d.crecimientoIngresosPct, `vs. ${d.label} ${anio - 1}${d.parcial ? ', al mismo día' : ''}`)} />
                <BiCard label="Ticket promedio del mes" value={formatCurrency(d.ticket)}
                  sub={meses.length > 1 ? `${d.pctDelAnio.toLocaleString('es-CO')}% del ingreso ${filtros.meses.length ? 'de los meses elegidos' : `de ${anio}`}` : 'por venta'} />
                <BiCard label={`${d.label} ${anio - 1}`} value={d.ingresosAnterior == null ? '—' : formatCurrency(d.ingresosAnterior)}
                  sub={d.ingresosAnterior == null ? `Sin datos de ${anio - 1}` : cuantas(d.movimientosAnterior)} />
              </>) : varios ? (<>
                <BiCard label={`${t.contador} · ${cuando}`} value={r.totalVentas} sub={r.porAnio.map(a => `${a.anio}: ${a.totalVentas}`).reverse().join(' · ')} />
                <BiCard label={`Ingresos · ${cuando}`} value={formatCurrency(r.totalIngresos)} sub={r.porAnio.map(a => `${a.anio}: ${formatCompactCurrency(a.totalIngresos)}`).reverse().join(' · ')} />
                <BiCard label="Ticket promedio" value={formatCurrency(r.ticketPromedio)} sub={`al mes: ${formatCurrency(r.promedioMensual)}`} />
                <BiCard label="Mejor mes" value={r.mejorMes ? `${r.mejorMes.label} ${r.mejorMes.anio}` : '—'} sub={r.mejorMes ? `${formatCurrency(r.mejorMes.ingresos)} · ${cuantas(r.mejorMes.movimientos)}` : 'Sin ventas'} />
              </>) : (<>
                <BiCard label={`${t.contador} · ${cuando}`} value={r.totalVentas} growth={r.crecimientoVentasPct} growthLabel={vs(r.crecimientoVentasPct, `${r.periodo}, vs. ${anio - 1}`)} />
                <BiCard label={`Ingresos · ${cuando}`} value={formatCurrency(r.totalIngresos)} growth={r.crecimientoIngresosPct} growthLabel={vs(r.crecimientoIngresosPct, `${r.periodo}, vs. ${anio - 1}`)} />
                <BiCard label="Ticket promedio" value={formatCurrency(r.ticketPromedio)} sub={`al mes: ${formatCurrency(r.promedioMensual)}`} />
                <BiCard label="Mejor mes" value={r.mejorMes?.label || '—'} sub={r.mejorMes ? `${formatCurrency(r.mejorMes.ingresos)} · ${cuantas(r.mejorMes.movimientos)}` : 'Sin ventas'} />
              </>)}
            </div>

            {grafica}
            <ChartInsight text={varios ? narrarVentasAnios(r, t, cuando) : d ? narrarVentasMes(d, anio, t) : comparar && !enCantidad ? narrarVentasComparativo(r.filas, anio) : narrarVentasAnio(r, anio, t, cuando)} />
          </>
        ) : (
          <p className="py-12 text-center text-sm text-gray-500">No hay ventas de {t.de} con estos filtros{anio ? ` en ${textoAnios}` : ''}.</p>
        )}
      </CardBody>
    </Card>
  )
}
