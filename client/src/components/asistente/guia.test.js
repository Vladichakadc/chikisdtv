import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { armarMensaje } from './mensajeListo'
import { frasesDe } from './voz'

const raiz = new URL('../../', import.meta.url).pathname
const archivos = (d) => readdirSync(d, { withFileTypes: true }).flatMap(f => (f.isDirectory() ? archivos(join(d, f.name)) : /\.jsx?$/.test(f.name) && !/\.test\./.test(f.name) ? [join(d, f.name)] : []))

describe('guía del asistente', () => {
  it('nombra botones y campos que existen en las páginas', () => {
    const guia = readFileSync(join(raiz, '../../server/bot/guia.js'), 'utf8').split('\n').filter(l => !l.startsWith('//')).join('\n')
    const nombres = [...new Set([...guia.matchAll(/“([^”]+)”/g)].map(m => m[1]))]
    const codigo = archivos(join(raiz, 'pages')).map(f => readFileSync(f, 'utf8')).join('\n')
    expect(nombres.length).toBeGreaterThan(30)
    expect(nombres.filter(n => !codigo.includes(n))).toEqual([])
  })
  it('enlaza a páginas del menú', () => {
    const menu = readFileSync(join(raiz, 'layouts/navegacion.js'), 'utf8')
    const guia = readFileSync(join(raiz, '../../server/bot/guia.js'), 'utf8')
    for (const [, nombre, a] of guia.matchAll(/\['([^']+)', '(\/admin[^']*)'\]/g)) expect(menu, a).toContain(`to: '${a}', label: '${nombre}'`)
  })
  it('los pasos también se leen en voz alta', () => {
    expect(frasesDe({ texto: 'Para renovar:', pasos: ['Abre Clientes.'], nota: 'Listo.' }).join(' ')).toMatch(/Paso 1.*Abre Clientes.*Listo/)
  })
})

describe('mensaje listo', () => {
  it('cobro: usa la plantilla de Tareas de hoy y registra cada deuda', () => {
    const r = armarMensaje({ tipo: 'cobro', motivos: [{ tipo: 'cobrar', idPantalla: 'M1-1', nombre: 'Ana', montoDebe: 20000, debeDesde: '2026-01-05' }] })
    expect(r.texto).toMatch(/Hola, Ana[^]*20\.000[^]*5 de enero/)
    expect(r.contactos('copiado')).toEqual([{ idPantalla: 'M1-1', tipo: 'cobro', canal: 'copiado' }])
  })
  it('renovación: precios del catálogo y la etapa que toca', () => {
    const r = armarMensaje({ tipo: 'renovacion', row: { idPantalla: 'M1-2', nombre: 'Luis', pantallas: 1, duracionReal: '2020-01-01' }, datos: { catalogo: [{ nombre: 'Mensual', precio: 15000, duracionDias: 30, numeroPantallas: 1 }], pantallasCliente: 1 } })
    expect(r.texto).toMatch(/Hola, Luis[^]*Mensual[^]*15\.000/)
    expect(r.contactos('whatsapp')).toEqual([{ idPantalla: 'M1-2', tipo: 'renovacion', canal: 'whatsapp', etapa: 'despues' }])
  })
})
