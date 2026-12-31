// Lecturas del Análisis Financiero (datos de GET /admin/dashboard-bi/finanzas →
// server/services/finanzas.js): titular, tarjetas, tortas y recomendaciones.
import { fmtPesos, fmtPesosCorto, fmtPct, nombreMes } from '../pagos/lecturas'

// Colores validados para daltonismo; cada concepto conserva el suyo en todas las gráficas
export const COLOR = {
  licencias: '#c2500a', equipos: '#2a6fd6', recargas: '#7c4ddb', otros: '#94a3b8', ganancia: '#0b7a55', perdida: '#c81e1e',
}
// Vista "repartido por meses": planes que se apilan
export const PLANES_REPARTO = [['mensual', 'Mensual', '#c2500a'], ['semestral', 'Semestral (6 + 1)', '#2a6fd6'], ['anual', 'Anual (12 + 2)', '#7c4ddb'], ['otros', 'Promociones y otros', '#94a3b8']]
// Sin año elegido se muestran los últimos 12 meses, el mes en curso y los que vienen
export function mesesDelReparto(serie, filtros, movil) {
  const base = filtros.anios.length ? serie : serie.filter((m, i) => m.futuro || i >= serie.filter(x => !x.futuro).length - 13)
  if (!movil || base.length <= 12) return base
  const enCurso = base.findIndex(m => m.parcial)
  return enCurso < 0 ? base.slice(-12) : base.slice(Math.max(0, enCurso - 5), enCurso + 7)
}
export const NOMBRES_MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

const puntos = (v) => `${v.toLocaleString('es-CO', { maximumFractionDigits: 1 })} puntos`
const variacion = (a, b) => (b > 0 ? ((a - b) / b) * 100 : undefined)

export function textoPeriodo({ anios = [], meses = [] }) {
  const a = [...anios].sort().join(', ')
  const m = [...meses].sort((x, y) => x - y).map(n => NOMBRES_MES[n - 1].toLowerCase()).join(', ')
  if (!a && !m) return 'todo el historial'
  return [m, a || 'todos los años'].filter(Boolean).join(' de ')
}

export function titular(d) {
  const t = d.totales
  if (!t.ingresos && !t.costos) return { titulo: 'Sin movimientos en este período', detalle: null }
  const titulo = t.margen == null ? `Hubo ${fmtPesosCorto(t.costos)} de costos y ningún ingreso`
    : t.ganancia >= 0 ? `De cada $100 que entran, quedan $${Math.round((t.ganancia / t.ingresos) * 100)}`
      : `Se perdieron ${fmtPesosCorto(-t.ganancia)}`
  return { titulo, detalle: `Entraron ${fmtPesos(t.ingresos)}, se fueron ${fmtPesos(t.costos)} en costos y ${t.ganancia >= 0 ? 'quedaron' : 'faltaron'} ${fmtPesos(Math.abs(t.ganancia))}.` }
}

