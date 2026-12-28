// Asistente interno. Orden fijo de cada mensaje:
//   1. límites (limites.js)      → lo que no hace, sin preguntarle al motor
//   2. acciones (acciones.js)    → solo con verbo explícito; propone, no guarda
//   3. motor (cerebro.js)        → entiende la pregunta
//   4. consulta (consultas.js)   → lee y responde con datos del CRM
const { bloqueo, permiteAcciones } = require('./limites');
const { cual, preparar } = require('./acciones');
const { clasificar } = require('./cerebro');
const { consultas, EJEMPLOS } = require('./consultas');
const { tipoFallaDe, nombreDe, mesesDe, aniosDe } = require('./entidades');
const { buscarClientes } = require('./clientes');
const { plano, palabras } = require('./texto');

async function responder(texto, usuario) {
  const limite = bloqueo(texto);
  if (limite) return { texto: limite.texto, enlaces: limite.enlaces, intencion: 'limite' };

  const accion = cual(texto);
  if (accion) {
    if (!permiteAcciones()) return { texto: 'El asistente está en modo de solo consulta.', intencion: accion };
    return { ...await preparar(accion, texto, usuario.id), intencion: accion };
  }

  const { intencion, motor } = await clasificar(texto);
  const elegida = await afinar(texto, intencion);
  if (!elegida) return { texto: 'No entendí la pregunta. Prueba con una de estas:', sugerencias: EJEMPLOS, intencion: null, motor };
  const r = await consultas[elegida](texto);
  // Da cifras, no causas: que no parezca que respondió el porqué
  if (/\bpor que\b/.test(plano(texto)) && elegida !== 'guia_falla') r.texto = `No puedo explicar las causas, pero estos son los datos. ${r.texto}`;
  return { ...r, intencion: elegida, motor };
}

// Datos concretos del mensaje que pesan más que el parecido de las palabras
async function afinar(texto, intencion) {
  const t = plano(texto);
  if (/\berror\D{0,12}\d{3}\b|\btime ?out\b/.test(t)) return 'guia_falla';
  if (/\bcuentas? padres?\b/.test(t) && !['fallas_abiertas', 'recargas', 'costo_pantalla'].includes(intencion)) return 'cuentas_padre';
  // "¿cuántos clientes tengo?" se parece a buscar uno, pero pide un total
  if (intencion === 'cliente' && /\bcuant[oa]s\b/.test(t)) return 'resumen';
  // Dos meses, dos años o "contra" piden comparar, aunque solo diga "ventas"
  if (/\b(compar\w*|contra|versus|vs|frente a)\b/.test(t) || (intencion === 'finanzas' && (mesesDe(texto).length > 1 || aniosDe(texto).length > 1))) return 'comparar';
  const nombre = nombreDe(texto);
  // "¿cuándo vence Ana?" o solo "Ana Pérez": si es un cliente, manda el cliente
  const letras = nombre.filter(w => /[a-z]/.test(w));
  if (letras.length && intencion !== 'cliente' && (await buscarClientes(letras, { completas: true })).length) return 'cliente';
  if (!intencion && tipoFallaDe(texto)) return 'guia_falla';
  if (!intencion && nombre.length && nombre.length === palabras(texto).length && nombre.length <= 3) return 'cliente';
  return intencion;
}

module.exports = { responder };
