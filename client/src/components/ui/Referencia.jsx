import { ReferenceLine } from 'recharts'

// Línea de promedio, color según el resultado y marca de la meta en las gráficas por mes.
// Cálculos en utils/referencias.js. El color nunca va solo: la línea ya separa las barras
// de un lado y del otro, y la leyenda dice cuál es cuál.
export const RESULTADO = { bien: '#0b7a55', mal: '#c2500a', linea: '#334155', curso: '#94a3b8' }

// Recharts reconoce la línea por su tipo: por eso es una función y no un componente
export const lineaPromedio = (valor) => (valor == null ? null : <ReferenceLine y={valor} stroke={RESULTADO.linea} strokeDasharray="4 3" strokeWidth={1.5} ifOverflow="extendDomain" />)

// Nombre de un eje cuyos números no se explican solos (el XAxis necesita height={42})
export const nombreEje = (value) => ({ value, position: 'insideBottom', offset: 5, fontSize: 11, fill: '#475569' })

const Cuadro = ({ color }) => <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />

// `colores` agrega qué significa cada uno; `enCurso`, el mes que aún no se juzga
export function LeyendaPromedio({ valor, formato, colores, peor = 'Peor que el promedio', enCurso }) {
  if (valor == null) return null
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600" aria-label="Línea de promedio">
      <li><span aria-hidden="true" className="mr-1.5 inline-block w-4 border-t-2 border-dashed align-middle" style={{ borderColor: RESULTADO.linea }} />Promedio: <strong className="tabular-nums text-slate-800">{formato(valor)}</strong> al mes{enCurso ? ', sin el que va en curso' : ''}</li>
      {colores && <li className="flex items-center gap-1.5"><Cuadro color={RESULTADO.bien} />En el promedio o mejor</li>}
      {colores && <li className="flex items-center gap-1.5"><Cuadro color={RESULTADO.mal} />{peor}</li>}
      {colores && enCurso && <li className="flex items-center gap-1.5"><Cuadro color={RESULTADO.curso} />Mes en curso</li>}
    </ul>
  )
}

// Meta de cada mes: una raya sobre su barra. Va en una <Line> invisible; `campo` es el ingreso
export const marcaMeta = (campo) => function MarcaMeta({ cx, cy, payload, index }) {
  if (cx == null || cy == null || !payload?.meta) return null
  const color = payload.parcial ? RESULTADO.linea : payload[campo] >= payload.meta ? RESULTADO.bien : RESULTADO.mal
  // Borde blanco: se lee también encima de la barra
  const raya = { x1: cx - 9, x2: cx + 9, y1: cy, y2: cy, strokeLinecap: 'round' }
  return <g key={index}><line {...raya} stroke="#fff" strokeWidth={6.5} /><line {...raya} stroke={color} strokeWidth={3.5} /></g>
}

export function LeyendaMeta({ filas, campo }) {
  const conMeta = filas.filter(f => f.meta), cerrados = conMeta.filter(f => !f.parcial)
  if (!conMeta.length) return null
  const cumplidas = cerrados.filter(f => f[campo] >= f.meta).length
  const Raya = ({ color }) => <span aria-hidden="true" className="h-[3px] w-4 rounded" style={{ background: color }} />
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600" aria-label="Meta de cada mes">
      {cumplidas > 0 && <li className="flex items-center gap-1.5"><Raya color={RESULTADO.bien} />Meta cumplida ({cumplidas})</li>}
      {cumplidas < cerrados.length && <li className="flex items-center gap-1.5"><Raya color={RESULTADO.mal} />Meta sin cumplir ({cerrados.length - cumplidas})</li>}
      {cerrados.length < conMeta.length && <li className="flex items-center gap-1.5"><Raya color={RESULTADO.linea} />Meta del mes en curso</li>}
    </ul>
  )
}
