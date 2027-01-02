// Consultas de detalle: quién está en una cuenta, quién pagó, cuántos por plan,
// de dónde son, qué falla más. Solo leen, y nunca piden usuario ni contraseña.
const { CuentaPadre, TablaCliente, Client, Venta, VentaEquipo, FallaCuenta, BotPregunta } = require('../models');
const { familiaPlan, medioNormal } = require('../services/analisisPagos');
const { analisisFinanciero } = require('../services/finanzas');
const { nombreCompleto } = require('../services/fallasCuenta');
const { conLinea, equiposVendidos } = require('../services/lineas');
const { todayStr } = require('../utils/dateUtils');
const { esPago } = require('../utils/ingresos');
const { calcDias, varianteDe } = require('../utils/planificadorAlerta');
const { enCache } = require('../utils/cacheDashboard');
const { diasDe, rangoVence, periodoDe, anioHastaHoy, enPeriodo, planDe, cifra, nombreMes, umbralMonto } = require('./entidades');
const { filasPlanificador } = require('../services/filasPlanificador');
const { porCliente, conPantallas, cuantasPantallas, nPantallas, nClientes } = require('./clientes');
const { codigosDe, lugarDe } = require('./reglas');
const { guia } = require('./guia');
const { conBarras } = require('./graficos');
const { lineaDe } = require('./linea');
const { medioDicho } = require('./medios');
const { plano, dias, cop, vence, recortar, ruta } = require('./texto');

const num = (v) => Number(v) || 0;
const txt = (v) => String(v ?? '').trim();
const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const fila = (titulo, detalle, a) => ({ titulo, detalle, a });
const enlace = (texto, a) => [{ texto, a }];
const mayus = (t) => t[0].toUpperCase() + t.slice(1);
const cuandoEs = (p) => (p.tipo === 'dias' ? p.nombre : `en ${p.nombre}`);
const MOTIVO = { no_entendida: 'no la entendí', sin_respuesta: 'aún no lo sé hacer', equivocada: 'dijiste que respondí mal' };
const planif = enlace('Abrir Planificador', '/admin/planificador');
const CAMPOS = ['idPantalla', 'cuentaId', 'customerId', 'nombre', 'apellido', 'nickname', 'pantallas', 'duracionReal', 'finalizacion', 'cortesia', 'alertaReal', 'tipoPlan'];

