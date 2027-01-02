// Cruza datos: "clientes de Cali con plan anual que deben", "¿qué ciudad me deja
// más plata?". Lee los filtros, el grupo y la medida de la pregunta y siempre
// dice con qué filtró; si una palabra no la usó, también lo dice.
const { CANALES } = require('../utils/canales');
const { MOTIVOS_BAJA } = require('../utils/motivosBaja');
const { datos } = require('./perfiles');
const { periodoDe, enPeriodo, ventanaVence, umbralMonto, planDe, cifra, nombreDe, nombreMes } = require('./entidades');
const { lineaDe, POR } = require('./linea');
const { conLinea } = require('../services/lineas');
const { columnas, conBarras, mesCorto } = require('./graficos');
const { plano, cop, dias, deuda, vence, recortar, ruta } = require('./texto');

const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const limpio = (t) => plano(t).replace(/[¿?¡!.,;:]+(?= |$)|[¿¡]/g, '').trim();
const mayus = (t) => t[0].toUpperCase() + t.slice(1);
const pct = (a, b) => (b ? `${String(Math.round((a / b) * 1000) / 10).replace('.', ',')}%` : '0%');
const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const haceDias = (f) => (f ? Math.round((new Date(`${new Date().toLocaleDateString('en-CA')}T12:00`) - new Date(`${f}T12:00`)) / 86400000) : null);
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const NUM = '(\\d{1,3}|un|una|dos|tres|cuatro|cinco|seis)', UNIDAD = '(dias?|semanas?|meses|mes|anos?)';
// Palabras que no filtran nada: no hace falta avisar que no se usaron
const RELLENO = new Set('proxima proximas proximo proximos viene entrante siguiente aqui viven vive vivan registrado registrada registrados dejado dejan usan usa eran margen ganancia ganancias dinero conmigo actualmente hazme sacame gastan gasto lista listado'.split(' '));
const raras = (resto) => nombreDe(resto).filter(w => w.length >= 4 && !/\d/.test(w) && !RELLENO.has(w));
const enDias = (k, u) => cifra(k) * (/^dia/.test(u) ? 1 : /^sem/.test(u) ? 7 : /^mes/.test(u) ? 30 : 365);

// Cómo se puede repartir: nombre, palabras y de dónde sale en cada tema
const GRUPOS = {
  dia: { re: 'dias? de la semana|dias?', uno: 'el día', pagos: v => v.fecha && DIAS[new Date(`${v.fecha}T12:00`).getDay()], bajas: b => b.fecha && DIAS[new Date(`${b.fecha}T12:00`).getDay()] },
  medio: { re: 'medios? de pago|bancos?', uno: 'el medio de pago', pagos: v => v.medio, clientes: c => c.medio },
  tipo: { re: 'tipos? de clientes?', uno: 'el tipo de cliente', de: c => c.tipo && mayus(plano(c.tipo)) },
  canal: { re: 'canal(?:es)?|redes?(?: social(?:es)?)?', uno: 'el canal', de: c => c.canal },
  ciudad: { re: 'ciudad(?:es)?', uno: 'la ciudad', de: c => c.ciudad && mayus(c.ciudad.trim()) },
  pais: { re: 'pais(?:es)?', uno: 'el país', de: c => c.pais },
  motivo: { re: 'motivos?|razon(?:es)?', uno: 'el motivo', bajas: b => b.motivo.nombre },
  plan: { re: 'plan(?:es)?', uno: 'el plan', pagos: v => v.plan, bajas: b => b.plan, clientes: c => c.planes[0] },
  mes: { re: 'mes(?:es)?', uno: 'el mes', pagos: v => v.mes, bajas: b => b.fecha?.slice(0, 7), clientes: c => c.desde?.slice(0, 7), nombre: nombreMes },
  ano: { re: 'anos?', uno: 'el año', pagos: v => v.mes?.slice(0, 4), bajas: b => b.fecha?.slice(0, 4), clientes: c => c.desde?.slice(0, 4) },
  cliente: { re: 'clientes?', uno: 'el cliente', pagos: v => v.cliente?.clave },
};
const valorDe = (g, tema) => { const G = GRUPOS[g]; return G[tema] || (G.de && (tema === 'clientes' ? G.de : x => x.cliente && G.de(x.cliente))); };

