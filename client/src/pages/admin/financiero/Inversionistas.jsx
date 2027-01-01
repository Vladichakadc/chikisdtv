// Pestaña Inversionistas de Análisis Financiero: crecimiento, rentabilidad,
// recurrencia y clientes en una sola página. Cálculo en ejecutivo.js.
import { useMemo, useState } from 'react'
import { TarjetaIndicador } from '../../../components/ui/TarjetaIndicador'
import { KpiExplainModal } from '../../../components/ui/KpiExplainModal'
import { Panel } from '../../../components/ui/Panel'
import { Lectura } from '../../../components/ui/LecturaAnalisis'
import { ChartInsight } from '../dashboard/biShared'
import { calcularPulso } from '../dashboard/pulso'
import { fmtPesos, fmtPesosCorto, fmtPct } from '../pagos/lecturas'
import { COLOR } from './lecturas'
import { Concentracion, LineaMensual } from './GraficasFinanciero'
import { DoceMesesMovil, EstadoResultados, LleganYSeVan, PorPantalla, Puente } from './GraficasEjecutivas'
import { clientes, doceMeses, estadoResultados, lecturaPuente, puenteGanancia, titularEjecutivo, variacion } from './ejecutivo'

export function Inversionistas({ bi, retencion, operacion, concentracion, movil }) {
  const [explicar, setExplicar] = useState(null)
  const d = useMemo(() => doceMeses(bi.porMes), [bi])
  const c = useMemo(() => clientes(retencion?.movimientos), [retencion])
  const pasos = useMemo(() => puenteGanancia(d), [d])
  const pulso = useMemo(() => calcularPulso({ bi, retencion, operacion }), [bi, retencion, operacion])
  const { actual: a, antes } = d
  const { kpis: k, ltv } = bi
  const regla = pulso?.tarjetas.find(t => t.id === 'regla40')
  const contra = antes ? 'vs 12 meses anteriores' : ''
  const cambio = (campo) => ({ valor: antes ? variacion(a[campo], antes[campo]) : null, texto: contra })
  const antesDe = (campo) => (antes ? ` En los 12 anteriores (${d.textoAntes}): **${fmtPesos(antes[campo])}**.` : ' Aún no hay 24 meses para comparar.')
  const top = concentracion?.curva?.find(p => p.pctClientes === 20)
  const cards = [
    { titulo: 'Ingresos de 12 meses', valor: fmtPesosCorto(a.ingresos), completo: fmtPesos(a.ingresos), cambio: cambio('ingresos'), serie: d.movil.slice(-13).map(m => m.ingresos),
      queEs: 'Todo lo que entró en los últimos 12 meses, hasta hoy: licencias y equipos.', como: `Suma de ${d.texto}.${antesDe('ingresos')}` },
    { titulo: 'Ganancia de 12 meses (EBITDA)', valor: fmtPesosCorto(a.ganancia), completo: fmtPesos(a.ganancia), cambio: cambio('ganancia'), serie: d.movil.slice(-13).map(m => m.ganancia),
      queEs: 'Lo que quedó después de recargas, 4x1000 y equipos.', como: `Ingresos − costos de ${d.texto}. No descuenta los gastos fijos, que están en Gastos y Metas.${antesDe('ganancia')}` },
    { titulo: 'Margen de 12 meses', valor: fmtPct(a.margen, 1), cambio: { valor: antes?.margen != null && a.margen != null ? Math.round((a.margen - antes.margen) * 10) / 10 : null, puntos: true, texto: contra }, serie: d.movil.slice(-13).map(m => m.margen),
      queEs: 'De cada $100 que entran, cuántos quedan.', como: 'Ganancia ÷ ingresos de los últimos 12 meses, hasta hoy.' },
    { titulo: 'Ingreso recurrente (MRR)', valor: fmtPesosCorto(k.mrrActual), completo: fmtPesos(k.mrrActual), cambio: { valor: k.crecimientoMrrMomPct, texto: 'vs mes anterior' }, detalle: `${fmtPesosCorto(k.arrActual)} al año (ARR)`, serie: d.mrr.map(m => m.mrr),
      queEs: 'Lo vendido en el último mes, hasta hoy, con cada plan repartido en sus meses.', como: 'Cada venta del mes se **divide por los meses de su plan**. El ARR es esa cifra × 12.' },
    { titulo: 'Clientes con servicio', valor: operacion?.clientes?.activos?.toLocaleString('es-CO') ?? '—', detalle: c ? `en 12 meses llegaron ${c.llegan} y se fueron ${c.seVan}` : undefined,
      queEs: 'Clientes que hoy tienen al menos una pantalla en el Planificador.', como: 'La misma cifra del Dashboard. Los que llegan y se van salen de Análisis de Retención.',  },
    { titulo: 'Abandono mensual', valor: fmtPct(c?.abandono, 1), tono: c?.abandono == null ? undefined : c.abandono < 5 ? 'bueno' : c.abandono < 8 ? 'atencion' : 'alerta', detalle: 'promedio de 12 meses · sano: menos de 5%',
      queEs: 'Qué parte de los clientes deja de renovar cada mes (churn).', como: 'Los que se fueron en 12 meses ÷ la suma de los que había al empezar cada mes.' },
    { titulo: 'Valor de un cliente (LTV)', valor: fmtPesosCorto(ltv.ltvPromedio), completo: fmtPesos(ltv.ltvPromedio), detalle: `dura ${ltv.vidaPromedioMeses.toLocaleString('es-CO')} meses en promedio`,
      queEs: 'Cuánto ha pagado en promedio cada cliente en toda su relación.', como: `Pagos de cada cliente, promediados entre **${ltv.numClientes}** clientes. Es ingreso, no ganancia.` },
    { titulo: 'Regla del 40', valor: regla?.valor == null ? '—' : regla.valor.toLocaleString('es-CO'), tono: regla?.tono === 'neutro' ? undefined : regla?.tono, detalle: 'crecimiento + margen · sano: 40 o más',
      queEs: 'La medida con la que se comparan los negocios de suscripción.', como: `Crecimiento de los ingresos de 12 meses (%) + margen de 12 meses (%). ${regla?.valor == null ? 'Faltan 24 meses de datos.' : ''}` },
  ]
  const frase = lecturaPuente(pasos)
  return (
    <div className="space-y-5">
      <Lectura {...titularEjecutivo(d, c)} />
      <p className="text-[13px] text-slate-600">Últimos 12 meses, hasta hoy{d.texto && ` (${d.texto})`}. Esta pestaña muestra todo el negocio y <strong>no cambia con los filtros</strong>.</p>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {cards.map(({ queEs, como, completo, ...t }) => (
          <TarjetaIndicador key={t.titulo} {...t} onClick={() => setExplicar({ title: t.titulo, value: completo || t.valor, queEs, comoSeCalcula: como, origen: 'Pagos, Venta de Equipos, Costo Pantalla y Retención.' })} />
        ))}
      </div>
      <KpiExplainModal info={explicar} onClose={() => setExplicar(null)} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel titulo="¿El negocio crece de verdad?" detalle="Cada punto suma 12 meses: así la temporada no engaña">
          <DoceMesesMovil datos={d.movil} movil={movil} />
        </Panel>
        <Panel titulo="¿Qué movió la ganancia?" detalle={antes ? `De ${d.textoAntes} a ${d.texto}` : undefined}>
          <Puente pasos={pasos} movil={movil} />
          {frase && <ChartInsight text={frase} />}
        </Panel>
        <Panel titulo="Ingreso recurrente mensual" detalle="MRR de cada mes, hasta hoy">
          <LineaMensual datos={d.mrr} campo="mrr" formato={fmtPesosCorto} color={COLOR.licencias} area desdeCero movil={movil} vacio="Se necesitan al menos dos meses." />
        </Panel>
        <Panel titulo="Clientes que llegan y que se van" totales={c ? [['Llegaron', String(c.llegan)], ['Se fueron', String(c.seVan)]] : undefined} detalle="Últimos 12 meses, hasta hoy">
          <LleganYSeVan c={c} movil={movil} />
        </Panel>
        <Panel titulo="¿Cuánto deja cada pantalla al mes?" detalle="Licencias, promedio de los últimos 12 meses">
          <PorPantalla economia={pulso?.economia} />
        </Panel>
        <Panel titulo="¿De cuántos clientes depende?" detalle={top ? `El 20% de los clientes aporta el ${fmtPct(top.pctIngresos)} del ingreso` : undefined}>
          <Concentracion curva={concentracion?.curva || []} />
        </Panel>
        <Panel titulo="Estado de resultados" detalle="Pesos colombianos, sin gastos fijos ni impuestos de renta" className="lg:col-span-2">
          <EstadoResultados columnas={estadoResultados(bi.porMes, bi.porAnio)} />
          {bi.porAnio.some(x => x.parcial) && <p className="mt-2 text-[12px] text-slate-500">* Año en curso, incluye el mes sin cerrar.</p>}
        </Panel>
      </div>
    </div>
  )
}
