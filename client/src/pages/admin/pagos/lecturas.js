// Lecturas del Análisis de Pagos (datos de GET /admin/payments/analisis →
// server/services/analisisPagos.js): titular, tarjetas inteligentes y
// recomendaciones en lenguaje natural.

export const COLORES_TIPO = { renovacion: '#059669', activacion: '#f97316', otros: '#94a3b8' }
export const NOMBRE_TIPO = { renovacion: 'Renovaciones', activacion: 'Activaciones', otros: 'Otros' }
const PALETA_MEDIOS = ['#7c3aed', '#0891b2', '#f97316', '#16a34a', '#e11d48', '#2563eb', '#ca8a04', '#db2777', '#64748b']
export const colorMedio = (i, nombre) => (nombre === 'Sin registrar' ? '#cbd5e1' : PALETA_MEDIOS[i % PALETA_MEDIOS.length])

// Los negativos llevan el signo antes del peso: -$1.500
export function fmtPesos(v) {
  const n = Math.round(Number(v) || 0)
  return `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('es-CO')}`
}
export function fmtPesosCorto(v) {
  const n = Number(v) || 0
  if (n < 0) return `-${fmtPesosCorto(-n)}`
  if (n >= 1e6) return `$${(n / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })} M`
  if (n >= 1e3) return `$${Math.round(n / 1e3).toLocaleString('es-CO')} mil`
  return `$${Math.round(n).toLocaleString('es-CO')}`
}
// Cifra compacta sin signo de pesos para celdas y rótulos estrechos: 2,6M · 431k
export function fmtCompacto(v) {
  const n = Number(v) || 0
  if (Math.abs(n) >= 1e6) return `${(n / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })}M`
  if (Math.abs(n) >= 1e3) return `${Math.round(n / 1e3).toLocaleString('es-CO')}k`
  return Math.round(n).toLocaleString('es-CO')
}
export const fmtPct = (v, d = 0) => (v == null ? '—' : `${Number(v).toLocaleString('es-CO', { maximumFractionDigits: d })}%`)
export const tonoVar = (v, umbral = 3) => (v == null ? 'neutro' : v > umbral ? 'bien' : v < -umbral ? 'mal' : 'neutro')

export function nombreMes(ym, { corto = false, conAnio = true } = {}) {
  const [y, m] = String(ym).split('-').map(Number)
  const t = new Date(y, m - 1, 1).toLocaleDateString('es-CO', { month: corto ? 'short' : 'long', ...(conAnio ? { year: 'numeric' } : {}) })
  return t.replace('.', '').replace(' de ', ' ')
}

export function titular(d) {
  const u = d.resumen.ultimoMes
  const mes = nombreMes(u.mes, { conAnio: false })
  if (!u.ingresos) return { titulo: `En ${mes} no se registraron pagos`, detalle: null, tono: 'mal' }
  const partes = []
  if (u.vsMesPrevio != null) partes.push(`${u.vsMesPrevio >= 0 ? `${fmtPct(Math.abs(u.vsMesPrevio), 1)} más` : `${fmtPct(Math.abs(u.vsMesPrevio), 1)} menos`} que el mes anterior`)
  if (u.vsAnioAnterior != null) partes.push(`${fmtPct(Math.abs(u.vsAnioAnterior), 1)} ${u.vsAnioAnterior >= 0 ? 'más' : 'menos'} que en ${nombreMes(sumarMesesYm(u.mes, -12), { conAnio: true })}`)
  return {
    titulo: `En ${mes} entraron ${fmtPesos(u.ingresos)}`,
    detalle: `${u.ventas} pagos con un ticket promedio de ${fmtPesos(u.ticket)}${partes.length ? ` · ${partes.join(' y ')}` : ''}.`,
    tono: tonoVar(u.vsMesPrevio),
  }
}

