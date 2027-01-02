// Lecturas del calendario del mes (GET /admin/dashboard-bi/calendario)
import { fmtCompacto, fmtPesos, nombreMes } from './lecturas'

const plural = (n, uno, varios) => `${n.toLocaleString('es-CO')} ${n === 1 ? uno : varios}`
// Cada medida: cuánto vale un día, cómo se escribe en la celda y completo, y su color
export const MEDIDAS = {
  vencen: { nombre: 'Vencimientos', de: (d) => d.vencen.length, corto: String, largo: (v) => plural(v, 'plan vence', 'planes vencen'), total: (v) => plural(v, 'plan', 'planes'), rgb: '194,80,10', vacio: 'No vence ningún plan' },
  pagos: { nombre: 'Pagos', de: (d) => d.ingresos, corto: fmtCompacto, largo: fmtPesos, total: fmtPesos, rgb: '11,122,85', vacio: 'No hay pagos' },
  fallas: { nombre: 'Fallas', de: (d) => d.fallas.length, corto: String, largo: (v) => plural(v, 'falla', 'fallas'), total: (v) => plural(v, 'falla', 'fallas'), rgb: '185,28,28', vacio: 'No hay fallas' },
}
// Los pagos de una sola línea; con "todas" el mes queda como llegó
export const soloLinea = (d, linea) => (linea === 'todas' ? d : {
  ...d, dias: d.dias.map(x => { const pagos = x.pagos.filter(p => p.linea === linea); return { ...x, pagos, ingresos: pagos.reduce((s, p) => s + p.monto, 0) } }),
})
export const moverMes = (mes, n) => { const [a, m] = mes.split('-').map(Number), d = new Date(a, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }
export const diaLargo = (f) => new Date(`${f}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')

// Semanas de lunes a domingo; null fuera del mes
export function semanas(dias) {
  const antes = (new Date(`${dias[0].fecha}T12:00:00`).getDay() + 6) % 7, celdas = [...Array(antes).fill(null), ...dias]
  while (celdas.length % 7) celdas.push(null)
  return Array.from({ length: celdas.length / 7 }, (_, i) => celdas.slice(i * 7, i * 7 + 7))
}

// Un solo color, de claro a oscuro. El texto pasa a blanco cuando el fondo lo pide
export function colorDia(valor, max, rgb) {
  if (!valor) return { background: '#f8fafc', color: '#64748b' }
  const fuerza = 0.14 + 0.86 * (valor / max)
  return { background: `rgba(${rgb},${fuerza.toFixed(2)})`, color: fuerza > 0.72 ? '#fff' : '#0f172a' }
}

export function lecturaCalendario({ dias, hoy, mes }, medida) {
  const m = MEDIDAS[medida], nombre = nombreMes(mes), total = dias.reduce((s, d) => s + m.de(d), 0)
  if (!total) return `${m.vacio} en ${nombre}.`
  const max = Math.max(...dias.map(m.de)), picos = dias.filter(d => m.de(d) === max)
  const pico = picos.length === 1 ? `El día con más es el ${diaLargo(picos[0].fecha)}: ${m.largo(max)}.` : `Hay ${picos.length} días empatados con más: ${m.largo(max)} en cada uno.`
  if (medida !== 'vencen' || mes !== hoy.slice(0, 7)) return pico
  const fin = new Date(`${hoy}T12:00:00`); fin.setDate(fin.getDate() + 6)
  const hasta = fin.toLocaleDateString('en-CA'), semana = dias.filter(d => d.fecha >= hoy && d.fecha <= hasta).reduce((s, d) => s + d.vencen.length, 0)
  return `${pico} De hoy en 7 días ${semana === 1 ? 'vence 1 plan' : `vencen ${semana} planes`}${hasta.slice(0, 7) === mes ? '' : ', contando solo este mes'}.`
}
