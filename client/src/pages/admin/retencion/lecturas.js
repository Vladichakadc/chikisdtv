// Lecturas en español claro del Análisis de Retención. Funciones puras: se
// prueban en lecturas.test.js.

// 87,6 % → 9 de cada 10
export const deCadaDiez = (pct) => (pct == null ? null : Math.round(pct / 10))

// "8 de cada 10 siguen"; si redondea a 10 sin ser 100%, "casi todos siguen"
export function textoDeDiez(pct) {
  const n = deCadaDiez(pct)
  if (n == null) return 'aún sin datos'
  if (n === 10 && pct < 100) return 'casi todos siguen'
  return `${n} de cada 10 siguen`
}

export function textoMes(n) {
  if (n === 0) return 'al activar'
  if (n === 12) return 'al año'
  return n === 1 ? 'al mes' : `a los ${n} meses`
}

// Por qué se van en ese mes: los vencimientos de plan explican los picos
export function causaDelMes(n) {
  if (n === 1) return 'en la primera renovación mensual'
  if (n === 7) return 'cuando termina el plan semestral (6 + 1 gratis)'
  if (n === 14) return 'cuando termina el plan anual (12 + 2 gratis)'
  return null
}

const fmt = (n) => Number(n).toLocaleString('es-CO', { maximumFractionDigits: 1 })

export function titular(data) {
  const anio = data?.hitos?.find(h => h.mes === 12)
  if (!anio || anio.pct == null) return null
  return { mes: 12, pct: anio.pct, deDiez: deCadaDiez(anio.pct) }
}

const pctDe = (n, total) => (total ? Math.round((n / total) * 1000) / 10 : null)
const conPct = (v) => (v == null ? '—' : `${fmt(v)}%`)
const variacion = (a, b) => (b > 0 ? Math.round(((a - b) / b) * 100) : null)

// Tarjetas de la página. Todas salen de los clientes que quedan al filtrar.
export function tarjetas(data) {
  const total = data.totalClientes
  const sigue = data.siguenHoy
  const mc = data.momentoCritico
  const anio = data.hitos.find(h => h.mes === 12)
  const { llegan, seVan } = data.ultimos12
  const fieles = data.antiguedad.filter(a => a.tramo === '1 a 2 años' || a.tramo === 'Más de 2 años').reduce((s, a) => s + a.clientes, 0)
  const idos = data.clientes.filter(c => !c.sigue)
  const duracion = idos.length ? idos.reduce((s, c) => s + c.meses, 0) / idos.length : null
  return [
    { clave: 'activados', titulo: 'Clientes activados', valor: fmt(total), nota: total === data.sinFiltrar ? 'desde el inicio' : `de ${fmt(data.sinFiltrar)} en total`,
      queEs: 'Cuántos clientes han activado una pantalla.', comoSeCalcula: 'Clientes con al menos una venta **Activación pantalla** hasta hoy.' },
    { clave: 'siguen', titulo: 'Siguen hoy', valor: fmt(sigue), nota: `${conPct(pctDe(sigue, total))} de los activados`,
      queEs: 'Cuántos de esos clientes tienen servicio.', comoSeCalcula: 'Clientes con alguna venta cuyo plan **cubre este mes**, o a los que aún no les llega el día de renovar.' },
    { clave: 'anio', titulo: 'Siguen al año', valor: conPct(anio?.pct), nota: anio?.medidos ? `medido en ${fmt(anio.medidos)} clientes` : 'aún sin clientes con un año',
      queEs: 'De cada 100 clientes que activan, cuántos siguen 12 meses después.', comoSeCalcula: 'Curva de supervivencia: cada mes pesa por los clientes que lo vivieron.' },
    { clave: 'critico', titulo: 'Mes con más salidas', valor: mc?.pct > 0 ? `Mes ${mc.mes}` : '—', nota: mc?.pct > 0 ? `se va el ${conPct(mc.pct)} (${fmt(mc.seVan)} de ${fmt(mc.base)})` : 'sin suficientes clientes',
      queEs: 'El momento del plan en que más clientes no renuevan.', comoSeCalcula: 'Mes con el mayor porcentaje de salidas, entre los meses vividos por **10 clientes o más**.' },
    { clave: 'llegan', titulo: 'Llegaron en 12 meses', valor: fmt(llegan.valor), nota: `${fmt(llegan.antes)} en los 12 anteriores`, cambio: variacion(llegan.valor, llegan.antes),
      queEs: 'Clientes nuevos de los últimos 12 meses, hasta hoy.', comoSeCalcula: 'Primera activación en ese período. La flecha compara con los **12 meses anteriores**, hasta el mismo día.' },
    { clave: 'seVan', titulo: 'Se fueron en 12 meses', valor: fmt(seVan.valor), nota: `${fmt(seVan.antes)} en los 12 anteriores`,
      queEs: 'Clientes que dejaron de renovar en los últimos 12 meses, hasta hoy.', comoSeCalcula: 'Se cuentan en el mes siguiente al **último mes cubierto** por su plan. Este mes, solo si ya pasó su día de renovar.' },
    { clave: 'fieles', titulo: 'Más de un año', valor: fmt(fieles), nota: `${conPct(pctDe(fieles, sigue))} de los que siguen`,
      queEs: 'Tu base fiel: clientes con servicio que activaron hace más de 12 meses.', comoSeCalcula: 'Meses entre la primera activación y hoy, solo de quienes **siguen**.' },
    { clave: 'duracion', titulo: 'Meses antes de irse', valor: duracion == null ? '—' : fmt(duracion), nota: idos.length ? `promedio de ${fmt(idos.length)} que se fueron` : 'nadie se ha ido',
      queEs: 'Cuánto tiempo tuvo servicio, en promedio, un cliente que se fue.', comoSeCalcula: 'Meses entre la activación y el **último mes cubierto**, de quienes ya no siguen.' },
  ]
}

