// Asistente interno. Orden fijo de cada mensaje:
//   0. recordatorios (recordar.js) → "recuérdame…": lo que sigue puede ser cualquier tema
//   1. accesos (accesos.js)      → de qué cuenta piden la clave; nunca la lee
//      límites (limites.js)      → lo que no hace, sin preguntarle al motor
//   2. acciones (acciones.js)    → solo con verbo explícito; propone, no guarda
//   3. contexto (contexto.js)    → "¿y mañana?" se entiende por lo anterior
//   4. reglas (reglas.js)        → datos concretos: un código, una fecha, un valor
//   5. motor (cerebro.js)        → entiende la pregunta, ya corregida (lenguaje.js)
//                                  y en palabras conocidas (coloquial.js)
//   6. consulta (consultas.js)   → lee y responde con datos del CRM
const { bloqueo, permiteAcciones } = require('./limites');
const { cual, preparar, porConfirmar } = require('./acciones');
const { clasificar, clasificarRespaldo } = require('./cerebro');
const { consultas, EJEMPLOS } = require('./consultas');
const { EJEMPLO_DE } = require('./intenciones');
const { conAnio, nombreDe, mesesDe, aniosDe } = require('./entidades');
const { buscarClientes } = require('./clientes');
const { corregir, parecida, sonido } = require('./lenguaje');
const { coloquial } = require('./coloquial');
const { pideExcel, tablaDe, tablaEntera } = require('./aExcel');
const { recordar } = require('./recordar');
const { regla, avisos } = require('./reglas');
const { siPideAccesos } = require('./accesos');
const { apuntar } = require('./aprender');
const { reconocer } = require('./sintomas');
const { buscar, donde, abrir } = require('./mapa');
const { esTitulo, reescribir } = require('./consultasPaginas');
const { pideAviso } = require('./avisoFalla');
const { pideComprobante } = require('./comprobante');
const { cercanos, comoDe, sinSaludo } = require('./mensajeCliente');
const { OPCIONES, barrasDe, comoPregunta, conFiltro, sigueDibujo, sinGrafica, temaDe: temaDibujo } = require('./graficar');
const { FRASE, temaNoc } = require('./consultasNoc');
const { esLista } = require('./lista');
const { aspectoDe, leerContexto, seguir } = require('./contexto');
const { MAX_FILAS, plano, palabras } = require('./texto');

// `ruta`: la página abierta, para "¿para qué sirve esta página?"
async function responder(original, usuario, contextoRecibido, { ruta, zona } = {}) {
  const recordatorio = await recordar(original, usuario, { zona });
  if (recordatorio) return recordatorio;
  // La hora del equipo viaja con lo que ya se sabía, para el clima
  const nombres = new Set((await buscarClientes(null)).flatMap(c => palabras([c.nombre, ...c.nicknames].join(' '))));
  // Los títulos de las páginas se miran antes de corregir: ya están bien escritos
  const escrito = sinSaludo(plano(original)), texto = esTitulo(escrito) ? plano(reescribir(escrito)) : coloquial(sinSaludo(conAnio(corregir(original, nombres))));
  // También con lo corregido: "contrazeña" pide lo mismo que "contraseña"
  const previo = { ...leerContexto(contextoRecibido, consultas), zona }, claves = await siPideAccesos(original, texto, previo);
  if (claves) return claves;
  const excel = pideExcel(texto);
  if (excel) return listaExcel(excel.resto, previo, original, ruta);
  // "Quitarle los updates al fire" es del equipo del cliente, no un registro del CRM
  // y "envíale la solución a Ana" solo prepara el mensaje
  const limite = comoDe(texto) || pideAviso(texto) || pideComprobante(texto) ? null : bloqueo(original) || bloqueo(texto);
  if (limite) return { texto: limite.texto, enlaces: limite.enlaces, intencion: 'limite' };

  // Un "sí" escrito o hablado no guarda nada: que no crea que ya quedó
  if (porConfirmar(usuario.id) && /^(si|ok|okey|dale|listo|claro|bueno|hazlo|guardal[oa]|confirm\w*|acepto|si,? (confirm\w*|guardal[oa]|hazlo|dale))$/.test(plano(original).replace(/[.!¡]/g, '').trim())) {
    return { texto: 'Todavía no he guardado nada. Toca Confirmar en la pantalla para guardarlo, o Cancelar.', intencion: 'por_confirmar' };
  }

  // Para guardar algo se exige el verbo tal como lo escribió la persona
  const accion = cual(original);
  if (accion) {
    if (!permiteAcciones()) return { texto: 'El asistente está en modo de solo consulta.', intencion: accion };
    // "ya lo llamé" después de hablar de un cliente: la propuesta dice quién es
    const del = previo.clienteId && !nombreDe(original).length && /\b(lo|la|le|registrale|reportale)\b/.test(plano(original)) ? ` ${previo.clienteId}` : '';
    return { ...await preparar(accion, original + del, usuario.id), intencion: accion };
  }

  const dos = await dosPreguntas(texto);
  if (dos) return { partes: [await contestar(dos[0], previo, original, ruta), await contestar(dos[1], { zona }, original, ruta)] };
  const { sinGuia, ...r } = await contestar(texto, previo, original, ruta);
  // Lo que no supo se guarda sin datos de nadie, para enseñárselo después
  if (!r.intencion) await apuntar(original, 'no_entendida');
  else if (sinGuia || SIN_RESPUESTA.has(r.intencion)) await apuntar(original, 'sin_respuesta');
  else if (r.intencion === 'correccion' && previo.texto) await apuntar(previo.texto, 'equivocada');
  return r;
}

