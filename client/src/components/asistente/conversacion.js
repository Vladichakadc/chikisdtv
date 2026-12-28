// Lógica pura de la conversación con el asistente (sin React, para probarla).
export const MAX_TEXTO = 300 // igual que server/bot/limites.js

export const INICIO = {
  de: 'bot',
  texto: 'Pregúntame por tareas, vencimientos, deudas, clientes o ventas. También registro fallas y marco clientes contactados.',
  sugerencias: ['¿Qué tengo que hacer hoy?', '¿Quién vence esta semana?', '¿Quién me debe?', '¿Hay pantallas libres?'],
}

// La conversación no se guarda en el navegador: tiene datos de clientes
export function reducir(mensajes, a) {
  switch (a.tipo) {
    case 'pregunta': return [...mensajes, { de: 'yo', texto: a.texto }]
    case 'respuesta': return [...(a.datos.accion ? mensajes.map(cerrarPropuesta) : mensajes), { de: 'bot', ...a.datos }]
    case 'error': return [...mensajes, { de: 'bot', error: true, texto: a.texto }]
    case 'resuelta': return [...mensajes.map(m => (m.accion?.id === a.id ? { ...m, resuelta: true } : m)), { de: 'bot', texto: a.texto, error: a.error }]
    default: return mensajes
  }
}
// El servidor guarda una sola propuesta: al pedir otra acción, la anterior ya no vale
const cerrarPropuesta = (m) => (m.accion ? { ...m, resuelta: true } : m)

export function mensajeError(err) {
  if (err.response?.data?.error) return err.response.data.error
  return 'No hay conexión con el servidor. Revisa tu internet y vuelve a intentar.'
}
