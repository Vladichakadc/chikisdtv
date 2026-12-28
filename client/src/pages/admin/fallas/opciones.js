// Listas de "¿Cuál fue la causa?" y "¿Qué se hizo?": primero lo más probable en
// ese caso y después lo demás, por grupos. `datos` viene de GET /admin/fallas-cuenta.
const MAX_PROBABLES = 6

const probablesPrimero = (grupos, clave, sugeridas) => {
  const l = grupos.map(g => ({ grupo: g.grupo, lista: g[clave] }))
  const probables = sugeridas.filter(o => l.some(g => g.lista.includes(o)))
  if (!probables.length) return l
  return [{ grupo: 'Más probables en este caso', lista: probables },
    ...l.map(g => ({ ...g, lista: g.lista.filter(o => !probables.includes(o)) })).filter(g => g.lista.length)]
}

// `deCuenta`: falló toda la cuenta, no va lo de una sola persona. `guardada` se
// deja aunque no corresponda, para no perderla al editar.
export const opcionesCausa = (datos, { tipo, deCuenta, guardada }) => probablesPrimero(
  datos.gruposCausas.filter(g => !deCuenta || g.origen !== 'cliente' || g.afectaCuenta || g.causas.includes(guardada)),
  'causas', datos.causasProbables[tipo] || [])

// Sin causa todavía, se sugiere lo primero que se intenta en las causas probables de esa falla
export const opcionesSolucion = (datos, { tipo, causa, deCuenta, guardada }) => probablesPrimero(
  datos.gruposSoluciones.filter(g => !deCuenta || !g.delCliente || g.soluciones.includes(guardada)), 'soluciones',
  causa ? datos.solucionesProbables[causa] || []
    : [...new Set((datos.causasProbables[tipo] || []).map(c => datos.solucionesProbables[c]?.[0]).filter(Boolean))].slice(0, MAX_PROBABLES))

export const estaEn = (grupos, valor) => grupos.some(g => g.lista.includes(valor))
