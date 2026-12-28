import { describe, expect, it } from 'vitest'
import { numerosADigitos } from './numeros'
import { arreglarDictado } from './microfono'

describe('números dictados con letras', () => {
  it('códigos de cuenta, errores y días', () => {
    expect(arreglarDictado('registra falla sin señal en eme uno pantalla tres')).toBe('registra falla sin señal en M1-3')
    expect(arreglarDictado('fallas de eme ciento veinticinco')).toBe('fallas de M125')
    expect(numerosADigitos('qué hago con el error quinientos ocho')).toBe('qué hago con el error 508')
    expect(numerosADigitos('quién vence en treinta y un días')).toBe('quién vence en 31 días')
    expect(numerosADigitos('ventas de dos mil veintiséis')).toBe('ventas de 2026')
    expect(numerosADigitos('debe veinte mil')).toBe('debe 20000')
  })
  it('no toca "un cliente" ni lo que ya viene con cifras', () => {
    expect(numerosADigitos('se le congela a un cliente')).toBe('se le congela a un cliente')
    expect(arreglarDictado('Registra falla en m 1 pantalla 3')).toBe('Registra falla en M1-3')
  })
})
