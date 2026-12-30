// Datos que vienen dentro de la pregunta: días, mes, código de error, tipo de
// falla y nombre del cliente.
const { INTENCIONES } = require('./intenciones');
const { TIPOS_FALLA } = require('../utils/catalogoFallas');
const { DIAS_ALERTA } = require('../utils/planificadorAlerta');
const { MESES, plano, palabras, raiz } = require('./texto');

const MAX_DIAS = 60;
const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

function diasDe(texto) {
  const t = plano(texto);
  const n = t.match(/\b(\d{1,3}) dias?\b/);
  if (n) return Math.min(MAX_DIAS, Number(n[1]));
  if (/\bpasado manana\b/.test(t)) return 2;
  if (/\bmanana\b/.test(t)) return 1;
  if (/\bhoy\b/.test(t)) return 0;
  if (/\bsemana\b/.test(t)) return 7;
  // "el viernes": hasta el próximo que llegue
  const d = DIAS_SEMANA.findIndex(s => new RegExp(`\\b${s}\\b`).test(t));
  if (d >= 0) return (d - new Date().getDay() + 7) % 7;
  if (/\bquincena\b/.test(t)) return 15;
  if (/\bmes\b/.test(t)) return 30;
  return DIAS_ALERTA;
}

// "diciembre del año pasado" → "diciembre de 2025": así todas las consultas
// entienden el año, en vez de contestar con el de este
function conAnio(texto, hoy = new Date()) {
  const previo = hoy.getFullYear() - 1, meses = MESES.join('|');
  return plano(texto)
    .replace(new RegExp(`\\b(${meses})(?: de| del)?(?: el)? ano (?:pasado|anterior)\\b`, 'g'), `$1 de ${previo}`)
    .replace(new RegExp(`\\b(${meses}) (?:de|del|en) este ano\\b`, 'g'), `$1 de ${previo + 1}`)
    .replace(/\b(?:el |este )?(?:mismo )?mes (?:de|del) (?:el )?ano (?:pasado|anterior)\b/g, `${MESES[hoy.getMonth()]} de ${previo}`);
}

// "el 31", sin mes: el más cercano hacia el `lado` que se busca
function diaSuelto(t, hoy, lado) {
  const n = Number(t.match(/\bel (?:dia )?(\d{1,2})$/)?.[1]);
  if (!n || n > 31) return null;
  const cero = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()), paso = lado === 'futura' ? 1 : -1;
  for (let i = 0; i < 3; i++) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() + i * paso, n);
    if (d.getDate() === n && (d - cero) * paso >= 0) return { fecha: d, nombre: `el ${n} de ${MESES[d.getMonth()]}` };
  }
  return null;
}

// Un mes que aún no llega este año se entiende como el del año pasado
function mesDe(texto, hoy = new Date()) {
  const t = plano(texto);
  let anio = hoy.getFullYear(), mes = hoy.getMonth() + 1;
  const i = MESES.findIndex(m => new RegExp(`\\b${m}\\b`).test(t));
  const dicho = t.match(/\b(20\d\d)\b/);
  if (i >= 0) {
    if (i + 1 > mes) anio -= 1;
    mes = i + 1;
    if (dicho) anio = Number(dicho[1]);
  } else if (/\bmes (pasado|anterior)\b/.test(t)) {
    mes -= 1;
    if (!mes) { mes = 12; anio -= 1; }
  }
  return { anio: String(anio), mes: String(mes), nombre: `${MESES[mes - 1]} de ${anio}` };
}

// Un día escrito: "el 15 de enero", "del 1 al 10 de marzo". `lado` dice hacia
// dónde se busca cuando falta el año: un pago ya pasó, un vencimiento no.
function fechaDe(texto, hoy = new Date(), lado = 'pasada') {
  const m = plano(texto).match(new RegExp(`\\b(?:(\\d{1,2})(?: de (?:${MESES.join('|')}))? (?:al|hasta el) )?(\\d{1,2}) de (${MESES.join('|')})\\b(?: (?:de |del )?(20\\d\\d))?`));
  if (!m) return null;
  const mes = MESES.indexOf(m[3]), cero = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  let anio = Number(m[4]) || hoy.getFullYear();
  if (!m[4] && lado === 'pasada' && new Date(anio, mes, m[1] || m[2]) > cero) anio -= 1;
  if (!m[4] && lado === 'futura' && new Date(anio, mes, m[2]) < cero) anio += 1;
  const [a, b] = [m[1] || m[2], m[2]].map(d => new Date(anio, mes, d));
  if (b.getMonth() !== mes || a > b) return null; // 31 de febrero
  const iso = (d) => d.toLocaleDateString('en-CA');
  return { desde: iso(a), hasta: iso(b), nombre: `${m[1] ? `del ${Number(m[1])} al ` : 'el '}${Number(m[2])} de ${m[3]} de ${anio}` };
}

