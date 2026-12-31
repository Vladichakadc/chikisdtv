import { describe, expect, it } from 'vitest'
import { armarEnvio, colaDe, etapaDe, opcionesEnvio } from './envioFalla'

const cl = (n, x = {}) => ({ clave: `c:${n}`, nombre: `Cliente ${n}`, nicknames: [], fallas: [1], reporto: false, avisado: false, arreglada: false, ...x })
const e = (...clientes) => ({ tipo: 'Se congela', fecha: '2026-12-20', abierta: true, mensaje: 'pasos', clientes })

describe('mensaje de una falla desde Chiki', () => {
  it('los tres mensajes dicen lo suyo', () => {
    const f = e(cl(1, { nombre: 'Abel Ramírez', reporto: true })), de = (x) => armarEnvio(f, f.clientes[0], x, { equipo: 'fire', control: 'volumen' })
    expect(de('recibido')).toMatch(/Hola, Abel[^]*Recibimos tu reporte[^]*se está congelando/)
    expect(de('recibido')).not.toMatch(/Paso 1/)
    expect(de('pasos')).toMatch(/Paso 1/)
    expect(de('arreglada')).toMatch(/ya está funcionando/)
    expect(de('confirmar')).toMatch(/ya quedó funcionando[^]*nos conectemos/)
    expect(['recibido', 'pasos', 'arreglada'].map(etapaDe)).toEqual(['aviso', 'aviso', 'arreglada'])
  })
  it('si falló toda la cuenta no ofrece pasos', () => {
    expect(opcionesEnvio(e(cl(1), cl(2))).map(([k]) => k)).toEqual(['recibido', 'confirmar', 'arreglada'])
    expect(opcionesEnvio(e(cl(1, { reporto: true }))).map(([k]) => k)).toEqual(['recibido', 'pasos', 'confirmar', 'arreglada'])
  })
  it('con varios van los que faltan; con uno se puede repetir', () => {
    const f = e(cl(1, { avisado: true }), cl(2), cl(3))
    expect(colaDe(f, 'recibido').map(c => c.clave)).toEqual(['c:2', 'c:3'])
    expect(colaDe(f, 'arreglada').map(c => c.clave)).toEqual(['c:1'])
    expect(colaDe(e(cl(1), cl(2)), 'arreglada')).toHaveLength(2)
    expect(colaDe(e(cl(1, { avisado: true })), 'recibido')).toHaveLength(1)
  })
})