export function tarjetas(d) {
  const { totales: t, comparacion: c, retorno: r } = d
  const cambio = (k) => (c ? variacion(c.actual[k], c.antes[k]) : undefined)
  const contra = (k) => (c ? ` En los mismos ${c.meses} meses de ${c.anio}${c.hastaHoy ? ', hasta el mismo día' : ''}: **${fmtPesos(c.antes[k])}**.` : '')
  const conTrm = d.serie.filter(m => m.trm)
  const trmProm = conTrm.length ? conTrm.reduce((s, m) => s + m.trm, 0) / conTrm.length : null
  const partes = (lista) => lista.filter(([, v]) => v > 0).map(([n, v]) => `${n} **${fmtPesos(v)}**`).join(' · ') || 'Sin movimientos'
  return [
    {
      clave: 'ingresos', titulo: 'Ingresos', valor: fmtPesosCorto(t.ingresos), completo: fmtPesos(t.ingresos), cambio: cambio('ingresos'),
      nota: t.ingLicencias && t.ingEquipos ? `${fmtPct((t.ingEquipos / t.ingresos) * 100)} viene de equipos` : 'entraron en el período',
      queEs: 'Todo lo que entró por licencias y venta de equipos.',
      comoSeCalcula: `${partes([['Licencias', t.ingLicencias], ['Equipos', t.ingEquipos]])}. Suma todo lo registrado en Pagos y en Venta de Equipos.${contra('ingresos')}`,
    },
    {
      // La flecha verde significa "mejor": aquí se muestra el cambio en la nota
      clave: 'costos', titulo: 'Costos', valor: fmtPesosCorto(t.costos), completo: fmtPesos(t.costos),
      nota: cambio('costos') != null ? `${fmtPct(Math.abs(cambio('costos')), 1)} ${cambio('costos') >= 0 ? 'más' : 'menos'} que en ${c.anio}` : t.ingresos > 0 ? `${fmtPct((t.costos / t.ingresos) * 100, 1)} de lo que entra` : 'del período',
      queEs: 'Lo que costó prestar el servicio y comprar los equipos vendidos.',
      comoSeCalcula: `${partes([['Recargas', t.recargas], ['4x1000', t.impuesto], ['Equipos vendidos', t.costoEquipos]])}.${contra('costos')}`,
    },
    {
      clave: 'ganancia', titulo: 'Ganancia (EBITDA)', valor: fmtPesosCorto(t.ganancia), completo: fmtPesos(t.ganancia), cambio: cambio('ganancia'),
      nota: 'ingresos menos costos',
      queEs: 'Lo que queda después de pagar recargas y equipos.',
      comoSeCalcula: `**${fmtPesos(t.ingresos)}** − **${fmtPesos(t.costos)}**. No descuenta los gastos fijos (internet, publicidad, sueldos): eso está en Gastos y Metas.${contra('ganancia')}`,
    },
    {
      clave: 'margen', titulo: 'Margen', valor: fmtPct(t.margen, 1),
      nota: c?.antes.margen != null && c.actual.margen != null ? `${fmtPct(c.antes.margen, 1)} en ${c.anio}` : 'de cada $100 que entran',
      alerta: t.margen != null && t.margen < 30 ? 'Margen bajo' : null,
      queEs: 'Qué parte de cada peso que entra se convierte en ganancia.',
      comoSeCalcula: 'Ganancia ÷ ingresos × 100.',
    },
    {
      clave: 'promedio', titulo: 'Ganancia al mes', valor: d.promedioMensual == null ? '—' : fmtPesosCorto(d.promedioMensual),
      completo: d.promedioMensual == null ? '—' : fmtPesos(d.promedioMensual), nota: `promedio de ${d.mesesCerrados} ${d.mesesCerrados === 1 ? 'mes completo' : 'meses completos'}`,
      queEs: 'Cuánto deja el negocio en un mes normal.', comoSeCalcula: 'Ganancia de los meses completos ÷ número de meses. El mes en curso no entra en el promedio porque sus pocos días lo bajarían; en todas las demás cifras sí cuenta.',
    },
    {
      clave: 'mejorMes', titulo: 'Mejor mes', valor: d.mejorMes ? nombreMes(d.mejorMes.mes, { corto: true }) : '—', nota: d.mejorMes ? `quedaron ${fmtPesosCorto(d.mejorMes.ganancia)}` : 'sin movimientos',
      queEs: 'El mes con mayor ganancia. Puede ser el que va en curso, si ya superó a los demás.',
      comoSeCalcula: d.peorMes ? `El más bajo fue **${nombreMes(d.peorMes.mes)}**, con **${fmtPesos(d.peorMes.ganancia)}**.` : 'Aún no hay meses completos en este período.',
    },
    {
      clave: 'retorno', titulo: 'Retorno por peso', valor: r.porPeso == null ? '—' : `$${r.porPeso.toLocaleString('es-CO')}`, nota: 'de ganancia por cada $1 gastado',
      queEs: 'Cuánto se gana por cada peso puesto en recargas y equipos.',
      comoSeCalcula: `Ganancia ÷ costos.${r.tir ? ` La TIR es **${fmtPct(r.tir.mensual, 1)} mensual** (${fmtPct(r.tir.anual, 1)} anual).` : ''} ${r.siempreEnVerde ? 'Lo acumulado nunca estuvo en pérdida.' : r.recuperacion ? `Lo invertido se recuperó en **${nombreMes(r.recuperacion)}**.` : 'Lo invertido aún no se recupera en este período.'}`,
    },
    {
      clave: 'dolar', titulo: 'Dólar promedio', valor: trmProm ? fmtPesos(trmProm) : '—', nota: trmProm ? 'TRM a la que se recargó' : 'sin recargas en el período',
      queEs: 'Las recargas se pagan en dólares: si sube la TRM, cada pantalla cuesta más pesos.',
      comoSeCalcula: 'Promedio de la TRM de cada mes con recargas (Costo Pantalla).',
    },
  ]
}

