// Cálculos y lecturas del Análisis de Costo Pantalla. Parte de las recargas de
// GET /admin/payments/costo-pantalla y filtra en el navegador.
import { fmtPesos, fmtPesosCorto, fmtPct, nombreMes, colorMedio } from '../pagos/lecturas'

export const NOMBRES_MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const num = (v) => Number(v) || 0
const entero = (v) => Math.round(v || 0).toLocaleString('es-CO')
const mm = (m) => String(m).padStart(2, '0')
const variacion = (a, b) => (b > 0 ? ((a - b) / b) * 100 : undefined)

// Fila limpia: solo recargas con año y mes reconocibles
export function normalizar(recargas) {
  return recargas.map((r) => {
    const m = NOMBRES_MES.findIndex(n => n.toUpperCase() === String(r.mes || '').trim().toUpperCase()) + 1
    return {
      id: r.id ?? r.idRec, idRec: r.idRec || '', fecha: r.fecha || '', anio: String(r.anio || '').trim(), m,
      accion: r.accion?.trim() || 'Sin registrar', medio: r.medioPago?.trim() || 'Sin registrar',
      cuentas: num(r.itemQuantity), creditos: num(r.creditos), directo: num(r.costoCOP), impuesto: num(r.impuesto4x100COP),
      usd: num(r.costoUSD), trm: num(r.trm), porCuenta: num(r.costoUnitarioCuentaCOP), porPantalla: num(r.costoPantallaCOP),
    }
  }).filter(r => r.anio && r.m).map(r => ({ ...r, mes: `${r.anio}-${mm(r.m)}`, gasto: r.directo + r.impuesto }))
}

// Promedio ponderado; ignora las filas sin el dato para no bajar el promedio con ceros
function ponderado(filas, campo, peso) {
  let suma = 0, pesos = 0
  for (const f of filas) {
    if (!(f[campo] > 0)) continue
    const p = f[peso] || 1
    suma += f[campo] * p; pesos += p
  }
  return pesos ? suma / pesos : null
}

// El costo por pantalla y por cuenta pesa por cuentas recargadas (igual que en
// Planes) y la TRM pesa por los dólares comprados
export function resumir(filas) {
  const s = (k) => filas.reduce((t, f) => t + f[k], 0)
  return {
    recargas: filas.length, cuentas: s('cuentas'), creditos: s('creditos'), usd: s('usd'),
    directo: s('directo'), impuesto: s('impuesto'), gasto: s('gasto'),
    porPantalla: ponderado(filas, 'porPantalla', 'cuentas'), porCuenta: ponderado(filas, 'porCuenta', 'cuentas'), trm: ponderado(filas, 'trm', 'usd'),
  }
}

function agrupar(filas, clave) {
  const grupos = new Map()
  for (const f of filas) {
    const k = clave(f)
    if (!grupos.has(k)) grupos.set(k, [])
    grupos.get(k).push(f)
  }
  return [...grupos].map(([k, fs]) => ({ clave: k, ...resumir(fs) }))
}

const RANGOS = [[1, 5], [6, 10], [11, 20], [21, Infinity]]
const nombreRango = ([a, b]) => (b === Infinity ? `${a} o más` : `${a} a ${b}`)