export function sumarMesesYm(ym, n) {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

const variacion = (a, b) => (b > 0 ? ((a - b) / b) * 100 : null)

// Tarjetas: cifras del período elegido, su cambio y la explicación (para el
// modal). La proyección es la única que siempre habla del mes en curso.
export function tarjetas(d) {
  const c = d.resumen.enCurso
  const s = d.seleccion
  const a = s.anterior
  const h = d.distribucion.seleccion
  const mesHoy = nombreMes(c.mes, { conAnio: false })
  const medioTop = h.medios.find(m => m.nombre !== 'Sin registrar')
  const contra = (texto) => (a ? ` En ${a.texto}: **${texto}**.` : '')
  return [
    {
      clave: 'enCurso', titulo: `Proyección de ${mesHoy}`, valor: fmtPesosCorto(c.proyeccion),
      nota: `Van ${fmtPesosCorto(c.ingresos)} al día ${c.dia} de ${c.diasMes}`, cambio: c.vsMismaAltura,
      queEs: `Cuánto entraría en ${mesHoy} si se mantiene el ritmo de pagos. No depende del período elegido.`,
      comoSeCalcula: `Lo recaudado hasta hoy (**${fmtPesos(c.ingresos)}**) ÷ ${c.dia} días × ${c.diasMes} días del mes. La flecha compara con el mes anterior hasta el mismo día (**${fmtPesos(c.mismaAlturaMesAnterior)}**).`,
    },
    {
      clave: 'recaudo', titulo: 'Recaudo', valor: fmtPesosCorto(s.ingresos), completo: fmtPesos(s.ingresos),
      nota: `${fmtPesosCorto(s.promedioMensual)} al mes en promedio`, cambio: a && variacion(s.ingresos, a.ingresos),
      queEs: 'Todo lo que entró en el período elegido.',
      comoSeCalcula: `Suma de los pagos por fecha de pago, sin cortesías ni cambios de plan.${contra(fmtPesos(a?.ingresos))}`,
    },
    {
      clave: 'ticket', titulo: 'Ticket promedio', valor: fmtPesos(s.ticket),
      nota: `${s.ventas.toLocaleString('es-CO')} pagos`, cambio: a && variacion(s.ticket, a.ticket),
      queEs: 'Cuánto deja en promedio cada pago. Sube cuando se venden más planes largos o hay menos descuentos.',
      comoSeCalcula: `Recaudo ÷ número de pagos.${contra(fmtPesos(a?.ticket))}`,
    },
    {
      clave: 'renovacion', titulo: 'Peso de las renovaciones', valor: fmtPct(s.porTipo.renovacion.pctIngresos),
      nota: `${s.porTipo.renovacion.ventas.toLocaleString('es-CO')} renovaciones · ${fmtPesosCorto(s.porTipo.renovacion.ingresos)}`,
      queEs: 'Qué parte del recaudo viene de clientes que ya estaban y volvieron a pagar. Es el ingreso más estable del negocio.',
      comoSeCalcula: `Ingresos por renovación ÷ recaudo. Las activaciones (pantallas nuevas) aportan **${fmtPct(s.porTipo.activacion.pctIngresos)}**.`,
    },
    {
      clave: 'activaciones', titulo: 'Pantallas nuevas', valor: s.porTipo.activacion.ventas.toLocaleString('es-CO'),
      nota: `Ticket de activación ${fmtPesos(s.porTipo.activacion.ticket)}`, cambio: a && variacion(s.porTipo.activacion.ventas, a.porTipo.activacion.ventas),
      queEs: 'Cuántas activaciones de pantalla se cobraron: el motor de crecimiento.',
      comoSeCalcula: `Pagos con tipo de pago "Activación".${contra(a?.porTipo.activacion.ventas.toLocaleString('es-CO'))}`,
    },
    {
      clave: 'clientes', titulo: 'Clientes que pagaron', valor: s.clientes.toLocaleString('es-CO'),
      nota: `${fmtPct(s.pctRecurrentes)} pagó 2 veces o más`, cambio: a && variacion(s.clientes, a.clientes),
      queEs: 'Cuántos clientes distintos hicieron al menos un pago, y cuántos repitieron.',
      comoSeCalcula: `Clientes únicos con pagos en el período. **${s.recurrentes.toLocaleString('es-CO')}** pagaron dos veces o más.${contra(a?.clientes.toLocaleString('es-CO'))}`,
    },
    {
      clave: 'medio', titulo: 'Canal principal', valor: medioTop ? medioTop.nombre : '—',
      nota: medioTop ? `${fmtPct(medioTop.pct)} del recaudo · ${fmtPesosCorto(medioTop.ingresos)}` : 'Sin datos',
      alerta: medioTop && medioTop.pct >= 60 ? 'Alta dependencia' : null,
      queEs: 'Por dónde entra la mayor parte de la plata.',
      comoSeCalcula: `Recaudo por medio de pago. ${h.sinMedio.ventas ? `**${h.sinMedio.ventas}** pagos (${fmtPct(h.sinMedio.pctVentas, 1)}) no tienen medio registrado.` : 'Todos los pagos tienen medio registrado.'}`,
    },
    {
      clave: 'concentracion', titulo: 'Peso de los 10 mejores', valor: fmtPct(h.clientes.pctTop10),
      nota: 'del recaudo lo pagan 10 clientes', alerta: h.clientes.pctTop10 >= 35 ? 'Concentración alta' : null,
      queEs: 'Qué tan dependiente es el negocio de pocos clientes.',
      comoSeCalcula: `Suma de los 10 clientes que más pagaron ÷ recaudo. El 80 % lo hacen **${h.clientes.n80} de ${h.clientes.total}** clientes (${fmtPct(h.clientes.pctN80)}).`,
    },
  ]
}

// Recomendaciones con números (máx. 5)
export function recomendaciones(d) {
  const r = d.resumen
  const h = d.distribucion.ultimos12
  const out = []
  if (r.enCurso.vsMismaAltura != null && Math.abs(r.enCurso.vsMismaAltura) >= 10) {
    out.push(r.enCurso.vsMismaAltura < 0
      ? { tono: 'mal', texto: `El mes va **${fmtPct(Math.abs(r.enCurso.vsMismaAltura))} por debajo** del anterior a la misma fecha. Revisa las vencidas en el Planificador y envía la secuencia de cobro.` }
      : { tono: 'bien', texto: `El mes va **${fmtPct(r.enCurso.vsMismaAltura)} por encima** del anterior a la misma fecha; la proyección de cierre es ${fmtPesos(r.enCurso.proyeccion)}.` })
  }
  const medioTop = h.medios.find(m => m.nombre !== 'Sin registrar')
  if (medioTop && medioTop.pct >= 60) out.push({ tono: 'alerta', texto: `**${medioTop.nombre}** recibe el **${fmtPct(medioTop.pct)}** del recaudo. Si ese canal falla, se frena la caja: mantén activo un segundo medio (Llave BreB o banco) y menciónalo en los mensajes de cobro.` })
  const diaTop = [...h.dias].sort((a, b) => b.ingresos - a.ingresos)[0]
  if (diaTop?.ingresos) out.push({ tono: 'neutro', texto: `La mayor parte de los pagos llega entre el **${diaTop.tramo}** de cada mes (${fmtPct(diaTop.pct)}). Programa los recordatorios de cobro unos días antes de esa ventana.` })
  if (r.activaciones.vsAnterior != null && r.activaciones.vsAnterior <= -10) out.push({ tono: 'mal', texto: `Las activaciones bajaron **${fmtPct(Math.abs(r.activaciones.vsAnterior))}** frente al año anterior (${r.activaciones.actuales} vs ${r.activaciones.anteriores}): el crecimiento depende de conseguir clientes nuevos.` })
  if (r.doceMeses.ticketVsAnterior != null && Math.abs(r.doceMeses.ticketVsAnterior) >= 5) out.push(r.doceMeses.ticketVsAnterior > 0
    ? { tono: 'bien', texto: `El ticket promedio subió **${fmtPct(r.doceMeses.ticketVsAnterior, 1)}**: se están vendiendo planes más largos. Sigue ofreciendo semestral y anual en cada renovación.` }
    : { tono: 'mal', texto: `El ticket promedio bajó **${fmtPct(Math.abs(r.doceMeses.ticketVsAnterior), 1)}**: revisa descuentos y empuja planes semestrales y anuales.` })
  if (h.sinMedio.pctVentas >= 5) out.push({ tono: 'alerta', texto: `**${fmtPct(h.sinMedio.pctVentas)}** de los pagos no tiene medio registrado: llénalo al registrar cada venta para medir bien los canales.` })
  if (h.clientes.pctTop10 >= 35) out.push({ tono: 'alerta', texto: `Los 10 clientes más grandes pagan el **${fmtPct(h.clientes.pctTop10)}** del recaudo: dales seguimiento personal en cada renovación.` })
  return out.slice(0, 5)
}
