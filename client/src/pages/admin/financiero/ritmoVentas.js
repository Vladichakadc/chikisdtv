// "¿Las ventas aceleran o frenan?": variables del negocio de licencias por mes,
// con el que va en curso. El veredicto usa los últimos 3 meses hasta hoy
// (utils/corridos.js), así un mes a medias no parece una caída. Todo se calcula sobre sumas de meses, no promediando porcentajes:
// subir 100% y bajar 50% deja igual, pero el promedio de los dos daría +25%.
import { mesesCorridos } from '../../../utils/corridos'
import { fmtCompacto, fmtPct, fmtPesos, fmtPesosCorto, nombreMes } from '../pagos/lecturas'

const ESTABLE = 5 // menos de 5% de cambio es prácticamente igual
const dec1 = (v) => Math.round(v * 10) / 10
const fmtNum = (v) => Math.round(v).toLocaleString('es-CO')
const pesos = { formato: fmtPesos, eje: fmtPesosCorto, rotulo: fmtCompacto }
const cantidad = { formato: fmtNum, eje: fmtNum, rotulo: fmtNum }
const puntos = { formato: (v) => fmtPct(v, 1), eje: (v) => fmtPct(v), rotulo: (v) => fmtPct(v) }

// `de` recibe la suma de uno o varios meses. `costo`: sin recargas registradas
// en el tramo no se compara (la ganancia parecería del 100%).
export const VARIABLES = [
  { clave: 'ingresos', nombre: 'Ingresos', color: '#c2500a', suma: true, ...pesos, de: s => s.ing },
  { clave: 'pagos', nombre: 'Cantidad de pagos', color: '#2a6fd6', suma: true, ...cantidad, de: s => s.pagos },
  { clave: 'ticket', nombre: 'Valor por pago', color: '#7c4ddb', ...pesos, de: s => (s.pagos ? s.ing / s.pagos : null) },
  { clave: 'activaciones', nombre: 'Activaciones', color: '#0e7490', suma: true, ...cantidad, de: s => s.act },
  { clave: 'costos', nombre: 'Costos', color: '#64748b', suma: true, ...pesos, costo: true, alReves: true, de: s => s.costo },
  { clave: 'ganancia', nombre: 'Ganancia', color: '#0b7a55', suma: true, ...pesos, costo: true, de: s => s.ing - s.costo },
  { clave: 'margen', nombre: 'Margen', color: '#db2777', ...puntos, costo: true, enPuntos: true, de: s => (s.ing > 0 ? ((s.ing - s.costo) / s.ing) * 100 : null) },
]
export const variable = (clave) => VARIABLES.find(v => v.clave === clave)

const sumar = (l) => l.reduce((t, m) => ({ ing: t.ing + m.ing, costo: t.costo + m.costo, pagos: t.pagos + m.pagos, act: t.act + m.act }), { ing: 0, costo: 0, pagos: 0, act: 0 })
// En % o, para el margen, en puntos. Sin base positiva no hay porcentaje.
const cambio = (a, b, enPuntos) => (a == null || b == null ? null : enPuntos ? dec1(a - b) : b > 0 ? dec1(((a - b) / b) * 100) : null)
export const textoCambio = (v, x) => (x == null ? '—' : `${x > 0 ? '+' : ''}${v.enPuntos ? `${x.toLocaleString('es-CO')} pts` : fmtPct(x, 1)}`)

const deMes = (m) => ({ mes: m.key || m.mes, ing: m.ingLicencias || 0, costo: m.costoLicencias || 0, pagos: m.numVentas || 0, act: m.numActivaciones || 0 })
const CAMPOS = ['ingLicencias', 'costoLicencias', 'numVentas', 'numActivaciones']
function conVentas(l) {
  // Antes de la primera venta no hay dato: no es un mes en $0
  const inicio = l.findIndex(m => m.ing > 0)
  return inicio < 0 ? [] : l.slice(inicio)
}

