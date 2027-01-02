// Lo que quedó registrado: cambios del Planificador, contactos con clientes,
// ofertas de regreso, quién vio claves y copias; y el detalle de bajas, fallas y
// pagos. Solo leen, con las reglas de cada página, y nunca muestran una clave.
const { PlanificadorCambio, Recordatorio, AccesoCredencial, IngresoSesion, Baja, Venta, FallaCuenta, Planificador } = require('../models');
const { presentar } = require('../services/historialPlanificador');
const { retencionBajas } = require('../services/retencionBajas');
const { filasDeBajas } = require('../services/analisisBajas');
const { familiaPlan, medioNormal, esUSD, tipoDe, TRAMOS_DIA } = require('../services/analisisPagos');
const { nombreCompleto } = require('../services/fallasCuenta');
const { esPago } = require('../utils/ingresos');
const { FALLIDOS } = require('../services/ingresosSesion');
const { enCache } = require('../utils/cacheDashboard');
const { daysFromNow, todayStr } = require('../utils/dateUtils');
const { periodoDe, mesesHastaHoy, anioHastaHoy, enPeriodo, planDe, porCodigo } = require('./entidades');
const { lineaDe, PAGOS_DE } = require('./linea');
const { conLinea, equiposVendidos } = require('../services/lineas');
const { buscarClientes, nClientes } = require('./clientes');
const { plano, palabras, dias, cop, recortar, ruta } = require('./texto');

