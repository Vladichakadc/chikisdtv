// Filtros que el usuario decide conservar en cada módulo. Se guardan en este
// navegador: cada equipo o celular tiene los suyos.
const CLAVE = (modulo) => `chikisdtv:filtros:${modulo}`

// Solo pasa lo que el módulo conoce y con la misma forma: un dato viejo o
// dañado no puede romper la página
const compatible = (valor, base) => base === null || (valor !== null && typeof valor === typeof base && Array.isArray(valor) === Array.isArray(base))

// Filtros que antes eran de una sola opción: se conserva la que estaba guardada
const SIN_ELEGIR = ['ALL', 'Todos', 'todos', 'no', '']
const adaptar = (valor, base) => (!Array.isArray(base) || !['string', 'number'].includes(typeof valor) ? valor : SIN_ELEGIR.includes(valor) ? [] : [String(valor)])

// null cuando el módulo no tiene nada guardado
export function filtrosGuardados(modulo, vacios) {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE(modulo)))
    if (!g || typeof g !== 'object') return null
    return Object.fromEntries(Object.entries(vacios).map(([k, base]) => {
      const v = adaptar(g[k], base)
      return [k, k in g && compatible(v, base) ? v : base]
    }))
  } catch { return null }
}

// Valor inicial de los filtros al abrir el módulo
export const filtrosIniciales = (modulo, vacios) => filtrosGuardados(modulo, vacios) || vacios

// Marca o desmarca una opción de una selección múltiple
export const alternar = (lista, valor) => (lista.includes(valor) ? lista.filter(v => v !== valor) : [...lista, valor])

// Lo mismo desde una gráfica que junta varias opciones en “Otros”: `nombrados` son las que
// sí tienen barra propia y “Otros” marca las demás. El nombre se compara sin tildes ni mayúsculas.
const simple = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function alternarGrupo(lista, nombre, opciones, nombrados = []) {
  const de = (n) => opciones.find(o => simple(o) === simple(n))
  if (de(nombre) != null) return alternar(lista, de(nombre))
  const conBarra = nombrados.map(de)
  return alternarVarios(lista, opciones.filter(o => !conBarra.includes(o)))
}
export const alternarVarios = (lista, valores) => (valores.length && valores.every(v => lista.includes(v)) ? lista.filter(v => !valores.includes(v)) : [...new Set([...lista, ...valores])])

// El orden en que se marcaron las opciones no importa
export const mismosFiltros = (a, b) => Object.keys(a).every(k => {
  const [x, y] = [a[k], b[k]].map(v => JSON.stringify(Array.isArray(v) ? [...v].sort() : v))
  return x === y
})

// Guardar sin filtros elegidos equivale a quitar los guardados.
// Devuelve false si el navegador no deja escribir.
export function guardarFiltros(modulo, valores, vacios) {
  try {
    if (mismosFiltros(vacios, valores)) localStorage.removeItem(CLAVE(modulo))
    else localStorage.setItem(CLAVE(modulo), JSON.stringify(valores))
    return true
  } catch { return false }
}

// ── Vistas: varios juegos de filtros con nombre, también en este navegador ──
const CLAVE_VISTAS = (modulo) => `chikisdtv:vistas:${modulo}`
export const MAX_VISTAS = 12

export function vistasGuardadas(modulo, vacios) {
  try {
    const l = JSON.parse(localStorage.getItem(CLAVE_VISTAS(modulo)))
    if (!Array.isArray(l)) return []
    return l.filter(v => v && typeof v.nombre === 'string' && v.nombre && v.valores && typeof v.valores === 'object').slice(0, MAX_VISTAS)
      .map(({ nombre, valores }) => ({ nombre, valores: Object.fromEntries(Object.entries(vacios).map(([k, base]) => [k, k in valores && compatible(valores[k], base) ? valores[k] : base])) }))
  } catch { return [] }
}

// Con un nombre que ya existe se reemplaza esa vista. Devuelve la lista nueva, o null
// si el navegador no deja escribir o ya no caben más
export function guardarVista(modulo, nombre, valores, vacios) {
  const limpio = nombre.trim().slice(0, 40), lista = vistasGuardadas(modulo, vacios)
  const i = lista.findIndex(v => v.nombre.toLowerCase() === limpio.toLowerCase())
  if (!limpio || (i < 0 && lista.length >= MAX_VISTAS)) return null
  return escribirVistas(modulo, i < 0 ? [...lista, { nombre: limpio, valores }] : lista.map((v, j) => (j === i ? { nombre: limpio, valores } : v)))
}
export const quitarVista = (modulo, nombre, vacios) => escribirVistas(modulo, vistasGuardadas(modulo, vacios).filter(v => v.nombre !== nombre))

function escribirVistas(modulo, lista) {
  try {
    if (lista.length) localStorage.setItem(CLAVE_VISTAS(modulo), JSON.stringify(lista))
    else localStorage.removeItem(CLAVE_VISTAS(modulo))
    return lista
  } catch { return null }
}
