// Cálculos del Análisis de Inventario. Todos reciben las filas ya filtradas:
// tarjetas, gráficas y tabla salen siempre de los mismos equipos.
import { estadoVisible } from './resumenInventario'
import { claveEquipo, unificarNombres } from '../../../utils/equipos'
import { finDeSerie } from '../dispositivos/analisisDispositivos'

const num = (v) => Number(v) || 0
const unidadesDe = (r) => Number(r.cantidad) || 1
const mesDe = (fecha) => (/^\d{4}-\d{2}/.test(fecha || '') ? fecha.slice(0, 7) : null)

export const SIN_PROVEEDOR = 'Sin proveedor'
export const SIN_FECHA = 'Sin fecha'
export const OTRO_ESTADO = 'Otro estado'

// Color fijo por estado (no cambia al filtrar), validado para daltonismo
export const ESTADOS = [
  { nombre: 'En Bodega', color: '#0b7a55' },
  { nombre: 'Vendido', color: '#2a6fd6' },
  { nombre: 'Averiado', color: '#c2500a' },
  { nombre: 'En Garantía', color: '#7c4ddb' },
  { nombre: OTRO_ESTADO, color: '#94a3b8' },
]

// Un equipo o un proveedor escrito de varias formas es uno solo: toma la más usada
export function prepararInventario(filas) {
  const ref = unificarNombres(filas.map(r => r.descripcion), 'Sin referencia'), prov = unificarNombres(filas.map(r => r.proveedor), SIN_PROVEEDOR)
  return filas.map(r => ({ ...r, _ref: ref(r.descripcion), _prov: prov(r.proveedor) }))
}
export const referenciaDe = (r) => r._ref || (r.descripcion || '').trim() || 'Sin referencia'
export const proveedorDe = (r) => r._prov || (r.proveedor || '').trim() || SIN_PROVEEDOR
export const mesCompraDe = (r) => mesDe(r.fechaCompra) || SIN_FECHA

const simple = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
function estadoGrafica(r) {
  const e = simple(estadoVisible(r))
  return ESTADOS.find(x => simple(x.nombre) === e)?.nombre || OTRO_ESTADO
}

export function filtrarInventario(filas, { estados = [], referencias = [], proveedores = [], meses = [] }) {
  const pasa = (lista, valor) => !lista.length || lista.includes(valor)
  // Por clave: un filtro guardado con otra forma de escribir el equipo sigue sirviendo
  const [refs, provs] = [referencias, proveedores].map(l => l.map(claveEquipo))
  return filas.filter(r => pasa(estados, estadoVisible(r)) && pasa(refs, claveEquipo(referenciaDe(r)))
    && pasa(provs, claveEquipo(proveedorDe(r))) && pasa(meses, mesCompraDe(r)))
}

export function opcionesFiltros(filas) {
  const unicos = (fn) => [...new Set(filas.map(fn))].sort((a, b) => a.localeCompare(b, 'es'))
  const meses = unicos(mesCompraDe).filter(m => m !== SIN_FECHA).reverse()
  if (filas.some(r => mesCompraDe(r) === SIN_FECHA)) meses.push(SIN_FECHA)
  return { estados: unicos(estadoVisible), referencias: unicos(referenciaDe), proveedores: unicos(proveedorDe), meses }
}

export function porEstado(filas) {
  return ESTADOS.map(e => {
    const propias = filas.filter(r => estadoGrafica(r) === e.nombre)
    return {
      ...e,
      unidades: propias.reduce((s, r) => s + unidadesDe(r), 0),
      inversion: propias.reduce((s, r) => s + num(r.costoTotalCOP), 0),
    }
  }).filter(e => e.unidades > 0)
}

// Margen = ganancia ÷ costo, ponderado por unidades y solo con costo y precio
const margen = (costo, venta) => (costo > 0 ? ((venta - costo) / costo) * 100 : null)

export function porReferencia(filas) {
  const mapa = new Map()
  for (const r of filas) {
    const referencia = referenciaDe(r)
    if (!mapa.has(referencia)) {
      mapa.set(referencia, { referencia, unidades: 0, inversion: 0, capital: 0, ganancia: 0, costoConPrecio: 0, ventaConPrecio: 0, ...Object.fromEntries(ESTADOS.map(e => [e.nombre, 0])) })
    }
    const g = mapa.get(referencia)
    const u = unidadesDe(r)
    const estado = estadoGrafica(r)
    g.unidades += u
    g[estado] += u
    g.inversion += num(r.costoTotalCOP)
    if (estado === 'En Bodega') { g.capital += num(r.costoTotalCOP); g.ganancia += num(r.ganancia) }
    if (num(r.costoUniCOP) > 0 && num(r.precioSugerido) > 0) {
      g.costoConPrecio += num(r.costoUniCOP) * u
      g.ventaConPrecio += num(r.precioSugerido) * u
    }
  }
  return [...mapa.values()]
    .map(g => ({ ...g, margenPct: margen(g.costoConPrecio, g.ventaConPrecio) }))
    .sort((a, b) => b.inversion - a.inversion || b.unidades - a.unidades)
}

