// Cálculos del Análisis de Dispositivos (ventas de equipos). Reciben las ventas
// ya filtradas. Una venta = un equipo, igual que en Venta de Equipos.
import { todayStr } from '../../../utils/dateUtils'
import { claveEquipo, unificarNombres } from '../../../utils/equipos'
import { medioDe } from '../pagos/resumenPagos'

const num = (v) => Number(v) || 0
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const nombreMesFiltro = (n) => MESES[n - 1]
export const SIN_FECHA = 'Sin fecha'
export const SIN_TIPO = 'No especificado'

// “ACTIVO” y “activo” son el mismo estado
const capital = (t) => { const s = String(t || '').trim(); return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() }
export const debeVenta = (v) => v.debe === 'SI' && num(v.saldoDebe) > 0

// Mes de la venta (AAAA-MM): de la fecha; si falta, de los campos año y mes
export function mesVenta(v) {
  if (/^\d{4}-\d{2}/.test(v.fecha || '')) return v.fecha.slice(0, 7)
  const i = MESES.indexOf(String(v.mes || '').trim().toLowerCase())
  return /^\d{4}$/.test(String(v.anio || '').trim()) && i >= 0 ? `${String(v.anio).trim()}-${String(i + 1).padStart(2, '0')}` : null
}

const MARCAS = [
  { nombre: 'Fire TV', color: '#c2500a', es: (c) => c.includes('fire') },
  { nombre: 'ONN', color: '#2a6fd6', es: (c) => c.includes('onn') },
  { nombre: 'Xiaomi', color: '#0b7a55', es: (c) => c.includes('xiaomi') },
  { nombre: 'Otras', color: '#94a3b8', es: () => true },
]

// Agrega a cada venta los datos con los que se filtra y agrupa
export function prepararVentas(ventas) {
  const tipo = unificarNombres(ventas.map(v => v.tipoFire), SIN_TIPO)
  return ventas.map(v => {
    const c = claveEquipo(v.tipoFire)
    const ym = mesVenta(v)
    return {
      ...v,
      _tipo: tipo(v.tipoFire),
      _marca: MARCAS.find(m => m.es(c)).nombre,
      _ym: ym,
      _anio: ym ? ym.slice(0, 4) : SIN_FECHA,
      _mes: ym ? MESES[Number(ym.slice(5)) - 1] : SIN_FECHA,
      _medio: medioDe(v.medioPago),
      _estado: capital(v.estado) || 'Sin estado',
      // Sin fecha de venta no se sabe si venció
      _garantia: v.garantia === 'SI' ? 'Vigente' : ym ? 'Vencida' : SIN_FECHA,
      _cobro: debeVenta(v) ? 'Debe' : 'Al día',
    }
  })
}

const CAMPOS = { tipos: '_tipo', anios: '_anio', meses: '_mes', medios: '_medio', estados: '_estado', garantias: '_garantia', cobros: '_cobro' }
export const SIN_FILTROS = Object.fromEntries(Object.keys(CAMPOS).map(k => [k, []]))

export const filtrarVentas = (ventas, filtros) =>
  ventas.filter(v => Object.entries(CAMPOS).every(([k, campo]) => !filtros[k]?.length || filtros[k].includes(v[campo])))

export function opcionesVentas(ventas) {
  const unicos = (campo) => [...new Set(ventas.map(v => v[campo]))]
  const alfabetico = (campo) => unicos(campo).sort((a, b) => a.localeCompare(b, 'es'))
  const orden = (m) => (m === SIN_FECHA ? 12 : MESES.indexOf(m))
  return {
    tipos: alfabetico('_tipo'),
    anios: unicos('_anio').sort((a, b) => (a === SIN_FECHA ? 1 : b === SIN_FECHA ? -1 : b - a)),
    meses: unicos('_mes').sort((a, b) => orden(a) - orden(b)),
    medios: alfabetico('_medio'),
    estados: alfabetico('_estado'),
    garantias: ['Vigente', 'Vencida', SIN_FECHA].filter(g => ventas.some(v => v._garantia === g)),
    cobros: alfabetico('_cobro'),
  }
}