// Lo que se puede bajar: una respuesta con lista, que se sabe volver a pedir
const bajable = (r) => typeof r.masFilas === 'number' && r.filas?.length > 0 && !!r.contexto?.intencion;
const conDescarga = (r) => ({ ...r, descarga: r.descarga || { filas: r.filas.length } });
async function listaExcel(resto, previo, original, ruta) {
  const ayuda = { sugerencias: ['Los vencidos en Excel', 'Los clientes que deben en Excel', 'Los que vencen esta semana en Excel'], intencion: 'excel' };
  if (!resto && !previo.intencion) return { texto: '¿Qué lista quieres en Excel? Por ejemplo, "los vencidos en Excel".', ...ayuda };
  const entera = resto && !await regla(resto) && tablaEntera(resto);
  if (entera) return { texto: `La tabla completa se baja en ${entera.nombre}, con “Exportar Excel”: ahí la puedes filtrar antes.`, enlaces: [{ texto: `Abrir ${entera.nombre}`, a: entera.a }], intencion: 'excel' };
  // "los que deben" no es una pregunta completa: se intenta también como una
  for (const t of resto ? [resto, `quienes son ${resto}`, `muestrame ${resto}`] : ['ver todos']) {
    const { sinGuia, ...r } = await contestar(t, previo, original, ruta);
    if (bajable(r)) return { ...conDescarga(r), texto: `${r.texto} Toca “Descargar en Excel” para bajar la lista completa.` };
    // La entendió, pero no es una lista o no hay nadie: vale esa respuesta
    if (r.intencion && resto) return { ...r, texto: `${r.texto} De esto no hay una lista para bajar en Excel.` };
    if (r.intencion) break;
  }
  return { texto: resto ? 'De eso no tengo una lista para bajar. Puedo darte en Excel una de clientes, pagos, cuentas, fallas o bajas.' : 'La respuesta anterior no es una lista que se pueda bajar.', ...ayuda };
}
// Las filas completas de una respuesta anterior, según su contexto ya revisado
async function filasParaExcel(contexto) {
  const previo = leerContexto(contexto, consultas);
  if (!previo.intencion || !previo.texto) return null;
  const r = await contestarA('ver todos', previo, '', undefined, { max: Infinity });
  return bajable(r) ? { titulo: r.texto.split(/(?<=[.?!])\s/)[0].replace(/[.:]$/, '').slice(0, 120), ...await tablaDe(r.filas) } : null;
}
const SIN_RESPUESTA = new Set(['pronostico', 'ganancia_cuenta', 'por_aprender']);

