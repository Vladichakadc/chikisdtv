import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { faltaArchivo, recargarUnaVez } from './recarga'

describe('recarga', () => {
  let reload, datos
  beforeEach(() => {
    reload = vi.fn(); datos = {}
    vi.stubGlobal('window', { location: { reload } })
    vi.stubGlobal('navigator', { onLine: true })
    vi.stubGlobal('sessionStorage', { getItem: k => datos[k] ?? null, setItem: (k, v) => { datos[k] = v } })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('reconoce el archivo que falta en cada navegador', () => {
    for (const m of ['Failed to fetch dynamically imported module: https://x/assets/a.js', 'Importing a module script failed.', 'error loading dynamically imported module', 'Unable to preload CSS for /assets/a.css']) expect(faltaArchivo(new TypeError(m))).toBe(true)
    expect(faltaArchivo(new TypeError("Cannot read properties of undefined (reading 'map')"))).toBe(false)
  })
  it('recarga una vez y no se queda en bucle', () => {
    expect(recargarUnaVez(1e6)).toBe(true)
    expect(recargarUnaVez(1e6 + 5000)).toBe(false)
    expect(recargarUnaVez(1e6 + 60000)).toBe(true)
    expect(reload).toHaveBeenCalledTimes(2)
  })
  it('sin internet o sin memoria no recarga', () => {
    navigator.onLine = false
    expect(recargarUnaVez(1e6)).toBe(false)
    navigator.onLine = true
    sessionStorage.getItem = () => { throw new Error('bloqueado') }
    expect(recargarUnaVez(1e6)).toBe(false)
    expect(reload).not.toHaveBeenCalled()
  })
})