export function resumenVentas(ventas) {
  const suma = (campo) => ventas.reduce((s, v) => s + num(v[campo]), 0)
  const ingresos = suma('precioVenta')
  const costo = suma('costo')
  const conDeuda = ventas.filter(debeVenta)
  return {
    total: ventas.length,
    activos: ventas.filter(v => v._estado === 'Activo').length,
    ingresos,
    costo,
    utilidad: ingresos - costo,
    margenPct: ingresos > 0 ? ((ingresos - costo) / ingresos) * 100 : null,
    // Sin costo registrado la utilidad queda inflada: se avisa en la tarjeta
    sinCosto: ventas.filter(v => !(num(v.costo) > 0)).length,
    ticket: ventas.length ? ingresos / ventas.length : 0,
    enGarantia: ventas.filter(v => v._garantia === 'Vigente').length,
    conDeuda: conDeuda.length,
    porCobrar: conDeuda.reduce((s, v) => s + num(v.saldoDebe), 0),
  }
}

function agrupar(ventas, campo) {
  const mapa = new Map()
  for (const v of ventas) {
    const g = mapa.get(v[campo]) || { nombre: v[campo], unidades: 0, ingresos: 0, costo: 0, ingresosConCosto: 0, conCosto: 0 }
    g.unidades += 1
    g.ingresos += num(v.precioVenta)
    if (num(v.costo) > 0) { g.costo += num(v.costo); g.ingresosConCosto += num(v.precioVenta); g.conCosto += 1 }
    mapa.set(v[campo], g)
  }
  // Utilidad y margen solo con las ventas que tienen costo registrado
  return [...mapa.values()].map(g => ({
    ...g,
    ticket: g.ingresos / g.unidades,
    utilidad: g.conCosto ? g.ingresosConCosto - g.costo : null,
    margenPct: g.conCosto && g.ingresosConCosto > 0 ? ((g.ingresosConCosto - g.costo) / g.ingresosConCosto) * 100 : null,
  }))
}

export const porTipo = (ventas) => agrupar(ventas, '_tipo').sort((a, b) => b.unidades - a.unidades || b.ingresos - a.ingresos)
export const porMedio = (ventas) => agrupar(ventas, '_medio').filter(m => m.ingresos > 0).sort((a, b) => b.ingresos - a.ingresos)
export const porAnio = (ventas) => agrupar(ventas.filter(v => v._ym), '_anio').sort((a, b) => a.nombre - b.nombre)

export function porMarca(ventas) {
  const grupos = agrupar(ventas, '_marca')
  return MARCAS.map(({ nombre, color }) => ({ ...grupos.find(g => g.nombre === nombre), nombre, color })).filter(m => m.unidades > 0)
}

export const porGarantia = (ventas) => [['Vigente', '#0b7a55'], ['Vencida', '#94a3b8'], [SIN_FECHA, '#cbd5e1']]
  .map(([nombre, color]) => ({ nombre, color, valor: ventas.filter(v => v._garantia === nombre).length }))
  .filter(g => g.valor > 0)

// ¿Los filtros dejan ver el mes en curso?
export function incluyeMesActual({ anios = [], meses = [] }, hoy = todayStr()) {
  return (!anios.length || anios.includes(hoy.slice(0, 4))) && (!meses.length || meses.includes(MESES[Number(hoy.slice(5, 7)) - 1]))
}

// Hasta dónde llega una serie: el mes en curso, salvo que lo último sea tan viejo que
// solo se verían ceros. Entonces termina en el último mes con datos
export function finDeSerie(ultimo, hasta, max) {
  if (!hasta || hasta <= ultimo) return ultimo
  const n = (ym) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7))
  return n(hasta) - n(ultimo) < max ? hasta : ultimo
}

// Últimos `max` meses con los meses en cero. `hasta`: el mes en curso, aunque aún no
// tenga ventas; sin él llega hasta la venta más reciente
export function porMes(ventas, max = 12, hasta = '') {
  const grupos = new Map(agrupar(ventas.filter(v => v._ym), '_ym').map(g => [g.nombre, g]))
  if (!grupos.size) return []
  const claves = [...grupos.keys()].sort()
  const out = []
  let [a, m] = finDeSerie(claves.at(-1), hasta, max).split('-').map(Number)
  while (out.length < max) {
    const mes = `${a}-${String(m).padStart(2, '0')}`
    if (mes < claves[0]) break
    const g = grupos.get(mes)
    out.unshift({ mes, unidades: g?.unidades || 0, ingresos: g?.ingresos || 0, costo: g?.costo || 0 })
    m -= 1
    if (m === 0) { m = 12; a -= 1 }
  }
  return out
}
