// Lo que va encima de cada gráfica (`totales` de ui/Panel): la suma de lo
// elegido en los filtros. Sin valor no se muestra nada, en vez de un "$0".
// Lo que no se puede sumar (un porcentaje, un valor por unidad) lleva otro
// nombre ("Promedio", "Entre todos"), nunca "Total".
export const sumaDe = (lista, campo) => (lista || []).reduce((s, x) => s + (Number(x[campo]) || 0), 0)
export const total = (valor, formato, nombre = 'Total') => (valor ? [[nombre, formato(valor)]] : [])

// Aviso cuando la gráfica dibuja menos de lo que suma el total
export const notaParte = (vistos, todos, que = 'meses') => (todos > vistos ? ` Se ven los últimos ${vistos} ${que}; el total incluye los ${todos}.` : '')
