// Centro de operaciones (NOC) de Fallas y Soporte: qué está caído, qué tan grave
// es y cómo viene el servicio. Sobre los datos de GET /admin/fallas-cuenta. Las
// fallas solo tienen fecha, no hora: todo se mide en días. Se prueba en noc.test.js.
import { VENTANA, contar, dias, diasEnResolver, pantallasDe, porCuenta } from './resumen'

export const DIAS_SERVICIO = 30
export const SEMANAS = 12
export const SEMANAS_MAPA = 16
const TARDE = 2 // desde cuántos días abierta sube de gravedad la de un solo cliente

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const mover = (fecha, n) => { const [a, m, d] = fecha.split('-').map(Number); return iso(new Date(a, m - 1, d + n)) }
const lunesDe = (fecha) => { const [a, m, d] = fecha.split('-').map(Number); return mover(fecha, -((new Date(a, m - 1, d).getDay() + 6) % 7)) }
// Lo del internet o el equipo de una persona no es caída del servicio; si tumbó
// la cuenta completa, sí
export const delServicio = (f) => f.origen !== 'cliente' || !f.idPantalla

// ── Gravedad de una falla abierta ──
export const GRAVEDAD = { 1: 'Crítica', 2: 'Alta', 3: 'Media' }
export function gravedad(f, abiertas, hoy) {
  if (!f.idPantalla) return 1
  const enLaCuenta = new Set(abiertas.filter(x => x.cuentaId === f.cuentaId && delServicio(x)).map(x => x.idPantalla)).size
  return dias(f.fecha, hoy) >= TARDE || (delServicio(f) && enLaCuenta > 1) ? 2 : 3
}

// ── Disponibilidad ── De todas las pantallas en uso, qué parte tuvo servicio cada
// día. El día que empieza la falla cuenta completo y el que se arregla no.
export function disponibilidad(fallas, pantallas, hoy, cuantos = DIAS_SERVICIO) {
  const total = pantallas.reduce((s, p) => s + p.pantallas, 0), propias = fallas.filter(delServicio)
  if (!total) return { total, dias: [], pct: null }
  const l = Array.from({ length: cuantos }, (_, i) => {
    const fecha = mover(hoy, i - cuantos + 1)
    const sin = Math.min(total, pantallasDe(propias.filter(f => f.fecha <= fecha && (!f.solucionada || f.solucionada > fecha || f.fecha === fecha))))
    return { fecha, sin, pct: Math.round((1 - sin / total) * 1000) / 10 }
  })
  return { total, dias: l, pct: Math.round((1 - l.reduce((s, d) => s + d.sin, 0) / (total * cuantos)) * 10000) / 100 }
}

// ── Mapa de cuentas ── Una casilla por cuenta padre. Toda falla abierta marca su
// cuenta, también la del internet o el equipo de un cliente (esa no baja la disponibilidad)
export const ESTADOS = { caida: 'Caída', reportes: 'Con reportes', vigilar: 'En vigilancia', normal: 'Normal' }
export function saludCuentas({ cuentas, fallas, pantallas, hoy }) {
  const resumen = new Map(porCuenta(fallas, pantallas, hoy).map(c => [c.cuentaId, c]))
  return cuentas.map((cuentaId) => {
    const abiertas = fallas.filter(f => f.cuentaId === cuentaId && !f.solucionada), c = resumen.get(cuentaId)
    return {
      cuentaId, abiertas: abiertas.length, tipos: contar(abiertas, 'tipo', 'Otra').map(t => ({ nombre: t.nombre, n: t.reportes })), recientes: c?.recientes || 0, pantallas: pantallas.filter(p => p.cuentaId === cuentaId).reduce((s, p) => s + p.pantallas, 0),
      estado: abiertas.some(f => !f.idPantalla) ? 'caida' : abiertas.length ? 'reportes' : c?.problematica ? 'vigilar' : 'normal',
    }
  })
}

