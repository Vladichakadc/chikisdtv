import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { callar, comoSeDice, decir, elegirVoz, esApple, frasesDe, leerPreferencia } from './voz'

const v = (lang, localService = true) => ({ lang, localService })

describe('voz del asistente', () => {
  it('prefiere español de América del propio equipo; por internet, solo si se aceptó', () => {
    expect(elegirVoz([v('en-US'), v('es-ES'), v('es_MX')]).voz.lang).toBe('es_MX')
    expect(elegirVoz([v('es-CO', false), v('es-AR')], { aceptaInternet: true }).voz.lang).toBe('es-AR')
    const internet = [v('es-CO', false), v('en-US'), v('est-EE')]
    expect(elegirVoz(internet)).toEqual({ voz: null, estado: 'internet' })
    expect(elegirVoz(internet, { aceptaInternet: true }).voz.lang).toBe('es-CO')
    expect(elegirVoz([v('en-US')], { aceptaInternet: true }).estado).toBe('falta')
  })
  it('en iPhone y iPad habla aunque la lista de voces llegue vacía', () => {
    expect(elegirVoz([], { apple: true })).toEqual({ voz: null, estado: 'lista' })
    expect(elegirVoz([v('es-MX', false)], { apple: true }).voz.lang).toBe('es-MX')
    expect([['iPhone; CriOS', 5], ['Macintosh', 5], ['Macintosh', 0], ['Android', 5]].map(([userAgent, maxTouchPoints]) => esApple({ userAgent, maxTouchPoints }))).toEqual([true, true, false, false])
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

// Motor de voz simulado: `suena` dice cuáles intentos arrancan
describe('reproducir', () => {
  let motor, suena
  beforeEach(() => {
    vi.useFakeTimers()
    let intentos = 0
    motor = {
      speaking: false, pending: false, dichas: [], canceladas: 0,
      getVoices: () => [v('es-CO')], resume() {},
      cancel() { this.speaking = false; this.canceladas += 1 },
      speak(u) {
        if (u.text === 'uno') intentos += 1
        if (!suena(intentos)) return
        this.speaking = true; this.dichas.push(u.text)
        setTimeout(() => { u.onstart?.(); u.onend?.(); this.speaking = false }, 10)
      },
    }
    vi.stubGlobal('window', { speechSynthesis: motor })
    vi.stubGlobal('navigator', { userAgent: 'Windows', maxTouchPoints: 0 })
    vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(t) { this.text = t } })
  })
  afterEach(() => { callar(); vi.useRealTimers(); vi.unstubAllGlobals() })

  it('habla de inmediato si no había nada sonando y avisa al terminar', () => {
    suena = () => true
    const alTerminar = vi.fn(), alFallar = vi.fn()
    decir(['uno', 'dos'], { alTerminar, alFallar })
    expect(motor.dichas).toEqual(['uno', 'dos']) // sin espera: el iPhone lo exige
    vi.runAllTimers()
    expect([alTerminar.mock.calls.length, alFallar.mock.calls.length]).toEqual([1, 0])
  })
  it('si interrumpe otra lectura, espera un momento: Chrome queda mudo sin esa pausa', () => {
    suena = () => true
    motor.speaking = true
    decir(['uno'])
    expect(motor.dichas).toEqual([])
    vi.advanceTimersByTime(300)
    expect(motor.dichas).toEqual(['uno'])
  })
  it('callar cuando nada suena no toca el motor: la respuesta que sigue se oye', () => {
    suena = () => true
    vi.advanceTimersByTime(5000)
    callar()
    expect(motor.canceladas).toBe(0)
    decir(['uno'])
    expect(motor.dichas).toEqual(['uno'])
  })
  it('si no arranca lo intenta otra vez, y si tampoco, lo dice', () => {
    suena = (n) => n === 2
    decir(['uno'])
    vi.runAllTimers()
    expect(motor.dichas).toEqual(['uno'])
    suena = () => false
    const alFallar = vi.fn(), alTerminar = vi.fn()
    decir(['uno'], { alFallar, alTerminar })
    vi.runAllTimers()
    expect([alFallar.mock.calls.length, alTerminar.mock.calls.length]).toEqual([1, 1])
  })
  it('viene activada', () => { expect(leerPreferencia()).toBe(true) })
})
