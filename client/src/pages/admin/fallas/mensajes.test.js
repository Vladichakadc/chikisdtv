import { describe, expect, it } from 'vitest'
import catalogo from '../../../../../server/utils/catalogoFallas.js'
import { COMO } from '../../../../../server/bot/mensajeCliente.js'
import { ESCENAS } from './DibujosGuia'
import { CONTROLES, EQUIPOS, POR_IMAGEN, comoHacer, conGuia, dependeDelEquipo, enImagenes, pasosNivel1, quedaAMedias } from './nivel1'
import { QUE_PASA, clientesPorAvisar, mensajeComo, mensajeFalla } from './mensajes'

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
  it('a quien reporta le explica los pasos de su equipo, salvo que se quiten', () => {
    const x = { ...base, tipo: 'FlujoTV: error 506', etapa: 'aviso', reporto: true, nota: 'Nota' }
    const m = mensajeFalla(x)
    expect(m).toContain('muestra el error 506')
    expect(m).toContain('*Paso 1.* Oprime la casita')
    expect(m).toContain('*2* si sigue igual')
    expect(m).toContain('\n\nNota\n\n')
    expect(m).not.toContain('no tienes que hacer nada')
    expect(mensajeFalla({ ...x, equipo: 'box' })).toContain('*Preferencias del dispositivo*')
    for (const y of [{ conPasos: false }, { reporto: false }]) expect(mensajeFalla({ ...x, ...y })).toContain('no tienes que hacer nada')
    expect(mensajeFalla({ ...x, etapa: 'arreglada' })).not.toContain('*Paso 1.*')
  })
  it('un tipo desconocido no deja el texto a medias', () => {
    expect(mensajeFalla({ ...base, tipo: 'Otra', etapa: 'aviso' })).toContain('está presentando una falla')
  })
})

it('pregunta si ya quedó: con lo que reportó, y una sola vez a cada uno', () => {
  const m = mensajeFalla({ ...base, etapa: 'confirmar', reporto: true })
  expect(m).toContain('nos reportaste que tu servicio (*ana1* y *ana2*) se está congelando')
  expect(m).toMatch(/\*1\* si ya funciona\n\*2\* si sigue igual y quieres que nos conectemos/)
  expect(mensajeFalla({ ...base, etapa: 'confirmar', tipos: ['Se congela', 'Sin señal'] })).toContain('Te escribimos por la falla del')
  expect(mensajeFalla({ ...base, etapa: 'confirmar', tipos: ['Se congela', 'Sin señal'] })).toContain('está presentando fallas')
  expect(clientesPorAvisar([{ clave: 'a', preguntado: true }, { clave: 'b', avisado: true }], 'confirmar', 'faltan').map(c => c.clave)).toEqual(['b'])
})

it('clientesPorAvisar: al arreglarse solo a quienes supieron de la falla', () => {
  const c = [{ clave: 'a', avisado: true }, { clave: 'b' }, { clave: 'c', reporto: true }, { clave: 'd', avisado: true, arreglada: true }]
  const claves = (...x) => clientesPorAvisar(c, ...x).map(y => y.clave).join('')
  expect(claves('aviso', 'faltan')).toBe('bc')
  expect(claves('arreglada', 'faltan')).toBe('ac')
  expect(claves('arreglada', 'todos')).toBe('abcd')
})

describe('cómo hacer algo que no es una falla', () => {
  it('Chiki y el navegador usan los mismos títulos', () => {
    expect(comoHacer.toSorted()).toEqual(COMO.map(([t]) => t).toSorted())
  })
  it.each(comoHacer)('%s: pasos completos en cada equipo', (tipo) => {
    for (const [equipo] of EQUIPOS) {
      const pasos = pasosNivel1(tipo, equipo)
      expect(pasos.length).toBeGreaterThan(0)
      for (const { texto, escena, datos } of pasos) {
        expect(Object.keys(ESCENAS)).toContain(escena)
        for (const m of Object.keys(datos.marcas || {})) expect(datos.opciones).toContain(m)
        expect(texto).not.toMatch(/undefined|de fábrica|restablec/i)
        if (/Borrar datos/.test(texto)) expect(texto).toMatch(/No oprimas \*Borrar datos/)
      }
      const m = mensajeComo({ tipo, nombre: 'Ana María', equipo })
      expect(m).toContain('¡Hola, Ana!')
      expect(m).toContain('*Paso 1.*')
      expect(m).not.toContain('falla')
    }
  })
})