// "¿quién vence hoy y quién me debe?": solo si cada mitad se entiende por su lado
async function dosPreguntas(texto) {
  const m = texto.match(/^(.{6,}?)[,;?]*\s+y\s+[¿]?((?:quien|quienes|cuanto|cuanta|cuantos|cuantas|que|cual|cuales|hay|a quien|como)\b.{5,})$/);
  // "¿cuántos nuevos llegaron y cuánto pagaron?" es una sola pregunta
  if (!m || /^cuant[oa]s? (pagaron|pago|fue|entro|dejaron|suman|deben)$/.test(plano(m[2]).replace(/[?¿!.]/g, '').trim())) return null;
  const [a, b] = await Promise.all([m[1], m[2]].map(async x => { const r = await regla(x); return r ? { intencion: r } : clasificar(x); }));
  return a.intencion && b.intencion && a.intencion !== b.intencion ? [m[1], m[2]] : null;
}

// Alguna palabra suena o se escribe casi como el nombre de un cliente
async function seParece(letras) {
  if (!letras.length) return false;
  const propios = [...new Set((await buscarClientes(null)).flatMap(c => palabras([c.nombre, ...c.nicknames].join(' '))))].filter(w => w.length > 2);
  return letras.some(w => propios.some(p => sonido(p) === sonido(w) || (w.length > 3 && parecida(w, p))));
}

async function contestar(completo, previo, original, ruta) {
  // Pedir un dibujo no depende del parecido de las palabras (graficar.js)
  const resto = sinGrafica(completo) ?? sigueDibujo(completo, previo);
  if (resto === null) return contestarA(completo, previo, original, ruta);
  if (resto === '') return previo.intencion && previo.intencion !== 'graficar' && previo.texto ? conGrafica(await contestarA('ver todos', previo, original, ruta)) : { ...await consultas.grafico(), intencion: 'grafico', motor: 'reglas' };
  const noc = temaNoc(resto, true);
  if (noc) return contestarA(temaNoc(resto) ? resto : FRASE[noc], previo, original, ruta);
  if (temaDibujo(resto)) return { ...sinLista(await consultas.graficar(resto)), intencion: 'graficar', motor: 'reglas', contexto: { intencion: 'graficar', texto: resto.slice(0, 300) } };
  if (conFiltro(resto)) {
    const porMes = await contestarA(`${resto} por mes`, previo, original, ruta);
    if (porMes.intencion === 'explorar' && dibujada(porMes) && !/No reconocí/.test(porMes.texto)) return porMes;
  }
  return conGrafica(await contestarA(comoPregunta(resto), previo, original, ruta));
}
const dibujada = (r) => !!(r.grafico || r.avance || r.filas?.some(f => f.barra != null));
// Lo que no se puede dibujar se contesta igual, y se dice qué gráficas hay
const conGrafica = (r) => { const filas = dibujada(r) ? null : barrasDe(r.filas); return filas ? { ...r, filas } : conAviso(r); };
const conAviso = (r) => (dibujada(r) || /^(No hay|Ning|Aún no|Este mes no tiene meta)/.test(r.texto) ? r : r.intencion && !/^No encontré/.test(r.texto) ? { ...r, texto: `${r.texto} Para esto no tengo gráfica.`, sugerencias: OPCIONES } : { ...r, texto: 'Esa gráfica no la tengo. Puedo hacer estas:', sugerencias: OPCIONES, enlaces: undefined, intencion: null });
const sinLista = ({ lista, ...r }) => (lista ? { ...r, masFilas: Math.max(0, r.filas.length - MAX_FILAS), filas: r.filas.slice(0, MAX_FILAS) } : r);

