// Lecturas de «Por qué se van» (GET /admin/dashboard-bi/factores-baja)
const pct = (v) => `${Number(v).toLocaleString('es-CO', { maximumFractionDigits: 1 })}%`
// «Suele pagar tarde» va en minúscula dentro de la frase; «Fire TV» u «Honduras», no
const FRASES = ['antiguedad', 'pago', 'fallas', 'compro', 'pantallas']
const enFrase = (g) => (FRASES.includes(g.clave) ? g.nombre.charAt(0).toLowerCase() + g.nombre.slice(1) : g.nombre)
export { pct as fmtPct1 }

// Lo más importante en una frase. Solo afirma cuando la diferencia es clara.
export function lecturaFactores(d) {
  if (!d?.clientes) return null
  const claros = d.factores.flatMap(f => f.grupos.filter(g => g.clara).map(g => ({ ...g, clave: f.clave, factor: f.titulo, promedio: f.promedio }))).sort((a, b) => Math.abs(b.dif) - Math.abs(a.dif))
  const peor = claros.find(g => g.dif > 0), mejor = claros.find(g => g.dif < 0)
  if (!claros.length) return { titulo: 'Ningún grupo se va claramente más que los demás', detalle: `Se fueron ${d.seFueron} de ${d.clientes} clientes con servicio en 12 meses. Con estos casos, las diferencias de abajo pueden ser casualidad.` }
  const g = peor || mejor
  return {
    titulo: peor ? `Donde más se van: ${enFrase(peor)}` : `Donde menos se van: ${enFrase(mejor)}`,
    detalle: `${g.factor}: se fueron ${g.seFueron} de ${g.clientes} (${pct(g.pct)}), contra ${pct(g.promedio)} en promedio.${peor && mejor ? ` Los que menos se van: ${enFrase(mejor)}, con ${pct(mejor.pct)}.` : ''} Van juntos, pero eso no prueba que sea la causa.`,
  }
}

export const nombreTono = (g) => (!g.clara ? 'Puede ser casualidad' : g.dif > 0 ? 'Se van más' : 'Se van menos')

// El paso donde se pierde la mayor parte de quienes ya debían renovar
export function lecturaEmbudo(e) {
  const conDato = (e?.pasos || []).filter(p => p.pct != null && p.renovaron + p.noVolvieron >= 5)
  if (!conDato.length) return 'Aún hay muy pocos clientes a los que ya les tocaba renovar.'
  const p = conDato.reduce((a, x) => (x.pct < a.pct ? x : a))
  if (!p.noVolvieron) return 'Nadie se ha perdido: todos a quienes ya les tocaba renovar volvieron.'
  return `Donde más se pierden es en la ${p.renovacion}.ª renovación: de ${p.renovaron + p.noVolvieron} a quienes ya les tocaba, ${p.noVolvieron} no ${p.noVolvieron === 1 ? 'volvió' : 'volvieron'}. Conviene escribirles antes de esa fecha.`
}