// ¿A dónde se va cada peso que entra? Solo si hubo ganancia: una torta no puede mostrar pérdidas
export function repartoDelIngreso(t) {
  if (!(t.ingresos > 0) || t.ganancia < 0) return []
  return [
    { nombre: 'Ganancia', color: COLOR.ganancia, valor: t.ganancia },
    { nombre: 'Recargas', color: COLOR.recargas, valor: t.recargas },
    { nombre: 'Equipos vendidos', color: COLOR.equipos, valor: t.costoEquipos },
    { nombre: 'Impuesto 4x1000', color: COLOR.otros, valor: t.impuesto },
  ].filter(p => p.valor > 0)
}

export const COLOR_PLAN = { Mensual: '#c2500a', Semestral: '#2a6fd6', Anual: '#0b7a55' }
// Los tres planes del catálogo con su color; las promociones y demás, juntas en gris
export function porPlan(lista, campo) {
  const suma = (f) => lista.filter(f).reduce((s, p) => s + p[campo], 0)
  return [
    ...Object.keys(COLOR_PLAN).map(n => ({ nombre: n, color: COLOR_PLAN[n], valor: suma(p => p.nombre === n) })),
    { nombre: 'Otros planes', color: COLOR.otros, valor: suma(p => !COLOR_PLAN[p.nombre]) },
  ].filter(p => p.valor > 0)
}

// Recomendaciones con cifras del período (máx. 4)
export function recomendaciones(d) {
  const { totales: t, comparacion: c, equiposSinCosto: e, concentracion } = d
  const out = []
  if (c && c.actual.margen != null && c.antes.margen != null && Math.abs(c.actual.margen - c.antes.margen) >= 2) {
    const dif = c.actual.margen - c.antes.margen
    out.push(dif < 0
      ? { tono: 'mal', texto: `El margen bajó **${puntos(-dif)}** frente a ${c.anio}. Los costos ${c.actual.costos > c.antes.costos ? 'subieron' : 'bajaron menos'} que los ingresos: revisa precios y costo por pantalla.` }
      : { tono: 'bien', texto: `El margen subió **${puntos(dif)}** frente a ${c.anio}: hoy queda más de cada venta.` })
  }
  if (c && c.antes.ingresos > 0) {
    const v = variacion(c.actual.ingresos, c.antes.ingresos)
    if (v <= -5) out.push({ tono: 'mal', texto: `Los ingresos van **${fmtPct(-v, 1)} por debajo** de los mismos meses de ${c.anio}. Revisa las vencidas en el Planificador y la campaña de recuperación.` })
  }
  const perdidas = d.serie.filter(m => !m.parcial && m.ganancia < 0)
  if (perdidas.length) out.push({ tono: 'alerta', texto: `Hubo **${perdidas.length} ${perdidas.length === 1 ? 'mes' : 'meses'} con pérdida**; el más fuerte fue ${nombreMes(d.peorMes.mes)} (${fmtPesos(d.peorMes.ganancia)}). Suele pasar cuando se recargan muchos créditos en un solo mes.` })
  if (e.total && e.sinCosto / e.total >= 0.1) out.push({ tono: 'alerta', texto: `**${e.sinCosto} de ${e.total}** ventas de equipos no tienen costo registrado, así que su ganancia real es menor. Complétalo en Venta de Equipos.` })
  const conTrm = d.serie.filter(m => m.trm)
  if (conTrm.length >= 2) {
    const v = variacion(conTrm.at(-1).trm, conTrm[0].trm)
    if (Math.abs(v) >= 5) out.push({ tono: v > 0 ? 'mal' : 'bien', texto: `El dólar de las recargas ${v > 0 ? 'subió' : 'bajó'} **${fmtPct(Math.abs(v), 1)}** entre ${nombreMes(conTrm[0].mes)} y ${nombreMes(conTrm.at(-1).mes)}: cada crédito cuesta ${v > 0 ? 'más' : 'menos'} pesos.` })
  }
  const top = concentracion.curva.find(p => p.pctClientes === 20)
  if (top?.pctIngresos >= 50) out.push({ tono: 'neutro', texto: `El 20 % de los clientes (${top.clientes}) aporta el **${fmtPct(top.pctIngresos)}** del ingreso: dales seguimiento personal en cada renovación.` })
  if (!out.length && t.ingresos > 0) out.push({ tono: 'bien', texto: `Sin alertas en este período: el margen es **${fmtPct(t.margen, 1)}** y ningún mes cerró en pérdida.` })
  return out.slice(0, 4)
}
