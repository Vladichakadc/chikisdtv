// El dictado del teléfono escribe los números con letras: "eme uno pantalla
// tres" → "M1-3", "quinientos ocho" → "508", "cinco días" → "5 días".
const UNIDADES = { cero: 0, uno: 1, una: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciséis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintidós: 22, veintitrés: 23, veinticuatro: 24, veinticinco: 25, veintiséis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29 }
const DECENAS = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 }
const CENTENAS = { cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 }
const tiene = (o, k) => Object.hasOwn(o, k)

// Lee un número (0 a 999.999) desde la palabra i. { valor, usadas } o null
function leer(ws, i) {
  let total = 0, grupo = 0, j = i, nivel = 4 // 4: nada aún · 3: centena · 2: decena · 1: unidad
  for (; j < ws.length; j++) {
    const w = ws[j]
    if (tiene(CENTENAS, w) && nivel > 3) { grupo += CENTENAS[w]; nivel = 3 }
    else if (tiene(DECENAS, w) && nivel > 2) { grupo += DECENAS[w]; nivel = 2 }
    else if (w === 'y' && nivel === 2 && UNIDADES[ws[j + 1]] > 0 && UNIDADES[ws[j + 1]] < 10) { grupo += UNIDADES[ws[++j]]; nivel = 1 }
    else if (tiene(UNIDADES, w) && nivel > 2) { grupo += UNIDADES[w]; nivel = 1 }
    else if (w === 'mil' && !total) { total = (grupo || 1) * 1000; grupo = 0; nivel = 4 }
    else break
  }
  return j > i ? { valor: total + grupo, usadas: j - i } : null
}

export function numerosADigitos(texto) {
  const ws = String(texto || '').split(/\s+/).filter(Boolean), min = ws.map(w => w.toLowerCase()), out = []
  for (let i = 0; i < ws.length;) {
    const n = leer(min, i)
    // "un cliente" o "una pantalla" no son un código, salvo tras "eme" o "pantalla"
    const suelto = n?.usadas === 1 && /^un[oa]?$/.test(min[i]) && !/^(eme|m|pantalla|cuenta|error)$/.test(min[i - 1] || '')
    // "20 mil" ya viene con cifras del dictado del navegador: se deja así
    const yaCifra = min[i] === 'mil' && /^\d/.test(min[i - 1] || '')
    if (!n || suelto || yaCifra) { out.push(ws[i]); i += 1; continue }
    out.push(String(n.valor))
    i += n.usadas
  }
  return out.join(' ')
}
