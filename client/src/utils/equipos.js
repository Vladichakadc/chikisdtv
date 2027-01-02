// Reglas comunes de los equipos (Inventario, Venta de Equipos y sus análisis):
// un mismo equipo escrito de varias formas es uno solo, y cómo se busca.
// En el servidor: server/utils/nombreEquipo.js
const sinTildes = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Nombres históricos del mismo equipo físico ("Fire TV 4KMAX" = "Fire TV 4K MAX")
const ALIAS = {
  watchonn4kchina: 'watchonnchina', firetvstickhd: 'firetvhd', firetvsticklite: 'firetvlite',
  firetvstick4k: 'firetv4k', firetvstick4kmax: 'firetv4kmax',
}
export const claveEquipo = (nombre) => {
  const base = sinTildes(nombre).replace(/[^a-z0-9]/g, '')
  return ALIAS[base] || base
}

// Devuelve una función que cambia cada nombre por la forma más usada de escribirlo
export function unificarNombres(nombres, vacio) {
  const formas = new Map()
  for (const n of nombres) {
    const nombre = String(n ?? '').trim(), c = claveEquipo(nombre)
    if (!c) continue
    if (!formas.has(c)) formas.set(c, new Map())
    formas.get(c).set(nombre, (formas.get(c).get(nombre) || 0) + 1)
  }
  const elegida = new Map([...formas].map(([c, m]) => [c, [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))[0][0]]))
  return (n) => elegida.get(claveEquipo(n)) || vacio
}

// Cada palabra escrita debe estar en algún dato, sin importar tildes, mayúsculas ni
// orden ("rojas ana"). Un serial también se encuentra con o sin espacios y guiones.
export function coincide(datos, busqueda) {
  const palabras = sinTildes(busqueda).split(/\s+/).filter(Boolean)
  if (!palabras.length) return true
  const textos = datos.map(sinTildes)
  if (palabras.every(p => textos.some(t => t.includes(p)))) return true
  const junta = palabras.join('').replace(/[^a-z0-9]/g, '')
  return junta.length >= 4 && textos.some(t => t.replace(/[^a-z0-9]/g, '').includes(junta))
}
