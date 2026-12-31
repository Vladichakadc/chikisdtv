// Textos de la ficha del cliente
export const TIPO_MENSAJE = {
  renovacion: 'Recordatorio de renovación', comprobante: 'Comprobante', cobro: 'Cobro de deuda',
  falla: 'Aviso de falla', falla_arreglada: 'Falla arreglada', falla_confirmar: 'Pregunta de si ya quedó', oferta: 'Oferta para volver',
}
export const CANAL_MENSAJE = { whatsapp: 'WhatsApp', copiado: 'Copiado', manual: 'Por otro medio' }

const NOMBRES = { pagos: ['pago', 'pagos'], equipos: ['venta de equipo', 'ventas de equipo'], bajas: ['baja', 'bajas'], pantallas: ['pantalla', 'pantallas'] }

// { pagos: 2, bajas: 1 } → "2 pagos y 1 baja"
export function textoSinId(sinId = {}) {
  const l = Object.entries(NOMBRES).filter(([k]) => sinId[k] > 0).map(([k, [uno, varios]]) => `${sinId[k]} ${sinId[k] === 1 ? uno : varios}`)
  return l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0] || ''
}
