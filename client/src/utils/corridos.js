// Meses corridos hasta hoy. El mes en curso siempre se cuenta, pero está a medias:
// sumarlo tal cual haría parecer que todo cae. Por eso cada "mes corrido" termina en
// el día de hoy: lo que va del mes + lo que faltaba del anterior después de ese día.
// Doce seguidos son exactamente los últimos 12 meses, hasta hoy.
// `m.alDia`: lo del mes hasta el mismo día (services/finanzas.js). Copia para el
// servidor en server/utils/corridos.js: si cambias una, cambia la otra.
const num = (v) => Number(v) || 0
const siguiente = (ym) => { const t = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5)); return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; }

export function mesesCorridos(serie = [], campos, hoy) {
  const mapa = new Map(serie.map(m => [m.mes || m.key, m]))
  const filas = []
  let previo = null
  for (let ym = [...mapa.keys()].sort()[0]; ym && ym <= hoy; ym = siguiente(ym)) {
    const m = mapa.get(ym) || {}, alDia = ym === hoy ? m : m.alDia || m
    filas.push({ mes: ym, ...Object.fromEntries(campos.map(c => [c, num(alDia[c]) + (previo ? num(previo.m[c]) - num(previo.alDia[c]) : 0)])) })
    previo = { m, alDia }
  }
  return filas
}
export const mesDeHoy = (hoy = new Date()) => `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`