const num = (v) => Number(v) || 0;
const txt = (v) => String(v ?? '').trim();
const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const pct = (a, b) => (b > 0 ? `${String(Math.round((a / b) * 1000) / 10).replace('.', ',')}%` : 'sin datos');
const fila = (titulo, detalle, a) => ({ titulo, detalle, a });
const enlace = (texto, a) => [{ texto, a }];
const suma = (l, f) => l.reduce((s, x) => s + f(x), 0);
const mayus = (t) => t[0].toUpperCase() + t.slice(1);
const cuandoEs = (p) => (p.tipo === 'dias' ? p.nombre : `en ${p.nombre}`);
const agrupar = (l, clave) => { const m = new Map(); for (const x of l) { const k = clave(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return [...m]; };
const decimal = (v) => String(Math.round(v * 10) / 10).replace('.', ',');

// La fecha y la hora en Colombia (server.js fija TZ=America/Bogota)
const diaDe = (f) => new Date(f).toLocaleDateString('en-CA');
const cuandoFue = (f) => {
  const d = diaDe(f), hora = new Date(f).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  return `${d === todayStr() ? 'hoy' : d === daysFromNow(-1) ? 'ayer' : `el ${d}`} a las ${hora}`;
};
const quienFue = (email) => txt(email).split('@')[0] || 'sin usuario registrado';
// Las fechas que dijo o, si no dijo, las de siempre para esa pregunta
const periodo = (texto, porDefecto) => { const p = periodoDe(texto); return p.dicho ? p : periodoDe(porDefecto); };
const DOCE = 'ultimos 12 meses';
const MAX_CAMBIOS = 3000;
const oEnUnAnio = (texto, unAnio) => { const p = periodoDe(texto); return p.dicho ? p : unAnio(); };

const ACCION = { editar: 'editó', crear: 'creó', eliminar: 'eliminó', renovar: 'renovó', baja: 'dio de baja', sincronizar: 'sincronizó', deshacer: 'deshizo un cambio' };
const valor = (v) => (v === true ? 'sí' : v === false ? 'no' : v == null || v === '' ? 'vacío' : String(v));

// "Ana Rojas" o la pantalla M1-1 → a qué registros se limita
async function deQuien(texto, { nombre } = {}) {
  const pantallas = porCodigo(palabras(texto), await Planificador.findAll({ attributes: ['idPantalla', 'customerId'], raw: true }), p => p.idPantalla).map(p => p.idPantalla);
  if (pantallas.length) return { titulo: pantallas.join(', '), es: (x) => pantallas.includes(x.idPantalla) };
  const l = nombre?.length ? await buscarClientes(nombre, { completas: true }) : [];
  if (l.length > 1) return { varios: l };
  if (!l.length) return null;
  return { titulo: l[0].nombre, id: l[0].customerId, es: (x) => txt(x.customerId) === l[0].customerId };
}
const cualDe = (l, frase) => ({ texto: `Hay ${l.length} clientes que coinciden. ¿Cuál es?`, sugerencias: l.slice(0, 5).map(c => frase(`${c.nombre} ${c.customerId}`)) });

async function historial(texto, ctx = {}) {
  const enlaces = enlace('Abrir Planificador', '/admin/planificador'), dicho = periodoDe(texto), de = await deQuien(texto, ctx);
  if (de?.varios) return cualDe(de.varios, x => `¿Qué cambios tuvo ${x}?`);
  const l = (await PlanificadorCambio.findAll({ order: [['id', 'DESC']], limit: MAX_CAMBIOS, raw: true }))
    .filter(c => !dicho.dicho || enPeriodo(dicho, diaDe(c.createdAt)))
    .map(c => ({ ...presentar(c), customerId: [c.despues, c.antes].map(j => { try { return JSON.parse(j)?.customerId; } catch { return null; } }).find(Boolean) }))
    .filter(c => !de || de.es(c));
  const cuando = dicho.dicho ? ` ${cuandoEs(dicho)}` : '', sobre = de ? ` de ${de.titulo}` : ' del Planificador';
  if (!l.length) return { texto: `No hay cambios${sobre} registrados${cuando}.`, enlaces };
  const u = l[0], que = u.cambios.slice(0, 2).map(c => `${c.etiqueta} pasó de ${valor(c.antes)} a ${valor(c.despues)}`).join(' y '), mas = u.cambios.length - 2;
  const fraseUltimo = `${u.usuarioEmail ? quienFue(u.usuarioEmail) : 'Alguien'} ${ACCION[u.accion] || u.accion} la pantalla ${u.idPantalla} ${cuandoFue(u.createdAt)}${['editar', 'renovar', 'sincronizar'].includes(u.accion) && que ? `: ${que}${mas > 0 ? `, y ${n(mas, 'dato más', 'datos más')}` : ''}` : ''}.${u.usuarioEmail ? '' : ' Ese cambio no tiene usuario registrado.'}${u.deshecho ? ' Después se deshizo.' : ''}`;
  return {
    texto: `${dicho.dicho || de ? `Hubo ${n(l.length, 'cambio', 'cambios')}${sobre}${cuando}. ` : ''}Lo último: ${fraseUltimo}`,
    ...recortar(l.map(c => fila(`${c.idPantalla}${c.cliente ? ` · ${c.cliente}` : ''}`, `${quienFue(c.usuarioEmail)} ${ACCION[c.accion] || c.accion}${c.accion === 'editar' ? ` ${c.cambios.slice(0, 2).map(x => x.etiqueta).join(', ')}` : ''}, ${cuandoFue(c.createdAt)}`, ruta(c.customerId)))), enlaces,
  };
}

const TIPO = { renovacion: 'recordatorio de renovación', cobro: 'cobro', comprobante: 'comprobante de pago' };
const CANAL = { whatsapp: 'por WhatsApp', copiado: 'mensaje copiado', manual: 'marcado como hecho' };
async function contactos(texto, ctx = {}) {
  const enlaces = enlace('Abrir Dashboard', '/admin'), t = plano(texto), dicho = periodoDe(texto), de = await deQuien(texto, ctx);
  if (de?.varios) return cualDe(de.varios, x => `¿Cuándo contactamos a ${x}?`);
  const tipo = /\bcomprobantes?\b/.test(t) ? ['comprobante'] : /\bcobr\w*\b/.test(t) ? ['cobro'] : /\brecordatorios?\b/.test(t) ? ['renovacion', 'cobro'] : null;
  // De un cliente interesa todo su historial; de todos, la última semana
  const p = dicho.dicho ? dicho : de ? null : periodoDe('ultimos 7 dias');
  const filas = (await Recordatorio.findAll({ order: [['id', 'DESC']], raw: true })).filter(r => (!p || enPeriodo(p, diaDe(r.createdAt))) && (!tipo || tipo.includes(r.tipo)) && (!de || de.es(r)));
  const cuando = p ? ` ${cuandoEs(p)}` : '', nota = ' Cuento lo que quedó registrado en la aplicación, no lo que se escribió por fuera.';
  if (!filas.length) return { texto: `No hay contactos registrados${de ? ` con ${de.titulo}` : ''}${cuando}.${nota}`, enlaces };
  const nombres = new Map((await Planificador.findAll({ attributes: ['idPantalla', 'customerId', 'nombre', 'apellido', 'nickname'], raw: true })).flatMap(x => [[txt(x.customerId) || x.idPantalla, nombreCompleto(x)], [x.idPantalla, nombreCompleto(x)]]));
  const g = agrupar(filas, r => txt(r.customerId) || r.idPantalla), detalle = (r) => `${TIPO[r.tipo] || r.tipo} ${CANAL[r.canal] || ''}, ${quienFue(r.usuarioEmail)}, ${cuandoFue(r.createdAt)}`;
  if (de) return { texto: `El último contacto con ${de.titulo} fue ${cuandoFue(filas[0].createdAt)}: ${TIPO[filas[0].tipo] || filas[0].tipo} ${CANAL[filas[0].canal] || ''}. ${dicho.dicho ? `${mayus(cuandoEs(dicho))} hubo` : 'En total van'} ${filas.length}.${nota}`, ...recortar(filas.map(r => fila(mayus(TIPO[r.tipo] || r.tipo), `${CANAL[r.canal] || r.canal}, ${quienFue(r.usuarioEmail)}, ${cuandoFue(r.createdAt)}`))), enlaces };
  return { texto: `${mayus(cuandoEs(p))} se contactó a ${nClientes(g.length)}.${nota}`, ...recortar(g.map(([k, rs]) => fila(nombres.get(k) || rs[0].nickname || k, detalle(rs[0]), ruta(rs[0].customerId)))), enlaces };
}

const MOTIVO = { asistente: 'verla con Chiki', ver: 'ver la clave', copiar: 'copiarla', exportar_excel: 'exportar el Planificador', exportar_cuentas_padre: 'exportar Cuentas Padre', aviso_mantenimiento: 'avisar a clientes' };
async function accesosClaves(texto) {
  const p = periodo(texto, 'ultimos 7 dias'), l = (await AccesoCredencial.findAll({ attributes: ['usuarioEmail', 'motivo', 'cantidad', 'createdAt'], order: [['id', 'DESC']], raw: true })).filter(a => enPeriodo(p, diaDe(a.createdAt)));
  if (!l.length) return { texto: `Nadie vio claves ${cuandoEs(p)}, según el registro de la aplicación.` };
  const g = agrupar(l, a => quienFue(a.usuarioEmail)).sort((a, b) => b[1].length - a[1].length);
  return { texto: `${mayus(cuandoEs(p))} ${g.length === 1 ? `solo ${g[0][0]} vio claves` : `${g.length} personas vieron claves`}: ${n(l.length, 'consulta', 'consultas')} en total. Te digo quién y cuándo, nunca la clave.`, ...recortar(l.map(a => fila(quienFue(a.usuarioEmail), `${MOTIVO[a.motivo] || txt(a.motivo).replace(/_/g, ' ')}, ${n(num(a.cantidad), 'clave', 'claves')}, ${cuandoFue(a.createdAt)}`))) };
}

// Quién entró a la aplicación y los intentos que no pasaron
const RESULTADO = { ok: 'entró', clave: 'contraseña equivocada', desconocida: 'correo que no existe', sin_permiso: 'cuenta sin permiso', inactiva: 'cuenta inactiva', bloqueado: 'bloqueado por muchos intentos' };
async function ingresosSesion(texto) {
  const t = plano(texto), p = periodo(texto, 'ultimos 7 dias'), enlaces = enlace('Abrir Seguridad', '/admin/change-password');
  const l = (await IngresoSesion.findAll({ order: [['id', 'DESC']], raw: true })).filter(x => enPeriodo(p, diaDe(x.createdAt)));
  const mal = l.filter(x => FALLIDOS.includes(x.resultado)), bien = l.filter(x => x.accion === 'entrar' && x.resultado === 'ok');
  const quien = (x) => (x.email ? quienFue(x.email) : 'Cuenta desconocida'), que = (x) => (x.accion === 'cambiar_clave' ? (x.resultado === 'ok' ? 'cambió la contraseña' : `quiso cambiar la contraseña: ${RESULTADO[x.resultado]}`) : RESULTADO[x.resultado] || x.resultado);
  const filas = (y) => recortar(y.map(x => fila(quien(x), `${que(x)}, ${x.equipo}, ${cuandoFue(x.createdAt)}`)));
  if (/\b(fallid\w*|intent\w*|equivoc\w*|no pud\w*)\b/.test(t)) return { texto: mal.length ? `${mayus(cuandoEs(p))} hubo ${n(mal.length, 'intento fallido', 'intentos fallidos')}. El último fue ${cuandoFue(mal[0].createdAt)}: ${RESULTADO[mal[0].resultado]}, desde ${mal[0].equipo}. Si no fue nadie del equipo, cambia la contraseña.` : `${mayus(cuandoEs(p))} no hubo intentos fallidos de entrar, según lo registrado.`, ...filas(mal), enlaces };
  if (!l.length) return { texto: `No hay ingresos registrados ${cuandoEs(p)}. El registro empezó el día en que se agregó esta función.`, enlaces };
  const g = agrupar(bien, quien);
  return { texto: `${mayus(cuandoEs(p))} ${bien.length ? `${g.length === 1 ? `solo entró ${g[0][0]}` : `entraron ${g.length} personas`}, ${n(bien.length, 'vez', 'veces')}. La última fue ${cuandoFue(bien[0].createdAt)}, desde ${bien[0].equipo}` : 'no entró nadie'}.${mal.length ? ` También hubo ${n(mal.length, 'intento fallido', 'intentos fallidos')}.` : ' No hubo intentos fallidos.'}`, ...filas(l), enlaces };
}

async function copias() {
  // Se carga aquí: abre el módulo de SQLite, que las demás consultas no necesitan
  const { copias: l, error, hoy } = require('../services/copiasDiarias').estadoCopias(), enlaces = enlace('Abrir Dashboard', '/admin');
  if (!l.length) return { texto: `No hay copias de seguridad guardadas.${error ? ' El último intento falló: revísalo pronto.' : ''}`, enlaces };
  const atraso = Math.round((Date.parse(hoy) - Date.parse(l[0].fecha)) / 86400000);
  return { texto: `La última copia de seguridad es ${atraso === 0 ? 'de hoy' : atraso === 1 ? 'de ayer' : `del ${l[0].fecha}, hace ${dias(atraso)}`}. Hay ${n(l.length, 'guardada', 'guardadas')}.${error ? ' Ojo: el último intento falló.' : atraso > 1 ? ' Ojo: debería haber una por día.' : ''} Están en el mismo servidor, así que descarga una de vez en cuando.`, ...recortar(l.map(c => fila(c.fecha, `${decimal(c.bytes / 1048576)} MB`))), enlaces };
}

// ── Ofertas de regreso ──
const ESTADO = { volvio: 'volvió', interesado: 'le interesó', no: 'dijo que no', esperando: 'sin respuesta, la oferta sigue vigente', sin_respuesta: 'no respondió', ya_habia_vuelto: 'ya había vuelto' };
async function ofertas(texto) {
  const t = plano(texto), enlaces = enlace('Abrir Bajas', '/admin/bajas'), p = periodoDe(texto), { candidatos } = await enCache('asistente-regreso', () => retencionBajas());
  const vistos = new Set(), l = candidatos.flatMap(c => c.ofertas.map(o => ({ o, c }))).sort((a, b) => b.o.fecha.localeCompare(a.o.fecha) || b.o.id - a.o.id)
    // Cada cliente una vez, con la última oferta que se le hizo
    .filter(({ o, c }) => { const k = c.customerId || c.idBaja; return (!p.dicho || enPeriodo(p, o.fecha)) && !vistos.has(k) && vistos.add(k); });
  const cuando = p.dicho ? ` ${cuandoEs(p)}` : '';
  if (!l.length) return { texto: `No hay ofertas de regreso registradas${cuando}.`, enlaces, sugerencias: ['¿A quién puedo recuperar?'] };
  const k = (...es) => l.filter(x => es.includes(x.o.estado)), resp = k('volvio', 'interesado', 'no'), faltan = k('esperando', 'sin_respuesta');
  const ver = /\bno (han |ha )?(respond\w*|contest\w*)\b|\bsin respuesta\b|\bfalta\w* por\b/.test(t) ? faltan : /\b(respond\w*|contest\w*)\b/.test(t) ? resp : /\b(acept\w*|interes\w*|quiere\w*)\b/.test(t) ? k('interesado', 'volvio') : /\bvolvi\w*\b/.test(t) ? k('volvio') : l;
  return {
    texto: `Le ofreciste volver a ${nClientes(l.length)}${cuando}: ${k('volvio').length} ${k('volvio').length === 1 ? 'volvió' : 'volvieron'}, a ${k('interesado').length} le${k('interesado').length === 1 ? '' : 's'} interesó, ${k('no').length} ${k('no').length === 1 ? 'dijo' : 'dijeron'} que no y ${faltan.length} no ${faltan.length === 1 ? 'ha' : 'han'} respondido.${ver.length ? '' : ' Ninguno está en lo que preguntas.'}`,
    ...recortar(ver.map(({ o, c }) => fila(c.nombre || c.nickname || 'Sin nombre', [ESTADO[o.estado] || o.estado, o.fecha, o.descuento && `${o.descuento}% de descuento`].filter(Boolean).join(' · '), ruta(c.customerId)))), enlaces,
  };
}

// ── Bajas (reglas de services/analisisBajas.js) ──
async function bajasDetalle(texto) {
  const t = plano(texto), enlaces = enlace('Abrir Análisis de Bajas', '/admin/analisis-bajas'), p = oEnUnAnio(texto, mesesHastaHoy);
  const filas = await enCache('asistente-bajas-detalle', async () => filasDeBajas(await Baja.findAll({ raw: true }), await Venta.findAll({ attributes: ['customerId', 'fecha', 'tipoPago', 'tipoPlan', 'precioVenta'], raw: true })));
  const l = filas.filter(f => f.fechaBaja && f.categoria !== 'cambio_cuenta' && enPeriodo(p, f.fechaBaja)), cuando = mayus(cuandoEs(p));
  if (!l.length) return { texto: `No hay bajas registradas ${cuandoEs(p)}.`, enlaces };
  if (/\bplan(es)?\b/.test(t)) {
    const g = agrupar(l, f => familiaPlan(f.tipoPlan === 'Sin plan' ? '' : f.tipoPlan)).sort((a, b) => b[1].length - a[1].length), empate = g.filter(x => x[1].length === g[0][1].length).length;
    return { texto: `${cuando} ${empate > 1 ? `hay ${empate} planes empatados, con ${n(g[0][1].length, 'baja', 'bajas')} cada uno` : `el plan con más bajas es ${g[0][0]}: ${g[0][1].length} de ${l.length}`}. Es el total de bajas: un plan con más clientes también tiene más.`, ...recortar(g.map(([k, x]) => fila(k, `${n(x.length, 'baja', 'bajas')} · ${pct(x.length, l.length)}`))), enlaces };
  }
  if (/\b(dur\w*|alcanz\w*|tiempo|meses)\b/.test(t) && !/\b(plata|dinero|perd\w*|cost\w*)\b/.test(t)) {
    const v = l.filter(f => f.vidaMeses != null);
    if (!v.length) return { texto: 'Esas bajas no tienen registrada su activación, así que no sé cuánto duraron.', enlaces };
    const tramos = [['Hasta 1 mes', 0, 1], ['1 a 3 meses', 1, 3], ['3 a 6 meses', 3, 6], ['6 a 12 meses', 6, 12], ['1 a 2 años', 12, 24], ['Más de 2 años', 24, Infinity]].map(([x, a, b]) => [x, v.filter(f => (a === 0 || f.vidaMeses > a) && f.vidaMeses <= b).length]).filter(x => x[1]);
    return { texto: `Quienes se fueron ${cuandoEs(p)} duraron en promedio ${decimal(suma(v, f => f.vidaMeses) / v.length)} meses.${v.length < l.length ? ` Lo sé de ${v.length} de ${l.length} bajas: las demás no tienen registrada su activación.` : ''}`, ...recortar(tramos.map(([x, k]) => fila(x, `${k} · ${pct(k, v.length)}`))), enlaces };
  }
  const total = suma(l, f => f.ingresoMensual), vuelven = l.filter(f => f.recuperado).length, g = agrupar(l, f => f.categoriaNombre).map(([k, x]) => ({ k, b: x.length, m: suma(x, f => f.ingresoMensual) })).sort((a, b) => b.m - a.m);
  return { texto: `${cuando} hubo ${n(l.length, 'baja', 'bajas')}${total ? `, que sumaban ${cop(total)} al mes. Es un estimado con el último pago de cada cliente` : '. No encontré pagos de esos clientes, así que no sé cuánto dejaron de pagar'}.${vuelven ? ` Después ${vuelven === 1 ? 'volvió 1' : `volvieron ${vuelven}`}, así que no todo se perdió.` : ''}`, ...recortar(g.map(x => fila(x.k, `${cop(x.m)} al mes · ${n(x.b, 'baja', 'bajas')}`))), enlaces };
}

// ── Fallas (reglas de client: pages/admin/fallas/resumen.js) ──
async function fallasDetalle(texto) {
  const enlaces = enlace('Abrir Fallas y Soporte', '/admin/fallas'), p = oEnUnAnio(texto, anioHastaHoy);
  const l = (await FallaCuenta.findAll({ attributes: ['tipo', 'causa', 'fecha', 'solucionada'], raw: true })).filter(f => enPeriodo(p, f.fecha));
  if (!l.length) return { texto: `No hay fallas registradas ${cuandoEs(p)}.`, enlaces };
  if (/\bcausas?\b/.test(plano(texto))) {
    const con = l.filter(f => f.causa), g = agrupar(con, f => f.causa).sort((a, b) => b[1].length - a[1].length), empate = g.filter(x => x[1].length === g[0][1].length).length;
    if (!con.length) return { texto: `Ninguna de las ${l.length} fallas ${cuandoEs(p)} tiene causa anotada. Anótala al cerrarlas para saber qué se repite.`, enlaces };
    return { texto: `${mayus(cuandoEs(p))} ${empate > 1 ? `hay ${empate} causas empatadas, con ${n(g[0][1].length, 'caso', 'casos')} cada una` : `la causa más común es "${g[0][0]}", con ${n(g[0][1].length, 'caso', 'casos')}`}.${con.length < l.length ? ` ${l.length - con.length} de ${l.length} fallas no tienen causa anotada.` : ''}`, ...recortar(g.map(([k, x]) => fila(k, n(x.length, 'falla', 'fallas')))), enlaces };
  }
  const d = (f) => Math.round((Date.parse(f.solucionada) - Date.parse(f.fecha)) / 86400000), r = l.filter(f => f.solucionada), prom = (x) => suma(x, d) / x.length, enDias = (v) => (v < 0.05 ? 'el mismo día' : `${decimal(v)} ${Math.round(v * 10) === 10 ? 'día' : 'días'}`), abiertas = l.length - r.length;
  if (!r.length) return { texto: `Las ${l.length} fallas ${cuandoEs(p)} siguen abiertas, así que no hay tiempos para medir.`, enlaces };
  const total = prom(r);
  return { texto: `${mayus(cuandoEs(p))} ${total < 0.05 ? 'las fallas se arreglaron el mismo día' : `una falla tardó en promedio ${enDias(total)} en arreglarse`}. Es el promedio de ${n(r.length, 'falla solucionada', 'fallas solucionadas')}${abiertas ? `; ${n(abiertas, 'sigue abierta y no cuenta', 'siguen abiertas y no cuentan')}` : ''}.`, ...recortar(agrupar(r, f => f.tipo).map(([k, x]) => ({ k, v: prom(x), c: x.length })).sort((a, b) => b.v - a.v).map(x => fila(x.k, `${enDias(x.v)} · ${n(x.c, 'falla', 'fallas')}`))), enlaces };
}

// ── Pagos de licencias y equipos (reglas de services/analisisPagos.js) ──
async function pagosDetalle(texto) {
  const t = plano(texto), dice = (re) => re.test(t), enlaces = enlace('Abrir Análisis de Pagos', '/admin/analisis-pagos'), // En "los días del mes", el mes no es una fecha
    dicho = periodoDe(t.replace(/\bdias? del mes\b/, 'dias')), p = dicho.dicho ? dicho : { ...periodoDe(DOCE), nombre: 'los últimos 12 meses, hasta hoy' }, plan = planDe(texto), linea = lineaDe(texto), nombres = PAGOS_DE[linea];
  const licencias = await enCache('asistente-pagos-detalle', async () => (await Venta.findAll({ attributes: ['fecha', 'precioVenta', 'tipoPago', 'tipoPlan', 'medioPago'], raw: true })).filter(v => v.fecha && esPago(v))
    .map(v => ({ fecha: txt(v.fecha).slice(0, 10), monto: num(v.precioVenta), plan: familiaPlan(v.tipoPlan), tipo: tipoDe(v.tipoPago), medio: medioNormal(v.medioPago), usd: esUSD(v.medioPago) })));
  const todos = conLinea(linea, licencias, (await equiposVendidos()).map(e => ({ fecha: txt(e.fecha).slice(0, 10), monto: num(e.precioVenta), plan: 'Equipos', tipo: 'equipos', medio: medioNormal(e.medioPago), usd: esUSD(e.medioPago) })));
  const l = todos.filter(v => v.fecha <= todayStr() && enPeriodo(p, v.fecha) && (!plan || v.plan === plan)), ing = (x) => suma(x, v => v.monto), cual = plan ? ` del plan ${plan}` : '', cuando = mayus(cuandoEs(p)), total = ing(l);
  if (!l.length) return { texto: `No hay ${nombres}${cual} ${cuandoEs(p)}.`, enlaces };
  const reparto = (clave) => agrupar(l, clave).map(([k, x]) => ({ k, c: x.length, m: ing(x) })).sort((a, b) => b.m - a.m);
  if (dice(/\b(dolar(es)?|usd|moneda)\b/)) {
    const d = l.filter(v => v.usd), m = agrupar(d, v => v.medio).map(([k, x]) => fila(k, `${cop(ing(x))} · ${n(x.length, 'pago', 'pagos')}`));
    return { texto: d.length ? `${cuando} entraron ${cop(ing(d))} por medios en dólares, el ${pct(ing(d), total)} de ${linea === 'equipos' ? 'las' : 'los'} ${nombres}${cual}. Está en pesos porque así se guarda cada pago.` : `${cuando} no hubo ${nombres}${cual} por medios en dólares, como PayPal o Western Union.`, ...recortar(m), enlaces };
  }
  if (dice(/\brenovaci\w*\b.*\b(nuev\w*|activaci\w*)\b|\b(nuev\w*|activaci\w*)\b.*\brenovaci\w*\b/)) {
    const N = { renovacion: 'Renovaciones', activacion: 'Clientes o pantallas nuevas', otros: 'Otros pagos' }, g = reparto(v => v.tipo);
    return { texto: `${cuando} lo que más dejó${cual} fueron ${g[0].k === 'renovacion' ? 'las renovaciones' : g[0].k === 'activacion' ? 'las pantallas nuevas' : 'otros pagos'}: ${cop(g[0].m)}, el ${pct(g[0].m, total)} de los pagos de licencias.`, ...recortar(g.map(x => fila(N[x.k], `${cop(x.m)} · ${n(x.c, 'pago', 'pagos')}`))), enlaces };
  }
  if (dice(/\bdias?\b/)) {
    const g = TRAMOS_DIA.map((x, i) => { const d = l.filter(v => { const k = Number(v.fecha.slice(8)); return k > (i ? TRAMOS_DIA[i - 1].hasta : 0) && k <= x.hasta; }); return { k: x.tramo, m: ing(d), c: d.length }; }), a = g.reduce((m, x) => (x.m > m.m ? x : m));
    return { texto: `${cuando} donde más entra plata es del ${a.k} de cada mes: ${cop(a.m)}, el ${pct(a.m, total)}${cual}.${l.length < 30 ? ` Son solo ${n(l.length, 'pago', 'pagos')}: tómalo como una pista.` : ''}`, ...recortar(g.map(x => fila(`Del ${x.k}`, `${cop(x.m)} · ${n(x.c, 'pago', 'pagos')}`))), enlaces };
  }
  return { texto: `${cuando} cada ${linea === 'todas' ? 'pago' : linea === 'equipos' ? 'venta de equipo' : 'pago de licencia'}${cual} fue en promedio de ${cop(total / l.length)}: ${cop(total)} en ${linea === 'equipos' ? n(l.length, 'venta', 'ventas') : n(l.length, 'pago', 'pagos')}.`, ...recortar(plan ? [] : reparto(v => v.plan).map(x => fila(x.k, `${cop(x.m / x.c)} en promedio · ${n(x.c, 'pago', 'pagos')}`))), enlaces };
}

// Qué consulta de este archivo pide el mensaje; null si ninguna
const HECHO = '(?:contacte|contactamos|contactaron|contactado|llame|llamamos|llamaron|le escribi|les escribi|le escribimos|les escribimos|escribimos|escribieron|cobre|cobramos)';
function registroDe(t, { esCliente = false } = {}) {
  const dice = (re) => re.test(t);
  if (dice(/\b(quien|que|cuando|cuant[oa]s)\b.*\b(cambi(o|os|aron|amos)|modific(o|aron)|edit(o|aron)|movio|toco)\b/) && !dice(/\b(clave|contrasena|celular|telefono|numero|precio|plan de|ventas?|ingres\w*|ganancias?|negocio)\b/) && (esCliente || dice(/\bquien\b|\bplanificador\b|\bpantallas?\b|\b(hoy|ayer|semana)\b|\b[a-z]+\d+-\d+\b/)) || dice(/\bhistorial de cambios\b|\bultimos? cambios?\b/)) return 'historial';
  if (dice(new RegExp(`\\b(a quien(es)?|quien(es)?|cuant[oa]s|cuando|ya|hace cuanto|ultima vez)\\b.*\\b${HECHO}\\b`)) || (dice(/\brecordatorios?\b|\bcomprobantes?\b/) && dice(/\b(mand\w*|envi\w*|hicimos|hice|cuant[oa]s|a quien(es)?|ultim\w*)\b/)) || dice(/\bultimo contacto\b/)) return 'contactos';
  if (esCliente) return null;
  if (dice(/\bquien(es)? (vio|vieron|ha visto|han visto|miro|consulto|reviso|copio|exporto) (las |la |los )?(claves?|contrasenas?|credenciales|cuentas?)\b/)) return 'accesos_claves';
  if (dice(/\binicios? de sesion\b|\b(quien(es)?|cuando|cuant[oa]s|ultim[oa]s?)\b.*\b(inici\w*|abri\w*) sesion\b|\bintentos? (fallidos?|de (entrar|ingres\w*|acceso))\b|\bintent\w* (entrar|ingresar|acceder)\b|\b(ingresos|accesos|entradas) (recientes a|a la (aplicacion|app|pagina|plataforma)|al (crm|sistema|panel))\b|\bquien(es)? (ha |han |se )*(entro|entraron|entrado|ingreso|ingresaron|conecto|conectaron|conectado)\b(?! .*\b(plata|dinero|cuenta)\b)|\bdesde donde\b.*\b(entraron|entro|conect\w*|ingres\w*)\b/) && !dice(/\bclientes? nuevos?\b|\bno (puede|pudo|le deja|deja)\b/)) return 'ingresos_sesion';
  if (dice(/\b(copias?|respaldos?|backups?)\b/) && !dice(/\bmensaje\b/)) return 'copias';
  if (dice(/\bofertas?\b.*\b(regreso|respond\w*|contest\w*|acept\w*|envi\w*|hic\w*|volver|interes\w*)\b|\b(respond\w*|contest\w*|acept\w*|interes\w*)\b.*\bofertas?\b|\ba quien(es)? (ya )?les? (ofreci|ofrecimos|he ofrecido|hemos ofrecido)\b/)) return 'ofertas';
  const deBaja = dice(/\b(bajas?|cancel\w*|se fueron|irse|se van?|se han ido|retir\w*)\b/);
  if (deBaja && (dice(/\b(cuant[oa]|plata|dinero|ingresos?)\b.*\b(perd\w*|deje de recibir|dejamos de recibir|cost\w*|cuesta\w*)\b/) || dice(/\bcuanto (tiempo |meses )?(duran?|duraron|alcanz\w*)\b/) || dice(/\b(que|cual) plan\b.*\bse van?\b/))) return 'bajas_detalle';
  if (dice(/\bcuanto (tiempo )?duran? (un |los |mis |cada )?clientes?\b/)) return 'bajas_detalle';
  if (dice(/\bcausas?\b.*\bfallas?\b|\bfallas?\b.*\bcausas?\b/) || (dice(/\bfallas?\b/) && dice(/\b(cuanto|tiempo)\b.*\b(demor\w*|tard\w*|arregl\w*|solucion\w*|resolver)\b/))) return 'fallas_detalle';
  if (dice(/\bticket\b|\b(pago|venta|compra|cobro) promedio\b|\bcuanto paga\b.*\ben promedio\b/)) return 'pagos_detalle';
  if (dice(/\b(entro|entraron|entra|recib\w*|pagaron|pagan|pagado|ingres\w*|vendi\w*|gane|cobre|pagos|ventas)\b.*\b(dolares|usd|moneda)\b|\b(que|cual) moneda\b/)) return 'pagos_detalle';
  if (dice(/\brenovaci\w*\b.*\b(o|contra|vs|y)\b.*\b(nuev\w*|activaci\w*)\b/) && dice(/\b(mas|que|cual|entra|entro|entraron|deja)\b/)) return 'pagos_detalle';
  if (dice(/\bdias? del mes\b/) && dice(/\b(pag\w*|entra\w*|ingres\w*|plata|compran?|vend\w*)\b/)) return 'pagos_detalle';
  return null;
}

const consultasRegistro = { historial, contactos, accesos_claves: accesosClaves, ingresos_sesion: ingresosSesion, copias, ofertas, bajas_detalle: bajasDetalle, fallas_detalle: fallasDetalle, pagos_detalle: pagosDetalle };
module.exports = { consultasRegistro, registroDe };
