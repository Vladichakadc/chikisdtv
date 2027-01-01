// Tarjetas y lectura de «Indicadores» (GET /admin/dashboard-bi/suscripcion). Cada
// una lleva también su nombre en inglés, que es como se piden en otros informes.
import { pesos } from './riesgo'

export const ABANDONO_SANO = 5
export const POCOS = 5
export const fmtPct = (v) => (v == null ? '—' : `${Number(v).toLocaleString('es-CO', { maximumFractionDigits: 1 })}%`)
const num = (v) => Number(v).toLocaleString('es-CO', { maximumFractionDigits: 1 })
const plural = (n, uno, varios) => `${num(n)} ${n === 1 ? uno : varios}`
const puntos = (a, b) => (a == null || b == null ? null : Math.round((a - b) * 10) / 10)

export function lecturaSuscripcion(d) {
  const r = d.renovacion.doce, a = d.abandono.pct
  if (!r.vencian) return { titulo: 'Aún no hay vencimientos para medir', detalle: 'Cuando venzan los primeros planes verás aquí cuántos se renuevan.' }
  return {
    titulo: `Se renueva el ${fmtPct(r.renovacion)} de los planes que vencen`,
    detalle: `${r.tiempo + r.tarde} de ${num(r.vencian)} en 12 meses.${r.tarde ? ` ${plural(r.tarde, 'se pagó', 'se pagaron')} después de la fecha.` : ''}${a == null ? '' : ` Cada mes se va el ${fmtPct(a)} de los clientes: ${a < ABANDONO_SANO ? 'está dentro de lo sano' : 'es más de lo sano'}, que es menos de ${ABANDONO_SANO}%.`}`,
  }
}

export function tarjetasSuscripcion(d) {
  const r = d.renovacion.doce, b = d.renovacion.antes, pasaron = r.tarde + r.perdidos
  const equipo = d.equipos.equipos.find(e => e.nombre !== 'Sin anotar')
  // Contra un año con muy pocos vencimientos la diferencia no dice nada
  const contra = (k) => (b.vencian >= POCOS ? puntos(r[k], b[k]) : null)
  return [
    { clave: 'mrr', titulo: 'Ingreso recurrente (MRR)', valor: pesos(d.mrr.valor), nota: 'al mes', cambio: d.mrr.cambio, textoCambio: 'vs el mes anterior',
      queEs: 'Cuánto entra de verdad cada mes, con cada plan repartido en su duración.', comoSeCalcula: 'Cada pago se **divide por los meses de su plan**. Es el último mes, hasta hoy.', origen: 'Pagos. Es el mismo de Análisis Financiero.' },
    { clave: 'abandono', titulo: 'Abandono (Churn Rate)', valor: fmtPct(d.abandono.pct), nota: d.abandono.pct == null ? 'faltan meses para medir' : `al mes · lo sano es menos de ${ABANDONO_SANO}%`, tono: d.abandono.pct == null ? undefined : d.abandono.pct < ABANDONO_SANO ? 'bueno' : 'alerta',
      queEs: 'Qué parte de los clientes deja de renovar cada mes.', comoSeCalcula: 'Clientes que se fueron ÷ clientes con servicio al empezar, en los últimos 12 meses ya terminados.', origen: 'Análisis Retención.' },
    { clave: 'renovacion', titulo: 'Tasa de renovación (Renewal Rate)', valor: fmtPct(r.renovacion), nota: r.vencian ? `${num(r.tiempo + r.tarde)} de ${plural(r.vencian, 'plan', 'planes')} en 12 meses` : 'sin vencimientos', cambio: contra('renovacion'), puntos: true, textoCambio: 'vs 12 meses antes',
      queEs: 'De los planes que vencieron, cuántos se volvieron a pagar.', comoSeCalcula: 'Renovados ÷ vencidos en 12 meses, hasta hoy. Cuenta a quien pagó hasta **60 días después**. Quien venció hace 3 días o menos aún no cuenta.', origen: 'Pagos, comparados con las fechas del Planificador.' },
    { clave: 'arpu', titulo: 'Pago mensual por cliente (ARPU)', valor: d.arpu ? pesos(d.arpu) : '—', nota: 'por cada mes que está contigo',
      queEs: 'Cuánto paga en promedio un cliente por cada mes que permanece.', comoSeCalcula: 'Lo que pagó cada cliente ÷ sus meses, promediado.', origen: 'Pagos de licencias. Es el mismo de Análisis Financiero.' },
    { clave: 'ltv', titulo: 'Valor de un cliente (LTV)', valor: d.ltv.valor ? pesos(d.ltv.valor) : '—', nota: d.ltv.clientes ? `dura ${num(d.ltv.meses)} meses en promedio` : 'sin clientes para medir',
      queEs: 'Cuánto deja un cliente durante toda su relación contigo.', comoSeCalcula: 'Suma de los pagos de cada cliente, promediada. Es ingreso, no ganancia.', origen: 'Pagos de licencias. Es el mismo de Análisis Financiero.' },
    { clave: 'recuperacion', titulo: 'Recuperados después de vencer (Recovery Rate)', valor: fmtPct(r.recuperacion), nota: pasaron ? `${num(r.tarde)} de ${num(pasaron)} que se pasaron de la fecha` : 'nadie se pasó de la fecha', cambio: contra('recuperacion'), puntos: true, textoCambio: 'vs 12 meses antes',
      queEs: 'De los que se pasaron de la fecha, cuántos pagaron después.', comoSeCalcula: 'Pagaron de 4 a 60 días después de vencer ÷ todos los que no pagaron a tiempo.', origen: 'Pagos, últimos 12 meses. Los que se dieron de baja y volvieron están en Análisis de Bajas.' },
    { clave: 'perdido', titulo: 'Ingreso perdido (Revenue Lost)', valor: pesos(d.perdido.alMes), nota: `al mes, por ${plural(d.perdido.bajas, 'baja', 'bajas')} en 12 meses`, tono: d.perdido.alMes ? 'atencion' : undefined,
      queEs: 'Lo que dejó de entrar cada mes por los clientes que se fueron.', comoSeCalcula: 'Suma del último pago de cada uno, repartido en los meses de su plan. Es un estimado.', origen: 'Análisis de Bajas, sin los cambios de cuenta.' },
    { clave: 'equipo', titulo: 'Equipo más usado (Device Distribution)', valor: equipo ? equipo.nombre : '—', nota: !equipo ? 'ningún cliente lo tiene anotado' : d.equipos.sinAnotar * 2 > d.equipos.clientes ? `poco confiable: ${num(d.equipos.sinAnotar)} de ${plural(d.equipos.clientes, 'cliente', 'clientes')} sin anotar` : `${fmtPct(equipo.pct)} de ${plural(d.equipos.clientes, 'cliente', 'clientes')}`, tono: d.equipos.sinAnotar * 2 > d.equipos.clientes ? 'atencion' : undefined,
      queEs: 'En qué equipo ven el servicio tus clientes de hoy.', comoSeCalcula: 'El equipo del último pago de cada cliente o, si no lo dice, el que te compró.', origen: 'Planificador, Pagos y Venta de Equipos.' },
  ]
}
