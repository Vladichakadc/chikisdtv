// Gráfica de “Cliente por cliente”: cuenta exactamente a los clientes de la lista
// (filtros de la página, se fueron/siguen y búsqueda).
export const SERIES = [
  { clave: 'siguen', nombre: 'Siguen', color: '#0b7a55' },
  { clave: 'idos', nombre: 'Se fueron', color: '#c2410c' },
]
export const VISTAS = [['mes', 'Por mes'], ['tiempo', 'Por tiempo'], ['plan', 'Por plan'], ['tipo', 'Por tipo'], ['pais', 'Por país']]
const MESES = 12, MAX_GRUPOS = 8
// El 7 es el fin del plan semestral y el 14, el del anual
const TRAMOS = [['1 a 3', 3], ['4 a 7', 7], ['8 a 14', 14], ['15 a 24', 24], ['Más de 24', Infinity]]

export function sumarMes(ym, n) {
  const t = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1 + n
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}
const serieDe = (c) => (c.sigue ? 'Siguen' : 'Se fueron')
const grupo = (nombre) => ({ nombre, clientes: 0, Siguen: 0, 'Se fueron': 0 })
const sumar = (g, c) => { g.clientes += 1; g[serieDe(c)] += 1 }

// Cada mes significa algo distinto según a quién se mira: a los que se fueron, cuándo
// se fueron; a los que siguen, cuándo les vence; a todos juntos, cuándo activaron
function porMes(lista, ver, tope) {
  const solo = ver.length === 1 ? ver[0] : 'todos'
  const mesDe = { idos: (c) => sumarMes(c.hasta, 1), siguen: (c) => c.hasta, todos: (c) => c.activo }[solo]
  const meses = lista.map(mesDe).sort()
  if (!meses.length) return { datos: [], fuera: 0, solo }
  // Los vencimientos van hacia adelante; lo demás termina en el mes en curso
  const desde = solo === 'siguen' ? meses[0] : [meses[0], sumarMes(tope, 1 - MESES)].sort().at(-1)
  const hasta = solo === 'siguen' ? [meses.at(-1), sumarMes(desde, 17)].sort()[0] : tope
  const grupos = new Map()
  for (let m = desde; m <= hasta; m = sumarMes(m, 1)) grupos.set(m, grupo(m))
  let fuera = 0
  for (const c of lista) { const g = grupos.get(mesDe(c)); if (g) sumar(g, c); else fuera += 1 }
  return { datos: [...grupos.values()], fuera, solo }
}

const TEXTO_MES = {
  idos: ['En qué mes se fueron, en los últimos 12 meses.', (n) => `${n} se ${n === 1 ? 'fue' : 'fueron'} antes.`],
  siguen: ['Hasta qué mes tienen pagado los que siguen.', (n) => `${n} ${n === 1 ? 'tiene' : 'tienen'} pagado más adelante.`],
  todos: ['En qué mes activaron, en los últimos 12 meses.', (n) => `${n} ${n === 1 ? 'activó' : 'activaron'} antes.`],
}

export function graficaClientes(lista, vista, ver, tope) {
  if (vista === 'mes') {
    const { datos, fuera, solo } = porMes(lista, ver, tope)
    return { columnas: true, datos, nota: [TEXTO_MES[solo][0], fuera > 0 && TEXTO_MES[solo][1](fuera)].filter(Boolean).join(' ') }
  }
  if (vista === 'tiempo') {
    const datos = TRAMOS.map(([t]) => grupo(t))
    for (const c of lista) sumar(datos[TRAMOS.findIndex(([, max]) => c.meses <= max)], c)
    return { columnas: true, datos: lista.length ? datos : [], nota: 'Meses que llevan con servicio, o que tuvieron los que se fueron.' }
  }
  const grupos = new Map()
  for (const c of lista) { const k = c[vista] || 'Sin dato'; if (!grupos.has(k)) grupos.set(k, grupo(k)); sumar(grupos.get(k), c) }
  const todos = [...grupos.values()].sort((a, b) => b.clientes - a.clientes || a.nombre.localeCompare(b.nombre, 'es'))
  const nombre = { plan: 'Plan con el que entraron.', tipo: 'Tipo de cliente.', pais: 'País del cliente.' }[vista]
  return { columnas: false, datos: todos.slice(0, MAX_GRUPOS), nota: todos.length > MAX_GRUPOS ? `${nombre} Los ${MAX_GRUPOS} primeros de ${todos.length}.` : nombre }
}