async function contestarA(texto, previo, original, ruta, { max: tope } = {}) {
  let nombre = nombreDe(texto), letras = nombre.filter(w => /[a-z]/.test(w));
  let esCliente = letras.length > 0 && (await buscarClientes(letras, { completas: true })).length > 0;
  if (!esCliente && letras.length > 2) {
    // "convídame los datos de Ana Rojas": sobra una palabra, pero nombre y
    // apellido son de alguien. Con uno solo no: sería adivinar.
    const propios = new Set((await buscarClientes(null)).flatMap(c => palabras(c.nombre))), suyas = letras.filter(w => propios.has(w));
    if (suyas.length >= 2 && (await buscarClientes(suyas, { completas: true })).length) { nombre = suyas; letras = suyas; esCliente = true; }
  }
  // Pedir un mensaje o los pasos es claro por sí solo, aunque nombre la deuda
  // del cliente anterior; lo demás primero se mira si sigue la conversación
  const propia = await regla(texto, { esCliente, ruta }), clara = ['clima', 'animo', 'aviso_falla', 'avisados', 'comprobante', 'noc', 'seccion', 'mapa', 'mensaje', 'como_se_hace', 'como_equipo', 'mensaje_cliente', 'investigar', 'historial', 'contactos', 'ventas_dia', 'fallas_equipo', 'fallas_lugar', 'fallas_resueltas', 'factor', 'renovacion_paso', 'cambio_ingreso', 'repiten', 'recuperados', 'meta', 'ofertas_sirven', 'ingresos_pais', 'tasa_renovacion', 'tasa_recuperacion', 'equipos_clientes', 'arpu', 'kpis', 'calendario', 'cascada', 'arbol_casos', 'cambios_plan', 'vendedor'].includes(propia);
  const sigue = clara ? null : seguir(texto, previo, { nombre, esCliente, propia });
  const directa = sigue ? null : propia;
  const { intencion, motor, parecidas = [] } = sigue ? { intencion: sigue.intencion, motor: 'contexto' } : directa ? { intencion: directa, motor: 'reglas' } : await clasificar(texto);
  const elegida = sigue || directa ? intencion : afinar(texto, intencion, { nombre, esCliente, seParece: await seParece(letras) });
  if (!elegida) {
    // Habla de un equipo o de la aplicación: mejor los temas de soporte que se parecen
    const temas = cercanos(texto);
    if (temas.length) return { texto: 'No me quedó claro qué necesita. Por lo que dice, puede ser algo de esto:', sugerencias: temas, intencion: null, motor };
    // No lo sabe contestar, pero sabe en qué página está
    const [visto] = buscar(texto);
    // Es el nombre exacto de una sección: decir dónde está es la respuesta
    if (visto?.parecido >= 0.99) return { texto: `Eso lo ves en ${donde(visto)}.`, enlaces: abrir([visto.pagina]), intencion: 'mapa', motor };
    if (visto?.parecido >= 0.6) return { texto: `Eso no lo sé contestar aquí. Lo más parecido está en ${donde(visto)}.`, enlaces: abrir([visto.pagina]), intencion: null, motor };
    const cerca = (parecidas.length ? parecidas : clasificarRespaldo(texto).parecidas).map(i => EJEMPLO_DE[i]).filter(Boolean);
    return { texto: cerca.length ? 'No estoy seguro de haber entendido. ¿Es algo de esto?' : 'Eso no lo sé responder. Puedo ayudarte con esto:', sugerencias: cerca.length ? cerca : EJEMPLOS, intencion: null, motor };
  }
  const pregunta = sigue?.texto || texto, aspecto = elegida === 'cliente' ? sigue?.aspecto || aspectoDe(pregunta) : undefined;
  const { lista, clienteId, sinCambio, ...r } = await consultas[elegida](pregunta, {
    ruta, previoId: previo.clienteId, zona: previo.zona, base: sigue?.base, pasos: sigue?.pasos,
    // "redáctame el mensaje" después de hablar de Ana es para Ana
    clienteId: sigue?.clienteId || (elegida === 'comprobante' ? previo.clienteId : undefined) || (!nombre.length && (elegida === 'mensaje' || elegida === 'mensaje_cliente' || (elegida === 'investigar' && /\b(lo|la|le|este|esta|ese|esa|su)\b( cliente)?$|\binvestigal[oa]\b/.test(plano(texto).replace(/[?¿!.]/g, '')))) ? previo.clienteId : undefined), aspecto, paso: sigue?.paso,
    nombre: sigue || elegida === 'como_equipo' ? undefined : elegida === 'mensaje' ? nombre : letras.length && esCliente ? letras : undefined, quien: esCliente ? letras.map(w => w[0].toUpperCase() + w.slice(1)).join(' ') : undefined });
  // Si esta respuesta es una lista de clientes, "de esos…" puede seguirla
  const sigueSiendo = esLista({ lista, filas: r.filas || [] }) || undefined, cadena = elegida === 'de_esos' ? { base: sigue.base, pasos: sinCambio ? sigue.pasos.slice(0, -1) : sigue.pasos } : { lista: sigueSiendo };
  if (sigue?.corrige) r.texto = `Tienes razón. ${r.texto}`;
  r.texto += avisos(pregunta, elegida);
  if (lista) {
    const max = tope || sigue?.max || MAX_FILAS;
    r.masFilas = Math.max(0, r.filas.length - max);
    const total = r.filas.length;
    r.filas = r.filas.slice(0, max);
    if (sigue?.max) r.masFilas = 0;
    // Si no cabe aquí, se ofrece completa en Excel (aExcel.js)
    if (total > MAX_FILAS) r.descarga = { filas: total };
  }
  return { ...r, intencion: elegida, motor, contexto: { intencion: elegida, texto: pregunta.slice(0, 300), clienteId: clienteId || undefined, aspecto: aspecto || undefined, ...cadena } };
}