// Cada variable, mes a mes: valor, cambios, promedio de 3 meses y suma de 12
// `alDia`: lo que llevaba ese mes el mismo día de hoy, para medir el que va en curso
function serieDe(v, todos, corridos) {
  const val = todos.map(m => v.de(m))
  const tramo = (i, n) => (i + 1 >= n && corridos.length ? v.de(sumar(corridos.filter(c => c.mes <= todos[i].mes).slice(-n))) : null)
  const esSuma = !v.enPuntos && v.clave !== 'ticket'
  const contra = (i, atras) => cambio(val[i], todos[i].parcial ? v.de(todos[i - atras].alDia) : val[i - atras], v.enPuntos)
  return todos.map((m, i) => {
    const tres = tramo(i, 3)
    return {
      mes: m.mes, valor: val[i], parcial: m.parcial,
      mensual: i ? contra(i, 1) : null,
      interanual: i >= 12 ? contra(i, 12) : null,
      media: tres == null ? null : esSuma ? tres / 3 : tres,
      movil: tramo(i, 12),
    }
  })
}

// Fase del ciclo: nivel contra el año pasado y dirección de los últimos 3 meses
function faseDe(m, a) {
  if (m == null) return null
  const sube = m > ESTABLE, baja = m < -ESTABLE
  if (a == null) return sube ? 'expansion' : baja ? 'desaceleracion' : 'estable'
  if (a < -ESTABLE) return sube ? 'recuperacion' : 'contraccion'
  if (a > ESTABLE) return baja ? 'desaceleracion' : 'expansion'
  return sube ? 'expansion' : baja ? 'desaceleracion' : 'estable'
}
export const FASES = {
  expansion: { nombre: 'Aceleran', nota: 'están creciendo', tono: 'bien' },
  recuperacion: { nombre: 'Se recuperan', nota: 'suben, pero por debajo del año pasado', tono: 'medio' },
  estable: { nombre: 'Se mantienen', nota: 'cambios de menos de 5%', tono: 'medio' },
  desaceleracion: { nombre: 'Frenan', nota: 'vienen perdiendo fuerza', tono: 'mal' },
  contraccion: { nombre: 'Se contraen', nota: 'por debajo del año pasado y sin repuntar', tono: 'mal' },
}

export function ritmoVentas(porMes = [], meses = 0, hoy = porMes.at(-1)?.key || '') {
  const todos = conVentas(porMes.filter(m => (m.key || m.mes) <= hoy).map(m => ({ ...deMes(m), parcial: !!m.parcial, alDia: deMes(m.alDia || m) })))
  const corridos = conVentas(mesesCorridos(porMes, CAMPOS, hoy).map(deMes))
  const n = corridos.length
  const recorte = (l) => (meses ? l.slice(-meses) : l)
  const tramo = (desde) => (n >= desde ? corridos.slice(n - desde, n - desde + 3) : null)
  const [ult, previos, anio] = [tramo(3), tramo(6), tramo(15)]
  const rango = (l) => l && { desde: l[0].mes, hasta: l[2].mes }
  const [sU, sP, sA] = [ult, previos, anio].map(l => l && sumar(l))
  const contra = (v, s) => (!s || (v.costo && !(s.costo > 0 && sU.costo > 0)) ? null : cambio(v.de(sU), v.de(s), v.enPuntos))
  const tablero = !ult ? [] : VARIABLES.map(v => ({ ...v, ahora: v.costo && !(sU.costo > 0) ? null : v.de(sU), reciente: contra(v, sP), anual: contra(v, sA) }))
  const ing = tablero[0]

  // Por qué cambió el ingreso: más o menos pagos, o pagos más grandes o pequeños.
  // Reparto simétrico: los dos efectos suman exactamente la diferencia.
  let causa = null
  if (sP?.pagos && sU?.pagos) {
    const [p0, p1] = [sP.ing / sP.pagos, sU.ing / sU.pagos]
    const porPagos = Math.round((sU.pagos - sP.pagos) * (p0 + p1) / 2)
    causa = { total: sU.ing - sP.ing, porPagos, porValor: sU.ing - sP.ing - porPagos, pagos: [sP.pagos, sU.pagos], valor: [p0, p1] }
  }
  const visibles = recorte(todos)
  const completos = visibles.filter(m => !m.parcial)
  const promedio = completos.length ? sumar(completos).ing / completos.length : 0
  return {
    meses: visibles.map(m => m.mes),
    serie: (clave) => recorte(serieDe(variable(clave), todos, corridos)),
    tablero, causa, ultimos: rango(ult), previos: rango(previos), anio: rango(anio),
    fase: ing ? faseDe(ing.reciente, ing.anual) : null,
    // Cuánto se aleja un mes cualquiera del promedio del período
    vaiven: completos.length >= 3 && promedio > 0 ? Math.round((completos.reduce((s, m) => s + Math.abs(m.ing - promedio), 0) / completos.length / promedio) * 100) : null,
  }
}

