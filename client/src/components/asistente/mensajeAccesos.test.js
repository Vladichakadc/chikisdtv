import { describe, expect, it } from 'vitest'
import { frasesDe } from './voz'
import { datosDe, mensajeAccesos } from './mensajeAccesos'

const datos = { cuentaId: 'M001', usuario: 'user01', contrasena: 'Ab*9_x', fechaFin: '2027-02-06' }
const ana = { nombre: 'Ana Rojas', pantallas: [{ nickname: 'ana1', vence: '2027-01-15' }, { nickname: 'ana2', vence: '2027-01-10' }] }
describe('accesos de una cuenta', () => {
  it('al cliente no le llega el código ni el vencimiento de la cuenta padre', () => {
    const t = mensajeAccesos(datos, ana)
    expect(t).toContain('¡Hola, Ana!')
    expect(t).toContain('`user01`')
    expect(t).toContain('`Ab*9_x`') // tal cual, sin perder símbolos
    expect(t).toContain('ana1, ana2')
    expect(t).toContain('10/01/2027') // el que vence primero
    expect(t).not.toMatch(/M001|06\/02\/2027/)
  })
  it('sin cliente trae la cuenta completa, y avisa lo que falta', () => {
    expect(mensajeAccesos(datos)).toMatch(/Cuenta: \*M001\*[\s\S]*06\/02\/2027/)
    expect(datosDe({ cuentaId: 'M2', usuario: 'u', contrasena: null })).toContainEqual(['Contraseña', null])
  })
  it('la voz no lee la clave: la respuesta solo dice de qué cuenta es', () => {
    expect(frasesDe({ texto: 'Estos son los accesos de la cuenta M001.', accesos: [{ cuentaId: 'M001' }] }).join(' ')).toBe('Estos son los accesos de la cuenta M001.')
  })
})
