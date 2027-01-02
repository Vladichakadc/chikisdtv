// Promedio para la línea de referencia de una gráfica por mes, y de qué lado queda
// cada columna. El mes en curso no cuenta ni se juzga: todavía no termina.
import { todayStr } from './dateUtils'

const MINIMO = 3 // con menos meses completos un promedio no dice nada
export const enCurso = (d, hoy = todayStr()) => !!d.parcial || d.mes === hoy.slice(0, 7)

export function promedioDe(datos, valor, hoy = todayStr()) {
  const completos = datos.filter(d => !enCurso(d, hoy) && d[valor] != null)
  return completos.length >= MINIMO ? completos.reduce((s, d) => s + (Number(d[valor]) || 0), 0) / completos.length : null
}

// `malo`: 'abajo' (ventas) o 'arriba' (costos). Igual al promedio nunca es malo
export const esMalo = (v, promedio, malo) => promedio != null && v != null && (malo === 'arriba' ? v > promedio : v < promedio)

// Elegir un mes de una gráfica: año y mes quedan en los filtros; tocarlo otra vez los quita
export function alternarMes(filtros, ym, nombreMes) {
  const anio = ym.slice(0, 4), mes = nombreMes(Number(ym.slice(5, 7)))
  const ya = filtros.anios.length === 1 && filtros.anios[0] === anio && filtros.meses.length === 1 && String(filtros.meses[0]) === String(mes)
  return { ...filtros, anios: ya ? [] : [anio], meses: ya ? [] : [mes] }
}
