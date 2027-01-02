import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const RAIZ = join(process.cwd(), 'src')
const archivos = readdirSync(RAIZ, { recursive: true }).map(String).filter(f => f.endsWith('.jsx') && !f.includes('.test.'))
const leer = (f) => readFileSync(join(RAIZ, f), 'utf8')
// Fondo que se desplaza entero en el celular (los `sm:` y `md:` son solo de pantallas grandes)
const SE_DESPLAZA = /className="[^"]*fixed inset-0[^"]*(?<![:\w-])overflow-(?:y-)?auto[^"]*"/

describe('ventanas en el celular', () => {
  const altas = archivos.filter(f => SE_DESPLAZA.test(leer(f)))

  it('encuentra las ventanas altas', () => expect(altas.length).toBeGreaterThan(8))

  it.each(altas)('%s deja el encabezado y la X a la vista al bajar', (f) => {
    const codigo = leer(f)
    expect(codigo).toMatch(/['"]ventana /)
    expect(codigo).toContain('ventana-cabecera')
  })

  it('el aviso no tapa el encabezado de la ventana', () => {
    const clases = leer('context/UiContext.jsx').match(/'t-aviso [^']*'/)[0]
    expect(clases).toMatch(/ bottom-\[/)
    expect(clases).not.toMatch(/ top-/)
  })
})
