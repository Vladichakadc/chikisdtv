import { createContext, useContext } from 'react'
import { ResponsiveContainer as Contenedor } from 'recharts'

// Alto mínimo de las gráficas: lo pone la ventana de “Ampliar” (GraficaAmpliada.jsx).
// Por eso toda gráfica toma ResponsiveContainer de aquí y no de recharts.
const MINIMO = 150 // las de adorno (una tendencia dentro de una tarjeta) no crecen
export const AltoGrafica = createContext(0)

export function ResponsiveContainer({ height, ...props }) {
  const alto = useContext(AltoGrafica)
  return <Contenedor {...props} height={typeof height === 'number' && height >= MINIMO ? Math.max(height, alto) : height} />
}
