import { readFileSync, readdirSync } from 'node:fs'
import { expect, it } from 'vitest'

// Una gráfica con el ResponsiveContainer de recharts no crecería al ampliarla
it('toda gráfica usa el contenedor de Lienzo.jsx', () => {
  const src = new URL('../../', import.meta.url).pathname
  const malas = readdirSync(src, { recursive: true }).map(String).filter(f => f.endsWith('.jsx') && !f.endsWith('Lienzo.jsx'))
    .filter(f => /import \{[^}]*\bResponsiveContainer\b[^}]*\} from 'recharts'/.test(readFileSync(src + f, 'utf8')))
  expect(malas).toEqual([])
})
