import { describe, expect, it } from 'vitest'
import { fechaHora, filtrarAccesos, resumenIds } from './accesos'

const lista = [
  { id: 1, motivo: 'cuentas_padre', usuarioEmail: 'ana@x.co', idPantallas: ['M1'] },
  { id: 2, motivo: 'exportar_excel', usuarioEmail: 'beto@x.co', idPantallas: ['M2-1', 'M2-2'] },
]
const ids = (f) => filtrarAccesos(lista, f).map(a => a.id)

describe('registro de accesos a claves', () => {
  it('filtra por acción, usuario y cuenta', () => {
    expect(ids({})).toEqual([1, 2])
    expect(ids({ motivos: ['Descargó el Excel del Planificador'] })).toEqual([2])
    expect(ids({ texto: 'ANA' })).toEqual([1])
    expect(ids({ texto: 'm2-2' })).toEqual([2])
  })
  it('resume listas largas y muestra la hora de Colombia', () => {
    expect(resumenIds(['a', 'b', 'c', 'd'], 1200)).toBe('a, b, c y 1197 más')
    expect(resumenIds(['a'], 1)).toBe('a')
    expect(resumenIds([], 0)).toBe('—')
    expect(fechaHora('2026-12-26T02:05:00.000Z')).toMatch(/25\/12\/2026.*9:05/)
  })
})
