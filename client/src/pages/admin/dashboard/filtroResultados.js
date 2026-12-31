// Filtros de "Resultados del negocio" en el Dashboard: qué dice cada línea y
// cómo se arman las ventas de un año. Funciones puras (pruebas al lado).
import { COLOR } from '../financiero/lecturas'
import { MES_LABELS } from './biShared'

export const SIN_FILTROS = { linea: 'todas', anios: [], meses: [] }
export const LINEAS = [['todas', 'Todas'], ['licencias', 'Licencias'], ['equipos', 'Equipos']]
const NOMBRE_LINEA = { licencias: ['Licencias TV'], equipos: ['Equipos'] }

export const hayPeriodo = (f) => f.anios.length > 0 || f.meses.length > 0
export const hayFiltros = (f) => f.linea !== 'todas' || hayPeriodo(f)
// Formato que entienden /dashboard-bi/resultados y Análisis Financiero
export const aServidor = ({ linea, anios, meses }) => ({ lineas: NOMBRE_LINEA[linea] || [], anios, meses })

export const TEXTOS = {
  todas: {
    de: 'licencias y equipos', titulo: 'Ventas mes a mes', uno: 'venta', varios: 'ventas', contador: 'Ventas', incluye: 'Licencias y equipos.',
    costos: 'recargas y equipos', origenIngreso: 'Pagos y Venta de Equipos.', origenCosto: 'Costo Pantalla y Venta de Equipos.', origen: 'Pagos, Venta de Equipos y Costo Pantalla.',
  },
  licencias: {
    de: 'licencias', titulo: 'Ventas de licencias mes a mes', uno: 'pago de licencia', varios: 'pagos de licencias', contador: 'Pagos', incluye: 'Solo licencias, sin cortesías.',
    costos: 'recargas', origenIngreso: 'Pagos.', origenCosto: 'Costo Pantalla.', origen: 'Pagos y Costo Pantalla.',
  },
  equipos: {
    de: 'equipos', titulo: 'Ventas de equipos mes a mes', uno: 'equipo vendido', varios: 'equipos vendidos', contador: 'Equipos', incluye: 'Solo equipos.',
    costos: 'equipos vendidos', origenIngreso: 'Venta de Equipos.', origenCosto: 'Venta de Equipos.', origen: 'Venta de Equipos.',
  },
}

const suma = (l, k) => l.reduce((s, m) => s + (m[k] || 0), 0)
const variacion = (a, b) => (b > 0 ? Number((((a - b) / b) * 100).toFixed(1)) : null)

// Ventas de un año, mes a mes, contra el anterior. `historial`: todos los meses
// de la línea; `meses`: los elegidos en el filtro (vacío = los 12).
export function ventasDelAnio(historial, anio, { meses = [], mes = null } = {}) {
  const de = new Map(historial.map(m => [m.key, m]))
  const primero = historial[0]?.key || ''
  const enCurso = historial.find(m => m.parcial)?.key
  const ultimo = historial.at(-1)?.key || ''
  const filas = MES_LABELS.map((label, i) => ({ label, mes: i + 1 }))
    .filter(f => !meses.length || meses.includes(String(f.mes)))
    .map(({ label, mes: n }) => {
      const mm = String(n).padStart(2, '0'), key = `${anio}-${mm}`, antes = `${anio - 1}-${mm}`
      const m = de.get(key), a = de.get(antes)
      // Antes del primer registro no hay dato: no es un mes en cero
      const hayAnterior = !!primero && antes >= primero
      return {
        mes: n, label, ingresos: m?.ingresos || 0, movimientos: m?.movimientos || 0,
        ingLicencias: m?.ingLicencias || 0, ingEquipos: m?.ingEquipos || 0, pagos: m?.numVentas || 0, unidades: m?.unidades || 0,
        parcial: key === enCurso,
        // El mes en curso se compara contra lo que llevaba ese mes del año pasado el mismo día
        ingresosRef: !hayAnterior ? null : (key === enCurso ? a?.alDia || a : a)?.ingresos || 0,
        movimientosRef: !hayAnterior ? null : (key === enCurso ? a?.alDia || a : a)?.movimientos || 0,
        cerrado: key >= primero && key <= ultimo && key !== enCurso,
        ingresosAnterior: hayAnterior ? a?.ingresos || 0 : null,
        movimientosAnterior: hayAnterior ? a?.movimientos || 0 : null,
        comparable: hayAnterior && key <= ultimo,
      }
    })
  const cerrados = filas.filter(f => f.cerrado) // un mes sin ventas baja el promedio
  const conVentas = cerrados.filter(f => f.movimientos > 0)
  const hastaHoy = filas.some(f => f.comparable && f.parcial)
  const comparables = filas.filter(f => f.comparable)
  const totalIngresos = suma(filas, 'ingresos'), totalVentas = suma(filas, 'movimientos')
  const actual = mes == null ? null : filas.find(f => f.mes === mes)
  return {
    filas,
    totalIngresos, totalVentas,
    ticketPromedio: totalVentas ? Math.round(totalIngresos / totalVentas) : 0,
    promedioMensual: cerrados.length ? Math.round(suma(cerrados, 'ingresos') / cerrados.length) : 0,
    promedioVentas: cerrados.length ? Number((suma(cerrados, 'movimientos') / cerrados.length).toFixed(1)) : 0,
    // El mes en curso ya puede ser el mejor; el más bajo, no: está a medias
    mejorMes: filas.filter(f => (f.cerrado || f.parcial) && f.movimientos > 0).reduce((a, b) => (!a || b.ingresos > a.ingresos ? b : a), null),
    peorMes: conVentas.reduce((a, b) => (!a || b.ingresos < a.ingresos ? b : a), null),
    periodo: !comparables.length ? null : (comparables.length === 1 ? comparables[0].label
      : comparables.at(-1).mes - comparables[0].mes === comparables.length - 1 ? `${comparables[0].label} a ${comparables.at(-1).label}` : comparables.map(c => c.label).join(', ')) + (hastaHoy ? ', hasta hoy' : ''),
    crecimientoIngresosPct: variacion(suma(comparables, 'ingresos'), suma(comparables, 'ingresosRef')),
    crecimientoVentasPct: variacion(suma(comparables, 'movimientos'), suma(comparables, 'movimientosRef')),
    mesDetalle: actual && {
      ...actual,
      ticket: actual.movimientos ? Math.round(actual.ingresos / actual.movimientos) : 0,
      pctDelAnio: totalIngresos ? Number(((actual.ingresos / totalIngresos) * 100).toFixed(1)) : 0,
      crecimientoIngresosPct: actual.comparable ? variacion(actual.ingresos, actual.ingresosRef) : null,
      crecimientoVentasPct: actual.comparable ? variacion(actual.movimientos, actual.movimientosRef) : null,
    },
  }
}