// Preguntas que ya tienen su propia respuesta: estos cruces no las reemplazan
const YA_SABE = [['plan', 'vence'], ['plan', 'vencido'], ['deuda', 'monto'], ['lugar'], ['pantallas'], ['cortesia'], ['telefono']].map(l => new Set(l));
const YA_AGRUPA = new Set(['pagos-plan', 'pagos-medio', 'clientes-plan', 'bajas-motivo', 'clientes-ciudad', 'clientes-pais', 'pagos-cliente', 'pagos-ano']);
const OTRO_TEMA = /\b(meta|caja|gastos?|creditos?|recargas?|costos?|cuesta|mensajes?|garantias?|padres?|inventario|compar\w*|contra|versus|vs|por que|error|disponibles?|libres?|significa|consejo|recomiend\w*|si todos)\b/;

function leerConsulta(texto, { lugares, medios }) {
  const t = limpio(texto);
  if (OTRO_TEMA.test(t)) return null;
  let resto = t;
  const filtros = [];
  const usar = (m) => { if (m) resto = resto.replace(typeof m === 'string' ? m : m[0], ' '); return m; };
  const busca = (re) => t.match(re);
  const poner = (clave, dice, pasa, m) => { usar(m); filtros.push({ clave, dice, pasa }); };

  const tema = usar(busca(/\b(se (me |nos )?(fueron|fue|van|han ido|retiraron|retiran)|cancelaron|cancelan|bajas?|perdi(mos|dos)?|abandonan|dejaron el servicio|pierd(?:o|e|en|emos)|perdidos)\b/)) ? 'bajas'
    : busca(/\bmejores clientes\b/) ? 'pagos' : !busca(/\bdeb(?:e|en)\b|\b(?:clientes?|quienes)\b.* pagan (?:por|con)\b/) && busca(/\b(vend\w*|ventas?|ingres\w*|entr(o|aron|a)|recaud\w*|factur\w*|gan(e|o|amos|ancias?)|renovaciones|activaciones|pagaron|pagan?|pagos|recib\w*|cobrar(?:les)?|plata|compra(n|ron)?|gasta(n|ron)?)\b/) && !busca(/\bhan? (pagado|comprado|gastado)\b|\bcompraron (un |una )?(equipos?|fire)/) ? 'pagos' : 'clientes';
  // "por mes", "día de la semana" y "más de un año" no son la fecha de la pregunta
  const p = periodoDe(t.replace(/\bdias? de la semana\b/g, ' ').replace(/\b(?:por|cada|que|cual|cuales|de que|en que) (?:es el |el )?(?:mejor |peor )?(?:mes(?:es)?|anos?|dias?)\b/g, ' ').replace(new RegExp(`\\b(?:mas|menos) de ${NUM} ${UNIDAD}\\b|\\b(?:en|hace) ${NUM} ${UNIDAD}\\b`, 'g'), ' '));

  const plan = planDe(t);
  if (plan) poner('plan', `con plan ${plan.toLowerCase()}`, x => (x.planes ? x.planes.includes(plan) : x.plan === plan), busca(/\b(?:de |del |con |tienen? |el |la |los |las )*(?:plan |planes )?(mensual|semestral|anual)(es)?\b/));
  // "de Cali y Medellín": cualquiera de los dos. El nombre más largo gana
  const sitios = [];
  for (const l of [...lugares.keys()].sort((a, b) => b.length - a.length)) { const m = resto.match(new RegExp(`\\b(?:en|de|del|desde|a|y|o) (?:el |la |de |en )?${escapar(l)}\\b`)); if (m) { sitios.push([l, m]); usar(m); } }
  const lugar = sitios.length ? sitios : null;
  if (lugar) poner('lugar', `de ${lugar.map(([l]) => lugares.get(l)).join(' o ')}`, x => { const c = x.pantallas ? x : x.cliente; return !!c && lugar.some(([l]) => l === plano(c.ciudad) || l === plano(c.pais)); });
  // "clientes de Tunja": parece un lugar, pero nadie es de ahí
  const suelto = !lugar && busca(/\b(?:clientes?|quienes son|gente) (?:de|en|del) ([a-z]{4,})\b/), desconocido = suelto && nombreDe(suelto[1]).length ? suelto[1] : null;
  const medio = [...medios].map(x => [x, busca(new RegExp(`\\b(?:por|con|en|usan|a) ${escapar(plano(x))}\\b`))]).find(([, m]) => m);
  if (medio) poner('medio', tema === 'pagos' ? `por ${medio[0]}` : `que pagan por ${medio[0]}`, x => (x.pantallas || tema === 'bajas' ? (x.pantallas ? x : x.cliente)?.medio : x.medio) === medio[0], medio[1]);
  const canal = CANALES.filter(c => c !== 'Otro').map(c => [c, c === 'Referido' ? busca(/\b(por |de )?(referid[oa]s|recomendad[oa]s|recomendacion)\b/) : busca(new RegExp(`\\b(?:por|de|desde|en) ${escapar(plano(c).split(' ')[0])}\\b`))]).find(([, m]) => m);
  if (canal && !busca(/\brefer\w* mas\b|\bmas (clientes )?(referid|recomendad)/)) poner('canal', canal[0] === 'Referido' ? 'que llegaron referidos' : `que llegaron por ${canal[0]}`, x => { const c = x.pantallas ? x : x.cliente; return !!c && plano(c.canal) === plano(canal[0]); }, canal[1]);
  const tipo = busca(/\b(revendedor(?:es)?|revenden|familiar(?:es)?|individual(?:es)?|clientes? final(?:es)?)\b/);
  if (tipo) { const r = tipo[1].startsWith('reven') ? 'revend' : 'final'; poner('tipo', `de tipo ${{ revend: 'revendedor', final: 'final' }[r]}`, x => { const c = x.pantallas ? x : x.cliente; return !!c && plano(c.tipo).startsWith(r); }, tipo); }
  if (tema === 'pagos') {
    const clase = busca(/\b(renovaciones|activaciones)\b/);
    if (clase) { const k = clase[1].startsWith('renov') ? 'renovacion' : 'activacion'; usar(clase); filtros.push({ clave: 'clase', dice: `de ${clase[1]}`, pasa: v => v.tipo === k, leve: true }); }
  }
  if (tema === 'bajas') {
    const m = busca(/\bpor (?:el |la |los |las |falta de )?([a-z]{4,})\b/), cat = m && MOTIVOS_BAJA.find(c => c.palabras.some(w => plano(w).includes(m[1].slice(0, 6)) || m[1].includes(plano(w))));
    // "bajas por plan" pide un reparto, no el motivo "Cambio de plan"
    if (cat && !medio && !canal && !/^(plan(es)?|mes(es)?|ano|dia|motivo|ciudad|pais|tipo|cliente|canal|cuenta|pantalla)s?$/.test(m[1])) poner('motivo', `por "${cat.nombre}"`, b => b.motivo.clave === cat.clave, m);
  }

  // Lo que solo tiene sentido de un cliente
  const de = (f) => (x) => { const c = x.pantallas ? x : x.cliente; return !!c && f(c); };
  if (tema !== 'pagos' || busca(/\bquien\w*|clientes?\b/)) {
    const monto = umbralMonto(t), debe = busca(/\bno (?:me |nos )?deben?\b|\bsin deudas?\b/), si = !debe && busca(/\b(?:que )?(?:me |nos )?deben\b|\b(?:que )?(?:me |nos )debe\b|\bdebe\b|\bcon deudas?\b|\bmoros[oa]s?\b|\ben mora\b|\bdeudor(?:es)?\b|\bdebiendo\b/);
    if (debe) poner('sin_deuda', 'que no deben', de(c => !c.debe), debe);
    if (si) poner('deuda', 'que deben', de(c => c.debe), si);
    const pagado = busca(/\bhan? (?:pagado|gastado|comprado)\b/);
    if (monto && (si || pagado)) {
      const v = (c) => (si ? (monto.usd ? c.montoDebeUSD : c.montoDebe) : c.total), texto = `${monto.mas ? 'más' : 'menos'} de ${monto.usd ? `US$${monto.n}` : cop(monto.n)}`;
      poner(si ? 'monto' : 'total', si ? texto : `que han pagado ${texto} en total`, de(c => (monto.mas ? v(c) > monto.n : v(c) > 0 && v(c) < monto.n)), busca(/\b(?:mas|menos) (?:de|que) \$? ?\d[\d.,]*(?: ?(?:mil|millon|millones))?(?: (?:pesos|dolares))?/));
      usar(pagado);
    }
    const sinPagar = busca(new RegExp(`\\bno (?:me )?han? (?:pagado|renovado|comprado)(?: nada)? (?:en|hace|desde hace)(?: los ultimos)?(?: mas de)? ${NUM} ${UNIDAD}`));
    if (sinPagar) { const d = enDias(sinPagar[1], sinPagar[2]); poner('sin_pagar', `que no pagan hace ${d} días o más`, de(c => c.ultimoPago && haceDias(c.ultimoPago) >= d), sinPagar); }
    const lleva = !sinPagar && busca(new RegExp(`\\b(?:llevan?|tienen?|con|son clientes hace) (mas|menos) de ${NUM} ${UNIDAD}(?! de? ?(?:vencid|deud))`));
    if (lleva && !busca(/\bvencid\w*|\bdeb(e|en|iendo) (?:\w+ )?(?:desde )?hace\b/)) { const d = enDias(lleva[2], lleva[3]); poner('antiguedad', `con ${lleva[1] === 'mas' ? 'más' : 'menos'} de ${cifra(lleva[2])} ${/^ano/.test(lleva[3]) ? (cifra(lleva[2]) === 1 ? 'año' : 'años') : lleva[3]} contigo`, de(c => c.desde && (lleva[1] === 'mas' ? haceDias(c.desde) > d : haceDias(c.desde) < d)), lleva); }
    const sinFallas = busca(/\b(?:sin|no han tenido|nunca han tenido) (?:fallas?|problemas?)\b/), conFallas = !sinFallas && busca(/\b(?:con|tenido|tuvieron|reportaron|reportado|tienen?) (?:muchas |varias |alguna |mas )?(?:fallas?|problemas?|danos?)\b/);
    if (sinFallas) poner('fallas', 'sin fallas en el último año', de(c => !c.fallas), sinFallas);
    if (conFallas) { const varias = /muchas|varias/.test(conFallas[0]); poner('fallas', varias ? 'con 2 fallas o más en el último año' : 'con fallas en el último año', de(c => c.fallas >= (varias ? 2 : 1)), conFallas); }
    const eq = busca(/\b(sin|no (?:tienen|han comprado|compraron)|compraron|han comprado|con|tienen) (?:un |una |ningun )?(?:equipos?|fire ?tv|televisor(?:es)?|dispositivos?)\b/);
    if (eq) { const no = /^(sin|no)/.test(eq[1]); poner('equipo', no ? 'que no te han comprado equipos' : 'que te compraron un equipo', de(c => (no ? !c.equipos : c.equipos > 0)), eq); }
    const pan = busca(/\b(mas de )?(\d+|una|dos|tres|cuatro|cinco|seis|varias) pantallas?\b/);
    if (pan) { const k = pan[2] === 'varias' ? 2 : cifra(pan[2]) + (pan[1] ? 1 : 0), min = !!pan[1] || pan[2] === 'varias'; poner('pantallas', `con ${n(k, 'pantalla', 'pantallas')}${min ? ' o más' : ''}`, de(c => (min ? c.nPantallas >= k : c.nPantallas === k)), pan); }
    const volvieron = busca(/\b(?:que )?(?:volvieron|regresaron|han vuelto)\b/);
    if (volvieron) poner('volvieron', 'que se fueron y volvieron', de(c => c.activo && c.bajas.length > 0), volvieron);
    const refieren = busca(/\b(?:que )?(?:han |me han )?(?:referid[oa]|recomendad[oa]|traido|trajeron|refirieron) (?:a )?(?:otr[oa]s?|mas|clientes|gente|alguien)\b/);
    if (refieren) poner('refirio', 'que te han traído clientes', de(c => c.refirio > 0), refieren);
    const tel = busca(/\bsin (?:el |su )?(?:telefono|celular|movil|whatsapp|numero)\b/);
    if (tel) poner('telefono', 'sin teléfono', de(c => !c.telefono), tel);
    const vacio = busca(/\bsin (?:la |el )?(ciudad|pais|canal)\b/);
    if (vacio) poner('sin_dato', `sin ${vacio[1] === 'pais' ? 'país' : vacio[1]} en su ficha`, de(c => !c[vacio[1]]), vacio);
    const cor = busca(/\b(sin (?:contar )?)?(?:las )?cortesias?\b/);
    if (cor) poner('cortesia', cor[1] ? 'sin contar cortesías' : 'de cortesía', de(c => c.cortesia === !cor[1]), cor);
    const llego = tema === 'clientes' && p.dicho && busca(/\b(llegaron|entraron|empezaron|nuevos|activados|comenzaron)\b/);
    if (llego) poner('llego', `que llegaron ${p.tipo === 'dias' ? p.nombre : `en ${p.nombre}`}`, c => !!c.desde && enPeriodo(p, c.desde), llego);
    if (tema === 'clientes') {
      const vencidos = busca(/\bvencid[oa]s?\b/), alDia = busca(/\b(?:estan |esten )?al dia\b/), venc = !vencidos && busca(/\b(?:se )?(?:le |les )?(?:venc(?:e|en)|por vencer|renuevan)\b/);
      if (vencidos) poner('vencido', 'con el plan vencido', c => c.vence != null && c.vence <= 0 && !c.cortesia, vencidos);
      if (alDia) poner('al_dia', 'al día', c => c.activo && !c.debe && (c.vence == null || c.vence > 0), alDia);
      if (venc) { const r = ventanaVence(t); poner('vence', `que vencen ${r.cuando}`, c => !c.cortesia && c.pantallas.some(x => x.dias != null && x.dias >= r.min && x.dias <= r.max), venc); }
    }
  }
  const sinServicio = tema === 'clientes' && busca(/\b(?:sin servicio|que se fueron|inactivos|ya no (?:estan|siguen))\b/), siguen = busca(/\b(siguen?(?: activos?| conmigo)?|activos?|vigentes?)\b/);
  usar(siguen);
  if (sinServicio) poner('sin_servicio', 'sin servicio activo', c => !c.activo, sinServicio);

  // Reparto: "por ciudad", "¿qué plan…?", "¿por dónde llegan…?", "¿quién…más?"
  const mas = busca(/\b(mas|menos|mejor(?:es)?|peor(?:es)?)\b/)?.[1];
  let grupo = null;
  const quienRefiere = busca(/\b(refer\w*|recomiend\w*|recomendad\w*|traido|trae|trajo)\b.*\bmas\b|\bmas\b.*\b(referid\w*|recomendad\w*)\b/) && busca(/\bquien|\b(que|cual) cliente\b/);
  if (busca(/\b(por donde|como|de donde) (?:me |nos )?(?:llegan|llegaron|conocen|conocieron|vienen)\b/)) grupo = 'canal';
  for (const [k, g] of Object.entries(GRUPOS)) {
    if (grupo || k === 'cliente') continue;
    const m = busca(new RegExp(`\\b(?:por|cada|segun|que|cual(?:es)?(?: es)?|de que|en que|a que)\\s+(?:el |la )?(?:mejor |peor )?(?:${g.re})\\b`));
    if (m && valorDe(k, tema) && !(k === 'dia' && /\bpor dia\b/.test(m[0]) && !/semana/.test(m[0])) && !(k === 'mes' && tema === 'pagos' && /\b(vendo|gano|entra|facturo)\b/.test(t))) { grupo = k; usar(m); }
  }
  if (!grupo && tema === 'pagos' && mas && busca(/\b(quien(?:es)?|clientes?)\b/)) grupo = 'cliente';
  return { t, tema, filtros, desconocido, grupo, mas, p, quienRefiere, siguen: !!siguen, varios: sitios.length > 1, resto, pideValor: !!busca(/\b(plata|valios\w*|rentables?|mejores|pagan mas|gastan mas|deja\w*)\b/), dijoGanancia: !!busca(/\b(gan(e|o|amos|ancias?)|margen|utilidad)\b/) };
}

