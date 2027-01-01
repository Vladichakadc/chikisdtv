// Carga de las cifras del Dashboard: cada fuente se guarda por separado y al final
// se sabe cuáles fallaron, para no decir "actualizado" si algo se quedó viejo.

// Una respuesta lenta no puede pisar a otra pedida después: cada fuente recuerda
// el número del último pedido que ya se guardó.
export function crearCargador() {
  let ultimo = 0
  const guardado = {}
  // `fuentes`: [{ nombre, pedir: () => Promise<datos>, guardar: (datos) => void }]
  return async function cargar(fuentes) {
    const n = ++ultimo
    const fallaron = await Promise.all(fuentes.map(async ({ nombre, pedir, guardar }) => {
      try {
        const datos = await pedir()
        if (n > (guardado[nombre] || 0)) { guardado[nombre] = n; guardar(datos) }
        return null
      } catch { return nombre }
    }))
    return fallaron.filter(Boolean)
  }
}

// Lo que se le dice a la persona después de tocar "Sincronizar"
export function avisoSincronizado(fallaron, total) {
  if (!fallaron.length) return { texto: 'Todas las cifras están actualizadas.', tipo: 'success' }
  if (fallaron.length >= total) return { texto: 'No se pudo actualizar. Revisa tu conexión y vuelve a tocar Sincronizar.', tipo: 'error' }
  const lista = fallaron.length === 1 ? fallaron[0] : `${fallaron.slice(0, -1).join(', ')} y ${fallaron.at(-1)}`
  return { texto: `No se actualizó: ${lista}. Ahí sigues viendo las cifras anteriores; lo demás está al día.`, tipo: 'error' }
}