// Un color por tipo de falla abierta. Cada tipo busca siempre el mismo según su lugar
// en la lista de tipos; si ya está tomado, el siguiente libre. Sin libres, gris.
export const COLORES_FALLA = ['#f43f5e', '#f59e0b', '#a78bfa', '#22d3ee', '#f472b6', '#a3e635', '#60a5fa', '#fb923c']
export const COLOR_OTRAS = '#cbd5e1'
export function coloresDeFallas(cuentas, tipos = []) {
  const n = new Map()
  for (const t of cuentas.flatMap(c => c.tipos)) n.set(t.nombre, (n.get(t.nombre) || 0) + t.n)
  const lugar = (t) => (tipos.includes(t) ? tipos.indexOf(t) : tipos.length), libres = new Set(COLORES_FALLA)
  return [...n].sort((a, b) => lugar(a[0]) - lugar(b[0])).map(([nombre, k]) => {
    const giro = COLORES_FALLA.map((_, i) => COLORES_FALLA[(lugar(nombre) + i) % COLORES_FALLA.length])
    const color = giro.find(c => libres.has(c)) || COLOR_OTRAS
    libres.delete(color)
    return { nombre, n: k, color }
  })
}

// ── Mapa de calor ── Semanas completas, de lunes a domingo
export function mapaDeCalor(fallas, hoy, semanas = SEMANAS_MAPA) {
  const inicio = mover(lunesDe(hoy), -7 * (semanas - 1)), cuenta = new Map()
  for (const f of fallas) cuenta.set(f.fecha, (cuenta.get(f.fecha) || 0) + 1)
  const l = Array.from({ length: semanas }, (_, s) => Array.from({ length: 7 }, (_, d) => { const fecha = mover(inicio, s * 7 + d); return fecha > hoy ? { fecha, n: null } : { fecha, n: cuenta.get(fecha) || 0 } }))
  return { semanas: l, max: Math.max(0, ...l.flat().map(d => d.n || 0)) }
}

// ── Entran y se arreglan, por semana, y cuántas quedan pendientes ──
export function flujo(fallas, hoy, semanas = SEMANAS) {
  const lunes = lunesDe(hoy)
  return Array.from({ length: semanas }, (_, i) => {
    const desde = mover(lunes, (i - semanas + 1) * 7), hasta = mover(desde, 6), en = (f) => f && f >= desde && f <= hasta
    return { desde, hasta, parcial: hasta >= hoy, entran: fallas.filter(f => en(f.fecha)).length, arregladas: fallas.filter(f => en(f.solucionada)).length, pendientes: fallas.filter(f => f.fecha <= hasta && (!f.solucionada || f.solucionada > hasta)).length }
  })
}

export function eventos(fallas, cuantos = 10) {
  const quien = (f) => f.cliente || `Cuenta ${f.cuentaId}`
  return fallas.flatMap(f => [{ id: `a${f.id}`, fecha: f.fecha, cierra: false, quien: quien(f), tipo: f.tipo }, ...(f.solucionada ? [{ id: `c${f.id}`, fecha: f.solucionada, cierra: true, quien: quien(f), tipo: f.tipo }] : [])])
    .sort((a, b) => (a.fecha === b.fecha ? b.cierra - a.cierra : a.fecha < b.fecha ? 1 : -1)).slice(0, cuantos)
}

export function centro(datos) {
  const { fallas, pantallas, hoy } = datos, todas = fallas.filter(f => !f.solucionada)
  const abiertas = todas.map(f => ({ ...f, nivel: gravedad(f, todas, hoy), edad: dias(f.fecha, hoy) })).sort((a, b) => a.nivel - b.nivel || b.edad - a.edad)
  const cuentas = saludCuentas(datos), recientes = fallas.filter(f => dias(f.fecha, hoy) < VENTANA), caidas = cuentas.filter(c => c.estado === 'caida').length
  const ultima = fallas.map(f => f.fecha).sort().at(-1)
  return {
    abiertas, cuentas, caidas, afectadas: pantallasDe(todas), sinAvisar: todas.filter(f => !f.avisados).length,
    estado: caidas ? 'incidente' : abiertas.length ? 'reportes' : 'normal',
    servicio: disponibilidad(fallas, pantallas, hoy), reparacion: diasEnResolver(recientes), sinFallas: abiertas.length || !ultima ? null : dias(ultima, hoy),
    calor: mapaDeCalor(fallas, hoy), flujo: flujo(fallas, hoy), eventos: eventos(fallas),
    tipos: contar(recientes, 'tipo', 'Otra').slice(0, 5), recientes: recientes.length,
    peores: porCuenta(fallas, pantallas, hoy).filter(c => c.recientes > 0).slice(0, 5),
  }
}