// Este año contra el anterior, en los mismos meses y, en el mes en
// curso, hasta el mismo día. Separa el
// cambio en lo que puso el dólar y lo que puso el proveedor (precio en USD).
const finDeMes = (d) => { const [a, m, n] = d.split('-').map(Number); return n === new Date(a, m, 0).getDate() }
export function comparar(filas, anio, meses, hoy) {
  const [anioHoy, mesHoy] = hoy.split('-').map(Number)
  if (Number(anio) > anioHoy) return null
  const enCurso = Number(anio) === anioHoy, tope = enCurso ? mesHoy : 12
  const yaPaso = (f) => !enCurso || f.m < mesHoy || !f.fecha || String(f.fecha).slice(5, 10) <= (finDeMes(hoy) ? `${hoy.slice(5, 7)}-31` : hoy.slice(5, 10))
  const vale = (f) => f.m <= tope && (!meses.length || meses.includes(String(f.m)))
  const antes = String(Number(anio) - 1)
  const actual = resumir(filas.filter(f => f.anio === anio && vale(f)))
  const previo = resumir(filas.filter(f => f.anio === antes && vale(f) && yaPaso(f)))
  if (!actual.porPantalla || !previo.porPantalla) return null
  const cambio = actual.porPantalla - previo.porPantalla
  const porDolar = actual.trm && previo.trm ? (previo.porPantalla / previo.trm) * (actual.trm - previo.trm) : null
  return {
    anio, antes, tope, hastaHoy: enCurso && (!meses.length || meses.includes(String(mesHoy))), actual, previo, cambio, varPct: variacion(actual.porPantalla, previo.porPantalla), baja: cambio < 0,
    porDolar, porProveedor: porDolar == null ? null : cambio - porDolar,
  }
}

export function analizar(filas, filtros, hoy) {
  const { anios, meses, medios, acciones } = filtros
  // Medio y acción aplican también al año con el que se compara
  const base = filas.filter(f => (!medios.length || medios.includes(f.medio)) && (!acciones.length || acciones.includes(f.accion)))
  const sel = base.filter(f => (!anios.length || anios.includes(f.anio)) && (!meses.length || meses.includes(String(f.m))))
  const porClave = (a, b) => a.clave.localeCompare(b.clave)
  const serie = agrupar(sel, f => f.mes).sort(porClave).map(x => ({ ...x, mes: x.clave, parcial: x.clave === hoy.slice(0, 7) }))
  // El mes en curso siempre aparece, aunque aún no tenga recargas
  const mesHoy = hoy.slice(0, 7)
  if (serie.length && serie.at(-1).mes < mesHoy && (!anios.length || anios.includes(mesHoy.slice(0, 4))) && (!meses.length || meses.includes(String(Number(mesHoy.slice(5)))))) serie.push({ ...resumir([]), clave: mesHoy, mes: mesHoy, parcial: true })
  const conCosto = serie.filter(x => x.porPantalla && !x.parcial)
  const anioMeta = anios.length === 1 ? anios[0] : anios.length ? null : hoy.slice(0, 4)
  return {
    filas: sel, total: resumir(sel), serie,
    porAnio: agrupar(sel, f => f.anio).sort(porClave).map(x => ({ ...x, anio: x.clave, parcial: x.clave === hoy.slice(0, 4) })),
    porMedio: agrupar(sel, f => f.medio).sort((a, b) => b.gasto - a.gasto),
    porTamano: RANGOS.map(r => ({ nombre: nombreRango(r), ...resumir(sel.filter(f => f.cuentas >= r[0] && f.cuentas <= r[1])) })).filter(x => x.recargas && x.porCuenta),
    mejorMes: conCosto.reduce((m, x) => (!m || x.porPantalla < m.porPantalla ? x : m), null),
    peorMes: conCosto.reduce((m, x) => (!m || x.porPantalla > m.porPantalla ? x : m), null),
    meta: anioMeta ? comparar(base, anioMeta, meses, hoy) : null,
  }
}

export function textoPeriodo({ anios, meses }) {
  const a = [...anios].sort().join(', ')
  const m = [...meses].sort((x, y) => x - y).map(n => NOMBRES_MES[n - 1].toLowerCase()).join(', ')
  if (!a && !m) return 'todo el historial'
  return [m, a || 'todos los años'].filter(Boolean).join(' de ')
}

export const mesesDeMeta = (meta, meses) => mesesSolos(meta, meses) + (meta.hastaHoy ? ', hasta hoy' : '')
const mesesSolos = (meta, meses) => {
  if (meses.length) return textoPeriodo({ anios: [], meses: meses.filter(m => Number(m) <= meta.tope) }).replace(' de todos los años', '')
  return meta.tope === 1 ? 'enero' : `enero a ${NOMBRES_MES[meta.tope - 1].toLowerCase()}`
}

