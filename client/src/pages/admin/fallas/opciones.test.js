import { describe, it, expect } from 'vitest'
import c from '../../../../../server/utils/catalogoFallas.js'
import { estaEn, opcionesCausa, opcionesSolucion } from './opciones'

const datos = { gruposCausas: c.GRUPOS_CAUSA, causasProbables: c.CAUSAS_PROBABLES, gruposSoluciones: c.GRUPOS_SOLUCION, solucionesProbables: c.SOLUCIONES_PROBABLES }
const todas = (l) => l.flatMap(g => g.lista)

describe('opciones de causa y solución', () => {
  it('lo más probable va primero y nada se repite ni se pierde', () => {
    const causas = opcionesCausa(datos, { tipo: 'Fire TV: pide cuenta de Amazon' })
    expect(causas[0].lista[0]).toBe('Cliente deshabilitó la cuenta de Amazon')
    expect(todas(causas).toSorted()).toEqual(c.CAUSAS_FALLA.toSorted())
    const sol = opcionesSolucion(datos, { tipo: 'Fire TV: pide cuenta de Amazon', causa: 'Cliente deshabilitó la cuenta de Amazon' })
    expect(sol[0].lista[0]).toBe('Se registró de nuevo la cuenta de Amazon')
    expect(todas(sol).toSorted()).toEqual(c.GRUPOS_SOLUCION.flatMap(g => g.soluciones).toSorted())
  })
  it('sin causa, sugiere según lo que pasó', () => {
    expect(opcionesSolucion(datos, { tipo: 'Fire TV: el control no responde', causa: '' })[0].lista).toContain('Se cambiaron las pilas o se vinculó el control')
    expect(opcionesSolucion(datos, { tipo: 'Otra', causa: '' })[0].grupo).toBe('Cuenta y acceso')
  })
  it('en toda la cuenta no va lo de una sola persona, salvo lo ya guardado', () => {
    const x = { tipo: 'Se congela', causa: '', deCuenta: true }
    expect(estaEn(opcionesSolucion(datos, x), 'Se liberó memoria')).toBe(false)
    expect(estaEn(opcionesSolucion(datos, { ...x, guardada: 'Se liberó memoria' }), 'Se liberó memoria')).toBe(true)
  })
})