// Varios años a la vez: cada uno con sus meses y el total de todos.
export function ventasDeAnios(historial, anios, { meses = [] } = {}) {
  const porAnio = anios.map(anio => ({ anio, ...ventasDelAnio(historial, anio, { meses }) }))
  const cerrados = porAnio.flatMap(a => a.filas.filter(m => m.cerrado).map(m => ({ ...m, anio: a.anio })))
  const totalIngresos = suma(porAnio, 'totalIngresos'), totalVentas = suma(porAnio, 'totalVentas')
  return {
    porAnio, totalIngresos, totalVentas,
    ticketPromedio: totalVentas ? Math.round(totalIngresos / totalVentas) : 0,
    promedioMensual: cerrados.length ? Math.round(suma(cerrados, 'ingresos') / cerrados.length) : 0,
    promedioVentas: cerrados.length ? Number((suma(cerrados, 'movimientos') / cerrados.length).toFixed(1)) : 0,
    mejorMes: porAnio.flatMap(a => a.filas.filter(m => m.cerrado || m.parcial).map(m => ({ ...m, anio: a.anio }))).filter(m => m.movimientos > 0).reduce((a, b) => (!a || b.ingresos > a.ingresos ? b : a), null),
  }
}

// De dónde viene el ingreso: tipos de pago (licencias), equipos, o ambos. Las
// partes siempre suman el ingreso total y cada una conserva su color.
export function composicionIngreso({ tipoPago = [], tiposEquipo = [], kpis }, linea) {
  const TIPOS = { Renovacion: ['Renovaciones', COLOR.licencias], 'Activacion Pantalla': ['Activaciones', COLOR.recargas], 'Cambio de Plan': ['Cambios de plan', COLOR.ganancia] }
  if (linea === 'equipos') {
    const colores = [COLOR.equipos, COLOR.licencias, COLOR.recargas, COLOR.ganancia]
    const partes = tiposEquipo.slice(0, 4).map((t, i) => ({ nombre: t.nombre, color: colores[i], valor: t.ingresos }))
    return [...partes, { nombre: 'Otros', color: COLOR.otros, valor: suma(tiposEquipo.slice(4), 'ingresos') }].filter(p => p.valor > 0)
  }
  return [
    ...Object.entries(TIPOS).map(([tipo, [nombre, color]]) => ({ nombre, color, valor: tipoPago.find(t => t.tipo === tipo)?.total || 0 })),
    { nombre: 'Otros pagos', color: COLOR.otros, valor: suma(tipoPago.filter(t => !TIPOS[t.tipo]), 'total') },
    { nombre: 'Equipos', color: COLOR.equipos, valor: kpis?.ingresosEquipos || 0 },
  ].filter(p => p.valor > 0)
}
