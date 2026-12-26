// Filtros que el usuario decide conservar en cada módulo. Se guardan en este
// navegador: cada equipo o celular tiene los suyos.
const CLAVE = (modulo) => `chikisdtv:filtros:${modulo}`

// Solo pasa lo que el módulo conoce y con la misma forma: un dato viejo o
// dañado no puede romper la página
const compatible = (valor, base) => base === null || (valor !== null && typeof valor === typeof base && Array.isArray(valor) === Array.isArray(base))

// null cuando el módulo no tiene nada guardado
export function filtrosGuardados(modulo, vacios) {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE(modulo)))
    if (!g || typeof g !== 'object') return null
    return Object.fromEntries(Object.entries(vacios).map(([k, base]) => [k, k in g && compatible(g[k], base) ? g[k] : base]))
  } catch { return null }
}

// Valor inicial de los filtros al abrir el módulo
export const filtrosIniciales = (modulo, vacios) => filtrosGuardados(modulo, vacios) || vacios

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
