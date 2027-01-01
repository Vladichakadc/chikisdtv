// Pestaña «Indicadores» de Análisis Retención: los 8 de un negocio por suscripción en
// un solo lugar. Cálculo: server/services/indicadoresSuscripcion.js
import { useState } from 'react'
import { Gem, Loader2, Repeat, RotateCcw, Tv, UserMinus, UserCheck, Wallet, TrendingDown } from 'lucide-react'
import { useApiResource } from '../../../hooks/useApiResource'
import { KpiExplainModal } from '../../../components/ui/KpiExplainModal'
import { Lectura } from '../../../components/ui/LecturaAnalisis'
import { Panel } from '../../../components/ui/Panel'
import { TarjetaIndicador } from '../../../components/ui/TarjetaIndicador'
import { total } from '../../../utils/totales'
import { Columnas, Ranking, Torta } from '../inventario/GraficasInventario'
import { fmtCompacto, fmtPesos, nombreMes } from '../pagos/lecturas'
import { CambiosPlan } from './CambiosPlan'
import { POCOS, fmtPct, lecturaSuscripcion, tarjetasSuscripcion } from './suscripcion'

const ICONOS = { mrr: Repeat, abandono: UserMinus, renovacion: UserCheck, arpu: Wallet, ltv: Gem, recuperacion: RotateCcw, perdido: TrendingDown, equipo: Tv }
const planesTxt = (n) => `${n.toLocaleString('es-CO')} ${n === 1 ? 'plan' : 'planes'}`
const clientesTxt = (n) => `${n.toLocaleString('es-CO')} ${n === 1 ? 'cliente' : 'clientes'}`
const reparto = (x) => (!x.vencian ? ['Aún no ha vencido ningún plan'] : [`Renovaron ${x.tiempo + x.tarde} de ${planesTxt(x.vencian)} (${fmtPct(x.renovacion)})`, `${x.tiempo} a tiempo · ${x.tarde} después de vencer · ${x.perdidos} no han renovado`])

