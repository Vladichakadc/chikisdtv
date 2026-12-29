// Lógica pura de la conversación con el asistente (sin React, para probarla).
export const MAX_TEXTO = 600 // igual que server/bot/limites.js

// Al abrir solo se ven las sugerencias: Chiki se presenta hablando
export const INICIO = {
  de: 'bot',
  sugerencias: ['¿Cómo va el negocio?', '¿Qué tengo que hacer hoy?', '¿Quién vence esta semana?', 'Un cliente tiene una falla'],
}

// Lo que dice en voz alta, con el saludo de la hora
export const presentacion = (saludo) => `${saludo} Soy Chiki. Pregúntame como le hablarías a alguien del equipo. Recuerdo de qué venimos hablando: después de preguntar por un cliente, puedes decir solo "¿cuánto debe?"`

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

// Con qué pregunta salió la respuesta `i`
export const preguntaDe = (mensajes, i) => mensajes.slice(0, i).findLast(m => m.de === 'yo')?.texto

// Se califica lo que contestó con datos o pasos; un saludo o un "no puedo", no
const SIN_OPINION = new Set(['saludo', 'gracias', 'grafico', 'entendido', 'baila', 'limite', 'por_confirmar', 'accesos', 'correccion', 'registrar_falla', 'marcar_contacto', 'recordar', 'recordatorios', 'excel'])
export const seOpina = (m) => !!m.intencion && !m.error && !m.accion && !SIN_OPINION.has(m.intencion)

// Lo que oye quien no ve el gráfico: los extremos, no cada columna
export function resumenGrafico(g) {
  if (g.resumen) return g.resumen
  const l = g.datos
  if (g.series) return `Gráfico de ${g.series.join(' y ')}. ${l.map(d => `${d.titulo}: ${d.texto} y ${d.otro.texto}`).join('. ')}.`
  const max = l.reduce((a, b) => (b.alto > a.alto ? b : a)), min = l.reduce((a, b) => (b.alto < a.alto ? b : a))
  return `Gráfico de ${l.length} columnas, de ${l[0].titulo} a ${l.at(-1).titulo}. La más alta es ${max.titulo}, con ${max.texto}, y la más baja ${min.titulo}, con ${min.texto}.`
}

export function mensajeError(err) {
  if (err.response?.data?.error) return err.response.data.error
  return 'No hay conexión con el servidor. Revisa tu internet y vuelve a intentar.'
}
