// Con qué gesto acompaña Chiki cada respuesta del chat, cada botón de la página y
// cada aviso (sin React, para probarlo). Nunca celebra una mala noticia.
export const GESTO_MS = 3600, FIESTA_MS = 7000
// Lo que hace con cada tema. Varios, para no hacer siempre lo mismo
const DE = {
  saludo: ['saluda'], gracias: ['enamorado', 'bien', 'risa'], baila: ['baila'], animo: ['risa', 'enamorado'], ayuda: ['saluda', 'senala'], entendido: ['asiente'],
  clima: ['senala', 'curioso'], fecha: ['senala'], accesos: ['escudo'], ingresos_sesion: ['escudo'], accesos_claves: ['escudo'], copias: ['respaldo'], historial: ['consola', 'lee'], limite: ['niega'], correccion: ['triste', 'piensa'], por_confirmar: ['niega'],
  mensaje: ['llama', 'escribe'], comprobante: ['escribe', 'tiquete'], aviso_falla: ['tiquete', 'atiende'], avisados: ['tiquete'], mensaje_cliente: ['atiende', 'llama'], recordar: ['escribe'], recordatorios: ['lee'], excel: ['carga', 'escribe'],
  guia_falla: ['atiende', 'conecta', 'reinicia', 'antena', 'consola'], como_equipo: ['reinicia', 'conecta', 'atiende'], cuentas_padre: ['servidor', 'monitorea'], cuenta: ['servidor', 'consola'], libres: ['monitorea', 'servidor'],
  noc: ['monitorea', 'consola', 'antena'], fallas_abiertas: ['tiquete', 'monitorea'], fallas_resumen: ['monitorea', 'consola'], fallas_de: ['tiquete', 'consola'], fallas_quien: ['monitorea', 'tiquete'], fallas_detalle: ['tiquete', 'consola'], bajas_tras_falla: ['monitorea', 'consola'], diagnostico: ['consola', 'monitorea'], como_se_hace: ['senala', 'lee'], mapa: ['senala', 'busca'],
  ventas_dia: ['cuenta', 'calcula'], ingresos_pais: ['cuenta', 'senala'], cambio_ingreso: ['calcula', 'busca'], meta: ['calcula', 'senala'], factor: ['busca', 'curioso'], renovacion_paso: ['busca', 'lee'], riesgo: ['alerta', 'llama'], fallas_equipo: ['consola', 'busca'], fallas_lugar: ['consola', 'busca'], fallas_resueltas: ['tiquete', 'monitorea'], vendedor: ['niega'], calendario: ['senala', 'lee'], cascada: ['calcula', 'senala'], arbol_casos: ['busca', 'consola'], cambios_plan: ['busca', 'calcula'], tasa_renovacion: ['calcula', 'senala'], tasa_recuperacion: ['calcula', 'llama'], equipos_clientes: ['consola', 'carga'], arpu: ['calcula', 'cuenta'], kpis: ['monitorea', 'calcula'],
  equipos: ['carga'], ventas_equipos: ['carga', 'cuenta'], gastos: ['calcula'], conclusiones: ['calcula', 'lee'], estado_resultados: ['calcula', 'lee'], indicadores: ['calcula', 'monitorea'], balance: ['calcula'], escenarios: ['calcula', 'curioso'], retiro: ['calcula'], recortes: ['calcula'], impuestos: ['lee', 'niega'], costos: ['calcula'], caja: ['cuenta', 'calcula'], pagos_lista: ['cuenta'], investigar: ['busca'], explorar: ['busca', 'consola'],
}
const DATOS = ['asiente', 'senala', 'lee', 'curioso'], DUDA = ['curioso', 'piensa'], MAL = ['nervioso', 'triste'], BUENO = ['orgulloso', 'bien']
const PROBLEMA = /\b(vencid[oa]s?|deben?|deudas?|fallas? abiertas?|en riesgo|se fueron|bajaron|bajó|menos que|pérdida|en rojo)\b/i
// Los que se pueden mostrar aunque la noticia sea mala
export const SOBRIOS = [...MAL, ...DUDA, 'alerta', 'niega', 'asiente', 'senala', 'lee', 'busca', 'calcula', 'aprieta', 'martilla', 'escribe', 'llama', 'carga', 'monitorea', 'consola', 'servidor', 'conecta', 'antena', 'atiende', 'tiquete', 'reinicia', 'respaldo', 'escudo', 'sirena']
// Incidentes sin cerrar, y lo que de verdad quedó resuelto
const INCIDENTE = /\b[1-9]\d* fallas? (abiertas?|sin solucionar)\b/, RESUELTO = /^(No hay fallas abiertas\.|Qué bueno\.(?!.*sigue abierta))/

