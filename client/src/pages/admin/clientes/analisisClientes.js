// Cálculos del Análisis de Clientes. Parten de las filas unidas con el estado
// del servicio (resumenClientes.js) y ya filtradas.
import { ESTADOS } from './resumenClientes'
import { SIN_CANAL } from '../../../config/canales'

const txt = (v) => String(v ?? '').trim()
const clave = (v) => txt(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export const SIN_CIUDAD = 'Sin ciudad'
export const NUNCA = 'Nunca'

// "Bogota", "bogotá" y "Bogotá" son lo mismo: se muestra la forma más usada
function etiquetador(filas, campo, vacio) {
  const formas = new Map()
  for (const r of filas) {
    const c = clave(r[campo])
    if (!c) continue
    if (!formas.has(c)) formas.set(c, new Map())
    formas.get(c).set(txt(r[campo]), (formas.get(c).get(txt(r[campo])) || 0) + 1)
  }
  const nombre = new Map([...formas].map(([c, m]) => [c, [...m].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0], 'es'))[0][0]]))
  return (r) => nombre.get(clave(r[campo])) || vacio
}

export function prepararClientes(filas) {
  const pais = etiquetador(filas, 'pais', 'Sin país')
  const ciudad = etiquetador(filas, 'ciudad', SIN_CIUDAD)
  const tipo = etiquetador(filas, 'tipoCliente', 'Sin tipo')
  const nombres = new Map(filas.map(r => [txt(r.customerId), [r.nombre, r.apellido].map(txt).filter(Boolean).join(' ')]))
  const repetidos = new Map()
  for (const n of nombres.values()) repetidos.set(n, (repetidos.get(n) || 0) + 1)
  // Con nombres repetidos se agrega el ID para no confundir a dos personas
  const nombreDe = (id) => {
    const n = nombres.get(id)
    return !n ? `ID ${id}` : repetidos.get(n) > 1 ? `${n} (${id})` : n
  }
  return filas.map(r => ({
    ...r,
    _nombre: nombreDe(txt(r.customerId)),
    _estado: ESTADOS[r.estadoServicio].nombre,
    _tipo: tipo(r),
    _pais: pais(r),
    _ciudad: ciudad(r),
    _genero: { F: 'Femenino', M: 'Masculino' }[txt(r.genero).toUpperCase()] || 'Sin dato',
    _referido: txt(r.referido) ? 'Con referido' : 'Sin referido',
    // El campo guarda el ID de quien lo trajo; si es un texto se respeta
    _referidoPor: !txt(r.referido) ? null : nombres.has(txt(r.referido)) ? nombreDe(txt(r.referido)) : txt(r.referido),
  }))
}

const CAMPOS = { estados: '_estado', tipos: '_tipo', paises: '_pais', ciudades: '_ciudad', generos: '_genero', referidos: '_referido', canales: 'canalLlegada' }
export const SIN_FILTROS = Object.fromEntries(Object.keys(CAMPOS).map(k => [k, []]))

export const filtrarClientes = (filas, filtros) =>
  filas.filter(r => Object.entries(CAMPOS).every(([k, campo]) => !filtros[k]?.length || filtros[k].includes(r[campo])))

export function opcionesClientes(filas) {
  const unicos = (campo) => [...new Set(filas.map(r => r[campo]))]
  const orden = Object.values(ESTADOS).map(e => e.nombre)
  // Los valores vacíos ("Sin…") van al final de la lista
  const alfabetico = (campo) => unicos(campo).sort((a, b) => a.startsWith('Sin ') - b.startsWith('Sin ') || a.localeCompare(b, 'es'))
  return Object.fromEntries(Object.entries(CAMPOS).map(([k, campo]) =>
    [k, k === 'estados' ? unicos(campo).sort((a, b) => orden.indexOf(a) - orden.indexOf(b)) : alfabetico(campo)]))
}

export function agrupar(filas, campo) {
  const mapa = new Map()
  for (const r of filas) {
    const g = mapa.get(r[campo]) || { nombre: r[campo], clientes: 0, conServicio: 0, pantallas: 0, recaudo: 0, ...Object.fromEntries(Object.values(ESTADOS).map(e => [e.nombre, 0])) }
    g.clientes += 1
    g[r._estado] += 1
    if (r.estadoServicio !== 'sin_servicio') g.conServicio += 1
    g.pantallas += r.pantallas || 0
    g.recaudo += r.recaudo12m || 0
    mapa.set(r[campo], g)
  }
  return [...mapa.values()].sort((a, b) => b.clientes - a.clientes || a.nombre.localeCompare(b.nombre, 'es'))
}

export const porEstado = (filas) => {
  const grupos = agrupar(filas, '_estado')
  return Object.values(ESTADOS).map(({ nombre, color }) => ({ ...grupos.find(g => g.nombre === nombre), nombre, color })).filter(g => g.clientes > 0)
}

// Color fijo por tipo; los no reconocidos se juntan
const TIPOS = [['Final', '#0b7a55'], ['Individual', '#2a6fd6'], ['Revendedor', '#c2500a'], ['Familiar', '#7c4ddb']]
const OTRO_TIPO = 'Otro o sin tipo'
export function porTipo(filas) {
  const de = (t) => TIPOS.find(([n]) => clave(n) === clave(t))?.[0] || OTRO_TIPO
  const grupos = agrupar(filas.map(r => ({ ...r, _t: de(r._tipo) })), '_t')
  return [...TIPOS, [OTRO_TIPO, '#94a3b8']].map(([nombre, color]) => ({ ...grupos.find(g => g.nombre === nombre), nombre, color })).filter(g => g.clientes > 0)
}

const TRAMOS = [['0 a 30 días', 30], ['31 a 60 días', 60], ['61 a 90 días', 90], ['91 a 180 días', 180], ['Más de 180 días', Infinity]]
export function porUltimoPago(filas) {
  const out = [...TRAMOS.map(([tramo]) => tramo), NUNCA].map(tramo => ({ tramo, clientes: 0 }))
  for (const r of filas) out[r.diasSinPagar == null ? TRAMOS.length : TRAMOS.findIndex(([, tope]) => r.diasSinPagar <= tope)].clientes += 1
  return out
}

export function mejoresClientes(filas, n = 10) {
  const total = filas.reduce((s, r) => s + (r.recaudo12m || 0), 0)
  const top = filas.filter(r => r.recaudo12m > 0).sort((a, b) => b.recaudo12m - a.recaudo12m).slice(0, n)
    .map(r => ({ id: r.customerId, nombre: r._nombre, recaudo: r.recaudo12m, pantallas: r.pantallas, pct: (r.recaudo12m / total) * 100 }))
  return { top, pct: total ? top.reduce((s, r) => s + r.pct, 0) : null }
}

export const quienRefiere = (filas) => agrupar(filas.filter(r => r._referidoPor), '_referidoPor')

// ¿Qué medio funciona? No basta con traer clientes: importa cuántos siguen con
// servicio y cuánto pagan. Los que no tienen el dato no entran en la comparación.
export const porCanal = (filas) => agrupar(filas.filter(r => r.canalLlegada !== SIN_CANAL), 'canalLlegada')
  .map(g => ({ ...g, pctServicio: (g.conServicio / g.clientes) * 100, porCliente: g.recaudo / g.clientes }))