function hay(q, soloAnalisis) {
  if (!q) return false;
  if (soloAnalisis && q.filtros.length) return true; // ya se decidió explorar: con un filtro basta
  if (q.quienRefiere) return true;
  const claves = q.filtros.filter(f => !f.leve).map(f => f.clave);
  if (q.grupo) {
    if (soloAnalisis || claves.length) return true;
    if (q.tema === 'clientes' && q.pideValor && q.grupo !== 'plan') return true;
    if (q.tema === 'pagos' && q.grupo === 'mes') return !q.mas && q.filtros.length > 0; // "mejor mes" y "ventas por mes" ya tienen respuesta
    return !YA_AGRUPA.has(`${q.tema}-${q.grupo}`);
  }
  if (!claves.length) return false;
  if (q.varios) return true;
  if (q.siguen && claves.includes('llego')) return true;
  const ajena = q.tema === 'clientes' && /^(que |cuales |cuantos |los |mis )*(clientes|quienes)\b/.test(q.t) && raras(q.resto).length > 0;
  if (q.desconocido || ajena) return true; // se contesta avisando que no se filtró por eso
  // Un medio de pago o un motivo solos ya se contestan en su consulta
  if (q.tema === 'pagos') return claves.some(c => !['medio', 'telefono'].includes(c)) || claves.length > 1;
  if (q.tema === 'bajas') return claves.some(c => c !== 'motivo') || claves.length > 1;
  return !YA_SABE.some(s => claves.every(c => s.has(c))) && !(claves.length === 1 && ['deuda', 'vencido', 'vence', 'plan', 'sin_servicio', 'llego', 'al_dia', 'sin_deuda'].includes(claves[0]));
}