// "cuánto debe juan perez", "teléfono de marta": el nombre va al final, después de lo que se pide
const PIDE_DE = /\b(debe|vence|pago|renovo|tiene|(telefono|numero|celular|plan|ficha|datos|pago) de)( a)?$/;
const deAlguien = (t, nombre) => { const fin = ` ${nombre.join(' ')}`, x = t.replace(/[^a-z0-9ñ-]+$/, ''); return x.endsWith(fin) && PIDE_DE.test(x.slice(0, -fin.length)); };

// Datos concretos del mensaje que pesan más que el parecido de las palabras
function afinar(texto, intencion, { nombre, esCliente, seParece }) {
  const t = plano(texto);
  // "las películas salen en inglés" cuenta una falla aunque el motor vea otro tema
  if (intencion !== 'guia_falla' && !/^(y |chiki )?(cuant|quien|que |cual|como|cuando|por que|a quien|donde|muestra|dame|dime|lista|hay )/.test(t) && !esCliente && (reconocer(texto).tipo || reconocer(texto).opciones) && !['fallas_abiertas', 'fallas_resumen', 'cliente'].includes(intencion)) return 'guia_falla';
  if (/\berror\D{0,12}\d{3}\b|\btime ?out\b/.test(t)) return 'guia_falla';
  if (/\bcuentas? padres?\b/.test(t) && !['fallas_abiertas', 'recargas', 'costo_pantalla'].includes(intencion)) return 'cuentas_padre';
  // "¿puedes imprimir facturas?" pide algo que no hace: no es "¿qué puedes hacer?"
  if (intencion === 'ayuda' && clasificarRespaldo(texto).ajenas) intencion = null;
  // "¿cuántos clientes tengo?" se parece a buscar uno, pero pide un total
  if (intencion === 'cliente' && /\bcuant[oa]s\b/.test(t)) return 'resumen';
  // Sin un cliente ni la palabra, "¿quién inventó el teléfono?" no busca a nadie
  if (intencion === 'cliente' && !esCliente && !/\b(client[ea]s?|ficha|busca\w*|datos|informacion)\b/.test(t)) intencion = null;
  // Un porqué del dinero se contesta con lo que cambió; el de las bajas, con sus motivos
  if (/\bpor que\b/.test(t) && ['finanzas', 'comparar', 'mejor_mes', 'metas'].includes(intencion)) return 'explicar';
  if (!esCliente && /\bpor que\b/.test(t) && ['bajas', 'retencion', 'regreso'].includes(intencion)) return 'motivos_baja';
  // Dos meses, dos años o "contra" piden comparar, aunque solo diga "ventas"
  if (/\b(compar\w*|contra|versus|vs|frente a|(mejor|peor|mas|menos) que (el|la|en el) (mes|ano|semana|anterior|pasad[oa]))\b/.test(t) || (intencion === 'finanzas' && (mesesDe(texto).length > 1 || aniosDe(texto).length > 1))) return 'comparar';
  // "¿cuándo vence Ana?" o solo "Ana Pérez": si es un cliente, manda el cliente
  if (esCliente && intencion !== 'cliente') return 'cliente';
  if (!intencion && reconocer(texto).tipo && !/\b(traduc\w*|dame|dime|haz\w*)\b/.test(t)) return 'guia_falla';
  // "¿cuánto debe Rogas?": sin otra lectura posible, se busca un nombre parecido
  // "hemos crecido" o "pon música" no son de nadie: hace falta que se parezca a
  // alguien, o que pregunte por una persona ("¿cuánto debe Juan Pérez?")
  if (!intencion && nombre.length && nombre.length <= 3 && !/^(quien|que|como|donde|traduce)\b/.test(t) && (seParece || deAlguien(t, nombre)) && (aspectoDe(texto) || nombre.length === palabras(texto).length)) return 'cliente';
  return intencion;
}

module.exports = { filasParaExcel, responder };
