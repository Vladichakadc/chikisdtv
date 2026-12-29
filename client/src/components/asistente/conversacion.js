// Lógica pura de la conversación con el asistente (sin React, para probarla).
export const MAX_TEXTO = 300 // igual que server/bot/limites.js

export const INICIO = {
  de: 'bot',
  texto: 'Hola, soy Chiki. Pregúntame como le hablarías a alguien del equipo. Recuerdo de qué venimos hablando: después de preguntar por un cliente, puedes decir solo "¿cuánto debe?".',
  sugerencias: ['¿Cómo va el negocio?', '¿Qué tengo que hacer hoy?', '¿Quién vence esta semana?', 'Un cliente tiene una falla'],
}

// La primera frase, con el saludo de la hora
export const inicioCon = (saludo) => [{ ...INICIO, texto: INICIO.texto.replace('Hola, soy', `${saludo} Soy`) }]

// La conversación no se guarda en el navegador: tiene datos de clientes
export function reducir(mensajes, a) {
  switch (a.tipo) {
    case 'pregunta': return [...mensajes, { de: 'yo', texto: a.texto }]
    // Dos preguntas en una llegan como dos respuestas
    case 'respuesta': return [...(a.datos.accion ? mensajes.map(cerrarPropuesta) : mensajes), ...(a.datos.partes || [a.datos]).map(p => ({ de: 'bot', ...p }))]
    case 'error': return [...mensajes, { de: 'bot', error: true, texto: a.texto }]
    case 'resuelta': return [...mensajes.map(m => (m.accion?.id === a.id ? { ...m, resuelta: true } : m)), { de: 'bot', texto: a.texto, error: a.error, hecho: a.hecho }]
    default: return mensajes
  }
}
// El servidor guarda una sola propuesta: al pedir otra acción, la anterior ya no vale
const cerrarPropuesta = (m) => (m.accion ? { ...m, resuelta: true } : m)

// Lo que falta por leer: todas las respuestas desde la última pregunta
export const sinLeer = (mensajes) => mensajes.slice(mensajes.findLastIndex(m => m.de === 'yo') + 1)

export function mensajeError(err) {
  if (err.response?.data?.error) return err.response.data.error
  return 'No hay conexión con el servidor. Revisa tu internet y vuelve a intentar.'
}