// Cuántos meses duraron los que se fueron. Los cortes siguen los vencimientos
// de los planes: semestral (7) y anual (14).
export function duracionDeIdos(clientes) {
  const tramos = [['1-3', 3], ['4-6', 6], ['7', 7], ['8-13', 13], ['14', 14], ['15-24', 24], ['25+', Infinity]]
    .map(([tramo, hasta]) => ({ tramo, hasta, clientes: 0 }))
  for (const c of clientes) if (!c.sigue) tramos.find(t => c.meses <= t.hasta).clientes += 1
  return tramos.map(({ tramo, clientes }) => ({ tramo, clientes }))
}

// Grupos con al menos 5 clientes: con menos, el porcentaje engaña
export const gruposConfiables = (grupos) => grupos.filter(g => g.clientes >= 5).sort((a, b) => b.pct - a.pct)

// Hasta tres recomendaciones, en orden de impacto
export function recomendaciones(data) {
  if (!data) return []
  const out = []
  const mc = data.momentoCritico
  if (mc && mc.pct > 0) {
    const causa = causaDelMes(mc.mes)
    out.push({
      titulo: `El mes ${mc.mes} es el momento en que más clientes se van`,
      texto: `De cada 100 clientes que llegan a su mes ${mc.mes}${causa ? `, ${causa}` : ''}, se van ${fmt(mc.pct)}. Escríbeles unos días antes de que venza su plan: la Guía de renovaciones del Dashboard te muestra a quién le toca.`,
      tono: 'rojo',
    })
  }
  const plan = (nombre) => data.porPlan?.find(p => p.plan === nombre)
  const mensual = plan('Plan Mensual'), anual = plan('Plan Anual'), semestral = plan('Plan Semestral')
  // Se compara a 18 meses (cuando ya vencieron los planes largos) o, si no hay datos, al año
  const mes = [18, 12].find(h => mensual?.hitos?.[h] != null && [anual, semestral].some(p => p?.hitos?.[h] != null))
  const largo = mes && [anual, semestral].filter(p => p?.hitos?.[mes] != null).sort((a, b) => b.hitos[mes] - a.hitos[mes])[0]
  if (largo && largo.hitos[mes] - mensual.hitos[mes] >= 5) {
    out.push({
      titulo: `Los clientes de ${largo.plan.toLowerCase()} se quedan más`,
      texto: `${mes === 18 ? 'A los 18 meses' : 'Al año'} siguen ${fmt(largo.hitos[mes])}% de quienes entran con ${largo.plan.toLowerCase()}, frente a ${fmt(mensual.hitos[mes])}% de los que entran con plan mensual. Ofrecer el plan largo al activar ayuda a retener.`,
      tono: 'verde',
    })
  }
  if (data.totalClientes > 0) {
    const pct = (data.siguenHoy / data.totalClientes) * 100
    out.push({
      titulo: `Hoy siguen con servicio ${data.siguenHoy} de ${data.totalClientes} clientes activados`,
      texto: `Es el ${fmt(Math.round(pct * 10) / 10)}% de todos los clientes que han activado desde el inicio. Los que se fueron son candidatos para una campaña de regreso.`,
      tono: 'neutro',
    })
  }
  return out
}