async function consultar(texto) {
  const d = await datos();
  const lugares = new Map(d.clientes.flatMap(c => [c.ciudad, c.pais]).filter(x => plano(x).length > 2).map(x => [plano(x), x])), medios = new Set([...d.pagos, ...d.compras].map(v => v.medio).filter(Boolean));
  return { d, q: leerConsulta(texto, { lugares, medios }) };
}
const puedeExplorar = async (texto) => hay((await consultar(texto)).q);

// Los filtros de una frase sobre clientes, para seguir con una lista (lista.js)
async function separar(texto) {
  const { d, q } = await consultar(`clientes ${texto}`), sirve = q?.tema === 'clientes';
  return { clientes: d.clientes, filtros: sirve ? q.filtros : [], sinUsar: sirve ? raras(q.resto) : [] };
}

const DETALLE = { deuda: c => deuda(c.montoDebe, c.montoDebeUSD) || 'deuda sin monto', monto: c => deuda(c.montoDebe, c.montoDebeUSD), total: c => `${cop(c.total)} en total`, sin_pagar: c => `último pago ${c.ultimoPago}`, antiguedad: c => `desde ${c.desde}`, llego: c => `desde ${c.desde}`, fallas: c => (c.fallas ? n(c.fallas, 'falla', 'fallas') : null), pantallas: c => n(c.nPantallas, 'pantalla', 'pantallas'), refirio: c => `trajo ${c.refirio}` };
const detalleDe = (c, claves) => [...new Set([...claves.map(k => DETALLE[k]?.(c)), c.activo ? vence(c.vence) : 'sin servicio'].filter(Boolean))].slice(0, 2).join(' · ');

