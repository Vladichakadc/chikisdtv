import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { normalizarTelefono, urlWhatsAppTexto, esDispositivoMovil, abrirWhatsApp, avisoWhatsApp, modoWhatsApp, guardarModoWhatsApp, urlWhatsAppApp } from './telefono'

describe('normalizarTelefono', () => {
  it('celular colombiano sin indicativo → 57', () => {
    expect(normalizarTelefono('300 123 4567')).toMatchObject({ numero: '573001234567', conIndicativo: true, origen: 'colombia' })
    expect(normalizarTelefono('3001234567', 'Colombia')).toMatchObject({ numero: '573001234567', conIndicativo: true })
  })
  it('respeta el indicativo escrito con + o 00', () => {
    expect(normalizarTelefono('+57 314 2243706')).toMatchObject({ numero: '573142243706', origen: 'internacional' })
    expect(normalizarTelefono('+34 612 345 678', 'Colombia')).toMatchObject({ numero: '34612345678', conIndicativo: true })
    expect(normalizarTelefono('0034612345678')).toMatchObject({ numero: '34612345678', conIndicativo: true })
  })
  it('usa el país del cliente para poner el indicativo', () => {
    expect(normalizarTelefono('612 345 678', 'España')).toMatchObject({ numero: '34612345678', conIndicativo: true, origen: 'pais' })
    expect(normalizarTelefono('(305) 555-0123', 'Estados Unidos')).toMatchObject({ numero: '13055550123', conIndicativo: true })
    expect(normalizarTelefono('0412 1234567', 'Venezuela')).toMatchObject({ numero: '584121234567', conIndicativo: true })
    expect(normalizarTelefono('9876 5432', 'Honduras')).toMatchObject({ numero: '50498765432', conIndicativo: true })
    expect(normalizarTelefono('06 12345678', 'Holanda')).toMatchObject({ numero: '31612345678' })
    expect(normalizarTelefono('416 555 0199', 'Canadá ')).toMatchObject({ numero: '14165550199' })
  })
  it('no duplica el indicativo si ya viene sin "+"', () => {
    expect(normalizarTelefono('34612345678', 'España')).toMatchObject({ numero: '34612345678' })
    expect(normalizarTelefono('573001234567', 'Colombia')).toMatchObject({ numero: '573001234567' })
  })
  it('sin país ni patrón conocido queda marcado sin indicativo', () => {
    expect(normalizarTelefono('612345678')).toMatchObject({ numero: '612345678', conIndicativo: false, origen: 'sin_indicativo' })
    expect(normalizarTelefono('')).toMatchObject({ numero: '', origen: 'vacio' })
    expect(normalizarTelefono(null)).toMatchObject({ origen: 'vacio' })
  })
})

describe('urlWhatsAppTexto', () => {
  it('celular: abre la app (api.whatsapp.com)', () => {
    expect(urlWhatsAppTexto('573001234567', 'Hola 📺', { movil: true })).toBe('https://api.whatsapp.com/send/?phone=573001234567&text=Hola%20%F0%9F%93%BA')
    expect(urlWhatsAppTexto('', 'Hola', { movil: true })).toBe('https://api.whatsapp.com/send/?text=Hola')
  })
  it('computador: abre WhatsApp Web con el chat y el texto', () => {
    expect(urlWhatsAppTexto('573001234567', 'Hola 📺', { movil: false })).toBe('https://web.whatsapp.com/send?phone=573001234567&text=Hola%20%F0%9F%93%BA')
    expect(urlWhatsAppTexto('573001234567', '', { movil: false })).toBe('https://web.whatsapp.com/send?phone=573001234567')
  })
  it('computador sin número: página principal de WhatsApp Web (/send sin número queda en blanco)', () => {
    expect(urlWhatsAppTexto('', 'Hola', { movil: false })).toBe('https://web.whatsapp.com/')
    expect(urlWhatsAppTexto('', '', { movil: false })).toBe('https://web.whatsapp.com/')
  })
})

