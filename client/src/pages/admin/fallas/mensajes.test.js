import { describe, expect, it } from 'vitest'
import catalogo from '../../../../../server/utils/catalogoFallas.js'
import { PASOS, QUE_PASA, clientesPorAvisar, mensajeFalla } from './mensajes'

const base = { tipo: 'Se congela', fecha: '2026-03-10', nombre: 'Ana María Paz', nicknames: ['ana1', 'ana2'] }

describe('mensajeFalla', () => {
  it('avisa que se está trabajando y nombra las pantallas', () => {
    const m = mensajeFalla({ ...base, etapa: 'aviso' })
    expect(m).toContain('¡Hola, Ana!')
    expect(m).toContain('Sabemos que tu servicio (*ana1* y *ana2*) se está congelando.')
    expect(mensajeFalla({ ...base, etapa: 'aviso', reporto: true })).toContain('Recibimos tu reporte de que tu servicio')
  })
  it('cuenta que ya quedó, sin nombrar pantallas si no hay, y suma la nota', () => {
    const m = mensajeFalla({ ...base, nicknames: [], etapa: 'arreglada', nota: ' Nota ' })
    expect(m).toContain('la falla del 10-03-2026 en tu servicio.')
    expect(m).toContain('\n\nNota\n\n')
  })
  it('cada opción de "Qué pasó" tiene su frase', () => {
    expect(catalogo.TIPOS_FALLA.filter(t => !QUE_PASA[t])).toEqual(['Otra'])
  })
  it('a quien reporta un error de FlujoTV le explica los pasos, salvo que se quiten', () => {
    const x = { ...base, tipo: 'FlujoTV: error 506', etapa: 'aviso', reporto: true, nota: 'Nota' }
    const m = mensajeFalla(x)
    expect(m).toContain('muestra el error 506')
    expect(m).toContain('1. En los ajustes')
    expect(m).toContain('\n2. Si estaban bien')
    expect(m).toContain('\n\nNota\n\n')
    expect(m).not.toContain('no tienes que hacer nada')
    for (const y of [{ conPasos: false }, { reporto: false }]) expect(mensajeFalla({ ...x, ...y })).toContain('no tienes que hacer nada')
    expect(mensajeFalla({ ...x, etapa: 'arreglada' })).not.toContain('1. ')
  })
  it('cada error con guía tiene sus pasos', () => {
    expect(Object.keys(PASOS).toSorted()).toEqual(Object.keys(catalogo.GUIA_FALLA).toSorted())
  })
  it('un tipo desconocido no deja el texto a medias', () => {
    expect(mensajeFalla({ ...base, tipo: 'Otra', etapa: 'aviso' })).toContain('está presentando una falla')
  })
})

it('clientesPorAvisar: al arreglarse solo a quienes supieron de la falla', () => {
  const c = [{ clave: 'a', avisado: true }, { clave: 'b' }, { clave: 'c', reporto: true }, { clave: 'd', avisado: true, arreglada: true }]
  const claves = (...x) => clientesPorAvisar(c, ...x).map(y => y.clave).join('')
  expect(claves('aviso', 'faltan')).toBe('bc')
  expect(claves('arreglada', 'faltan')).toBe('ac')
  expect(claves('arreglada', 'todos')).toBe('abcd')
})