// Qué vencimientos pide: días desde hoy y cómo nombrarlos. `preciso` = habló de
// un mes, una fecha o la otra semana.
function rangoVence(texto, hoy = new Date()) {
  const t = plano(texto), en = (d) => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 86400000);
  const f = fechaDe(t, hoy, 'futura');
  if (f) { const [a, b] = [f.desde, f.hasta].map(x => en(new Date(`${x}T12:00`))); return { preciso: true, min: a, max: b, cuando: f.nombre }; }
  const suelto = diaSuelto(t.replace(/[?¿!.\s]+$/, ''), hoy, 'futura');
  if (suelto) return { preciso: true, min: en(suelto.fecha), max: en(suelto.fecha), cuando: suelto.nombre };
  if (/\bfin(es)? de semana\b/.test(t)) {
    const dow = hoy.getDay(), min = dow === 0 ? 0 : 6 - dow;
    return { preciso: true, min, max: dow === 0 ? 0 : min + 1, cuando: 'el fin de semana, sábado y domingo' };
  }
  if (/\b(proxima|otra|siguiente) semana\b|\bsemana (que viene|entrante|siguiente|proxima)\b/.test(t)) {
    const lunes = 7 - ((hoy.getDay() + 6) % 7);
    return { preciso: true, min: lunes, max: lunes + 6, cuando: 'la próxima semana, de lunes a domingo' };
  }
  const nombrado = MESES.findIndex(m => new RegExp(`\\b${m}\\b`).test(t)), siguiente = /\b(proximo|otro|siguiente) mes\b|\bmes (que viene|entrante|siguiente|proximo)\b/.test(t);
  if (nombrado >= 0 || siguiente || /\b(este|del|el|fin de) mes\b/.test(t)) {
    const escrito = Number(t.match(/\b(20\d\d)\b/)?.[1]);
    let anio = hoy.getFullYear(), mes = nombrado >= 0 ? nombrado : hoy.getMonth() + (siguiente ? 1 : 0);
    if (nombrado >= 0 && nombrado < hoy.getMonth()) anio += 1;
    if (nombrado >= 0 && escrito) anio = escrito;
    const [a, b] = [new Date(anio, mes, 1), new Date(anio, mes + 1, 0)], actual = en(a) <= 0 && en(b) >= 0;
    return { preciso: true, min: actual ? 0 : en(a), max: en(b), cuando: actual ? `en lo que queda de ${MESES[b.getMonth()]}` : `en ${MESES[b.getMonth()]} de ${b.getFullYear()}` };
  }
  return null;
}

// Los días de vencimiento que pide una pregunta, con cualquier forma de decirlos.
// Un día puntual ("mañana", "el viernes") no es lo mismo que "en 3 días"
function ventanaVence(texto) {
  const t = plano(texto), n = diasDe(t), puntual = /\b(manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/.test(t) && !/\b(hasta|aqui al?|antes del?)\b/.test(t);
  const dia = () => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('es-CO', { weekday: 'long' }); };
  return rangoVence(t) || { min: puntual ? n : 0, max: n, puntual, cuando: n === 0 ? 'hoy' : n === 1 && puntual ? 'mañana' : puntual ? `el ${dia()}` : `en los próximos ${n === 1 ? '1 día' : `${n} días`}` };
}

