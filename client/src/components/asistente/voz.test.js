import { describe, it, expect } from 'vitest'
import { comoSeDice, elegirVoz, frasesDe } from './voz'

const v = (lang, localService = true) => ({ lang, localService })

describe('voz del asistente', () => {
  it('prefiere español de Colombia o América y nunca una voz por internet', () => {
    expect(elegirVoz([v('en-US'), v('es-ES'), v('es_MX')]).lang).toBe('es_MX')
    expect(elegirVoz([v('es-CO', false), v('es-AR')]).lang).toBe('es-AR')
    expect(elegirVoz([v('es-CO', false), v('en-US'), v('est-EE')])).toBeNull()
    // iPhone: todas son del equipo
    expect(elegirVoz([v('en-US'), v('es-MX', false)], { apple: true }).lang).toBe('es-MX')
  })
  it('dice pesos, dólares, fechas y pantallas como se hablan', () => {
    expect(comoSeDice('Debe $1.020.000. Son US$1,250.5')).toBe('Debe 1.020.000 pesos. Son 1250,5 dólares')
    expect(comoSeDice('quedarían -$50.000')).toBe('quedarían menos 50.000 pesos')
    expect(comoSeDice('Sin señal · Ana (M1-3) · 2026-12-05')).toBe('Sin señal, Ana (M1, pantalla 3), 5 de diciembre de 2026')
  })
  it('lee la lista, cuántos faltan y que hay que confirmar', () => {
    expect(frasesDe({ texto: 'Vencen 7 clientes. Revisa.', filas: [{ titulo: 'Ana', detalle: 'vence hoy' }], masFilas: 6 }))
      .toEqual(['Vencen 7 clientes.', 'Revisa.', 'Ana: vence hoy.', 'Y 6 más.'])
    expect(frasesDe({ texto: 'Revisa y confirma:', accion: { titulo: 'Registrar falla', detalle: 'Sin señal' } }).at(-1)).toMatch(/Confirma o cancela/)
  })
})