export function IndicadoresSuscripcion({ movil }) {
  const { data: d, error } = useApiResource('/admin/dashboard-bi/suscripcion', { initialData: null })
  const [explicar, setExplicar] = useState(null)
  if (error) return <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">No se pudieron cargar los indicadores. Recarga la página para intentarlo de nuevo.</p>
  if (!d) return <div className="flex justify-center p-16 text-slate-400"><Loader2 className="animate-spin" aria-label="Cargando" /></div>

  const r = d.renovacion.doce, conDato = d.renovacion.meses.filter(m => m.vencian || m.parcial), enCurso = d.renovacion.meses.at(-1), meses = conDato.slice(movil ? -6 : -12), etiqueta = (m) => nombreMes(m, { corto: true, conAnio: false })
  const planes = d.renovacion.planes.filter(p => p.vencian >= POCOS), ocultos = d.renovacion.planes.length - planes.length
  return (
    <>
      <KpiExplainModal info={explicar} onClose={() => setExplicar(null)} />
      <Lectura {...lecturaSuscripcion(d)} />
      <section aria-labelledby="ocho-indicadores" className="mb-5">
        <h2 id="ocho-indicadores" className="mb-3 text-lg font-semibold text-brand-accent">Los 8 indicadores de tu suscripción</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {tarjetasSuscripcion(d).map(t => (
            <TarjetaIndicador key={t.clave} titulo={t.titulo} valor={t.valor} detalle={t.nota} tono={t.tono} cambio={{ valor: t.cambio, puntos: t.puntos, texto: t.textoCambio }}
              onClick={() => setExplicar({ title: t.titulo, value: t.valor, icon: ICONOS[t.clave], queEs: t.queEs, comoSeCalcula: t.comoSeCalcula, origen: t.origen })} />
          ))}
        </div>
        <p className="mt-2 text-[13px] text-slate-600">Todo el negocio, sin los filtros de arriba. Toca una tarjeta para ver cómo se calcula.</p>
      </section>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel className="lg:col-span-2" titulo="¿Qué parte renueva cada mes?" totales={[...total(r.renovacion, fmtPct, 'En 12 meses'), ...total(r.vencian, planesTxt, 'Vencieron')]}
          detalle={`De los planes que vencieron en cada mes, cuántos se volvieron a pagar. Los dos últimos meses pueden subir: se espera hasta 60 días.${enCurso.vencian ? '' : ` En ${nombreMes(enCurso.mes, { conAnio: false })} todavía no hay vencimientos para contar.`}${conDato.length > meses.length ? ` Se ven los últimos ${meses.length} meses.` : ''}`}>
          {/* Dos gráficas con los mismos meses, no dos escalas en una: así no se inventa una relación */}
          <h3 className="text-[14px] font-semibold text-slate-700">Planes renovados</h3>
          <Columnas datos={meses} campo="mes" valor="renovacion" formato={fmtPct} color="#0b7a55" anchoEje={48} etiqueta={etiqueta}
            detalle={(m) => [`${nombreMes(m.mes)}${m.parcial ? ', hasta hoy' : ''}`, ...reparto(m)]} vacio="Aún no hay planes vencidos para medir." />
          <h3 className="mt-4 text-[14px] font-semibold text-slate-700">Lo que entró por licencias esos meses</h3>
          <Columnas datos={meses} campo="mes" valor="ingresos" formato={fmtCompacto} color="#2a6fd6" anchoEje={48} etiqueta={etiqueta}
            detalle={(m) => [`${nombreMes(m.mes)}${m.parcial ? ', hasta hoy' : ''}`, fmtPesos(m.ingresos)]} vacio="Sin pagos en estos meses." />
        </Panel>
        <Panel titulo="¿Pagan a tiempo o después de vencer?" totales={total(r.vencian, planesTxt, 'Vencieron')} detalle="Planes que vencieron en los últimos 12 meses. A tiempo es hasta 3 días después.">
          <Torta movil={movil} formato={planesTxt} centro={{ valor: fmtPct(r.renovacion), texto: 'renovó' }}
            datos={[{ nombre: 'A tiempo', color: '#0b7a55', valor: r.tiempo }, { nombre: 'Después de vencer', color: '#2a6fd6', valor: r.tarde }, { nombre: 'No han renovado', color: '#c2500a', valor: r.perdidos }].filter(x => x.valor)} />
        </Panel>
        <Panel titulo="¿Qué plan se renueva más?" totales={total(r.renovacion, fmtPct, 'Entre todos')} detalle={`Últimos 12 meses, en planes con ${POCOS} vencimientos o más.${ocultos ? ` ${ocultos === 1 ? 'Un plan con menos no aparece' : `${ocultos} planes con menos no aparecen`}.` : ''}`}>
          <Ranking datos={planes} campo="nombre" valor="renovacion" formato={fmtPct} color="#0b7a55" movil={movil} detalle={reparto} vacio={`Ningún plan llega a ${POCOS} vencimientos.`} />
        </Panel>
        <div className="lg:col-span-2"><CambiosPlan c={d.renovacion.cambios} /></div>
        <Panel className="lg:col-span-2" titulo="¿En qué equipo ven el servicio?" totales={total(d.equipos.clientes, clientesTxt)}
          detalle={`Clientes con servicio hoy, según el equipo de su último pago o el que te compraron.${d.equipos.sinAnotar ? ' Para completar los que faltan, escoge el equipo al renovar.' : ''}`}>
          <Ranking datos={d.equipos.equipos} campo="nombre" valor="clientes" formato={(v) => String(v)} color="#7c4ddb" movil={movil} detalle={(e) => [`${clientesTxt(e.clientes)} (${fmtPct(e.pct)})`]} vacio="No hay clientes con servicio." />
        </Panel>
      </div>
    </>
  )
}