const CIFRAS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6 };
const cifra = (v) => CIFRAS[v] || Number(v);
// "más de 10 días", "menos de un mes"
function umbralDias(texto) {
  const m = plano(texto).match(/\b(mas|menos) de (\d{1,3}|un|una|dos|tres|cuatro|cinco|seis) (dias?|semanas?|mes|meses|anos?)\b/);
  if (!m) return null;
  const n = cifra(m[2]) * (/^dia/.test(m[3]) ? 1 : /^sem/.test(m[3]) ? 7 : /^mes/.test(m[3]) ? 30 : 365);
  return { mas: m[1] === 'mas', n, nombre: `${m[1] === 'mas' ? 'más' : 'menos'} de ${n === 1 ? '1 día' : `${n} días`}` };
}
// "más de 20 mil", "menos de $20.000", "más de 10 dólares"
function umbralMonto(texto) {
  const m = plano(texto).match(/\b(mas|menos) (?:de|que) \$? ?(\d[\d.,]*) ?(mil|millon|millones)?\b(?! ?(dias?|semanas?|mes|meses|anos?|pantallas?|clientes?))/);
  if (!m) return null;
  const usd = /\b(dolar|dolares|usd)\b/.test(plano(texto));
  let n = Number(m[2].replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.').replace(/\.$/, ''));
  if (/^millon/.test(m[3])) n *= 1e6;
  // "más de 20" en pesos son 20 mil; la respuesta dice el valor que usó
  else if (m[3] || (!usd && n < 1000)) n *= 1000;
  return Number.isFinite(n) ? { mas: m[1] === 'mas', n, usd } : null;
}
// Solo si habla del plan de alguien: "ventas anuales" no es un plan
function planDe(texto) {
  const m = plano(texto).match(/\b(?:plan|planes|cuant[oa]s|clientes?|licencias?|los|las|eran|son|tienen|tengan)(?: del?)?(?: plan)? (mensual|semestral|anual)(?:es)?\b/);
  return m ? m[1][0].toUpperCase() + m[1].slice(1) : /\bplan(es)? de (6|seis) meses\b/.test(plano(texto)) ? 'Semestral' : null;
}

// "M1-3" es "M001-3": nadie dicta los ceros. Si alguno es idéntico, manda ese.
const sinCeros = (id) => plano(id).replace(/([a-z])0+(?=\d)/g, '$1');
function porCodigo(ws, lista, idDe) {
  const exactos = lista.filter(x => ws.includes(plano(idDe(x))));
  const cortos = new Set(ws.map(sinCeros));
  return exactos.length ? exactos : lista.filter(x => cortos.has(sinCeros(idDe(x))));
}

// De qué fechas habla: unos días, uno o varios meses, un año o todo. Sin decirlo,
// el mes en curso con `dicho: false` para que cada consulta use el suyo.
function periodoDe(texto, hoy = new Date()) {
  const t = plano(texto), dia = (n) => { const d = new Date(hoy); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
  const masMes = (n) => { const d = new Date(hoy.getFullYear(), hoy.getMonth() + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const rango = (desde, hasta, nombre) => ({ dicho: true, tipo: 'dias', desde, hasta, nombre });
  const fecha = fechaDe(t, hoy, 'pasada');
  if (fecha) return rango(fecha.desde, fecha.hasta, fecha.nombre);
  const suelto = diaSuelto(t.replace(/[?¿!.\s]+$/, ''), hoy, 'pasada');
  if (suelto) { const f = suelto.fecha.toLocaleDateString('en-CA'); return rango(f, f, suelto.nombre); }
  if (/\bfin(es)? de semana\b/.test(t)) {
    const dow = hoy.getDay(), sabado = dow === 6 ? 0 : -(dow + 1);
    return rango(dia(sabado), dia(Math.min(0, sabado + 1)), dow === 0 || dow === 6 ? 'este fin de semana' : 'el fin de semana pasado');
  }
  if (/\banteayer\b|\bantes de ayer\b/.test(t)) return rango(dia(-2), dia(-2), 'anteayer');
  if (/\bayer\b/.test(t)) return rango(dia(-1), dia(-1), 'ayer');
  if (/\bhoy\b/.test(t)) return rango(dia(0), dia(0), 'hoy');
  const lunes = -((hoy.getDay() + 6) % 7);
  if (/\bsemana (pasada|anterior)\b/.test(t)) return rango(dia(lunes - 7), dia(lunes - 1), 'la semana pasada');
  if (/\bsemana\b/.test(t)) return rango(dia(lunes), dia(0), 'esta semana');
  if (/\bquincena\b/.test(t)) {
    const [a, m, segunda] = [hoy.getFullYear(), hoy.getMonth(), hoy.getDate() > 15], iso = (x) => x.toLocaleDateString('en-CA');
    const actual = segunda ? [new Date(a, m, 16), hoy] : [new Date(a, m, 1), hoy], previa = segunda ? [new Date(a, m, 1), new Date(a, m, 15)] : [new Date(a, m - 1, 16), new Date(a, m, 0)];
    return /\b(pasada|anterior)\b/.test(t) ? rango(...previa.map(iso), 'la quincena pasada') : rango(...actual.map(iso), 'esta quincena');
  }
  const atras = t.match(/\bhace (\d{1,3}) dias\b/);
  if (atras) return rango(dia(-atras[1]), dia(-atras[1]), `hace ${atras[1]} días`);
  const n = t.match(/\bultimos (\d{1,3}|dos|tres|seis) (dias|meses)\b/);
  if (n) {
    const k = { dos: 2, tres: 3, seis: 6 }[n[1]] || Math.max(1, Number(n[1]));
    if (n[2] === 'dias') return rango(dia(1 - k), dia(0), `los últimos ${k} días`);
    // Meses cerrados: el que va en curso está incompleto
    return { dicho: true, tipo: 'meses', desde: masMes(-k), hasta: masMes(-1), nombre: `los últimos ${k} meses cerrados` };
  }
  const anio = hoy.getFullYear(), escrito = aniosDe(texto)[0], conMes = MESES.some(m => new RegExp(`\\b${m}\\b`).test(t));
  if (!conMes && !/\bmes\b/.test(t)) {
    const a = escrito || (/\bano (pasado|anterior)\b/.test(t) ? anio - 1 : /\b(este|en el|del) ano\b/.test(t) ? anio : null);
    if (a) return { dicho: true, tipo: 'anio', desde: `${a}-01`, hasta: `${a}-12`, nombre: String(a) };
    if (/\b(en total|historico|historia|de siempre|desde siempre|desde el inicio)\b/.test(t)) return { dicho: true, tipo: 'todo', desde: '0000-01', hasta: '9999-12', nombre: 'todo el historial' };
  }
  const m = mesDe(texto, hoy), ym = `${m.anio}-${m.mes.padStart(2, '0')}`;
  return { dicho: conMes || /\bmes\b/.test(t), tipo: 'mes', desde: ym, hasta: ym, nombre: m.nombre, enCurso: ym === masMes(0) };
}
// Los "Últimos 12 meses" de Análisis de Bajas: el mes en curso y los 11 anteriores.
// Los de Fallas y Soporte son 365 días.
const mesesHastaHoy = (hoy = new Date()) => ({ tipo: 'meses', desde: new Date(hoy.getFullYear(), hoy.getMonth() - 11, 1).toLocaleDateString('en-CA').slice(0, 7), hasta: '9999-12', nombre: 'los últimos 12 meses' });
const anioHastaHoy = (hoy = new Date()) => ({ tipo: 'dias', desde: new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 364).toLocaleDateString('en-CA'), hasta: '9999-12-31', nombre: 'en los últimos 12 meses' });
// ¿La fecha (AAAA-MM-DD) o el mes (AAAA-MM) cae en el período?
const enPeriodo = (p, fecha) => { const f = String(fecha || '').slice(0, p.desde.length); return !!f && f >= p.desde && f <= p.hasta; };

const nombreMes = (ym) => `${MESES[Number(ym.slice(5, 7)) - 1]} de ${ym.slice(0, 4)}`;
const aniosDe = (texto) => [...new Set(plano(texto).match(/\b20\d\d\b/g) || [])];
const mencionaMes = (texto) => /\bmes(es)?\b/.test(plano(texto)) || palabras(texto).some(w => MESES.includes(w));
// Todos los meses que nombra, cada uno con el año que lo sigue ("marzo de 2025")
function mesesDe(texto, hoy = new Date()) {
  const re = new RegExp(`\\b(${MESES.join('|')})\\b(?: (?:de |del )?(20\\d\\d))?`, 'g');
  return [...plano(texto).matchAll(re)].map(([, nombre, anio]) => {
    const mes = MESES.indexOf(nombre) + 1;
    return { anio: anio || String(hoy.getFullYear() - (mes > hoy.getMonth() + 1 ? 1 : 0)), mes: String(mes) };
  });
}

const CODIGOS = new Map(TIPOS_FALLA.map(t => [t.match(/^FlujoTV: error (\d{3})$/)?.[1], t]).filter(([c]) => c));
const MENUDAS = new Set(['se', 'o', 'la', 'el', 'en', 'de', 'y', 'no', 'a', 'al', 'un', 'lo', 'los', 'las', 'del']);
const TIPOS = TIPOS_FALLA.filter(t => t !== 'Otra').map(tipo => ({ tipo, raices: palabras(tipo).filter(w => !MENUDAS.has(w)).map(raiz) }));

// Devuelve el tipo solo si casi todas sus palabras están en el mensaje
function tipoFallaDe(texto) {
  const t = plano(texto);
  if (/\btime ?out\b/.test(t)) return 'FlujoTV: Time Out';
  const codigo = t.match(/\berror\D{0,12}(\d{3})\b/)?.[1];
  if (codigo) return CODIGOS.get(codigo) || null;
  const suyas = new Set(palabras(t.replace(/\bno (?:tiene|tienen|hay|le llega) (?:la |el )?(senal|sonido|audio|imagen)\b/g, 'sin $1')).map(raiz));
  let mejor = null;
  for (const { tipo, raices } of TIPOS) {
    const n = raices.filter(r => suyas.has(r)).length, parte = n / raices.length;
    if (parte >= 0.75 && (!mejor || n > mejor.n || (n === mejor.n && parte > mejor.parte))) mejor = { tipo, n, parte };
  }
  return mejor?.tipo || null;
}

// Lo que sobra al quitar las palabras del oficio es el nombre del cliente
// Palabras corrientes que no son el nombre de nadie: sin esto, "¿hasta cuándo
// tengo?" buscaba un cliente llamado "hasta"
const CORRIENTES = `hasta desde entre sin ante bajo segun durante mediante cada todo toda todos todas otro otra otros otras alguien algun alguno alguna algunos algunas nadie ningun ninguno ninguna nada varios varias mucho mucha muchos muchas poco poca pocos pocas tanto tanta tantos tantas mas menos muy bien mal mejor peor aqui aca alla ahi siempre nunca jamas todavia aun pronto tarde temprano luego despues antes mientras entonces tampoco solo solamente casi quizas acaso cual cuyo ni pero porque pues sino aunque
tener tengo tenia tenemos tenido haber habia hubo habra estar estaba estamos estuvo estoy estando siendo sido era eran fueron seria sera soy somos hacer hago hace hacen hizo hicieron haciendo hagan puede pueden puedo podemos podria podrian poder pude quiere quieren queria quisiera deber debo debemos deberia ir voy va vamos van iba yendo venir viene vienen vino vinieron dar doy da dan dio dieron dando decir dice dices digo hablame dicen dijo dijeron diciendo poner pongo pone ponen puso saber sabe saben sabia ver vio vieron viendo salir sale salen salio saliendo seguir sigue siguen siguio llegar llega llegan llego llegaron llegando pasar pasa pasan paso pasando quedar queda quedo quedaron dejar deja dejan dejo dejaron llevar llevo llevan llevamos traer trae traen trajo entrar entra entran entro entraron volver vuelve vuelven volvio volvieron pagar paga pagan pagaron pagando pague cobrar cobra cobro cobrando comprar compra compran compro compraron vender vende vendo venden vendio vendieron vendiendo
consigno consignar consigna consignaron transferir transfiero transfirio deposito depositar giro girar abono abonar mandar mando manda envio enviar recibir recibo recibi gastar gasto gasta gaste usar uso usa usan usando servir sirve sirven funcionar funciona funcionan conectar conecto conecta instalar instalo instala abrir abre abren cerrar cierra subir sube subio bajar baja bajo bajaron cambiar cambia cambio cambiaron empezar empiezo empezo terminar termina termino acabar acaba acabo durar dura duran gustar gusta parecer parece pensar pienso piensas creer creo crees recomendar recomiendas ayudar ayudas ensenar explicar explica contar cuenta cuentame
gente persona personas negocio plata dinero mes meses semana semanas ano anos dia dias noche tarde hora minuto rato vecino vecina amigo amiga jefe parcero cosa cosas tema asunto forma manera parte lado casa sala cuarto gracias porfa ojala verdad cierto claro actual siguiente anterior solas solo primer primera primero atender atendido piden pide pidio pedir marchando guardada guardado recoger viva vive viven usan usando mio mia mios tuyo suyo arriendo luz internet musica ultimamente realmente normalmente actualmente ahorita diario diaria diariamente semanal mensualmente anualmente`.split(/\s+/);
const COMUNES = new Set([
  ...CORRIENTES,
  ...Object.values(INTENCIONES).flat().flatMap(palabras), ...TIPOS_FALLA.flatMap(palabras), ...MESES, ...DIAS_SEMANA, ...MENUDAS,
  ...'con por para su sus le les me mi tu si ya este esta estos ese esa es son fue ha he hay al que cual cuales quien quienes cuando cuanto cuantos donde como dame dime ver veo mira muestra muestrame busca buscame buscar encuentra consulta quiero necesito saber favor señor senor senora don doña dona cliente clienta clientes nickname id codigo numero registra registrar registrale reporta reportar anota anotar crea abre falla fallas problema tiene presenta reporto cuenta cuentas pantalla pantallas llame llamar escribi contacte contactar contactado contactada hable cobre marca marcar como hecho hecha lista listo hoy ayer manana debe pago vence plan telefono movil celular whatsapp nombre ultimo ultima vez cuanta cuantas dias quedan le lo ella deuda saldo garantia equipo equipos lleva desde hace tiempo nosotros conmigo total pagado renovo vencio vencen deben sobre dato algo ahora tambien entonces decir contarme cuentame hablame hablar pasame pasa regalame regala enviame facilitame explicame confirma confirmame averigua revisa revisame mirame dinos sabes puedes podrias quisiera gustaria necesitamos veces renovado renovada renovar renueve renueva renovaciones escribo escribir escribirle digo decirle llamo pagarme pagara siempre verdad cierto ciudad pais vive perfil persona llamado llamada senala dia mas menos todavia sigue activo activa redacta redactar redactame redactale mensaje mensajes cobrar cobrarle cobro recordar recordarle recordatorio prepara preparame preparar arma armame haz hazme mando mandar mandarle pongo escribe escribele escribeme digale nuevo investiga investigar investigame investigalo investigala averiguame analiza analizar analizame analisis fondo detalle detalladamente examina estudia profundiza cruza cruzar filtra filtrar muestreme tengan tienen tenido hayan compraron comprado pagan pagado gastado llevan llegaron llegan trae traen deja dejan sea sean estan vienen trajeron junto ademas pierde pierden pierdo perdemos pagan tengo unos entre recuerdame suman suma sumarian ordenalos ordenalas grafica graficas grafico esos esas ellos ellas'.split(' ').flatMap(palabras),
]);
// Un número suelto puede ser un ID; "5 días" y "2026" no lo son
const NO_ES_ID = new RegExp(`\\b\\d{1,3} dias?\\b|\\b20\\d\\d\\b|\\b\\d{1,2} (?:de (?:${MESES.join('|')})|al|hasta)\\b|\\bel (?:dia )?\\d{1,2}(?=[?!. ]*$)|\\$ ?\\d[\\d.,]*|\\b\\d[\\d.,]* ?(?:mil|millon|millones|pesos|dolares|pantallas?)\\b|\\b(?:mas|menos) de \\d[\\d.,]*`, 'g');
const nombreDe = (texto) => palabras(plano(texto).replace(NO_ES_ID, ' ')).filter(w => /^\d+$/.test(w) || !COMUNES.has(w));

module.exports = { conAnio, diasDe, mesDe, fechaDe, rangoVence, ventanaVence, umbralDias, umbralMonto, planDe, porCodigo, cifra, periodoDe, mesesHastaHoy, anioHastaHoy, enPeriodo, mesesDe, aniosDe, mencionaMes, nombreMes, tipoFallaDe, nombreDe, palabras };
