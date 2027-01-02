// Filtrar la página tocando una barra. Con el mouse, el detalle sale al pasar y un clic
// filtra. En una pantalla táctil el primer toque muestra el detalle y el segundo, sobre la
// misma barra, filtra: así leer una cifra nunca cambia la página sin querer.
const ESPERA = 6000
let ultimo = { clave: null, cuando: 0 }

export const esTactil = () => typeof window !== 'undefined' && !!window.matchMedia?.('(hover: none)').matches

export function confirmado(clave, { tactil = esTactil(), ahora = Date.now() } = {}) {
  if (!tactil) return true
  const segundo = ultimo.clave === clave && ahora - ultimo.cuando < ESPERA
  ultimo = segundo ? { clave: null, cuando: 0 } : { clave, cuando: ahora }
  return segundo
}

// Propiedades para <Bar> o <Pie>. `campo`: el dato que identifica la barra
export function alTocar(onElegir, campo = 'nombre') {
  if (!onElegir) return {}
  return {
    cursor: 'pointer',
    onClick: (e) => {
      const fila = e?.payload?.payload ?? e?.payload ?? e, v = fila?.[campo]
      if (v != null && confirmado(`${campo}|${v}`)) onElegir(v, fila)
    },
  }
}
