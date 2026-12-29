import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { INICIO, MAX_TEXTO, mensajeError, preguntaDe, presentacion, reducir, seOpina, sinLeer, resumenGrafico } from './conversacion'
import { frasesDe } from './voz'

describe('conversación del asistente', () => {
  const propuesta = (id) => ({ tipo: 'respuesta', datos: { texto: 'Revisa', accion: { id } } })
  it('una propuesta nueva cierra la anterior; una consulta no', () => {
    let l = reducir([INICIO], propuesta('a'))
    l = reducir(l, { tipo: 'respuesta', datos: { texto: 'Otra cosa' } })
    expect(l[1].resuelta).toBeUndefined()
    l = reducir(l, propuesta('b'))
    expect([l[1].resuelta, l[3].resuelta]).toEqual([true, undefined])
  })
  it('al confirmar se quitan los botones de esa propuesta', () => {
    const l = reducir(reducir([], propuesta('a')), { tipo: 'resuelta', id: 'a', texto: 'Listo' })
    expect(l[0].resuelta).toBe(true)
    expect(l[1].texto).toBe('Listo')
  })
  it('dos preguntas en una llegan como dos respuestas, y se leen las dos', () => {
    let l = reducir([INICIO], { tipo: 'pregunta', texto: '¿quién vence y quién debe?' })
    l = reducir(l, { tipo: 'respuesta', datos: { partes: [{ texto: 'Vence Ana' }, { texto: 'Debe Luis' }] } })
    expect(sinLeer(l).map(m => m.texto)).toEqual(['Vence Ana', 'Debe Luis'])
  })
  it('se presenta hablando: en la pantalla solo quedan las sugerencias', () => {
    expect(INICIO.texto).toBeUndefined()
    expect(frasesDe({ texto: presentacion('Buenas noches, Vladimir.') })).toEqual(['Buenas noches, Vladimir.', 'Soy Chiki.', 'Pregúntame como le hablarías a alguien del equipo.', 'Recuerdo de qué venimos hablando:', 'después de preguntar por un cliente, puedes decir solo "¿cuánto debe?"'])
  })
  it('muestra el error del servidor o avisa que no hay conexión', () => {
    expect(mensajeError({ response: { data: { error: 'Vas muy rápido' } } })).toBe('Vas muy rápido')
    expect(mensajeError({})).toMatch(/conexión/)
  })
  it('se califica una respuesta con datos, junto a su pregunta', () => {
    const l = [INICIO, { de: 'yo', texto: '¿quién debe?' }, { de: 'bot', intencion: 'deudas' }, { de: 'yo', texto: 'hola' }, { de: 'bot', intencion: 'saludo' }]
    expect([preguntaDe(l, 2), preguntaDe(l, 4), preguntaDe(l, 0)]).toEqual(['¿quién debe?', 'hola', undefined])
    expect([l[2], l[4], INICIO, { intencion: 'deudas', accion: {} }, { intencion: null }].map(seOpina)).toEqual([true, false, false, false, false])
  })
  it('usa el mismo máximo de letras que el servidor', () => {
    expect(readFileSync('../server/bot/limites.js', 'utf8')).toContain(`MAX_TEXTO = ${MAX_TEXTO};`)
  })
})

describe('resumenGrafico', () => {
  it('dice los extremos con su cifra completa', () => {
    const d = (titulo, texto, alto) => ({ titulo, texto, alto })
    expect(resumenGrafico({ datos: [d('octubre', '$10', 0.5), d('noviembre', '$20', 1), d('diciembre', '$5', 0.25)] }))
      .toBe('Gráfico de 3 columnas, de octubre a diciembre. La más alta es noviembre, con $20, y la más baja diciembre, con $5.')
  })
  it('con dos series dice las dos cifras de cada fecha', () => {
    expect(resumenGrafico({ series: ['Ingresos', 'Costos'], datos: [{ titulo: 'Mayo', texto: '$10', otro: { texto: '$4' } }] })).toBe('Gráfico de Ingresos y Costos. Mayo: $10 y $4.')
  })
})
