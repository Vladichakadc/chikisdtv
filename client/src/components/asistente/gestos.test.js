import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CARAS } from './Chiki'
import { HERRAMIENTAS } from './herramientasChiki'
import { SOBRIOS, gestoDe, gestoDeAviso, porCelebrar, yaCelebro } from './gestos'
import { TRAJES } from './trajesChiki'
import { pascua, temporadaDe } from './temporada'

const AZAR = [0, 0.3, 0.6, 0.999]
const todos = (m, anterior) => AZAR.map(r => gestoDe(m, anterior, () => r))
const dia = (a, m, d) => temporadaDe(new Date(a, m - 1, d, 12))

describe('un gesto por respuesta', () => {
  it('siempre hay uno, y está dibujado', () => {
    const casos = ['saludo', 'gracias', 'clima', 'accesos', 'limite', 'correccion', 'mensaje', 'guia_falla', 'equipos', 'caja', 'explorar', 'finanzas', 'algo_nuevo', null].map(intencion => ({ intencion, texto: 'x' }))
    for (const m of [...casos, { error: true }, { hecho: true }, { hecho: false }, { accion: { id: 1 } }, { festejo: { texto: 'x' } }, { grafico: {}, intencion: 'x' }, {}]) for (const g of todos(m)) expect(CARAS[g] || HERRAMIENTAS[g], `${JSON.stringify(m)} ${g}`).toBeTruthy()
    for (const t of ['success', 'error', 'warning', 'info', 'baila', 'fiesta', 'boton']) for (const r of AZAR) { const g = gestoDeAviso(t, null, () => r); expect(CARAS[g] || HERRAMIENTAS[g]).toBeTruthy() }
    expect(gestoDeAviso('otro')).toBeNull()
  })
  it('no repite el anterior si hay de dónde escoger', () => {
    for (const g of todos({ intencion: 'finanzas', texto: 'x' }, 'asiente')) expect(g).not.toBe('asiente')
  })
  it('nunca celebra una mala noticia', () => {
    const malas = [{ error: true }, { intencion: 'comparar', indicador: { cambio: '5%', buena: false } }, { intencion: 'x', texto: 'Hay 7 fallas abiertas.' }, { intencion: 'x', texto: 'Bajaron 12%.' }, { intencion: null, texto: 'No entendí' }]
    for (const m of malas) for (const g of todos(m)) expect(SOBRIOS).toContain(g)
  })
  it('que nadie deba no lo pone nervioso', () => {
    for (const g of todos({ intencion: 'deudas', texto: 'Ningún cliente tiene deuda de licencias.' })) expect(['asiente', 'curioso']).toContain(g)
  })
  it('soporte y NOC: sirena si hay incidentes, resuelto solo si es cierto', () => {
    const hay = { intencion: 'fallas_abiertas', texto: '7 fallas sin solucionar.' }
    expect(todos(hay)).toContain('sirena'); expect(todos(hay)).not.toContain('resuelto')
    expect(todos({ intencion: 'noc', texto: 'Hay 1 cuenta caída. Hay 3 fallas abiertas y 5 de 80 pantallas sin servicio.' })).toContain('sirena')
    expect(todos({ intencion: 'fallas_abiertas', texto: 'No hay fallas abiertas.' })).toEqual(AZAR.map(() => 'resuelto'))
    expect(todos({ intencion: 'guia_falla', texto: 'Qué bueno. ¿Con qué se arregló?' })).toEqual(AZAR.map(() => 'resuelto'))
    for (const texto of ['Qué bueno. La falla de Ana sigue abierta: ciérrala en Fallas y Soporte.', 'No hay fallas abiertas de "Sin señal". De otros tipos hay 4.']) for (const g of todos({ intencion: 'guia_falla', texto })) expect(['resuelto', 'sirena']).not.toContain(g)
    expect(gestoDeAviso('success', null, Math.random, 'Falla arreglada.')).toBe('resuelto')
    expect(gestoDeAviso('success', null, Math.random, 'Falla registrada.')).toBe('tiquete')
    expect(['orgulloso', 'bien']).toContain(gestoDeAviso('success', null, () => 0, 'Falla borrada.'))
  })
  it('la fiesta es solo para lo que supera el año pasado', () => {
    expect(todos({ festejo: { texto: 'x' }, indicador: { cambio: '5%', buena: true } })).toEqual(AZAR.map(() => 'fiesta'))
    expect(todos({ indicador: { cambio: '5%', buena: true } })).not.toContain('fiesta')
  })
})

describe('una fiesta por indicador y por día', () => {
  beforeEach(() => { const m = new Map(); vi.stubGlobal('localStorage', { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }) })
  it('vuelve si aparece otro indicador o cambia el día', () => {
    const hoy = new Date(2026, 11, 29, 9), manana = new Date(2026, 11, 30, 9)
    expect(porCelebrar(['a', 'b'], hoy)).toBe(true)
    yaCelebro(['a', 'b'], hoy)
    expect(porCelebrar(['a'], hoy)).toBe(false)
    expect(porCelebrar(['a', 'c'], hoy)).toBe(true)
    expect(porCelebrar(['a'], manana)).toBe(true)
  })
})

describe('el traje de cada temporada', () => {
  it('las fechas', () => {
    for (const [f, t] of [[[2026, 12, 1], 'navidad'], [[2026, 12, 29], 'navidad'], [[2026, 12, 31], 'anionuevo'], [[2027, 1, 1], 'anionuevo'], [[2027, 1, 6], 'reyes'], [[2026, 10, 31], 'halloween'], [[2026, 7, 20], 'patria'], [[2026, 8, 7], 'patria'], [[2026, 8, 15], 'cometas'], [[2026, 5, 10], 'lluvias'], [[2026, 3, 3], null]]) expect(dia(...f), String(f)).toBe(t)
  })
  it('las que cambian de fecha cada año', () => {
    for (const [a, m, d] of [[2024, 3, 31], [2025, 4, 20], [2026, 4, 5], [2027, 3, 28], [2028, 4, 16]]) expect(pascua(a).toLocaleDateString('en-CA')).toBe(new Date(a, m - 1, d).toLocaleDateString('en-CA'))
    expect(dia(2026, 2, 14)).toBe('carnaval') // sábado de Carnaval de Barranquilla: gana a San Valentín
    expect(dia(2026, 2, 17)).toBe('carnaval'); expect(dia(2026, 2, 18)).toBeNull()
    expect(dia(2027, 2, 9)).toBe('carnaval'); expect(dia(2026, 4, 3)).toBe('vacaciones')
    expect(dia(2026, 9, 19)).toBe('enamorados'); expect(dia(2026, 9, 20)).toBeNull(); expect(dia(2025, 9, 20)).toBe('enamorados')
  })
  it('todas tienen traje dibujado', () => {
    const usa = new Set(Array.from({ length: 1461 }, (_, i) => temporadaDe(new Date(2026, 0, 1 + i, 12))).filter(Boolean))
    expect([...usa].sort()).toEqual(Object.keys(TRAJES).sort())
    for (const t of Object.values(TRAJES)) expect(t.cabeza && t.cuerpo && t.zapato).toBeTruthy()
  })
})