async function explorar(texto) {
  const { d, q } = await consultar(texto);
  const enlaces = [{ texto: q?.tema === 'bajas' ? 'Abrir Bajas' : q?.tema === 'pagos' ? 'Abrir Pagos' : 'Abrir Clientes', a: q?.tema === 'bajas' ? '/admin/bajas' : q?.tema === 'pagos' ? '/admin/payments' : '/admin/clients' }];
  if (!hay(q, true)) return { texto: 'Dime qué datos quieres cruzar. Por ejemplo, el plan, la ciudad, la deuda, las fallas o el medio de pago.', sugerencias: ['Clientes con plan mensual que deben', '¿Qué ciudad me deja más plata?', '¿Qué plan pierde más clientes?'], enlaces };
  if (q.quienRefiere) {
    const l = d.clientes.filter(c => c.refirio > 0).sort((a, b) => b.refirio - a.refirio);
    return { texto: l.length ? `Quien más clientes te ha traído es ${l[0].nombre}, con ${l[0].refirio}. En total ${n(l.length, 'cliente ha referido', 'clientes han referido')} a alguien.` : 'Ningún cliente tiene referidos registrados. Se anotan en la ficha, en "Referido por".', ...recortar(l.map(c => ({ titulo: c.nombre, detalle: n(c.refirio, 'referido', 'referidos'), a: ruta(c.id) }))), enlaces };
  }
  const { tema, filtros, grupo } = q, claves = filtros.map(f => f.clave);
  const p = q.p.dicho ? q.p : grupo === 'ano' || (grupo === 'cliente' && /\bmejores clientes\b/.test(q.t)) ? { tipo: 'todo', desde: '0000-01', hasta: '9999-12', nombre: 'todo el historial' } : { ...periodoDe('ultimos 12 meses'), hasta: '9999-12', nombre: 'los últimos 12 meses y lo que va de este' };
  const cuando = p.tipo === 'dias' ? p.nombre : `en ${p.nombre}`;
  // Un equipo no tiene plan: ahí solo cuentan las licencias
  const linea = claves.some(c => ['plan', 'clase', 'equipo'].includes(c)) || grupo === 'plan' ? 'licencias' : lineaDe(texto), dinero = tema === 'pagos' ? conLinea(linea, d.pagos, d.compras) : [];
  let l = tema === 'clientes' ? d.clientes.filter(c => claves.includes('sin_servicio') || c.activo) : tema === 'pagos' ? dinero.filter(v => enPeriodo(p, p.tipo === 'dias' ? v.fecha : v.mes)) : d.bajas.filter(b => enPeriodo(p, b.fecha));
  l = l.filter(x => filtros.every(f => f.pasa(x)));
  // "que deben, más de $20.000" se lee mejor junto
  const con = filtros.filter(f => f.clave !== 'monto').map(f => (f.clave === 'deuda' && claves.includes('monto') ? `que deben ${filtros.find(x => x.clave === 'monto').dice}` : f.dice))
    .map(x => (tema !== 'clientes' && /^(que|sin|con (más|menos|fallas|2))\b/.test(x) ? `de clientes ${x}` : x)).join(', '), sinUsar = raras(q.resto);
  const notas = [];
  if (sinUsar.length) notas.push(`No reconocí "${sinUsar.join('", "')}", así que no filtré por eso.`);
  if (grupo === 'mes' && tema === 'pagos') notas.push(`Van ${POR[linea].slice(4)}, por la fecha del pago.`);
  if (q.dijoGanancia && tema === 'pagos') notas.push('Son ingresos: la ganancia solo la calculo por mes.');
  if (tema === 'clientes' && q.p.dicho && q.p.tipo !== 'todo' && !claves.some(c => ['llego', 'vence'].includes(c))) notas.push('No separé por la fecha: es la situación de hoy.');
  const cierre = notas.length ? ` ${notas.join(' ')}` : '';
  const que = { clientes: ['cliente', 'clientes'], pagos: linea === 'equipos' ? ['venta de equipo', 'ventas de equipos'] : linea === 'licencias' ? ['pago de licencias', 'pagos de licencias'] : ['pago', 'pagos'], bajas: ['baja', 'bajas'] }[tema];
  const suma = (xs) => xs.reduce((s, x) => s + (tema === 'clientes' ? x.total : x.monto || 0), 0);
  const base = `${tema === 'clientes' && !claves.includes('sin_servicio') ? ' activos' : ''}${con ? ` ${con}` : ''}${tema === 'clientes' ? '' : ` ${cuando}`}`;
  if (!l.length) return { texto: `No hay ${que[1]}${base}.${cierre}`, enlaces };

  if (grupo) {
    const valor = valorDe(grupo, tema), m = new Map();
    for (const x of l) { const k = valor(x) || null; if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
    const sin = m.get(null)?.length || 0; m.delete(null);
    const porValor = tema === 'pagos', porCabeza = tema === 'clientes' && q.pideValor;
    const medir = (xs) => (porValor ? suma(xs) : porCabeza ? suma(xs) / xs.length : xs.length);
    const nombrar = (k) => (grupo === 'cliente' ? m.get(k)[0].cliente.nombre : GRUPOS[grupo].nombre ? GRUPOS[grupo].nombre(k) : k);
    const total = l.reduce((s, x) => s + (porValor ? x.monto : 1), 0), menos = /menos|peor/.test(q.mas || '');
    const cronologico = ['mes', 'ano'].includes(grupo) && !q.mas;
    let g = [...m].map(([k, xs]) => ({ k, xs, v: medir(xs) })).sort((a, b) => (menos ? a.v - b.v : b.v - a.v));
    if (!g.length) return { texto: `Ninguno de los ${l.length} ${que[1]}${base} tiene ${GRUPOS[grupo].uno.replace(/^(el|la) /, '')} registrado.${cierre}`, enlaces };
    // Con uno o dos clientes un promedio no dice nada: van al final
    if (porCabeza) g = [...g.filter(x => x.xs.length >= 3), ...g.filter(x => x.xs.length < 3)];
    const [a, b] = g, cifraDe = (x) => (porValor ? `${cop(x.v)} · ${pct(x.v, total)}` : porCabeza ? `${cop(x.v)} por cliente · ${n(x.xs.length, 'cliente', 'clientes')}` : `${n(x.v, ...que)} · ${pct(x.v, total)}`);
    const orden = cronologico ? [...g].sort((x, y) => (x.k < y.k ? 1 : -1)) : g, empate = b && b.v === a.v, filas = orden.map(x => ({ titulo: mayus(nombrar(x.k)), detalle: cifraDe(x), a: grupo === 'cliente' ? ruta(x.xs[0].cliente.id) : undefined }));
    const extra = porValor ? ` en ${n(a.xs.length, ...(linea === 'equipos' ? ['venta', 'ventas'] : ['pago', 'pagos']))}` : '';
    return {
      texto: `${empate ? `Hay un empate: ${mayus(nombrar(a.k))} y ${mayus(nombrar(b.k))} tienen` : `${mayus(nombrar(a.k))} es ${GRUPOS[grupo].uno} con ${menos ? 'menos' : 'más'} ${porValor ? 'ingresos' : porCabeza ? 'valor por cliente' : que[1]}:`} ${porValor ? cop(a.v) : porCabeza ? `${cop(a.v)} pagados por cada uno` : `${a.v} de ${total}`}${extra}. Miré ${n(l.length, ...que)}${base}.`
        + `${sin ? ` ${sin} no ${sin === 1 ? 'tiene' : 'tienen'} ese dato.` : ''}${l.length < 10 ? ' Son pocos registros: tómalo como una pista.' : ''}${cierre}`,
      ...(['mes', 'ano'].includes(grupo) && { grafico: columnas([...g].sort((x, y) => (x.k < y.k ? -1 : 1)).map(x => ({ nombre: grupo === 'mes' ? mesCorto(x.k) : x.k, titulo: mayus(nombrar(x.k)), valor: x.v, marcado: x === a, parcial: x.k === d.hoy.slice(0, x.k.length) })), { dinero: porValor || porCabeza }) }),
      ...recortar(cronologico ? filas : conBarras(filas, orden.map(x => x.v))), enlaces,
    };
  }

  if (tema === 'clientes') {
    const orden = claves.some(c => ['deuda', 'monto'].includes(c)) ? (a, b) => b.montoDebe - a.montoDebe : claves.includes('total') ? (a, b) => b.total - a.total : claves.includes('sin_pagar') ? (a, b) => (a.ultimoPago < b.ultimoPago ? -1 : 1) : (a, b) => (a.vence ?? 1e6) - (b.vence ?? 1e6);
    l.sort(orden);
    const activos = d.clientes.filter(c => c.activo).length, debenCOP = l.reduce((s, c) => s + c.montoDebe, 0), debenUSD = l.reduce((s, c) => s + c.montoDebeUSD, 0);
    const mas = [claves.includes('sin_servicio') ? '' : `${l.length === 1 ? 'Es' : 'Son'} el ${pct(l.length, activos)} de tus clientes activos.`, claves.includes('deuda') && deuda(debenCOP, debenUSD) ? `${l.length === 1 ? 'Debe' : 'Deben'} ${deuda(debenCOP, debenUSD)}.` : '', `En total te ${l.length === 1 ? 'ha' : 'han'} pagado ${cop(suma(l))} en licencias.`].filter(Boolean).join(' ');
    return { texto: `${n(l.length, ...que)}${l.length === 1 ? base.replace(' activos', ' activo').replace(/\bque (te |no |les )?(deben|vencen|pagan|llegaron|han|compraron)\b/g, (_, x = '', v) => `que ${x}${{ deben: 'debe', vencen: 'vence', pagan: 'paga', llegaron: 'llegó', han: 'ha', compraron: 'compró' }[v]}`) : base}. ${mas}${cierre}`, ...recortar(l.map(c => ({ titulo: c.nombre, detalle: detalleDe(c, claves), a: ruta(c.id) }))), enlaces };
  }
  if (tema === 'pagos') {
    const gente = new Set(l.map(v => v.cliente?.clave).filter(Boolean)).size;
    const todo = dinero.filter(v => enPeriodo(p, p.tipo === 'dias' ? v.fecha : v.mes)), s = suma(l);
    return {
      texto: `${mayus(cuando)} entraron ${cop(s)} ${POR[linea]} ${con}: ${n(l.length, ...(linea === 'equipos' ? ['venta', 'ventas'] : ['pago', 'pagos']))} de ${n(gente, 'cliente', 'clientes')}, ${cop(s / l.length)} en promedio. Es el ${pct(s, suma(todo))} de los ingresos ${POR[linea]} de ese período.${cierre}`,
      ...recortar([...l].sort((a, b) => ((a.fecha || '') < (b.fecha || '') ? 1 : -1)).map(v => ({ titulo: v.cliente?.nombre || 'Sin nombre', detalle: [cop(v.monto), v.fecha].filter(Boolean).join(' · '), a: ruta(v.cliente?.id) }))), enlaces,
    };
  }
  const todas = d.bajas.filter(b => enPeriodo(p, b.fecha));
  return {
    texto: `${n(l.length, ...que)} ${con}, ${cuando}: el ${pct(l.length, todas.length)} de las ${todas.length} de ese período.${cierre}`,
    ...recortar([...l].sort((a, b) => ((a.fecha || '') < (b.fecha || '') ? 1 : -1)).map(b => ({ titulo: b.cliente?.nombre || 'Sin nombre', detalle: `${b.fecha || 'sin fecha'} · ${b.motivo.nombre}`, a: ruta(b.cliente?.id) }))), enlaces,
  };
}

module.exports = { explorar, separar, puedeExplorar };
