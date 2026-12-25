// Lecturas de Gastos y Metas (datos de GET /admin/plan-financiero →
// server/services/planFinanciero.js).
import { fmtPesos, nombreMes } from '../pagos/lecturas'

export const COLOR = { entra: '#0b7a55', recargas: '#7c4ddb', gastos: '#475569', perdida: '#c81e1e' }
export const FRECUENCIAS = [[1, 'Cada mes'], [2, 'Cada 2 meses'], [3, 'Cada 3 meses'], [6, 'Cada 6 meses'], [12, 'Cada año'], [0, 'Una sola vez']]
export const nombreFrecuencia = (n) => FRECUENCIAS.find(([v]) => v === n)?.[1] || `Cada ${n} meses`
const mesSolo = (ym) => nombreMes(ym, { conAnio: false })

export function titular(d) {
  const a = d.actual, mes = mesSolo(d.mes)
  if (!d.gastos.length) return { titulo: 'Registra tus gastos y sabrás cuánto te queda de verdad', detalle: `En ${mes} van ${fmtPesos(a.ganancia)} de ganancia, sin descontar todavía internet, publicidad, sueldos y lo demás que pagas.` }
  const cuenta = `Entraron ${fmtPesos(a.ingresos)}, menos ${fmtPesos(a.costos)} de recargas y equipos, menos ${fmtPesos(a.gastos)} de gastos del mes completo.`
  return a.real >= 0
    ? { titulo: `En ${mes} te van quedando ${fmtPesos(a.real)}`, detalle: cuenta }
    : { titulo: `En ${mes} todavía faltan ${fmtPesos(-a.real)} para cubrir todo`, detalle: cuenta }
}

// Avance de una meta: cuánto falta y a qué ritmo por día (contando hoy)
export function avance(lleva, meta, diasRestantes) {
  if (!(meta > 0)) return null
  const falta = Math.max(0, meta - lleva)
  return { pct: Math.floor((lleva / meta) * 100), falta, porDia: Math.ceil(falta / Math.max(1, diasRestantes)), cumplida: falta === 0 }
}

export function lecturaMeta(d) {
  const m = avance(d.actual.ingresos, d.meta?.ingresos, d.actual.diasRestantes)
  if (!m) return null
  if (m.cumplida) return `Meta cumplida${m.pct > 100 ? `: vas ${m.pct - 100}% por encima` : ''}.`
  const cierre = d.actual.cierreEsperado
  const conRenovaciones = d.actual.porRenovar > 0
    ? cierre >= d.meta.ingresos ? ` Con las renovaciones que faltan llegarías a ${fmtPesos(cierre)}: alcanza.` : ` Con las renovaciones que faltan llegarías a ${fmtPesos(cierre)}: quedarían ${fmtPesos(d.meta.ingresos - cierre)} por vender.`
    : ''
  const dias = d.actual.diasRestantes
  return `Faltan ${fmtPesos(m.falta)}: ${dias === 1 ? 'hoy es el último día del mes' : `${fmtPesos(m.porDia)} por día en los ${dias} días que quedan`}.${conRenovaciones}`
}

export function lecturaCaja(c) {
  const { entra, sale, queda } = c.totales
  if (!c.saldo) {
    return entra >= sale
      ? `Entrarían ${fmtPesos(entra - sale)} más de lo que sale. Escribe cuánto dinero tienes hoy para saber si alcanza cada semana.`
      : `Saldrían ${fmtPesos(sale - entra)} más de lo que entra por renovaciones. Escribe cuánto dinero tienes hoy para saber si alcanza cada semana.`
  }
  if (c.primeraEnRojo) return `Ojo: en la semana del ${fechaCorta(c.primeraEnRojo)} el dinero no alcanzaría. En el punto más bajo faltarían ${fmtPesos(-c.peorSemana.saldo)}.`
  return `El dinero alcanza los 90 días. El punto más bajo sería ${fmtPesos(c.peorSemana.saldo)}, en la semana del ${fechaCorta(c.peorSemana.desde)}, y al final quedarían ${fmtPesos(queda)}.`
}

export function fechaCorta(f) {
  const [a, m, d] = String(f).split('-').map(Number)
  return new Date(a, m - 1, d).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }).replace('.', '').replace(' de ', ' ')
}

// Un gasto está vigente si todavía le queda algún pago desde el mes en curso
export const estaVigente = (g, mes) => (g.cadaMeses ? !g.hasta || g.hasta >= mes : g.desde >= mes)

// ¿Cambió el valor o la frecuencia de un gasto que ya se venía pagando?
export const cambiaHistoria = (antes, ahora, mes) => !!antes && antes.cadaMeses > 0 && antes.desde < mes && (!antes.hasta || antes.hasta >= mes)
  && (Number(ahora.monto) !== antes.monto || Number(ahora.cadaMeses) !== antes.cadaMeses)
