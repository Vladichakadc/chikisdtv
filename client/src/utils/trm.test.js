import { expect, it } from 'vitest'
import { textoTrm } from './trm'

const HOY = '2027-01-02', oficial = { trm: 3466.66, oficial: true, desde: '2026-12-31', hasta: '2027-01-04', fecha: HOY }
it('dice de qué día es y avisa cuando no es la oficial', () => {
  expect(textoTrm(oficial, HOY)).toEqual({ tono: 'bien', texto: 'TRM oficial de hoy' })
  expect(textoTrm({ ...oficial, fecha: '2026-12-31' }, HOY).texto).toMatch(/^TRM oficial del .*2026/)
  expect(textoTrm({ ...oficial, hasta: '2026-12-31' }, HOY)).toMatchObject({ tono: 'ojo' })
  expect(textoTrm({ trm: 3390, oficial: false, desde: '2026-12-20', fecha: HOY }, HOY).texto).toMatch(/última recarga, del .*2026/)
  expect(textoTrm(null, HOY).texto).toMatch(/escríbela/)
})