export function titular(d) {
  if (!d.total.porPantalla) return { titulo: d.total.recargas ? 'Sin costo por pantalla registrado' : 'Sin recargas en este período', detalle: null }
  const { meta: m } = d
  return {
    titulo: `Cada pantalla cuesta ${fmtPesos(d.total.porPantalla)} al mes`,
    detalle: m ? `En ${m.anio} va en ${fmtPesos(m.actual.porPantalla)}: ${fmtPct(Math.abs(m.varPct), 1)} ${m.baja ? 'menos' : 'más'} que en los mismos meses de ${m.antes}.` : `Promedio de ${d.total.recargas} recargas, según las cuentas de cada una.`,
  }
}

export function tarjetas(d, { comparaPeriodo, pantallas }) {
  const { total: t, meta: m } = d
  // Las flechas solo salen con un año elegido: con varios no hay contra qué comparar
  const cambio = (k) => (comparaPeriodo && m ? variacion(m.actual[k], m.previo[k]) : undefined)
  const contra = (k, f = fmtPesos) => (comparaPeriodo && m ? ` En los mismos meses de ${m.antes}: **${f(m.previo[k])}**.` : '')
  const ahorro = m && pantallas ? -m.cambio * pantallas : null
  return [
    {
      clave: 'pantalla', titulo: 'Costo por pantalla', valor: t.porPantalla ? fmtPesos(t.porPantalla) : '—', nota: 'al mes, en promedio', cambio: cambio('porPantalla'), costo: true,
      queEs: 'Lo que cuesta mantener una pantalla activa durante un mes.',
      comoSeCalcula: `Promedio del costo por pantalla de cada recarga; pesa más la que cubre más cuentas.${contra('porPantalla')}`,
    },
    {
      clave: 'gasto', titulo: 'Gasto en recargas', valor: fmtPesosCorto(t.gasto), completo: fmtPesos(t.gasto), nota: `${entero(t.recargas)} recargas`, cambio: cambio('gasto'), costo: true,
      queEs: 'Todo lo pagado al proveedor en el período, con impuesto.', comoSeCalcula: `Recargas **${fmtPesos(t.directo)}** + 4x1000 **${fmtPesos(t.impuesto)}**.${contra('gasto')}`,
    },
    {
      clave: 'dolar', titulo: 'Dólar promedio', valor: t.trm ? fmtPesos(t.trm) : '—', nota: `${entero(t.usd)} dólares comprados`, cambio: cambio('trm'), costo: true,
      queEs: 'La TRM a la que se pagaron las recargas.', comoSeCalcula: `Promedio de la TRM; pesa más la recarga con más dólares.${contra('trm')}`,
    },
    {
      clave: 'cuenta', titulo: 'Costo por cuenta', valor: t.porCuenta ? fmtPesos(t.porCuenta) : '—', nota: 'al mes, lo que vale un crédito', cambio: cambio('porCuenta'), costo: true,
      queEs: 'Lo que cuesta tener una cuenta activa un mes. Es lo mismo que cuesta un crédito, sin el 4x1000.', comoSeCalcula: `En cada recarga, el costo dividido entre los créditos. Se promedian según las cuentas de cada recarga.${contra('porCuenta')}`,
    },
    {
      clave: 'cuentas', titulo: 'Cuentas recargadas', valor: entero(t.cuentas), nota: 'casilla «Cantidad»', cambio: cambio('cuentas'),
      queEs: 'Cuántas cuentas se cubrieron con las recargas.', comoSeCalcula: `Suma de la casilla «Cantidad» de cada recarga. Una cuenta recargada varias veces cuenta cada vez.${contra('cuentas', entero)}`,
    },
    {
      clave: 'impuesto', titulo: 'Impuesto 4x1000', valor: fmtPesosCorto(t.impuesto), completo: fmtPesos(t.impuesto), nota: t.gasto ? `${fmtPct((t.impuesto / t.gasto) * 100, 2)} del gasto` : 'sin gasto', cambio: cambio('impuesto'), costo: true,
      queEs: 'El impuesto bancario pagado al hacer las recargas.', comoSeCalcula: `Suma del 4x1000 registrado en cada recarga.${contra('impuesto')}`,
    },
    {
      clave: 'mejorMes', titulo: 'Mes más económico', valor: d.mejorMes ? nombreMes(d.mejorMes.mes, { corto: true }) : '—', nota: d.mejorMes ? `${fmtPesos(d.mejorMes.porPantalla)} por pantalla` : 'sin meses completos',
      queEs: 'El mes completo con el menor costo por pantalla. El que va en curso no compite: una sola recarga lo haría ganar.', comoSeCalcula: d.peorMes ? `El más caro fue **${nombreMes(d.peorMes.mes)}**, con **${fmtPesos(d.peorMes.porPantalla)}** por pantalla.` : 'Aún no hay meses completos en este período.',
    },
    {
      clave: 'ahorro', titulo: ahorro == null || ahorro >= 0 ? 'Ahorro al año' : 'Sobrecosto al año', valor: ahorro == null ? '—' : fmtPesosCorto(Math.abs(ahorro) * 12), completo: ahorro == null ? '—' : fmtPesos(Math.abs(ahorro) * 12),
      nota: ahorro == null ? (m ? 'sin pantallas vigentes' : 'sin año para comparar') : `si se mantiene, frente a ${m.antes}`, malo: ahorro < 0,
      queEs: 'Cuánto se ahorraría o se pagaría de más en 12 meses con el cambio de costo por pantalla.',
      comoSeCalcula: ahorro == null ? 'Se necesitan pantallas vigentes en el Planificador y un solo año elegido, o ninguno, con datos del año anterior en los mismos meses.' : `Diferencia por pantalla (**${fmtPesos(Math.abs(m.cambio))}**) × **${pantallas}** pantallas vigentes hoy × 12 meses.`,
    },
  ]
}