const uno = (l, anterior, azar) => { const x = l.length > 1 ? l.filter(g => g !== anterior) : l; return x[Math.floor(azar() * x.length)] }

export function gestoDe(m, anterior, azar = Math.random) {
  const elegir = (l) => uno(l, anterior, azar)
  if (m.error) return elegir(['triste', 'alerta'])
  if (m.festejo) return 'fiesta'
  if (m.hecho) return elegir(BUENO)
  if (m.hecho === false) return 'asiente'          // cancelaron: no se guardó nada
  if (m.accion) return elegir(DUDA)                // espera que confirmen
  if (m.indicador?.cambio) return elegir(m.indicador.buena ? BUENO : MAL)
  if (RESUELTO.test(m.texto || '')) return 'resuelto'
  if (/^(noc|fallas_)/.test(m.intencion) && INCIDENTE.test(m.texto || '')) return elegir(['sirena', ...DE.fallas_abiertas])
  if (DE[m.intencion]) return elegir(DE[m.intencion])
  if (m.intencion === null) return elegir(DUDA)    // no lo entendió
  if (/^(No hay|No tienes|Ning)/.test(m.texto || '')) return elegir(['asiente', 'curioso']) // "Ningún cliente debe" no es un problema
  if (PROBLEMA.test(m.texto || '')) return elegir([...MAL, 'alerta'])
  return elegir(m.grafico ? ['senala', 'calcula'] : DATOS)
}

// Los avisos de la aplicación, y un botón cualquiera: ahí solo pone atención
const AVISO = { success: BUENO, error: ['alerta', 'triste'], warning: ['alerta', 'nervioso'], info: ['asiente', 'curioso'], baila: ['baila'], fiesta: ['fiesta'], boton: ['asiente', 'curioso', 'senala', 'sorprendido'] }
// `texto`: lo que dice el aviso; una falla registrada o arreglada tiene su propio gesto
export const gestoDeAviso = (tipo, anterior, azar = Math.random, texto = '') => (tipo === 'success' && /^Falla arreglada/.test(texto) ? 'resuelto' : tipo === 'success' && /^Falla (registrada|actualizada)/.test(texto) ? 'tiquete' : Object.hasOwn(AVISO, tipo) ? uno(AVISO[tipo], anterior, azar) : null)

// Una fiesta por indicador y por día: si aparece otro que supera, vuelve a celebrar
const CLAVE = 'chikisdtv:chiki-festejos'
const hoy = (f) => f.toLocaleDateString('en-CA')
const leer = (f) => { try { const x = JSON.parse(localStorage.getItem(CLAVE)); return x?.dia === hoy(f) && Array.isArray(x.l) ? x.l : [] } catch { return [] } }
export const porCelebrar = (claves, f = new Date()) => { const ya = leer(f); return claves.some(c => !ya.includes(c)) }
export const yaCelebro = (claves, f = new Date()) => { try { localStorage.setItem(CLAVE, JSON.stringify({ dia: hoy(f), l: [...new Set([...leer(f), ...claves])] })) } catch { /* puede repetir la fiesta */ } }

// `texto`: qué se superó, para el letrero. Lo pinta Fiesta.jsx
export const celebrar = (texto) => window.dispatchEvent(new CustomEvent('chikisdtv:fiesta', { detail: { texto } }))
