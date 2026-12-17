// Reglas del formulario "Editar pantalla" del Planificador (las mismas que
// revisa el servidor en PUT /planificador/:idPantalla). Solo se revisan los
// campos que cambiaron frente al registro original, para que un dato viejo
// del Excel no impida guardar otros cambios. Devuelve el mensaje o null.
const vacio = (v) => v === '' || v === null || v === undefined
const cambio = (form, original, campo) => String(form[campo] ?? '') !== String(original?.[campo] ?? '')
const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/

export function fechaValida(valor) {
  const m = String(valor || '').match(FECHA)
  if (!m) return false
  const mes = Number(m[2]); const dia = Number(m[3])
  return mes >= 1 && mes <= 12 && dia >= 1 && dia <= new Date(Number(m[1]), mes, 0).getDate()
}

export function errorEdicion(form, original = {}) {
  if (cambio(form, original, 'pantallas') && !vacio(form.pantallas)) {
    const n = Number(form.pantallas)
    if (!Number.isInteger(n) || n < 1) return 'El número de pantallas debe ser un entero mayor o igual a 1'
  }
  if (cambio(form, original, 'duracionPlan') && !vacio(form.duracionPlan)) {
    const n = Number(form.duracionPlan)
    if (!Number.isInteger(n) || n < 0) return 'La duración del plan debe ser un número de meses mayor o igual a 0'
  }
  for (const [campo, nombre] of [['montoDebe', 'COP'], ['montoDebeUSD', 'USD']]) {
    if (form.debe && cambio(form, original, campo) && !vacio(form[campo])) {
      const n = Number(form[campo])
      if (!Number.isFinite(n) || n < 0) return `El monto que debe (${nombre}) debe ser un número mayor o igual a 0`
    }
  }
  for (const [campo, nombre] of [['inicioReal', 'de inicio'], ['duracionReal', 'de fin']]) {
    if (cambio(form, original, campo) && !vacio(form[campo]) && !fechaValida(form[campo])) {
      return `La fecha ${nombre} no es válida`
    }
  }
  const inicio = String(form.inicioReal || '').slice(0, 10)
  const fin = String(form.duracionReal || '').slice(0, 10)
  if ((cambio(form, original, 'inicioReal') || cambio(form, original, 'duracionReal')) &&
      fechaValida(inicio) && fechaValida(fin) && fin < inicio) {
    return 'La fecha de fin no puede ser anterior a la fecha de inicio'
  }
  return null
}