// Créditos por cuenta en cada recarga: igual que Proyección de Recargas
const CREDITOS_POR_CUENTA = 6
const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)
const haceDias = (n) => (n === 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${entero(n)} días`)

// La última recarga con créditos del período; dos del mismo día se suman.
// Sin fecha exacta queda solo el mes.
export function ultimaRecarga(filas, hoy) {
  const con = filas.filter(f => f.creditos > 0), cuando = (f) => (/^\d{4}-\d{2}-\d{2}/.test(f.fecha) ? f.fecha.slice(0, 10) : f.mes)
  if (!con.length) return null
  const ultima = con.map(cuando).sort().at(-1), dia = ultima.length === 10
  return {
    creditos: con.filter(f => cuando(f) === ultima).reduce((s, f) => s + f.creditos, 0),
    texto: dia ? `${Number(ultima.slice(8))} de ${nombreMes(ultima.slice(0, 7), { corto: true })}` : nombreMes(ultima, { corto: true }),
    hace: dia && ultima <= hoy ? haceDias(diasEntre(ultima, hoy)) : null,
  }
}

// Tarjetas de la parte "Créditos recargados"
export function tarjetasCreditos(d, { comparaPeriodo, hoy }) {
  const { total: t, meta: m } = d
  const contra = comparaPeriodo && m ? ` En los mismos meses de ${m.antes}: **${entero(m.previo.creditos)}**.` : ''
  const con = d.filas.filter(f => f.creditos > 0), sin = d.filas.length - con.length
  // El mes en curso no entra al promedio: todavía puede recargar más
  const meses = d.serie.filter(x => x.creditos > 0 && !x.parcial), suma = meses.reduce((s, x) => s + x.creditos, 0)
  const mayor = meses.reduce((a, x) => (!a || x.creditos > a.creditos ? x : a), null)
  const ultima = ultimaRecarga(d.filas, hoy), cuentas = Math.floor(t.creditos / CREDITOS_POR_CUENTA)
  return [
    {
      clave: 'creditos', titulo: 'Total de créditos', valor: con.length ? entero(t.creditos) : '—', cambio: comparaPeriodo && m ? variacion(m.actual.creditos, m.previo.creditos) : undefined,
      nota: !con.length ? 'sin créditos anotados' : `en ${entero(con.length)} ${con.length === 1 ? 'recarga' : 'recargas'}${sin ? `; ${entero(sin)} sin anotar` : ''}`,
      queEs: 'Los créditos que le compraste al proveedor en el período. No es el saldo que te queda.',
      comoSeCalcula: `Suma de la casilla «Créditos» de cada recarga.${sin ? ` Hay **${entero(sin)}** sin ese dato, así que el total real puede ser mayor.` : ''}${contra}`,
    },
    {
      clave: 'creditosMes', titulo: 'Créditos por mes', valor: meses.length ? entero(suma / meses.length) : '—', nota: meses.length ? 'en los meses con recargas' : 'sin meses completos',
      queEs: 'Cuántos créditos recargas en un mes normal.',
      comoSeCalcula: meses.length ? `**${entero(suma)}** créditos entre **${meses.length}** ${meses.length === 1 ? 'mes terminado' : 'meses terminados'} con recargas. El mes en curso no entra. El mayor fue **${nombreMes(mayor.mes)}**, con **${entero(mayor.creditos)}**.` : 'Aún no hay meses terminados con créditos en este período.',
    },
    {
      clave: 'creditosUltima', titulo: 'Última recarga', valor: ultima ? entero(ultima.creditos) : '—', nota: ultima ? [ultima.texto, ultima.hace].filter(Boolean).join(', ') : 'sin créditos anotados',
      queEs: 'Los créditos de la recarga más reciente del período elegido.', comoSeCalcula: 'La recarga con la fecha más nueva. Si ese día hubo varias, se suman.',
    },
    {
      clave: 'creditosCuentas', titulo: 'Alcanzan para', valor: con.length ? `${entero(cuentas)} ${cuentas === 1 ? 'cuenta' : 'cuentas'}` : '—', nota: `a ${CREDITOS_POR_CUENTA} créditos cada una`,
      queEs: 'Cuántas recargas de cuentas padre se pueden hacer con esos créditos.', comoSeCalcula: `**${entero(t.creditos)}** créditos ÷ **${CREDITOS_POR_CUENTA}** por cuenta, lo mismo que usa Proyección de Recargas. Una cuenta recargada dos veces cuenta dos.`,
    },
  ]
}

// Los medios conservan su color aunque se filtre: el puesto sale del historial completo
export function coloresDeMedios(filas) {
  return Object.fromEntries(agrupar(filas, f => f.medio).sort((a, b) => b.recargas - a.recargas || a.clave.localeCompare(b.clave)).map((x, i) => [x.clave, colorMedio(i, x.clave)]))
}

// Margen estimado de cada plan (de /admin/plans/performance)
export const margenPorPlan = (perf) => (perf?.planes || []).filter(p => p.costoEstimado != null && p.margenPctEstimado != null)
  .map(p => ({ plan: String(p.plan || '').replace(/^Plan\s+/i, ''), ingresos: p.ingresos, costo: p.costoEstimado, margen: p.margenPctEstimado }))
  .sort((a, b) => b.margen - a.margen)

// Lo que va sobre cada gráfica: la suma de lo filtrado o, si no se puede sumar,
// el mismo promedio de las tarjetas. Vacío cuando no hay datos.
export function totalesDe(t) {
  const si = (v, nombre, texto) => (v ? [[nombre, texto]] : [])
  return {
    porPantalla: si(t.porPantalla, 'Promedio', fmtPesos(t.porPantalla)),
    porCuenta: si(t.porCuenta, 'Promedio', fmtPesos(t.porCuenta)),
    gasto: si(t.gasto, 'Total', fmtPesos(t.gasto)),
    creditos: si(t.creditos, 'Total', `${entero(t.creditos)} créditos`),
    cuentas: si(t.cuentas, 'Total', `${entero(t.cuentas)} cuentas`),
    dolar: [...si(t.trm, 'Promedio', fmtPesos(t.trm)), ...si(t.usd, 'Comprados', `${entero(t.usd)} dólares`)],
  }
}

// Todos los planes juntos: el margen se saca de las sumas, no del promedio de los porcentajes
export function totalesPlanes(planes) {
  const ingresos = planes.reduce((s, p) => s + p.ingresos, 0), costo = planes.reduce((s, p) => s + p.costo, 0)
  if (!ingresos) return { margen: [], pesos: [] }
  return { margen: [['Entre todos', fmtPct(((ingresos - costo) / ingresos) * 100, 1)]], pesos: [['Ingresos', fmtPesos(ingresos)], ['Costo', fmtPesos(costo)], ['Queda', fmtPesos(ingresos - costo)]] }
}

// Qué pasaría con el gasto mensual si el dólar se mueve
export function escenariosDolar(perf) {
  const { vigente, trmVigente } = perf?.costoPantalla || {}
  const pantallas = perf?.totales?.pantallasVigentes
  if (!vigente || !trmVigente || !pantallas) return []
  return [-10, 0, 10, 20].map((pct) => {
    const costo = vigente * (1 + pct / 100)
    return { nombre: pct ? `${pct > 0 ? '+' : ''}${pct}%` : 'Hoy', pct, trm: trmVigente * (1 + pct / 100), costo, total: costo * pantallas }
  })
}

export function recomendaciones(d, perf) {
  const out = []
  const { meta: m } = d
  if (m) {
    let causa = ''
    if (m.porDolar != null) {
      const proveedor = Math.abs(m.porProveedor) >= Math.abs(m.porDolar)
      causa = proveedor ? ' Lo que más pesó fue el precio en dólares del proveedor.' : ' Lo que más pesó fue el dólar.'
    }
    out.push(m.baja
      ? { tono: 'bien', texto: `**Meta en camino:** la pantalla cuesta **${fmtPct(-m.varPct, 1)} menos** que en los mismos meses de ${m.antes}.${causa}` }
      : { tono: 'mal', texto: `**Meta en riesgo:** la pantalla cuesta **${fmtPct(m.varPct, 1)} más** que en los mismos meses de ${m.antes}.${causa}` })
  }
  const medios = d.porMedio.filter(x => x.recargas >= 3 && x.porCuenta && x.clave !== 'Sin registrar').sort((a, b) => a.porCuenta - b.porCuenta)
  if (medios.length >= 2) {
    const dif = variacion(medios.at(-1).porCuenta, medios[0].porCuenta)
    if (dif >= 5) out.push({ tono: 'alerta', texto: `Recargar por **${medios.at(-1).clave}** ha salido **${fmtPct(dif, 1)} más caro** por cuenta que por **${medios[0].clave}**. Puede deberse a la fecha y no al medio: compara dentro de un mismo año.` })
  }
  const tam = d.porTamano.filter(x => x.recargas >= 3)
  if (tam.length >= 2) {
    const dif = -variacion(tam.at(-1).porCuenta, tam[0].porCuenta)
    if (dif >= 5) out.push({ tono: 'bien', texto: `Las recargas de **${tam.at(-1).nombre} cuentas** salen **${fmtPct(dif, 1)} más baratas** por cuenta que las de ${tam[0].nombre}: conviene agruparlas.` })
  }
  const peor = margenPorPlan(perf).at(-1)
  if (peor && peor.margen < 40) out.push({ tono: 'alerta', texto: `El plan **${peor.plan}** deja el margen más bajo (**${fmtPct(peor.margen, 1)}**). Revisa su precio.` })
  const esc = escenariosDolar(perf)
  if (esc.length) out.push({ tono: 'neutro', texto: `Si el dólar sube 20%, el servicio costaría **${fmtPesos(esc[3].total - esc[1].total)} más al mes**.` })
  return out.slice(0, 4)
}
