// Lectura de «Podrían irse» (GET /admin/dashboard-bi/podrian-irse)
export const pesos = (v) => `$${Math.round(v).toLocaleString('es-CO', { maximumFractionDigits: 0 })}`

export function lecturaRiesgo(clientes) {
  if (!clientes.length) return { titulo: 'Nadie muestra señales de irse hoy', detalle: 'Ningún cliente con servicio junta señales suficientes: vencimientos, pagos tarde, deudas o fallas.' }
  const altos = clientes.filter(c => c.nivel === 'alto').length, mes = clientes.reduce((s, c) => s + c.alMes, 0), n = clientes.length
  return {
    titulo: `${n.toLocaleString('es-CO')} ${n === 1 ? 'cliente podría irse' : 'clientes podrían irse'}`,
    detalle: `${altos ? `${altos} en riesgo alto. ` : ''}${mes ? `Entre todos dejan cerca de ${pesos(mes)} al mes. ` : ''}Empieza por ${clientes[0].nombre}: ${clientes[0].razones.join(', ')}.`,
  }
}
