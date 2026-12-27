// Vista para inversionistas y directivos. Funciones puras sobre lo que ya
// entregan GET /dashboard-bi y /dashboard-bi/retencion: no cambian ninguna
// regla de ingresos, costos ni MRR. Siempre meses cerrados: el mes en curso está
// incompleto y haría parecer que todo cae. Se prueban en ejecutivo.test.js.
import { fmtPesos, fmtPesosCorto, fmtPct, nombreMes, sumarMesesYm } from '../pagos/lecturas'

const CAMPOS = ['ingLicencias', 'ingEquipos', 'recargas', 'impuesto', 'costoEquipos', 'ingresos', 'costos', 'ganancia']
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null)
export const variacion = (a, b) => (b > 0 ? Math.round(((a - b) / b) * 1000) / 10 : null)

export function sumar(filas) {
  const t = Object.fromEntries(CAMPOS.map(c => [c, filas.reduce((s, f) => s + (Number(f[c]) || 0), 0)]))
  return { ...t, margen: pct(t.ganancia, t.ingresos) }
}

// Del primer mes con registros al último mes cerrado, sin huecos
export function mesesCerrados(porMes = [], hoy = new Date()) {
  const mapa = new Map(porMes.map(m => [m.mes, m]))
  const inicio = [...mapa.keys()].sort()[0]
  const enCurso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`
  const filas = []
  for (let mes = inicio; mes && mes < enCurso; mes = sumarMesesYm(mes, 1)) {
    filas.push({ mrr: 0, ...Object.fromEntries(CAMPOS.map(c => [c, 0])), ...mapa.get(mes), mes })
  }
  return filas
}

const rango = (filas) => (filas.length ? `${nombreMes(filas[0].mes, { corto: true })} a ${nombreMes(filas.at(-1).mes, { corto: true })}` : '')

// Últimos 12 meses cerrados contra los 12 anteriores
export function doceMeses(porMes, hoy) {
  const filas = mesesCerrados(porMes, hoy)
  const actual = filas.slice(-12)
  const antes = filas.length >= 24 ? filas.slice(-24, -12) : null
  return {
    meses: actual.length, texto: rango(actual), textoAntes: antes && rango(antes),
    actual: sumar(actual), antes: antes && sumar(antes),
    // Cada punto suma 12 meses: quita la temporada y deja ver la tendencia
    movil: filas.slice(11).map((f, i) => { const t = sumar(filas.slice(i, i + 12)); return { mes: f.mes, ingresos: t.ingresos, ganancia: t.ganancia, margen: t.margen } }),
    mrr: actual.map(f => ({ mes: f.mes, mrr: f.mrr })),
  }
}

// Qué subió o bajó la ganancia: de los 12 meses anteriores a los últimos 12.
// Un costo que sube resta. Los pasos suman exactamente la diferencia.
export function puenteGanancia({ actual, antes }) {
  if (!antes) return []
  const pasos = [['Licencias', 'ingLicencias', 1], ['Equipos', 'ingEquipos', 1], ['Recargas', 'recargas', -1], ['4x1000', 'impuesto', -1], ['Costo equipos', 'costoEquipos', -1]]
    .map(([nombre, campo, signo]) => ({ nombre, campo, efecto: signo * (actual[campo] - antes[campo]), antes: antes[campo], ahora: actual[campo] }))
    .filter(p => p.antes || p.ahora)
  let nivel = antes.ganancia
  return [
    { nombre: 'Antes', total: true, efecto: antes.ganancia, tramo: [0, antes.ganancia] },
    ...pasos.map(p => { const desde = nivel; nivel += p.efecto; return { ...p, tramo: [desde, nivel] } }),
    { nombre: 'Ahora', total: true, efecto: actual.ganancia, tramo: [0, actual.ganancia] },
  ]
}

// Movimiento y abandono de los últimos 12 meses, según Retención. Cuántos hay hoy
// lo dice el Planificador: aquí solo están los que tienen activación registrada
export function clientes(movimientos = []) {
  const ultimos = movimientos.slice(-12)
  if (!ultimos.length) return null
  const previos = movimientos.slice(-13, -1)
  const suma = (k) => ultimos.reduce((s, m) => s + m[k], 0)
  // Ponderado: los que se fueron ÷ los que había al empezar cada mes
  const base = previos.slice(-ultimos.length).reduce((s, m) => s + m.conServicio, 0)
  const seFueron = movimientos.length > 12 ? suma('seVan') : movimientos.slice(1).reduce((s, m) => s + m.seVan, 0)
  return { llegan: suma('llegan'), seVan: suma('seVan'), abandono: pct(seFueron, base), ultimos }
}

export function titularEjecutivo(d, c) {
  const { actual: a, antes } = d
  if (!a.ingresos) return { titulo: 'Aún no hay 12 meses de ventas para resumir', detalle: null }
  const v = antes ? variacion(a.ingresos, antes.ingresos) : null
  const g = antes ? variacion(a.ganancia, antes.ganancia) : null
  const dir = (x) => `${x >= 0 ? 'crecieron' : 'cayeron'} ${fmtPct(Math.abs(x), 1)}`
  const titulo = v == null ? `En ${d.meses} meses entraron ${fmtPesosCorto(a.ingresos)} y quedaron ${fmtPesosCorto(a.ganancia)}`
    : `Los ingresos ${dir(v)} en el último año${g == null ? '' : `, y la ganancia ${g >= 0 ? 'subió' : 'bajó'} ${fmtPct(Math.abs(g), 1)}`}`
  const partes = [`De ${d.texto} entraron ${fmtPesos(a.ingresos)} y quedaron ${fmtPesos(a.ganancia)} después de recargas y equipos.`]
  if (c) partes.push(`Llegaron ${c.llegan} clientes y se fueron ${c.seVan}.`)
  return { titulo, detalle: partes.join(' ') }
}

// El paso que más movió la ganancia, en una frase
export function lecturaPuente(pasos) {
  const p = pasos.filter(x => !x.total && x.efecto).sort((a, b) => Math.abs(b.efecto) - Math.abs(a.efecto))[0]
  if (!p) return null
  const costo = ['recargas', 'impuesto', 'costoEquipos'].includes(p.campo)
  const que = { ingLicencias: 'los ingresos de licencias', ingEquipos: 'las ventas de equipos', recargas: 'el costo de las recargas', impuesto: 'el 4x1000', costoEquipos: 'el costo de los equipos vendidos' }[p.campo]
  const dif = p.ahora - p.antes
  return `Lo que más movió la ganancia fue **${que}**: ${dif >= 0 ? 'subió' : 'bajó'} **${fmtPesos(Math.abs(dif))}**${costo ? `, y eso ${dif >= 0 ? 'resta' : 'suma'} ganancia` : ''}.`.replace(/(ingresos de licencias|ventas de equipos)\*\*: (subió|bajó)/, (_, n, v) => `${n}**: ${v === 'subió' ? 'subieron' : 'bajaron'}`)
}

// Estado de resultados: los últimos tres años y los últimos 12 meses
export const FILAS_RESULTADOS = [
  ['ingLicencias', 'Licencias'], ['ingEquipos', 'Equipos'], ['ingresos', 'Ingresos', true],
  ['recargas', 'Recargas'], ['impuesto', 'Impuesto 4x1000'], ['costoEquipos', 'Equipos vendidos'], ['costos', 'Costos', true],
  ['ganancia', 'Ganancia (EBITDA)', true], ['margen', 'Margen'],
]
export function estadoResultados(porMes, porAnio, hoy) {
  const anios = [...porAnio].sort((a, b) => a.anio - b.anio).slice(-3)
  return [
    { clave: '12m', titulo: 'Últimos 12 meses', ...doceMeses(porMes, hoy).actual },
    ...anios.map(a => ({ clave: a.anio, titulo: a.parcial ? `${a.anio}*` : a.anio, parcial: a.parcial, ...sumar(porMes.filter(m => m.anio === a.anio)) })),
  ]
}
