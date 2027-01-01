// Lecturas del árbol de bajas y de fallas (GET /admin/dashboard-bi/arbol-casos)
export const PERIODOS = [['tres', '3 meses'], ['doce', '12 meses'], ['todo', 'Todo']]
export const NOMBRE = { bajas: ['baja', 'bajas'], fallas: ['falla', 'fallas'] }
export const cuantos = (n, de) => `${n.toLocaleString('es-CO')} ${NOMBRE[de][n === 1 ? 0 : 1]}`
export const pct = (v) => `${v.toLocaleString('es-CO', { maximumFractionDigits: 1 })}%`
// «Sin señal» sí es un dato: solo esto es lo que no se anotó
const FALTA = /^Sin (país|ciudad|dato|tipo|anotar|causa anotada|motivo|plan)/
const VACIO = new RegExp(`${FALTA.source}|^(Toda la cuenta|No ha vuelto|Volvió)`)
const POCOS = 5

// El grupo que más pesa de lo que se está mirando. Lo que no está anotado no es
// un hallazgo: se dice aparte.
export function lecturaCasos(d, clave, de) {
  const n = d.niveles.at(-1), x = d.dimensiones.find(y => y.clave === clave)
  const donde = d.niveles.slice(1).map(y => y.valor).join(' → ')
  const titulo = `${cuantos(n.casos, de)}${donde ? ` en ${donde}` : ''}`
  if (!n.casos || !x) return { titulo, detalle: null }
  const g = x.grupos.find(y => !VACIO.test(y.valor)), sin = x.grupos.filter(y => FALTA.test(y.valor)).reduce((s, y) => s + y.casos, 0)
  const iguales = g ? x.grupos.filter(y => y.casos === g.casos && !VACIO.test(y.valor)).map(y => y.valor) : []
  const pesa = !g ? null : iguales.length > 1 ? `${iguales.slice(0, -1).join(', ')} y ${iguales.at(-1)} empatan: ${g.casos} cada uno, de ${n.casos}.` : `Lo que más pesa es ${g.valor}: ${g.casos} de ${n.casos} (${pct(g.pct)}).`
  return { titulo, detalle: [pesa, sin ? `A ${sin} ${sin === 1 ? 'le' : 'les'} falta ese dato.` : null, n.casos < POCOS ? 'Son pocos casos: tómalo como una pista.' : null].filter(Boolean).join(' ') || null }
}

// Al abrir un grupo, el dato que más concentra, sin contar lo que no está anotado
export function siguiente(dimensiones, actual) {
  if (dimensiones.some(d => d.clave === actual)) return actual
  const peso = (d) => (d.grupos.length < 2 ? 0 : Math.max(0, ...d.grupos.filter(g => !VACIO.test(g.valor)).map(g => g.casos)))
  return dimensiones.reduce((a, d) => (!a || peso(d) > peso(a) ? d : a), null)?.clave || null
}
