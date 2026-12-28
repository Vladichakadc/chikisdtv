import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { arreglarDictado, escuchar, iosSinDictado, mensajeMicrofono } from './microfono'

describe('micrófono del asistente', () => {
  it('en iPhone solo Safari puede escuchar', () => {
    expect(iosSinDictado('Mozilla/5.0 (iPhone; CPU iPhone OS 26_0) AppleWebKit/605.1 CriOS/150.0 Mobile Safari/604.1')).toBe(true)
    expect(iosSinDictado('Mozilla/5.0 (iPhone; CPU iPhone OS 26_0) AppleWebKit/605.1 Version/26.0 Mobile Safari/604.1')).toBe(false)
  })
  it('arma los códigos de cuenta y pantalla que se dictan', () => {
    expect(arreglarDictado('Registra falla sin señal en m 1 pantalla 3')).toBe('Registra falla sin señal en M1-3')
    expect(arreglarDictado('fallas de eme 12')).toBe('fallas de M12')
    expect(arreglarDictado('quién me debe 20 mil')).toBe('quién me debe 20 mil')
  })
  it('explica por qué no pudo', () => {
    expect(mensajeMicrofono('not-allowed')).toMatch(/bloqueado/)
    expect(mensajeMicrofono('service-not-allowed')).toMatch(/teclado/)
    expect(mensajeMicrofono('raro')).toMatch(/Intenta de nuevo/)
  })

  describe('al escuchar', () => {
    let r
    beforeEach(() => {
      vi.useFakeTimers()
      vi.stubGlobal('window', { webkitSpeechRecognition: function M() { r = this; this.start = () => {}; this.stop = vi.fn(() => this.onend()); this.abort = vi.fn(() => this.onend()) } })
    })
    afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
    const fns = () => ({ alOir: vi.fn(), alTerminar: vi.fn(), alFallar: vi.fn() })

    it('entrega lo dicho cuando la persona hace una pausa', () => {
      const f = fns()
      escuchar(f)
      r.onresult({ results: [[{ transcript: 'quién vence' }]] })
      r.onresult({ results: [[{ transcript: 'quién vence hoy' }]] })
      expect(f.alTerminar).not.toHaveBeenCalled()
      vi.advanceTimersByTime(2000)
      expect(f.alTerminar).not.toHaveBeenCalled() // una pausa corta no corta
      vi.advanceTimersByTime(1000)
      expect(f.alTerminar).toHaveBeenCalledExactlyOnceWith('quién vence hoy')
    })
    it('cancelar no envía nada, y sin voz avisa', () => {
      const f = fns()
      const e = escuchar(f)
      r.onresult({ results: [[{ transcript: 'quién' }]] })
      e.cancelar()
      vi.advanceTimersByTime(90000)
      expect(f.alTerminar).not.toHaveBeenCalled()
      const g = fns()
      escuchar(g)
      r.onend()
      expect(g.alFallar.mock.calls[0][0]).toMatch(/No te escuché/)
    })
  })
})