export function porProveedor(filas) {
  const mapa = new Map()
  for (const r of filas) {
    const proveedor = proveedorDe(r)
    const g = mapa.get(proveedor) || { proveedor, unidades: 0, inversion: 0 }
    g.unidades += unidadesDe(r)
    g.inversion += num(r.costoTotalCOP)
    mapa.set(proveedor, g)
  }
  return [...mapa.values()].sort((a, b) => b.inversion - a.inversion)
}

// Unidades compradas y vendidas por mes, sin saltarse los meses en cero. `hasta`: el
// mes en curso, aunque aún no tenga movimientos
export function porMes(filas, maxMeses = 12, hasta = '') {
  const mapa = new Map()
  const sumar = (mes, clave, u) => {
    if (!mes) return
    if (!mapa.has(mes)) mapa.set(mes, { compradas: 0, vendidas: 0 })
    mapa.get(mes)[clave] += u
  }
  for (const r of filas) {
    sumar(mesDe(r.fechaCompra), 'compradas', unidadesDe(r))
    if (r.venta) sumar(mesDe(r.venta.fecha), 'vendidas', unidadesDe(r))
  }
  if (!mapa.size) return []
  const claves = [...mapa.keys()].sort()
  const out = []
  let [a, m] = finDeSerie(claves.at(-1), hasta, maxMeses).split('-').map(Number)
  while (out.length < maxMeses) {
    const mes = `${a}-${String(m).padStart(2, '0')}`
    if (mes < claves[0]) break
    out.unshift({ mes, compradas: 0, vendidas: 0, ...mapa.get(mes) })
    m -= 1
    if (m === 0) { m = 12; a -= 1 }
  }
  return out
}

export const diasEntre = (desde, hasta) => Math.max(0, Math.round((Date.parse(hasta) - Date.parse(desde)) / 86400000))

const TRAMOS = [['0 a 30 días', 30], ['31 a 90 días', 90], ['91 a 180 días', 180], ['Más de 180 días', Infinity]]

// Cuánto tiempo lleva en bodega lo que no se ha vendido
export function antiguedadBodega(filas, hoy) {
  const bodega = filas.filter(r => estadoGrafica(r) === 'En Bodega')
  const tramos = [...TRAMOS.map(([tramo]) => tramo), SIN_FECHA].map(tramo => ({ tramo, unidades: 0, capital: 0 }))
  let dias = 0; let conFecha = 0
  for (const r of bodega) {
    const u = unidadesDe(r)
    let i = TRAMOS.length
    if (mesDe(r.fechaCompra)) {
      const d = diasEntre(r.fechaCompra, hoy)
      i = TRAMOS.findIndex(([, tope]) => d <= tope)
      dias += d * u; conFecha += u
    }
    tramos[i].unidades += u
    tramos[i].capital += num(r.costoTotalCOP)
  }
  return {
    hay: bodega.length > 0,
    tramos: tramos.filter(t => t.tramo !== SIN_FECHA || t.unidades > 0),
    diasPromedio: conFecha ? Math.round(dias / conFecha) : null,
  }
}

const COMPONENTES = [
  ['Equipo (USD)', '#2a6fd6', (r) => num(r.costoUnitarioUSD) * num(r.trm)],
  ['Envío (USD)', '#c2500a', (r) => num(r.envioUSD) * num(r.trm)],
  ['Impuestos (USD)', '#7c4ddb', (r) => num(r.impuestosUSD) * num(r.trm)],
  ['Transporte (COP)', '#0b7a55', (r) => num(r.transporteCOP)],
]

// De qué se compone el costo de lo importado (solo equipos con costo USD y TRM)
export function composicionCosto(filas) {
  const importadas = filas.filter(r => num(r.costoUnitarioUSD) > 0 && num(r.trm) > 0)
  return {
    equipos: importadas.reduce((s, r) => s + unidadesDe(r), 0),
    partes: COMPONENTES
      .map(([nombre, color, fn]) => ({ nombre, color, valor: importadas.reduce((s, r) => s + fn(r) * unidadesDe(r), 0) }))
      .filter(p => p.valor > 0),
  }
}
