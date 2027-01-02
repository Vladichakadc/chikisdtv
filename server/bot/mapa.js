// Chiki estudia la aplicación: al arrancar lee el código de las páginas
// (client/src) y arma un mapa con cada una, sus secciones, tarjetas y pestañas.
// Así, cuando se agrega o cambia una página, él se entera sin enseñarle nada.
// Solo lee textos fijos de la interfaz; ningún dato del negocio pasa por aquí.
const fs = require('fs');
const path = require('path');
const { plano, palabras } = require('./texto');

const SRC = path.join(__dirname, '..', '..', 'client', 'src');
const leer = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };

// Para qué sirve cada una, en una frase. mapa.test.js exige una por página.
const PARA_QUE = {
  '/admin': 'muestra cómo va el negocio y qué atender hoy: tareas, cobros, meta del mes, ingresos, próximas renovaciones, fallas y bajas',
  '/admin/planificador': 'tiene todas las pantallas: qué cliente ocupa cada una, cuándo vence y cuánto debe. Desde ahí se renueva, se asigna, se cobra y se da de baja',
  '/admin/clients': 'guarda los datos de cada cliente: contacto, ciudad, cómo llegó y quién lo refirió. Al tocar un nombre se abre su ficha completa',
  '/admin/analisis-clientes': 'dice quiénes son tus clientes: de dónde llegan, dónde viven, cómo está su servicio y quiénes pagan más',
  '/admin/retencion': 'mide cuántos clientes siguen contigo con el paso de los meses, y cuándo y con qué plan se van',
  '/admin/fallas': 'registra las fallas de las cuentas y de los clientes, qué las causó, cómo se arreglaron y a quién hay que avisar. Su centro de operaciones (NOC) muestra qué cuentas están caídas y la disponibilidad',
  '/admin/subscriptions': 'es una vista de solo lectura de las pantallas del Planificador, para consultar rápido el estado de cada una',
  '/admin/bajas': 'guarda quién dejó el servicio, cuándo y por qué, y ayuda a ofrecerle que vuelva',
  '/admin/analisis-bajas': 'explica por qué se van los clientes, cuánto ingreso se pierde y cuáles regresan',
  '/admin/payments': 'tiene todas las ventas de licencias: activaciones y renovaciones, con su valor, fecha, plan y medio de pago',
  '/admin/analisis-pagos': 'muestra cuánto entra cada mes, por qué medio, con qué planes y de qué clientes depende',
  '/admin/plans': 'tiene los planes con su precio y duración, cuánto vende cada uno y ofertas listas para WhatsApp',
  '/admin/ventas-dispositivos': 'registra los equipos que vendes, como Fire TV y ONN, con su precio, costo, saldo pendiente y garantía',
  '/admin/analisis-dispositivos': 'muestra qué equipos se venden más, cuánto dejan y cuáles siguen en garantía',
  '/admin/devices': 'lleva los equipos que compraste: cuántos hay en bodega, cuánto costaron, a quién se los compraste y cuáles se vendieron',
  '/admin/analisis-inventario': 'muestra cuánta plata tienes en bodega, cuánto llevan guardados los equipos y qué referencia deja más utilidad',
  '/admin/cuentas-padre': 'tiene las cuentas que le compras al proveedor: usuario, contraseña, fechas y cuántas pantallas tienen ocupadas o libres',
  '/admin/costo-pantalla': 'registra las recargas de créditos: cuánto costaron, a cuánto salió el dólar y cuánto cuesta cada pantalla',
  '/admin/analisis-costo-pantalla': 'explica cuánto cuesta cada pantalla año por año, cómo influye el dólar y qué plan deja mejor margen',
  '/admin/proyeccion-recargas': 'calcula cuántos créditos y packs vas a necesitar en los próximos 12 meses según las cuentas padre que vencen',
  '/admin/analisis-financiero': 'reúne ingresos, costos y ganancia, el ingreso recurrente, el valor de un cliente y la vista para inversionistas',
  '/admin/gastos-y-metas': 'lleva los gastos fijos, la meta del mes, el dinero en caja y lo que te queda después de pagar',
  '/admin/change-password': 'es donde cambias tu contraseña para entrar y ves quién ha entrado y los intentos fallidos',
};

