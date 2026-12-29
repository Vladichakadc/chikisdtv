import { readFileSync } from 'fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('../../config/api', () => ({ default: api }))

let voz, servidor, sonaron, falla, dura
const pausa = () => new Promise(r => setTimeout(r, 300))
beforeEach(async () => {
  vi.resetModules()
  sonaron = []; falla = false; dura = 1
  api.get.mockReset().mockResolvedValue({ data: { lista: true } })
  api.post.mockReset().mockImplementation(async (_r, { texto }) => ({ data: { texto } }))
  vi.stubGlobal('navigator', { userAgent: 'iPhone', maxTouchPoints: 5 })
  vi.stubGlobal('window', {})
  Object.assign(URL, { createObjectURL: (b) => b.texto, revokeObjectURL() {} })
  vi.stubGlobal('Audio', class {
    pause() { this.parado = true }
    play() {
      if (falla) return Promise.reject(new Error('NotAllowedError'))
      if (!this.src.startsWith('data:')) { sonaron.push(this.src); setTimeout(() => !this.parado && this.onended?.(), dura) }
      return Promise.resolve()
    }
  })
  servidor = await import('./vozServidor')
  voz = await import('./voz')
})

describe('voz del servidor', () => {
  it('la primera frase va sola y las demás se juntan sin pasar del límite', () => {
    expect(servidor.agrupar(['Hola.', 'Uno.', 'Dos.'])).toEqual(['Hola.', 'Uno. Dos.'])
    const largas = servidor.agrupar(['palabra '.repeat(200).trim(), 'x'.repeat(900)])
    expect(Math.max(...largas.map(g => g.length))).toBeLessThanOrEqual(400)
    expect(largas.join(' ').match(/palabra/g)).toHaveLength(200)
    expect(readFileSync('../server/voz/index.js', 'utf8')).toContain('MAX_VOZ = 400;')
  })
  it('al abrir espera a saber si está, y lee todo en orden', async () => {
    const alTerminar = vi.fn()
    voz.prepararVoz()
    voz.decir(['Hola.', 'Uno.', 'Dos.'], { alTerminar })
    await vi.waitFor(() => expect(alTerminar).toHaveBeenCalledTimes(1))
    expect(sonaron).toEqual(['Hola.', 'Uno. Dos.'])
    expect(voz.estadoVoz().estado).toBe('lista')
  })
  it('al callar no sigue ni avisa que terminó', async () => {
    dura = 200
    const alTerminar = vi.fn()
    await servidor.consultar()
    voz.decir(['Hola.', 'Uno.'], { alTerminar })
    await vi.waitFor(() => expect(sonaron).toEqual(['Hola.']))
    voz.callar()
    await pausa()
    expect(sonaron).toEqual(['Hola.'])
    expect(alTerminar).not.toHaveBeenCalled()
  })
  it('si falla a la mitad, el equipo lee lo que faltaba', async () => {
    const dichas = []
    vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(t) { this.text = t } })
    vi.stubGlobal('window', { speechSynthesis: { getVoices: () => [], speak: (u) => { dichas.push(u.text); u.onstart?.(); u.onend?.() } } })
    api.post.mockImplementation(async (_r, { texto }) => { if (texto !== 'Hola.') throw new Error('503'); return { data: { texto } } })
    await servidor.consultar()
    const alTerminar = vi.fn(), alFallar = vi.fn()
    voz.decir(['Hola.', 'Uno.', 'Dos.'], { alTerminar, alFallar })
    await vi.waitFor(() => expect(alTerminar).toHaveBeenCalledTimes(1))
    expect([sonaron, dichas]).toEqual([['Hola.'], ['Uno. Dos.']])
    expect(alFallar).not.toHaveBeenCalled()
    expect(servidor.disponible()).toBe(false)
  })
  it('si nada suena, lo dice', async () => {
    await servidor.consultar()
    falla = true
    const alFallar = vi.fn()
    voz.decir(['Hola.'], { alFallar })
    await vi.waitFor(() => expect(alFallar).toHaveBeenCalledTimes(1))
  })
})