const todasPantallas = async () => (await filasPlanificador(CAMPOS)).map(p => ({ ...p, variante: varianteDe(p), dias: calcDias(p.duracionReal || p.finalizacion) }));
const enUso = async () => (await todasPantallas()).filter(p => p.variante !== 'libre');
const contar = (l, clave) => { const m = new Map(); for (const x of l) m.set(clave(x), (m.get(clave(x)) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
const quienPaga = (v) => txt(v.customerId) || `n:${plano(v.nickname || nombreCompleto(v))}`;
const ventas = () => enCache('asistente-ventas', async () => (await Venta.findAll({
  attributes: ['idVM', 'fecha', 'fechaAlta', 'precioVenta', 'tipoPago', 'tipoPlan', 'medioPago', 'customerId', 'nickname', 'nombre', 'apellido'], raw: true,
})).filter(esPago));

const todosLosPagos = () => enCache('asistente-pagos-todos', () => Venta.findAll({
  attributes: ['idVM', 'fecha', 'precioVenta', 'tipoPago', 'tipoPlan', 'medioPago', 'customerId', 'nickname', 'nombre', 'apellido', 'idPantalla'], raw: true,
}));
const consultasDetalle = {
  async cuenta(texto) {
    const { cuentas, pantallas, pedido } = await codigosDe(texto), enlaces = planif;
    if (!cuentas.length && !pantallas.length) return { texto: `No encontré la cuenta o pantalla "${txt(pedido).toUpperCase()}". Revisa el código.`, enlaces };
    const todas = await todasPantallas();
    if (pantallas.length) {
      const l = todas.filter(p => pantallas.includes(p.idPantalla));
      const una = l[0], quien = nombreCompleto(una) || una.nickname;
      return {
        texto: l.length > 1 ? `Encontré ${l.length} pantallas.` : una.variante === 'libre' ? `La pantalla ${una.idPantalla} está libre.` : `La pantalla ${una.idPantalla} es de ${quien} y ${vence(una.dias)}.`,
        ...recortar(l.filter(p => p.variante !== 'libre').map(p => fila(nombreCompleto(p) || p.nickname, `${p.idPantalla} · ${familiaPlan(p.tipoPlan)} · ${vence(p.dias)}`, ruta(p.customerId)))), enlaces,
      };
    }
    const id = cuentas[0], suyas = todas.filter(p => p.cuentaId === id), libres = suyas.filter(p => p.variante === 'libre'), usadas = suyas.filter(p => p.variante !== 'libre').sort((a, b) => (a.dias ?? 1e6) - (b.dias ?? 1e6));
    const padre = await CuentaPadre.findOne({ where: { cuentaId: id }, attributes: ['fechaInicio', 'fechaFin', 'credito'], raw: true }), d = calcDias(padre?.fechaFin), nLibres = cuantasPantallas(libres), nUsadas = cuantasPantallas(usadas), t = plano(texto);
    if (padre && /\bcreditos?\b/.test(t)) return { texto: padre.credito == null ? `La cuenta ${id} no tiene el crédito registrado.` : `La cuenta ${id} tiene crédito ${padre.credito}${padre.fechaInicio ? `, desde el ${padre.fechaInicio}` : ''}, y ${vence(d)}.`, enlaces: enlace('Abrir Cuentas Padre', '/admin/cuentas-padre') };
    // "¿quién vence esta semana en la cuenta M1?": solo esas fechas
    if (/\b(vencen?|venceran|venci(do|da|dos|das|o|eron)|acaba\w*|termina\w*)\b/.test(t) && /\b(quien\w*|que pantallas?|cuales|cuant[oa]s|clientes|vencid[oa]s)\b/.test(t)) {
      const ya = /\bvenci(do|da|dos|das|o|eron)\b/.test(t), r = ya ? { min: -1e6, max: 0, cuando: 'con el plan vencido' } : rangoVence(t) || { min: 0, max: diasDe(t), cuando: diasDe(t) ? `en los próximos ${dias(diasDe(t))}` : 'hoy' };
      const l = usadas.filter(p => p.dias != null && p.dias >= r.min && p.dias <= r.max);
      return { texto: l.length ? `En la cuenta ${id} hay ${nClientes(porCliente(l, () => '').length)} ${ya ? r.cuando : `que ${porCliente(l, () => '').length === 1 ? 'vence' : 'vencen'} ${r.cuando}`}.` : `En la cuenta ${id} no hay clientes ${ya ? r.cuando : `que venzan ${r.cuando}`}.`, ...recortar(l.map(p => fila(nombreCompleto(p) || p.nickname, `${p.idPantalla} · ${vence(p.dias)}${p.cortesia ? ' · cortesía' : ''}`, ruta(p.customerId)))), enlaces };
    }
    return {
      texto: `La cuenta ${id} ${padre ? `${vence(d)}${d == null ? '' : ` (${txt(padre.fechaFin).slice(0, 10)})`}` : 'no está en Cuentas Padre'}. Tiene ${n(nUsadas, 'pantalla ocupada', 'pantallas ocupadas')} y ${nLibres ? n(nLibres, 'libre', 'libres') : 'ninguna libre'}.${cuentas.length > 1 ? ` También nombraste ${cuentas.slice(1).join(', ')}: pregúntame por una a la vez.` : ''}`,
      ...recortar(usadas.map(p => fila(nombreCompleto(p) || p.nickname, `${p.idPantalla} · ${vence(p.dias)}`, ruta(p.customerId)))),
      enlaces, sugerencias: [`¿Qué fallas ha tenido la cuenta ${id}?`],
    };
  },

  // Pagos como en su página: por fecha de pago y sin contar cortesías ni cambios
  // de plan en $0, salvo que se pregunte por ellos. Respeta cada filtro dicho.
  async pagos_lista(texto) {
    const t = plano(texto), dicho = periodoDe(texto), plan = planDe(texto), monto = umbralMonto(texto), dice = (re) => re.test(t), hoy = new Date().toLocaleDateString('en-CA');
    const tipo = dice(/\bcortesias?\b/) ? ['cortesía', 'cortesías', /^cortes/i] : dice(/\bcambios? de plan\b/) ? ['cambio de plan', 'cambios de plan', /^cambio/i] : dice(/\brenov\w*\b/) ? ['renovación', 'renovaciones', /^renov/i] : dice(/\bactivaci\w*\b/) ? ['activación', 'activaciones', /^activ/i] : null;
    const todos = await todosLosPagos(), medio = medioDicho(t, todos), sinMedio = dice(/\bsin (el )?medio\b/), { pantallas } = await codigosDe(texto);
    const orden = dice(/\b(mas alto|mas altos|mayor|mayores|mas grandes?|mas caros?)\b/) ? -1 : dice(/\b(mas bajos?|menor|menores|mas pequen\w*)\b/) ? 1 : 0;
    const ultimos = dice(/\bultim[oa]s?\b/) && !dicho.dicho, cuantos = Number(t.match(/\bultim[oa]s? (\d{1,2})\b/)?.[1]) || null;
    // Sin decir cuándo: el mes en curso para contar; todo el historial para buscar uno
    const buscar = ultimos || (!dicho.dicho && (orden || monto || sinMedio || pantallas.length || (tipo && /^c/i.test(tipo[0]))));
    const l = todos.filter(v => v.fecha && v.fecha <= hoy && (tipo ? tipo[2].test(v.tipoPago || '') : true) && (tipo && /^c/i.test(tipo[0]) ? true : esPago(v)) && (!plan || familiaPlan(v.tipoPlan) === plan) && (!medio || plano(medioNormal(v.medioPago)) === plano(medio))
      && (!sinMedio || !txt(v.medioPago)) && (!monto || (monto.mas ? num(v.precioVenta) > monto.n : num(v.precioVenta) < monto.n)) && (!pantallas.length || pantallas.includes(v.idPantalla)) && (buscar || enPeriodo(dicho, v.fecha)))
      .sort((a, b) => (orden && orden * (num(a.precioVenta) - num(b.precioVenta))) || (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
    const enlaces = enlace('Abrir Pagos', '/admin/payments'), [uno, varios] = tipo || ['pago', 'pagos'], cuando = buscar ? 'en todo el historial' : cuandoEs(dicho);
    const de = [plan && `de plan ${plan.toLowerCase()}`, medio && `por ${medio}`, sinMedio && 'sin medio de pago escrito', monto && `de ${monto.mas ? 'más' : 'menos'} de ${cop(monto.n)}`, pantallas.length && `de la pantalla ${pantallas.join(', ')}`].filter(Boolean).join(', '), con = de ? ` ${de}` : '';
    const usd = monto?.usd ? ' Los pagos se guardan en pesos, así que comparé en pesos.' : '';
    const filas = l.map(v => fila(nombreCompleto(v) || v.nickname || 'Sin nombre', [cop(v.precioVenta), v.fecha, txt(v.medioPago) && medioNormal(v.medioPago)].filter(Boolean).join(' · '), ruta(v.customerId)));
    if (!l.length) return { texto: `No hay ${varios} de licencias${con} ${cuando}.${usd}`, enlaces, sugerencias: ['Muéstrame los últimos pagos'] };
    const total = l.reduce((s, v) => s + num(v.precioVenta), 0), gente = new Set(l.map(quienPaga)).size;
    if (orden) return { texto: `El ${uno === 'pago' ? 'pago' : `registro de ${uno}`} más ${orden < 0 ? 'alto' : 'bajo'}${con} ${cuando} fue de ${cop(l[0].precioVenta)}: ${filas[0].titulo}, el ${l[0].fecha}.${usd}`, ...recortar(filas), enlaces };
    if (ultimos) {
      const ver = cuantos ? filas.slice(0, cuantos) : filas;
      return { texto: `El último registro${con} es de ${filas[0].titulo}: ${cop(l[0].precioVenta)} el ${l[0].fecha}. Son ${varios} de licencias.`, ...recortar(ver), enlaces };
    }
    const cero = l.filter(v => !num(v.precioVenta)).length;
    return { texto: `${mayus(cuando)} hubo ${n(l.length, uno, varios)} de licencias${con}, de ${nClientes(gente)}, por ${cop(total)}.${cero && cero < l.length ? ` ${n(cero, 'está', 'están')} en $0.` : ''}${usd}`, ...recortar(filas), enlaces, sugerencias: dicho.dicho ? ['¿Y ayer?', '¿Y el mes pasado?'] : undefined };
  },

  // "¿a nombre de quién fue la venta de hoy?": cada venta con su cliente, licencias y
  // equipos. Sin decir cuándo, la última
  async ventas_quien(texto) {
    const t = plano(texto), p = periodoDe(texto), plan = planDe(texto), linea = lineaDe(texto), hoy = todayStr(), enlaces = enlace('Abrir Pagos', '/admin/payments');
    const licencias = (await ventas()).map(v => ({ ...v, que: txt(v.tipoPlan) || 'Licencia', plan: familiaPlan(v.tipoPlan) })), equipos = (await equiposVendidos()).map(v => ({ ...v, que: v.tipoFire || 'Equipo', plan: null }));
    const todas = conLinea(linea, licencias, equipos).filter(v => v.fecha && v.fecha.slice(0, 10) <= hoy), medio = medioDicho(t, todas);
    const sirven = todas.filter(v => (!plan || v.plan === plan) && (!medio || plano(medioNormal(v.medioPago)) === plano(medio))).sort((a, b) => b.fecha.localeCompare(a.fecha));
    const quien = (v) => nombreCompleto(v) || v.nickname || 'un cliente sin nombre', dia = (v) => v.fecha.slice(0, 10), datos = (v) => [v.que, cop(v.precioVenta), txt(v.medioPago) && medioNormal(v.medioPago)].filter(Boolean).join(' · ');
    const de = `${plan ? ` de plan ${plan.toLowerCase()}` : ''}${linea === 'equipos' ? ' de equipos' : ''}${medio ? ` por ${medio}` : ''}`, l = p.dicho ? sirven.filter(v => enPeriodo(p, v.fecha)) : sirven.slice(0, 1), u = sirven[0];
    if (!u) return { texto: `No hay ventas${de} registradas.`, enlaces };
    if (!l.length) return { texto: `No hay ventas${de} registradas ${cuandoEs(p)}. La última fue a nombre de ${quien(u)}, el ${dia(u)}: ${datos(u)}.`, enlaces, sugerencias: ['¿Y ayer?', '¿Y este mes?'] };
    const filas = recortar(l.map(v => fila(quien(v), `${datos(v)} · ${dia(v)}`, ruta(v.customerId)))), sugerencias = p.dicho ? ['¿Y ayer?', '¿Y esta semana?'] : undefined;
    if (l.length === 1) return { texto: `${p.dicho ? `${mayus(cuandoEs(p))} hubo una venta${de}, a` : `La última venta${de} fue a`} nombre de ${quien(l[0])}: ${datos(l[0])}${p.dicho && p.desde === p.hasta ? '' : `, el ${dia(l[0])}`}.`, ...filas, enlaces, sugerencias };
    const gente = [...new Map(l.map(v => [quienPaga(v), quien(v)])).values()], total = cop(l.reduce((s, v) => s + num(v.precioVenta), 0));
    return { texto: `${mayus(cuandoEs(p))} hubo ${l.length} ventas${de} por ${total}, ${gente.length === 1 ? `todas a nombre de ${gente[0]}` : gente.length <= 4 ? `a nombre de ${gente.slice(0, -1).join(', ')} y ${gente.at(-1)}` : `de ${nClientes(gente.length)}`}.`, ...filas, enlaces, sugerencias };
  },

  async por_plan(texto) {
    const plan = planDe(texto), l = await enUso();
    const de = (nombre) => l.filter(p => familiaPlan(p.tipoPlan) === nombre).sort((a, b) => (a.dias ?? 1e6) - (b.dias ?? 1e6));
    const lista = (nombre) => porCliente(de(nombre), ps => conPantallas(vence(ps[0].dias), ps));
    if (plan) { const c = lista(plan); return { texto: c.length ? `${nClientes(c.length)} ${c.length === 1 ? 'tiene' : 'tienen'} plan ${plan.toLowerCase()}, en ${nPantallas(cuantasPantallas(de(plan)))}.` : `Ningún cliente tiene plan ${plan.toLowerCase()} registrado.`, ...recortar(c), enlaces: planif }; }
    const grupos = contar(l, p => familiaPlan(p.tipoPlan)).map(([k]) => [k, cuantasPantallas(de(k))]).sort((a, b) => b[1] - a[1]), sin = grupos.find(([k]) => k === 'Sin plan'), con = grupos.filter(g => g !== sin);
    if (sin && con.length) return { texto: `El plan con más pantallas en uso es ${con[0][0]}, con ${con[0][1]} de ${cuantasPantallas(l)}. ${n(sin[1], 'no tiene', 'no tienen')} el plan registrado.`, filas: conBarras([...con, sin].map(([k, v]) => fila(k, `${nPantallas(v)} · ${nClientes(lista(k).length)}`)), [...con, sin].map(([, v]) => v)), enlaces: planif };
    return { texto: grupos.length ? `El plan con más pantallas en uso es ${grupos[0][0]}, con ${grupos[0][1]} de ${cuantasPantallas(l)}.` : 'No hay pantallas en uso.', filas: conBarras(grupos.map(([k, v]) => fila(k, `${nPantallas(v)} · ${nClientes(lista(k).length)}`)), grupos.map(([, v]) => v)), enlaces: planif };
  },

  async cortesias() {
    const l = (await enUso()).filter(p => p.cortesia || p.variante === 'cortesia'), c = porCliente(l, ps => conPantallas(vence(ps[0].dias), ps)), vencidas = cuantasPantallas(l.filter(p => p.variante === 'vencido'));
    return { texto: l.length ? `Hay ${nPantallas(cuantasPantallas(l))} de cortesía, de ${nClientes(c.length)}.${vencidas ? ` ${n(vencidas, 'ya venció', 'ya vencieron')}.` : ''}` : 'No hay pantallas de cortesía.', ...recortar(c), enlaces: planif };
  },

  async varias_pantallas(texto) {
    const t = plano(texto), m = t.match(/\b(mas de )?(\d+|una|dos|tres|cuatro|cinco|seis) pantallas?\b/), min = m ? cifra(m[2]) + (m[1] ? 1 : 0) : 2, justo = m && !m[1];
    const filas = (await enUso()).sort((a, b) => (a.dias ?? 1e6) - (b.dias ?? 1e6));
    const c = porCliente(filas, ps => `${nPantallas(cuantasPantallas(ps))} · ${vence(ps[0].dias)}`, ps => !!txt(ps[0].customerId) && (justo ? cuantasPantallas(ps) === min : cuantasPantallas(ps) >= min)).sort((a, b) => parseInt(b.detalle, 10) - parseInt(a.detalle, 10));
    const cuantas = justo ? nPantallas(min) : `${nPantallas(min)} o más`;
    return { texto: c.length ? `${nClientes(c.length)} con ${cuantas}.` : `Ningún cliente tiene ${cuantas}.`, ...recortar(c), enlaces: planif };
  },

  async lugar(texto) {
    const filas = (await TablaCliente.findAll({ attributes: ['customerId', 'nombre', 'apellido', 'ciudad', 'pais'], raw: true })).filter(c => txt(c.customerId));
    const activos = new Set((await enUso()).map(p => txt(p.customerId))), donde = await lugarDe(texto), enlaces = enlace('Abrir Clientes', '/admin/clients');
    if (donde) {
      const l = filas.filter(c => [plano(c.ciudad), plano(c.pais)].includes(donde)).sort((a, b) => activos.has(txt(b.customerId)) - activos.has(txt(a.customerId)));
      if (!l.length) return { texto: `No hay clientes registrados en "${donde}". Puede que falte escribirlo en su ficha.`, enlaces, sugerencias: ['¿De qué ciudades son mis clientes?'] };
      const k = l.filter(c => activos.has(txt(c.customerId))).length, nombre = [l[0].ciudad, l[0].pais].find(x => plano(x) === donde);
      return { texto: `Tienes ${k ? `${nClientes(k)} con servicio activo` : 'ningún cliente con servicio activo'} en ${txt(nombre)}, de ${l.length} ${l.length === 1 ? 'registrado' : 'registrados'}.`, ...recortar(l.map(c => fila(nombreCompleto(c) || c.customerId, activos.has(txt(c.customerId)) ? 'activo' : 'sin servicio', ruta(c.customerId)))), enlaces };
    }
    const campo = /\bpais(es)?\b/.test(plano(texto)) ? 'pais' : 'ciudad', l = filas.filter(c => activos.has(txt(c.customerId)));
    const nombres = new Map(l.map(c => [plano(c[campo]), txt(c[campo])])), g = contar(l, c => plano(c[campo])), con = g.filter(([k]) => k), sin = g.find(([k]) => !k)?.[1] || 0;
    return { texto: con.length ? `La mayoría de tus clientes activos son de ${nombres.get(con[0][0])}: ${con[0][1]} de ${l.length}.${sin ? ` ${sin} no ${sin === 1 ? 'tiene' : 'tienen'} este dato.` : ''}` : `Ningún cliente activo tiene ${campo === 'pais' ? 'el país' : 'la ciudad'} en su ficha.`, ...recortar(conBarras(con.map(([k, v]) => fila(nombres.get(k), nClientes(v))), con.map(([, v]) => v))), enlaces };
  },

  async sin_telefono() {
    const [tabla, cuentas, filas] = await Promise.all([TablaCliente.findAll({ attributes: ['customerId', 'movil'], raw: true }), Client.findAll({ attributes: ['customerId', 'phone'], raw: true }), enUso()]);
    const con = new Set([...tabla.filter(c => txt(c.movil)), ...cuentas.filter(c => txt(c.phone))].map(c => txt(c.customerId)));
    const c = porCliente(filas.filter(p => !con.has(txt(p.customerId))), ps => conPantallas(vence(ps[0].dias), ps));
    return { texto: c.length ? `${nClientes(c.length)} con servicio activo y sin teléfono registrado.` : 'Todos los clientes activos tienen teléfono registrado.', ...recortar(c), enlaces: enlace('Abrir Clientes', '/admin/clients') };
  },

  async clientes_antiguos(texto) {
    const reciente = /\b(recientes?|ultimo|nuevo)\b/.test(plano(texto)), hoy = new Date().toLocaleDateString('en-CA'), primero = new Map();
    for (const v of await ventas()) for (const f of [v.fecha, v.fechaAlta].map(x => txt(x).slice(0, 10))) {
      const id = txt(v.customerId);
      if (id && f && f <= hoy && (!primero.has(id) || f < primero.get(id))) primero.set(id, f);
    }
    const c = porCliente((await enUso()).filter(p => primero.has(txt(p.customerId))), ps => primero.get(txt(ps[0].customerId))).sort((a, b) => (a.detalle < b.detalle ? -1 : 1) * (reciente ? -1 : 1));
    if (!c.length) return { texto: 'No hay clientes activos con la fecha de su primer pago.' };
    return { texto: `Tu cliente activo más ${reciente ? 'reciente' : 'antiguo'} es ${c[0].titulo}, desde el ${c[0].detalle}.`, ...recortar(c.map(x => fila(x.titulo, `desde el ${x.detalle}`, x.a))), enlaces: enlace('Abrir Análisis Clientes', '/admin/analisis-clientes') };
  },

  async fallas_resumen(texto) {
    const dicho = periodoDe(texto), p = dicho.dicho ? dicho : anioHastaHoy(), enlaces = enlace('Abrir Fallas y Soporte', '/admin/fallas');
    const { cuentas, pantallas } = await codigosDe(texto), de = [...pantallas, ...cuentas], donde = de.length ? ` en ${de.join(', ')}` : '';
    const l = (await FallaCuenta.findAll({ attributes: ['cuentaId', 'idPantalla', 'tipo', 'fecha', 'solucionada'], raw: true }))
      .filter(f => enPeriodo(p, f.fecha) && (!de.length || (pantallas.length ? pantallas.includes(f.idPantalla) || (!f.idPantalla && pantallas.some(x => x.startsWith(`${f.cuentaId}-`))) : cuentas.includes(f.cuentaId))));
    if (!l.length) return { texto: `No hay fallas registradas${donde} ${cuandoEs(p)}.`, enlaces };
    const porCuenta = !de.length && /\bcuentas?\b/.test(plano(texto)), g = contar(l, f => (porCuenta ? f.cuentaId : f.tipo)), empate = g.filter(([, k]) => k === g[0][1]).length;
    const abiertas = l.filter(f => !f.solucionada).length;
    const lider = porCuenta ? (empate > 1 ? `Hay ${empate} cuentas empatadas con ${n(g[0][1], 'falla', 'fallas')}` : `La cuenta que más falla es ${g[0][0]}, con ${g[0][1]}`) : empate > 1 ? `Hay ${empate} tipos empatados con ${n(g[0][1], 'caso', 'casos')}` : `La más repetida es "${g[0][0]}", con ${g[0][1]}`;
    return { texto: `${mayus(cuandoEs(p))} hubo ${n(l.length, 'falla', 'fallas')}${donde}, ${abiertas ? n(abiertas, 'sin solucionar', 'sin solucionar') : 'todas solucionadas'}. ${lider}.`, ...recortar(conBarras(g.map(([k, v]) => fila(porCuenta ? `Cuenta ${k}` : k, n(v, 'falla', 'fallas'))), g.map(([, v]) => v))), enlaces };
  },

  async promedio(texto) {
    const { serie } = await analisisFinanciero({}), l = serie.filter(m => !m.parcial).slice(-3), enlaces = enlace('Abrir Análisis Financiero', '/admin/analisis-financiero');
    if (!l.length) return { texto: 'Aún no hay meses completos para sacar un promedio.', enlaces };
    const t = plano(texto), total = l.reduce((s, m) => s + m.ingresos, 0), gana = l.reduce((s, m) => s + m.ganancia, 0);
    const diasMes = l.reduce((s, m) => s + new Date(Number(m.mes.slice(0, 4)), Number(m.mes.slice(5, 7)), 0).getDate(), 0);
    const [entre, cada] = /\b(dia|diari[oa])\b/.test(t) ? [diasMes, 'al día'] : /\bsemana(l)?\b/.test(t) ? [diasMes / 7, 'por semana'] : [l.length, 'al mes'];
    const g = gana / entre;
    return { texto: `En promedio entran ${cop(total / entre)} ${cada} y la ganancia es ${g < 0 ? '-' : ''}${cop(Math.abs(g))}, antes de gastos fijos. Es el promedio de ${l.length === 1 ? 'el último mes completo' : `los últimos ${l.length} meses completos`}.`, filas: l.map(m => fila(mayus(nombreMes(m.mes)), cop(m.ingresos))), enlaces };
  },

  async equipos_lista(texto) {
    const garantia = /\bgarantias?\b/.test(plano(texto)), p = periodoDe(texto), hoy = new Date().toLocaleDateString('en-CA'), enlaces = enlace('Abrir Venta de Dispositivos', '/admin/ventas-dispositivos');
    const l = (await VentaEquipo.findAll({ attributes: ['fecha', 'tipoFire', 'sku', 'customerId', 'nombre', 'apellido', 'nickname', 'precioVenta'], raw: true })).filter(v => v.fecha && v.fecha <= hoy && (garantia || !p.dicho || enPeriodo(p, v.fecha))).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
    const quien = (v) => nombreCompleto(v) || v.nickname || 'Sin nombre', que = (v) => v.tipoFire || v.sku || 'Equipo';
    if (!l.length) return { texto: `No hay ventas de equipos registradas${p.dicho && !garantia ? ` ${cuandoEs(p)}` : ''}.`, enlaces };
    if (!garantia) return { texto: `${p.dicho ? `${mayus(cuandoEs(p))} hubo ${n(l.length, 'venta', 'ventas')} de equipos. ` : ''}La última venta de equipo fue a ${quien(l[0])}: ${que(l[0])}, el ${l[0].fecha}.`, ...recortar(l.map(v => fila(quien(v), `${que(v)} · ${v.fecha} · ${cop(v.precioVenta)}`, ruta(v.customerId)))), enlaces };
    // La garantía dura un año desde la venta (utils/garantia.js)
    const fin = (v) => { const [a, m, d] = txt(v.fecha).slice(0, 10).split('-'); return `${Number(a) + 1}-${m}-${d}`; };
    const g = l.map(v => ({ v, d: calcDias(fin(v)) })).filter(x => x.d != null && x.d >= 0).sort((a, b) => a.d - b.d), pronto = g.filter(x => x.d <= 30).length;
    return { texto: g.length ? `${n(g.length, 'equipo sigue', 'equipos siguen')} en garantía y ${pronto ? n(pronto, 'se vence', 'se vencen') : 'ninguna se vence'} en los próximos 30 días.` : 'No hay equipos en garantía.', ...recortar(g.map(({ v, d }) => fila(quien(v), `${que(v)} · garantía ${vence(d)}`, ruta(v.customerId)))), enlaces };
  },

  async no_entendidas() {
    const l = await BotPregunta.findAll({ order: [['veces', 'DESC'], ['ultima', 'DESC'], ['id', 'DESC']], raw: true });
    if (!l.length) return { texto: 'No hay preguntas sin responder guardadas.' };
    return {
      texto: `Guardé ${n(l.length, 'pregunta que no supe', 'preguntas que no supe')} responder bien, sin nombres ni números. Con ellas se decide qué enseñarme.`,
      ...recortar(l.map(p => fila(p.texto, `${n(p.veces, 'vez', 'veces')} · ${MOTIVO[p.motivo] || 'no la entendí'} · ${p.ultima}`))),
    };
  },

  fecha: async () => ({ texto: `Hoy es ${new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, son las ${new Date().toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })} en Colombia.` }),
  correccion: async () => ({ texto: 'Perdón, te entendí mal. Pregúntamelo de otra forma, o dime el cliente, la cuenta o la fecha que te interesa.', sugerencias: ['¿Qué puedes hacer?'] }),
  pronostico: async () => ({ texto: 'No hago pronósticos de ventas ni de clientes que se irán. Sí te puedo decir cuánto entra si renuevan los que vencen pronto, y cuánto vendes en promedio.', sugerencias: ['¿Cuánto entra si todos renuevan?', '¿Cuánto vendo en promedio al mes?'] }),
  ganancia_cuenta: async () => ({ texto: 'No calculo la ganancia de cada cuenta. Tengo la ganancia por mes y el costo promedio por pantalla.', sugerencias: ['¿Cuánto me cuesta una pantalla?', '¿Cuánto gané este mes?'] }),
  async como_se_hace(texto) {
    const { sinGuia, ...g } = guia(texto) || { sinGuia: true };
    return sinGuia ? { texto: 'Eso todavía no lo sé explicar. Te puedo guiar en esto:', sugerencias: ['¿Cómo agrego un cliente nuevo?', '¿Cómo renuevo a un cliente?', '¿Cómo registro un pago?', '¿Qué es una cuenta padre?'], sinGuia } : g;
  },
};

module.exports = { consultasDetalle };