// El botón de ampliar repite el título de su gráfica: no es otra sección
const TITULO = /(?<!<Ampliar )\btitulo(?:=|: ?)(["'])((?:(?!\1).){3,90})\1/g;
// Tarjetas, columnas y campos: sirven para decir dónde está algo
const CAMPO = /\b(?:label|title|etiqueta)(?:=|: ?)(["'])((?:(?!\1).){3,40})\1/g;
const NO_ES_DATO = /^(cerrar|editar|eliminar|borrar|filtr|buscar|leyenda|secciones|ver |todos|todas|rangos|acciones|indicadores|nombre|apellido|que clientes|opcional)/;
const PESTANAS = /const PESTANAS = \[([\s\S]*?)\n\]/;
const textos = (codigo) => [...codigo.matchAll(TITULO)].map(m => m[2]);
const AVISO = /^(sin |confirma|como se calcula|que hacer|recordar|registros$|historial$|datos del cliente$)/;

// La página y los componentes propios que usa (los de su carpeta)
function archivosDe(archivo, vistos = new Set()) {
  if (vistos.has(archivo)) return vistos;
  const codigo = leer(archivo);
  if (!codigo) return vistos;
  vistos.add(archivo);
  for (const [, r] of codigo.matchAll(/from ['"](\.{1,2}\/[^'"]+)['"]/g)) {
    const f = path.resolve(path.dirname(archivo), /\.jsx?$/.test(r) ? r : `${r}.jsx`);
    if (f.startsWith(path.join(SRC, 'pages', 'admin') + path.sep) && !/Page\.jsx$/.test(f)) archivosDe(f, vistos);
  }
  return vistos;
}

function estudiar() {
  const nav = leer(path.join(SRC, 'layouts', 'navegacion.js')), app = leer(path.join(SRC, 'App.jsx'));
  const importada = new Map([...app.matchAll(/const (\w+) = lazy\(\(\) => import\('\.\/([^']+)'\)\)/g)].map(([, n, f]) => [n, path.join(SRC, `${f}.jsx`)]));
  const componente = new Map([...app.matchAll(/<Route (?:path="([^"]*)"|index) element=\{<(\w+) \/>\}/g)].map(([, r, c]) => [r ? `/admin/${r}` : '/admin', c]));
  return [...nav.matchAll(/\{\s*to: '([^']+)', label: '([^']+)'/g)].map(([, ruta, nombre]) => {
    const archivos = [...archivosDe(importada.get(componente.get(ruta)) || '')].map(leer);
    const secciones = [...new Set(archivos.flatMap(textos))].filter(s => s !== nombre && !AVISO.test(plano(s)) && nombreCorto(s) !== nombreCorto(nombre));
    const campos = [...new Set(archivos.flatMap(c => [...c.matchAll(CAMPO)].map(m => m[2].replace(/\s*[*?]$/, ''))))].filter(s => /^[A-ZÁÉÍÓÚÑ0-9#¿]/.test(s) && !NO_ES_DATO.test(plano(s)) && !secciones.includes(s));
    const pestanas = [...(archivos[0]?.match(PESTANAS)?.[1] || '').matchAll(/texto: '([^']+)'/g)].map(m => m[1]);
    return { ruta, nombre, paraQue: PARA_QUE[ruta] || null, secciones, campos, pestanas };
  });
}
let sabido = null;
const paginas = () => (sabido ??= estudiar());

const limpio = (t) => plano(t).replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const MENUDAS = new Set('el la los las de del en con y o a al un una se me te mi tu mis tus su sus que cual cuales es son lo le por para esta estan hay cada cuanto cuanta cuantos cuantas quien quienes donde como'.split(' '));
const claves = (t) => palabras(limpio(t)).filter(w => !MENUDAS.has(w));
const raiz = (w) => (w.length < 5 ? w : w.replace(/(es|[oa]s?|s)$/, '').slice(0, 6));

// Páginas por su nombre: "análisis de bajas" y "el módulo analisis bajas"
const nombreCorto = (t) => claves(t).filter(w => !['modulo', 'pagina', 'seccion'].includes(w)).map(raiz).sort().join(' ');
const paginaLlamada = (t) => { const x = nombreCorto(t); return x ? paginas().find(p => nombreCorto(p.nombre) === x) : undefined; };

// Dónde aparece un título, tal como está escrito en la pantalla
const seccionLlamada = (texto) => {
  const t = limpio(texto), en = paginas().filter(p => p.secciones.some(s => limpio(s) === t));
  return en.length && t.includes(' ') ? { titulo: en[0].secciones.find(s => limpio(s) === t), en } : null;
};

// Lo que más se parece a lo buscado: { pagina, seccion, parecido de 0 a 1 }
function buscar(texto) {
  const pide = [...new Set(claves(texto).map(raiz))];
  if (!pide.length) return [];
  const puntos = (t) => { const x = new Set(claves(t).map(raiz)); return pide.filter(w => x.has(w)).length / pide.length - x.size * 0.005; };
  const l = paginas().flatMap((p) => {
    const propias = [[null, p.nombre, 0], ...p.secciones.map(s => [s, s, 0]), ...p.pestanas.map(s => [s, s, 0.03]), ...p.campos.map(s => [s, s, 0.06])].map(([seccion, t, resta]) => ({ pagina: p, seccion, parecido: puntos(t) - resta }));
    const descrita = { pagina: p, seccion: null, parecido: puntos(p.paraQue || '') * 0.8 };
    return [[...propias, descrita].sort((a, b) => b.parecido - a.parecido)[0]];
  }).filter(x => x.parecido >= 0.45).sort((a, b) => b.parecido - a.parecido);
  return l.filter(x => x.parecido > l[0].parecido - 0.2).slice(0, 3);
}

const abrir = (l) => [...new Map(l.map(p => [p.ruta, { texto: `Abrir ${p.nombre}`, a: p.ruta }])).values()];
const donde = ({ pagina, seccion }) => `${pagina.nombre}${seccion ? `, en “${seccion}”` : ''}`;
// Sus secciones; si es una página de trabajo, sus tarjetas y campos
const muestra = (p) => {
  const l = p.secciones.length > 2 ? p.secciones : [...p.secciones, ...p.campos], max = 8;
  return { filas: l.slice(0, max).map(s => ({ titulo: s })), nota: l.length > max ? 'Esto es una parte de lo que tiene.' : undefined };
};
const describir = (p) => ({
  texto: `${p.nombre} ${p.paraQue || 'es una página de la aplicación'}.${p.pestanas.length ? ` Tiene las pestañas ${p.pestanas.slice(0, -1).join(', ')}${p.pestanas.length > 1 ? ' y ' : ''}${p.pestanas.at(-1)}.` : ''}`,
  ...muestra(p),
  enlaces: abrir([p]), sugerencias: p.secciones.filter(s => /^¿/.test(s)).slice(0, 3),
});

const ESTA = /\b(esta (pagina|seccion|pantalla|parte)|este (modulo|panel)|aqui)\b/;
const SIRVE = /^(?:y )?(?:para que (?:sirve|es|uso|se usa)|que (?:es|hace|muestra|tiene|contiene|hay en|puedo (?:ver|hacer|encontrar|consultar) en|veo en|encuentro en|informacion (?:tiene|hay en))|(?:explicame|ensename|describe|describeme|resumeme|hablame de|cuentame (?:de|sobre)|como funciona|de que (?:se )?trata)) /;
const DONDE = /^(?:y )?(?:donde|en que (?:pagina|modulo|parte|seccion|menu)) (?:puedo |se |lo |la |los |las |me )*(?:ve[or]?|esta|estan|encuentr\w*|mir\w*|sale[n]?|revis\w*|consult\w*|aparece[n]?|muestra[n]?|queda[n]?|hay)\b ?/;
const TODAS = /\b(que|cuales|cuantos|cuantas|lista\w*)\b.*\b(modulos|paginas|secciones)\b|\b(que|cuanto) (conoces|sabes|has estudiado|estudiaste) (de |sobre )?(la (pagina|aplicacion)|el crm|los modulos)\b/;

// null: no pregunta por la aplicación
// Solo el nombre: las que no tienen un estudio propio se explican
const SOLA = new Set(['/admin', '/admin/analisis-clientes', '/admin/analisis-dispositivos', '/admin/analisis-inventario', '/admin/analisis-costo-pantalla', '/admin/proyeccion-recargas', '/admin/change-password']);
function pideMapa(texto, ruta) {
  const t = limpio(texto), sola = paginaLlamada(t);
  if (sola && SOLA.has(sola.ruta) && t.split(' ').length <= 5) return { tipo: 'pagina', p: sola };
  if (TODAS.test(t) && !/\bclient|\bpag(o|an|aron)\b/.test(t)) return { tipo: 'todas' };
  const sirve = t.match(SIRVE), aqui = ESTA.test(t) && ruta && paginas().find(p => p.ruta === ruta);
  if (aqui && (sirve || /^(que|donde estoy|ayuda|explic)/.test(t))) return { tipo: 'pagina', p: aqui };
  if (sirve) {
    const p = paginaLlamada(t.slice(sirve[0].length).replace(/^(en|de|sobre) /, ''));
    // "¿qué hay en inventario?" quiere las cifras, no la explicación
    if (p && !/^(?:y )?que (?:hay|tiene)/.test(sirve[0]) || (p && /\b(modulo|pagina|seccion)\b/.test(t))) return { tipo: 'pagina', p };
    return null;
  }
  const d = t.match(DONDE);
  if (d && t.length > d[0].length) { const l = buscar(t.slice(d[0].length)); return l.length ? { tipo: 'donde', l } : null; }
  return null;
}

function responderMapa(texto, { ruta } = {}) {
  const m = pideMapa(texto, ruta);
  if (m?.tipo === 'pagina') return describir(m.p);
  if (m?.tipo === 'donde') return { texto: `${m.l[0].parecido >= 0.6 ? 'Está' : 'Lo más parecido está'} en ${donde(m.l[0])}.`, filas: m.l.slice(1).map(x => ({ titulo: x.pagina.nombre, detalle: x.seccion || undefined, a: x.pagina.ruta })), nota: m.l.length > 1 ? 'Arriba van otros lugares parecidos.' : undefined, enlaces: abrir([m.l[0].pagina]), sugerencias: m.l[0].seccion && /^¿/.test(m.l[0].seccion) ? [m.l[0].seccion] : undefined };
  const l = paginas(), total = l.reduce((s, p) => s + p.secciones.length, 0);
  return { texto: `Conozco las ${l.length} páginas de la aplicación y sus ${total} secciones y tarjetas. Pregúntame "¿para qué sirve…?" o "¿dónde veo…?".`, lista: true, filas: l.map(p => ({ titulo: p.nombre, a: p.ruta })), sugerencias: ['¿Para qué sirve Análisis Financiero?', '¿Dónde veo las pantallas libres?'] };
}

// Una sección que Chiki no calcula: dice dónde está en vez de dar otro dato
const enPantalla = ({ titulo, en }) => ({ texto: `Ese dato no lo calculo aquí, pero está listo en ${donde({ pagina: en[0], seccion: titulo })}.`, enlaces: abrir(en) });

// Al arrancar: queda en los registros cuánto aprendió, o que no pudo leerlas
function estudiarPaginas() {
  const l = paginas();
  if (l.length) console.log(`[ASISTENTE] Estudió ${l.length} páginas y ${l.reduce((s, p) => s + p.secciones.length, 0)} secciones.`);
  else console.warn('[ASISTENTE] No encontró el código de las páginas: no sabrá decir dónde está cada cosa.');
}

module.exports = { estudiarPaginas, PARA_QUE, paginas, buscar, donde, abrir, limpio, seccionLlamada, pideMapa, responderMapa, enPantalla };