// Varias variables con unidades distintas en un solo eje: promedio de 3 meses
// de cada una, con el primer mes visible como 100
export function compararVariables(r, claves) {
  const usadas = [], sinBase = []
  const filas = r.meses.map(mes => ({ mes }))
  for (const clave of claves) {
    const serie = r.serie(clave), inicio = serie.findIndex(m => m.media != null)
    const base = serie[inicio]?.media
    if (!(base > 0)) { sinBase.push(variable(clave)); continue }
    usadas.push(variable(clave))
    serie.forEach((m, i) => { filas[i][clave] = m.media == null ? null : dec1((m.media / base) * 100) })
  }
  return { filas: filas.filter(f => usadas.some(v => f[v.clave] != null)), usadas, sinBase }
}

export const nombreTramo = (t) => `${nombreMes(t.desde, { corto: true, conAnio: t.desde.slice(0, 4) !== t.hasta.slice(0, 4) })} a ${nombreMes(t.hasta, { corto: true })}`
const masMenos = (p) => (p === 0 ? 'lo mismo' : `${fmtPct(Math.abs(p), 1)} ${p > 0 ? 'más' : 'menos'}`)

export function leerRitmo(r) {
  if (!r.fase) return 'Hacen falta seis meses con ventas para saber si aceleran o frenan.'
  const de = (clave) => r.tablero.find(v => v.clave === clave)
  const ing = de('ingresos'), gan = de('ganancia'), cos = de('costos'), mar = de('margen'), { causa } = r
  const fase = FASES[r.fase]
  let t = `**Las ventas ${fase.nombre.toLowerCase()}**: de ${nombreTramo(r.ultimos)}, hasta hoy, entraron ${fmtPesos(ing.ahora)}, ${masMenos(ing.reciente)} que en los tres meses anteriores`
  t += ing.anual == null ? '.' : ` y ${masMenos(ing.anual)} que en los mismos meses del año pasado.`
  if (causa && Math.abs(ing.reciente) > ESTABLE) {
    const principal = Math.abs(causa.porPagos) >= Math.abs(causa.porValor)
    const sube = (v) => (v > 0 ? 'subió' : 'bajó')
    t += principal
      ? ` La causa principal es la **cantidad de pagos**, que ${sube(causa.porPagos)} de ${fmtNum(causa.pagos[0])} a ${fmtNum(causa.pagos[1])}.`
      : ` La causa principal es el **valor de cada pago**, que ${sube(causa.porValor)} de ${fmtPesos(causa.valor[0])} a ${fmtPesos(causa.valor[1])}.`
  }
  if (cos.reciente != null && ing.reciente != null) {
    const a = cos.reciente - ing.reciente
    t += Math.abs(a) <= ESTABLE ? ' Los costos se movieron casi al mismo ritmo que los ingresos'
      : a > 0 ? ' **Los costos pesan más que antes frente a los ingresos**' : ' Los ingresos van mejor que los costos'
    t += mar.reciente == null ? '.' : `: el margen quedó en ${fmtPct(mar.ahora, 1)} (${textoCambio(mar, mar.reciente)})${gan.ahora < 0 ? ' y el trimestre dejó pérdida' : ''}.`
  }
  if (r.vaiven >= 25) t += ` Un mes se aleja en promedio ${r.vaiven}% de lo normal, así que un solo mes alto o bajo no marca tendencia.`
  return t
}