describe('nivel 1', () => {
  it('cada opción de "Qué pasó" tiene su guía', () => {
    expect(conGuia.toSorted()).toEqual(catalogo.TIPOS_FALLA.toSorted())
  })
  it.each(catalogo.TIPOS_FALLA)('%s: pasos claros, con su dibujo y sin nada que borre algo', (tipo) => {
    for (const [equipo] of EQUIPOS) {
      const pasos = pasosNivel1(tipo, equipo)
      expect(pasos.length).toBeGreaterThan(2)
      expect(pasos.length).toBeLessThan(11)
      expect(new Set(pasos.map(p => p.texto)).size).toBe(pasos.length)
      expect(enImagenes(pasos).flat().map(p => p.numero)).toEqual(pasos.map((_, i) => i + 1))
      expect(Math.max(...enImagenes(pasos).map(l => l.length))).toBeLessThanOrEqual(POR_IMAGEN)
      for (const { texto: p, escena, datos } of pasos) {
        expect(Object.keys(ESCENAS)).toContain(escena)
        // El dibujo solo muestra «Conecta» si el texto lo dice
        if (escena === 'desenchufar') expect(/ conéctalo/.test(p)).toBe(!datos.sigue)
        // Una marca mal escrita dejaría el dibujo sin señalar nada
        for (const m of Object.keys(datos.marcas || {})) expect(datos.opciones).toContain(m)
        expect(p.length).toBeLessThan(300)
        expect(p).not.toMatch(/undefined|de fábrica|restablec/i)
        expect((p.match(/\*/g) || []).length % 2).toBe(0)
        if (/Borrar datos/.test(p)) expect(p).toMatch(/No oprimas \*Borrar datos/)
      }
      expect(mensajeFalla({ ...base, tipo, equipo, etapa: 'aviso', reporto: true }).length).toBeLessThan(3200)
    }
  })
  it('las guías largas van por partes, y el mensaje las nombra', () => {
    for (const t of catalogo.TIPOS_FALLA) for (const [e] of EQUIPOS) {
      const pasos = pasosNivel1(t, e)
      // Los errores de cuatro pasos o menos se entienden sin dividirlos
      if (pasos.length > 6) expect(pasos[0].seccion, t).toBeTruthy()
      const inicios = pasos.filter(p => p.inicia).map(p => p.seccion.numero)
      expect(inicios).toEqual(inicios.map((_, i) => i + 1))
    }
    expect(mensajeFalla({ ...base, tipo: 'Fire TV: el control no responde', etapa: 'aviso', reporto: true })).toContain('*▶ PARTE 2: Reinicia el control*\n\n*Paso 3.*')
  })
  it.each(CONTROLES)('control del Fire TV (%s): lo reinicia, lo sincroniza y nunca pide la combinación que borra el equipo', (control) => {
    const pasos = pasosNivel1('Fire TV: el control no responde', 'fire', control)
    expect(pasos.filter(p => p.inicia).map(p => p.seccion.titulo)).toEqual(['Revisa las pilas', 'Reinicia el control', 'Sincroniza el control', 'Si todavía no responde, usa tu celular'])
    expect(pasos.length).toBeLessThan(11)
    expect(pasos.every(p => p.texto.length < 300 && ESCENAS[p.escena])).toBe(true)
    // Derecha + Atrás restablece el Fire TV
    expect(pasos.map(p => p.texto).join(' ')).not.toMatch(/derecha/i)
    // El reinicio solo es seguro con el Fire TV sin corriente
    const combo = pasos.findIndex(p => p.escena === 'combo')
    if (control !== 'basico') expect(pasos[combo - 1].datos.sigue && /todavía desconectado/.test(pasos[combo].texto)).toBe(true)
    // Los botones de cada modelo, según Amazon
    expect(pasos[combo].datos.botones).toEqual({ volumen: ['izquierda', 'atras', 'menu'], microfono: ['izquierda', 'menu'], basico: ['casa', 'menu'] }[control])
    // Con el control sin pilas o el Fire TV desconectado no se pregunta si ya funciona
    const aMedias = pasos.flatMap((p, i) => (quedaAMedias(p, pasos[i + 1]) ? [i + 1] : []))
    expect(aMedias).toEqual(control === 'basico' ? [4] : [3, 4, 5, 6])
    // El enlace de WhatsApp lleva el texto codificado
    const m = mensajeFalla({ ...base, tipo: 'Fire TV: el control no responde', etapa: 'aviso', reporto: true, control })
    expect(encodeURIComponent(m).length).toBeLessThan(6000)
  })
  it('en el Fire TV la ruta a Configuración sirve con y sin la tuerca en el inicio', () => {
    const rutas = catalogo.TIPOS_FALLA.flatMap(t => pasosNivel1(t, 'fire')).filter(p => /tuerca ⚙️ al final/.test(p.texto))
    expect(rutas.length).toBeGreaterThan(5)
    expect(rutas.every(p => p.texto.includes('☰') && p.escena === 'fireEntrada')).toBe(true)
  })
  it('si Amazon bloqueó la aplicación no promete que reiniciar o reinstalar la arregle', () => {
    const texto = pasosNivel1('Fire TV: bloquea la aplicación', 'fire').map(p => p.texto).join(' ')
    expect(texto).toMatch(/decisión de Amazon/)
    expect(texto).not.toMatch(/conéctalo|reinstal|instala /i)
  })
  it('Downloader: por partes, sin código ni enlace escritos y sin vueltas para lo que Amazon no permite', () => {
    const guias = [comoHacer[0], ...conGuia.filter(t => t.startsWith('Downloader:'))]
    expect(guias.length).toBe(6)
    for (const t of guias) for (const [e] of EQUIPOS) {
      const todo = pasosNivel1(t, e).map(p => p.texto).join(' ')
      expect(todo).not.toMatch(/\d{5,}|https?:|\.apk|\bADB\b|Total Commander|VPN/i)
      expect(encodeURIComponent(mensajeComo({ tipo: t, nombre: 'Ana', equipo: e })).length).toBeLessThan(6000)
    }
    const fire = pasosNivel1(guias[0], 'fire')
    expect(fire.filter(p => p.inicia).map(p => p.seccion.titulo)).toEqual(['Instala Downloader', 'Dale permiso para instalar', 'Descarga e instala'])
    expect(fire.map(p => p.texto).join(' ')).toMatch(/7 veces.*Instalar apps desconocidas.*código que te enviamos/)
    expect(pasosNivel1('Downloader: dice aplicación no instalada', 'fire').at(-1).texto).toMatch(/no la borres/)
  })
  it('no pregunta por el equipo cuando la falla ya lo dice o da lo mismo', () => {
    expect(['Fire TV: el control no responde', 'TV Box: fecha y hora mal', 'Clave o acceso'].some(dependeDelEquipo)).toBe(false)
    expect(['La aplicación no abre', 'El equipo no conecta al wifi', 'Otra'].every(dependeDelEquipo)).toBe(true)
  })
})