describe('esDispositivoMovil', () => {
  it('distingue celular, iPad y computador', () => {
    expect(esDispositivoMovil({ userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-A546E) Mobile Safari' })).toBe(true)
    expect(esDispositivoMovil({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)' })).toBe(true)
    expect(esDispositivoMovil({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 5 })).toBe(true)
    expect(esDispositivoMovil({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131' })).toBe(false)
    expect(esDispositivoMovil({ userAgentData: { mobile: false }, userAgent: 'x' })).toBe(false)
  })
})

describe('modos de WhatsApp en el computador', () => {
  let open, writeText
  beforeEach(() => {
    const store = {}
    open = vi.fn(() => ({}))
    writeText = vi.fn(() => Promise.resolve())
    vi.stubGlobal('window', { open, location: {} })
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', maxTouchPoints: 0, clipboard: { writeText } })
    vi.stubGlobal('localStorage', { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v) } })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('por defecto abre WhatsApp Web en el chat, con el mensaje', () => {
    expect(modoWhatsApp()).toBe('web')
    const r = abrirWhatsApp('573001112233', 'Hola')
    expect(open.mock.calls[0][0]).toBe('https://web.whatsapp.com/send?phone=573001112233&text=Hola')
    expect(r).toMatchObject({ modo: 'web', copiado: false, abierta: true })
    expect(avisoWhatsApp(r, { numero: '573001112233' }).texto).toMatch(/dale enviar/)
  })

  it('si eligió solo copiar no abre ventanas, salvo que el botón siempre abra', () => {
    guardarModoWhatsApp('abierta')
    abrirWhatsApp('573001112233', 'Hola', { siempre: true })
    expect(open).toHaveBeenCalledTimes(1)
    open.mockClear()
    const r = abrirWhatsApp('573001112233', 'Hola')
    expect(open).not.toHaveBeenCalled()
    expect(writeText).toHaveBeenCalledWith('Hola')
    expect(r).toMatchObject({ modo: 'abierta', copiado: true, abierta: false })
    expect(avisoWhatsApp(r, { numero: '573001112233' }).texto).toMatch(/\+573001112233/)
  })

  it('modo web abre una pestaña con el chat directo', () => {
    guardarModoWhatsApp('web')
    abrirWhatsApp('573001112233', 'Hola')
    expect(open.mock.calls[0][0]).toMatch(/^https:\/\/web\.whatsapp\.com\/send\?phone=573001112233/)
  })

  it('arma el enlace de la app de escritorio', () => {
    expect(urlWhatsAppApp('573001112233', 'Hola mundo')).toBe('whatsapp://send?phone=573001112233&text=Hola%20mundo')
  })
})

describe('WhatsApp en el celular', () => {
  let open, doc, tocados, avisos
  beforeEach(() => {
    vi.useFakeTimers()
    open = vi.fn(() => ({})); tocados = []; avisos = []
    const oyentes = new Set()
    doc = {
      hidden: false, body: { appendChild() {} },
      createElement: () => ({ style: {}, click() { tocados.push(this.href) }, remove() {} }),
      addEventListener: (_, f) => oyentes.add(f), removeEventListener: (_, f) => oyentes.delete(f),
      ocultar(v) { doc.hidden = v; [...oyentes].forEach(f => f()) },
    }
    vi.stubGlobal('window', { open, location: {}, dispatchEvent: e => avisos.push(e.detail.url) })
    vi.stubGlobal('CustomEvent', class { constructor(tipo, { detail }) { this.type = tipo; this.detail = detail } })
    vi.stubGlobal('document', doc)
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0) CriOS/140 Mobile' })
  })
  afterEach(() => { vi.runAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals() })

  it('llama a la app sin abrir ninguna pestaña, mensaje tras mensaje', () => {
    for (const n of ['573001112233', '573004445566']) {
      doc.ocultar(false)
      expect(abrirWhatsApp(n, 'Hola 📺')).toEqual({ modo: 'movil', copiado: false, abierta: true })
      expect(tocados.at(-1)).toBe(`whatsapp://send?phone=${n}&text=Hola%20%F0%9F%93%BA`)
      doc.ocultar(true)
      vi.advanceTimersByTime(5000)
    }
    expect(open).not.toHaveBeenCalled()
    expect(avisos).toEqual([])
  })

  it('si la app no respondió, avisa con ese mismo mensaje', () => {
    abrirWhatsApp('573001112233', 'Hola')
    vi.advanceTimersByTime(3500)
    expect(avisos).toEqual(['https://api.whatsapp.com/send/?phone=573001112233&text=Hola'])
    expect(open).not.toHaveBeenCalled()
  })

  it('si salió y volvió antes del tiempo, no avisa', () => {
    abrirWhatsApp('573001112233', 'Hola')
    doc.ocultar(true); doc.ocultar(false)
    vi.advanceTimersByTime(3500)
    expect(avisos).toEqual([])
  })
})
