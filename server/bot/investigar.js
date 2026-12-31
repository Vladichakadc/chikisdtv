// "Investiga…": junta varias fuentes y dice qué encontró, con cuántos datos lo
// respalda. Muestra coincidencias; no afirma causas que los datos no prueban.
// Cada estudio cierra con `estudio`: de dónde salió (fuentes), lo que no se pudo saber
// (noSupe) y la única acción que más conviene (accion). Regla del dueño: toda
// afirmación con su fuente, los vacíos se dicen y se termina con una sola acción.
const { datos } = require('./perfiles');
const { MOTIVOS_BAJA } = require('../utils/motivosBaja');
const { periodoDe, nombreMes } = require('./entidades');
const { plano, cop, dias, deuda, vence, ruta } = require('./texto');

const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const fila = (titulo, detalle, a) => ({ titulo, detalle, a });
const mayus = (t) => t[0].toUpperCase() + t.slice(1);
const suma = (l, f) => l.reduce((s, x) => s + f(x), 0);
const porc = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const entre = (a, b) => Math.round((new Date(`${b}T12:00`) - new Date(`${a}T12:00`)) / 86400000);
const mediana = (l) => { const s = [...l].sort((a, b) => a - b), m = Math.floor(s.length / 2); return !s.length ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const masMeses = (ym, k) => { const t = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1 + k; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; };
const sumarFecha = (f, meses) => { const d = new Date(`${f}T12:00`), dd = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + meses); d.setDate(Math.min(dd, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return d.toLocaleDateString('en-CA'); };
// Diferencia entre dos partes medida en errores estándar. Con pocos datos y
// muchas comparaciones siempre aparece alguna por azar: por debajo de 2,3 no se dice.
const fuerza = (i, a, j, b) => { const p = (i + j) / (a + b), e = Math.sqrt(p * (1 - p) * (1 / a + 1 / b)); return e ? (i / a - j / b) / e : 0; };
const SEGURA = 2.3;
const MINIMO = 5; // con menos casos un porcentaje engaña

// ── Ventas: quién pagó antes y ahora no, y por qué se nota ──────────────────
async function ventas(texto) {
  const d = await datos(), actual = d.hoy.slice(0, 7), p = periodoDe(texto), enlaces = [{ texto: 'Abrir Análisis Pagos', a: '/admin/analisis-pagos' }];
  const mes = p.dicho && p.tipo === 'mes' && !p.enCurso ? p.desde : masMeses(actual, -1), antes = masMeses(mes, -1);
  const de = (m) => d.pagos.filter(v => v.mes === m), a = de(mes), b = de(antes);
  if (!a.length || !b.length) return { texto: `No hay pagos en ${nombreMes(a.length ? antes : mes)} para comparar.`, enlaces };
  const [ta, tb] = [a, b].map(l => suma(l, v => v.monto)), dif = ta - tb;
  const quienes = (l) => new Map(l.filter(v => v.cliente).map(v => [v.cliente.clave, v.cliente])), ca = quienes(a), cb = quienes(b);
  const no = [...cb.values()].filter(c => !ca.has(c.clave)), fin = `${mes}-31`;
  const grupos = { fueron: [], cubiertos: [], pendientes: [] };
  for (const c of no) {
    const ultimo = c.pagos.filter(v => v.mes === antes).at(-1);
    const cubre = ultimo?.fecha && ultimo.meses ? sumarFecha(ultimo.fecha, ultimo.meses) : null;
    if (!c.activo && c.bajas.some(x => x.fecha && x.fecha >= `${antes}-01`)) grupos.fueron.push(c);
    else if (cubre && cubre > fin) grupos.cubiertos.push(c);
    else grupos.pendientes.push(c);
  }
  const nuevos = [...ca.values()].filter(c => c.desde?.slice(0, 7) === mes), vuelven = [...ca.values()].filter(c => !cb.has(c.clave) && c.desde?.slice(0, 7) !== mes);
  const cambio = (f) => { const m = new Map(); for (const [l, s] of [[a, 1], [b, -1]]) for (const v of l) { const k = f(v); if (k) m.set(k, (m.get(k) || 0) + s * v.monto); } return [...m].sort((x, y) => (dif < 0 ? x[1] - y[1] : y[1] - x[1]))[0]; };
  const plan = cambio(v => v.plan), medio = a.length / b.length, ticket = [ta / a.length, tb / b.length];
  const pagado = (l) => suma(l, c => suma(c.pagos.filter(v => v.mes === antes), v => v.monto));
  // A quién escribirle primero: el que más pagó y ya está vencido
  const recuperar = grupos.pendientes.filter(c => c.activo && c.vence != null && c.vence <= 0).sort((x, y) => pagado([y]) - pagado([x]));
  const sinCliente = [...a, ...b].filter(v => !v.cliente).length;
  const motivo = Math.abs(ticket[0] - ticket[1]) / ticket[1] > Math.abs(medio - 1) ? `Pesó más el valor de cada pago (${cop(ticket[0])}, antes ${cop(ticket[1])}) que la cantidad.` : `Pesó más la cantidad de pagos (${a.length}, antes ${b.length}) que su valor.`;
  return {
    texto: `En ${nombreMes(mes)} entraron ${cop(ta)} en licencias, ${cop(Math.abs(dif))} ${dif < 0 ? 'menos' : 'más'} que en ${nombreMes(antes)}. ${motivo} De los ${cb.size} clientes que pagaron en ${nombreMes(antes)}, ${no.length} no pagaron en ${nombreMes(mes)}: `
      + `${[[grupos.cubiertos, 'todavía tenía plan pago', 'todavía tenían plan pago'], [grupos.fueron, 'se fue', 'se fueron'], [grupos.pendientes, 'no renovó a tiempo', 'no renovaron a tiempo']].filter(([l]) => l.length).map(([l, x, y]) => n(l.length, x, y)).join('; ')}.`.replace(/: \.$/, '.'),
    filas: [
      // Por importancia: primero el grupo que más plata movía
      ...[['No tenían que pagar aún', grupos.cubiertos, ' el mes anterior'], ['Se fueron', grupos.fueron, ''], ['No renovaron a tiempo', grupos.pendientes, '']]
        .sort((x, y) => pagado(y[1]) - pagado(x[1])).map(([t, l, x]) => fila(t, `${l.length} · ${cop(pagado(l))}${x}`)),
      fila('Clientes nuevos', `${nuevos.length} · ${cop(suma(nuevos, c => suma(c.pagos.filter(v => v.mes === mes), v => v.monto)))}`), fila('No pagaron el mes anterior y ahora sí', String(vuelven.length)),
      ...(plan ? [fila(`Plan que más ${dif < 0 ? 'bajó' : 'subió'}`, `${plan[0]}, ${plan[1] < 0 ? '-' : '+'}${cop(Math.abs(plan[1]))}`)] : []),
      ...recuperar.slice(0, 5).map(c => fila(`Por recuperar: ${c.nombre}`, vence(c.vence), ruta(c.id))),
    ],
    nota: 'Si le quedaba plan pago lo calculo con la fecha y los meses de su último pago, así que es aproximado.',
    estudio: {
      fuentes: `Pagos: ${n(a.length, 'registro', 'registros')} en ${nombreMes(mes)} y ${b.length} en ${nombreMes(antes)}. Planificador y Bajas: quién sigue y quién se fue.`,
      noSupe: [sinCliente && `De quién ${sinCliente === 1 ? 'es 1 pago que no tiene' : `son ${sinCliente} pagos que no tienen`} cliente escrito.`, grupos.pendientes.length > 0 && 'Por qué no renovaron: eso solo te lo dicen ellos.'].filter(Boolean),
      accion: recuperar.length ? `Escríbele hoy a ${recuperar[0].nombre}: pagó ${cop(pagado([recuperar[0]]))} en ${nombreMes(antes)} y ${vence(recuperar[0].vence)}.`
        : grupos.fueron.length ? `Envíales la oferta de regreso a los que se fueron (${grupos.fueron.length}): pagaban ${cop(pagado(grupos.fueron))}.`
        : grupos.pendientes.length ? `Pregúntales a los que no renovaron (${grupos.pendientes.length}) si siguen con el servicio.` : 'Recuérdales la renovación a los que vencen esta semana: nadie quedó pendiente del mes anterior.',
    },
    enlaces, sugerencias: ['Investiga las bajas', '¿Quiénes están vencidos?', '¿Qué ciudad me deja más plata?'],
  };
}

// ── Bajas: en qué se diferencian los que se fueron de los que siguen ────────
async function bajas() {
  const d = await datos(), desde = `${masMeses(d.hoy.slice(0, 7), -12)}-01`, enlaces = [{ texto: 'Abrir Análisis de Bajas', a: '/admin/analisis-bajas' }];
  const salidas = d.bajas.filter(b => b.fecha && b.fecha >= desde), fuera = [...new Map(salidas.filter(b => b.cliente && !b.cliente.activo).map(b => [b.cliente.clave, { c: b.cliente, b }])).values()], siguen = d.clientes.filter(c => c.activo);
  if (fuera.length < MINIMO) return { texto: `En los últimos 12 meses se fueron ${n(fuera.length, 'cliente', 'clientes')}. Son muy pocos para sacar un patrón.`, enlaces, sugerencias: ['¿Por qué se van los clientes?'] };
  const vida = fuera.filter(x => x.c.desde && x.b.fecha > x.c.desde).map(x => entre(x.c.desde, x.b.fecha) / 30), corta = vida.filter(v => v <= 3).length;
  // Compara la parte que ocupa cada grupo entre los que se fueron y los que siguen
  const hallazgos = [];
  const comparar = (nombre, deFuera, deSigue) => {
    const x = fuera.map(deFuera).filter(Boolean), y = siguen.map(deSigue).filter(Boolean);
    if (x.length < MINIMO || y.length < MINIMO) return;
    for (const k of new Set(x)) {
      const i = x.filter(v => v === k).length, j = y.filter(v => v === k).length, z = fuerza(i, x.length, j, y.length), a = porc(i, x.length), b = porc(j, y.length);
      if (i >= MINIMO && z >= SEGURA) hallazgos.push({ fuerza: z, titulo: `${nombre}: ${k}`, detalle: `${a}% de los que se fueron, ${b}% de los que siguen` });
    }
  };
  comparar('Plan', x => x.b.plan, c => c.planes[0]); comparar('Llegó por', x => x.c.canal, c => c.canal); comparar('Ciudad', x => x.c.ciudad, c => c.ciudad); comparar('Tipo', x => x.c.tipo, c => c.tipo);
  comparar('Fallas', x => (x.c.fallas ? 'tuvo alguna este año' : 'ninguna'), c => (c.fallas ? 'tuvo alguna este año' : 'ninguna'));
  comparar('Equipo', x => (x.c.equipos ? 'te compró uno' : 'no te compró'), c => (c.equipos ? 'te compró uno' : 'no te compró'));
  hallazgos.sort((a, b) => b.fuerza - a.fuerza);
  const motivos = MOTIVOS_BAJA.map(m => [m.nombre, salidas.filter(b => b.motivo.clave === m.clave).length]).filter(([, k]) => k).sort((a, b) => b[1] - a[1]), sin = salidas.filter(b => b.motivo.clave === 'sin_motivo').length;
  // A quién atender: por vencer o vencido y, además, con otra señal
  const riesgo = siguen.filter(c => !c.cortesia && c.vence != null && c.vence <= 8 && (c.debe || c.fallas || (c.desde && entre(c.desde, d.hoy) <= 90))).sort((a, b) => a.vence - b.vence);
  return {
    texto: `En los últimos 12 meses se fueron ${fuera.length} clientes que no han vuelto; hoy tienes ${siguen.length} activos.${vida.length >= MINIMO ? ` La mitad duró menos de ${n(Math.max(1, Math.round(mediana(vida))), 'mes', 'meses')} y ${corta === 1 ? '1 se fue' : `${corta} se fueron`} en los primeros 3 meses.` : ''} `
      + (hallazgos.length ? `Lo que más los diferencia de los que siguen: "${hallazgos[0].titulo}", ${hallazgos[0].detalle}.` : 'Comparé plan, canal, ciudad, tipo, fallas y equipo, y ningún grupo se va claramente más que los demás.') + (riesgo.length ? ` Hoy conviene atender primero a ${n(riesgo.length, 'cliente', 'clientes')}: ${riesgo.length === 1 ? 'vence pronto o ya venció' : 'vencen pronto o ya vencieron'}, y además ${riesgo.length === 1 ? 'debe, tuvo fallas o es nuevo' : 'deben, tuvieron fallas o son nuevos'}.` : ''),
    filas: [...hallazgos.slice(0, 4).map(h => fila(h.titulo, h.detalle)), ...motivos.slice(0, 2).map(([m, k]) => fila(`Motivo: ${m}`, `${k} de ${salidas.length}`)), ...(sin ? [fila('Sin motivo escrito', `${sin} de ${salidas.length}`)] : []), ...riesgo.slice(0, 5).map(c => fila(`Atender: ${c.nombre}`, [vence(c.vence), c.debe && 'debe', c.fallas && n(c.fallas, 'falla', 'fallas')].filter(Boolean).join(' · '), ruta(c.id)))],
    nota: 'Son coincidencias en tus datos, no la causa segura de cada salida.',
    estudio: {
      fuentes: `Bajas: ${salidas.length} en 12 meses. Planificador: ${siguen.length} clientes activos. Pagos, Clientes, Equipos y Fallas, para comparar los dos grupos.`,
      noSupe: [sin > 0 && `El motivo de ${sin} de ${salidas.length} bajas: nadie lo escribió.`, !hallazgos.length && 'Qué grupo se va más: con estos datos ninguna diferencia es clara.'].filter(Boolean),
      accion: riesgo.length ? `Escríbele hoy a ${riesgo[0].nombre}: ${vence(riesgo[0].vence)} y además ${riesgo[0].debe ? 'debe' : riesgo[0].fallas ? 'tuvo fallas' : 'es nuevo'}.`
        : sin * 3 >= salidas.length ? 'Pregunta y anota el motivo de cada baja: sin eso no se puede saber qué corregir.'
        : motivos.length && motivos[0][0] !== 'Sin motivo' ? `Empieza por el motivo que más se repite: ${motivos[0][0].toLowerCase()}, ${motivos[0][1]} de ${salidas.length} bajas.` : 'Anota el motivo de cada baja nueva para poder compararlas.',
    }, enlaces, sugerencias: ['¿Por qué se van los clientes?', '¿A quién puedo recuperar?', '¿Qué plan pierde más clientes?'],
  };
}

// ── Un cliente ──────────────────────────────────────────────────────────────
async function cliente(id) {
  const d = await datos(), c = d.clientes.find(x => x.id === id), enlaces = [{ texto: 'Abrir ficha completa', a: ruta(id) }];
  if (!c) return { texto: 'No encontré datos de ese cliente para investigar.' };
  const con = c.pagos.filter(p => p.fecha), filas = [], partes = [];
  const pagan = d.clientes.filter(x => x.activo && x.total > 0), promedio = pagan.length ? suma(pagan, x => x.total) / pagan.length : 0;
  partes.push(c.desde ? `${c.nombre} es cliente desde el ${c.desde} y ha pagado ${cop(c.total)} en ${n(c.pagos.length, 'pago', 'pagos')}${promedio && pagan.length >= MINIMO ? `, ${c.total >= promedio ? 'por encima' : 'por debajo'} del promedio de tus clientes activos (${cop(promedio)})` : ''}.` : `${c.nombre} no tiene pagos registrados.`);
  // Con una sola pantalla cada pago sigue al anterior; con varias se mezclan
  if (c.nPantallas <= 1 && con.length >= 3) {
    const atrasos = con.slice(1).map((p, i) => (con[i].meses ? entre(sumarFecha(con[i].fecha, con[i].meses), p.fecha) : null)).filter(x => x != null && Math.abs(x) <= 120), m = mediana(atrasos);
    if (atrasos.length >= 2) {
      partes.push(m > 3 ? `Suele renovar unos ${dias(Math.round(m))} tarde.` : m < -3 ? `Suele renovar unos ${dias(Math.round(-m))} antes de vencer.` : 'Suele renovar a tiempo.');
      filas.push(fila('Renovaciones tarde', `${atrasos.filter(x => x > 3).length} de ${atrasos.length}, aproximado`));
    }
  }
  const planes = [...new Set(c.pagos.map(p => p.plan))];
  if (planes.length > 1) filas.push(fila('Planes que ha tenido', planes.join(', ')));
  if (c.medio) filas.push(fila('Paga casi siempre por', c.medio));
  filas.push(fila('Servicio hoy', c.activo ? `${n(c.nPantallas, 'pantalla', 'pantallas')}, ${vence(c.vence)}` : 'sin servicio'), fila('Deuda', c.debe ? `${deuda(c.montoDebe, c.montoDebeUSD) || 'sin monto'}${c.debeDesde ? ` desde ${c.debeDesde}` : ''}` : 'ninguna'), fila('Fallas en el último año', String(c.fallas)));
  if (c.canal) filas.push(fila('Llegó por', c.canal));
  if (c.refirio) filas.push(fila('Clientes que te ha traído', String(c.refirio)));
  if (c.bajas.length) filas.push(fila('Bajas anteriores', c.bajas.map(b => b.fecha || 'sin fecha').join(', ')));
  const faltan = [!c.telefono && 'teléfono', !c.ciudad && 'ciudad', !c.canal && 'cómo llegó'].filter(Boolean);
  if (faltan.length) filas.push(fila('Falta en su ficha', faltan.join(', ')));
  const alerta = c.debe && c.vence != null && c.vence <= 0 ? 'Está vencido y además debe: conviene contactarlo primero.' : c.fallas >= 3 ? `Tuvo ${c.fallas} fallas en un año: conviene preguntarle cómo va el servicio.` : c.activo && c.vence != null && c.vence <= 8 && !c.cortesia ? `Atiéndelo pronto: ${vence(c.vence)}.` : '';
  if (alerta) partes.push(alerta);
  const estudio = {
    fuentes: `Pagos: ${c.pagos.length}. Planificador: ${n(c.nPantallas, 'pantalla', 'pantallas')}. Bajas, Fallas y su ficha.`,
    noSupe: [faltan.length > 0 && `Lo que no está en su ficha: ${faltan.join(', ').replace(/, ([^,]*)$/, ' y $1')}.`, c.pagos.length > 0 && c.pagos.length < 3 && 'Si paga a tiempo: tiene muy pocos pagos para saberlo.'].filter(Boolean),
    accion: c.debe && c.vence != null && c.vence <= 0 ? `Escríbele hoy a ${c.nombre} por la deuda y la renovación juntas.` : c.fallas >= 3 ? 'Pregúntale cómo va el servicio antes de que le toque renovar.' : c.debe ? 'Cóbrale lo que debe antes de su próxima renovación.'
      : c.activo && c.vence != null && c.vence <= 8 && !c.cortesia ? 'Envíale el mensaje de renovación.' : !c.activo && c.bajas.length ? 'Envíale la oferta de regreso.' : c.activo && c.planes.includes('Mensual') && c.pagos.length >= 6 ? 'Ofrécele el semestral o el anual: paga cada mes sin falta.' : c.activo ? 'No necesita nada hoy.' : null,
  };
  return { texto: partes.join(' '), filas, estudio, enlaces, sugerencias: alerta && c.activo && !c.cortesia ? [`Redacta el mensaje para ${c.nombre} ${c.id}`, '¿Ha tenido fallas?'] : ['¿Cuál fue su último pago?', '¿Ha tenido fallas?'], clienteId: id };
}

// ── Calidad de los datos: lo que falta tuerce los demás análisis ────────────
async function calidad() {
  const d = await datos(), activos = d.clientes.filter(c => c.activo), falta = [];
  const revisar = (titulo, l, de, efecto, a) => { if (l.length) falta.push({ titulo, k: l.length, de, efecto, a, ejemplos: l }); };
  revisar('Activos sin teléfono', activos.filter(c => !c.telefono), activos.length, 'no se les puede escribir', '/admin/clients');
  revisar('Activos sin ciudad', activos.filter(c => !c.ciudad), activos.length, 'no entran en los análisis por ciudad', '/admin/clients');
  revisar('Activos sin "cómo llegó"', activos.filter(c => !c.canal), activos.length, 'no se sabe qué publicidad funciona', '/admin/clients');
  revisar('Pantallas sin ID de cliente', activos.filter(c => !c.id), activos.length, 'sus pagos y su ficha no se unen', '/admin/planificador');
  revisar('Activos sin plan escrito', activos.filter(c => !c.planes.length && !c.cortesia), activos.length, 'no entran en los análisis por plan', '/admin/planificador');
  revisar('Activos sin ningún pago', activos.filter(c => !c.pagos.length && !c.cortesia), activos.length, 'puede faltar registrar la venta', '/admin/payments');
  const deben = activos.filter(c => c.debe);
  revisar('Deudas sin valor', deben.filter(c => !c.montoDebe && !c.montoDebeUSD), deben.length, 'la cartera real es mayor', '/admin/planificador');
  revisar('Deudas sin fecha', deben.filter(c => !c.debeDesde), deben.length, 'no se sabe cuáles son las más viejas', '/admin/planificador');
  const anio = `${masMeses(d.hoy.slice(0, 7), -12)}`, pagos = d.pagos.filter(v => v.mes >= anio), sal = d.bajas.filter(b => b.fecha && b.fecha.slice(0, 7) >= anio);
  revisar('Pagos del último año sin medio de pago', pagos.filter(v => !v.medio), pagos.length, 'no se sabe por dónde entró', '/admin/payments');
  revisar('Pagos del último año sin cliente', pagos.filter(v => !v.cliente), pagos.length, 'no suman en ninguna ficha', '/admin/payments');
  revisar('Bajas del último año sin motivo', sal.filter(b => b.motivo.clave === 'sin_motivo'), sal.length, 'no se sabe por qué se fueron', '/admin/analisis-bajas');
  // Lo raro no es lo que falta, sino lo que está y no cuadra
  const raros = [], iguales = new Map();
  for (const v of pagos) if (v.cliente && v.fecha) { const k = [v.cliente.clave, v.fecha, v.monto, v.plan, v.cuenta].join('|'); iguales.set(k, [...(iguales.get(k) || []), v]); }
  const repetidos = [...iguales.values()].filter(l => l.length > 1).sort((x, y) => y[0].monto * (y.length - 1) - x[0].monto * (x.length - 1));
  if (repetidos.length) raros.push(fila('Pagos idénticos el mismo día', `${repetidos.length}; el mayor, ${repetidos[0][0].cliente.nombre} el ${repetidos[0][0].fecha}. Pueden ser varias pantallas o un pago anotado dos veces`, '/admin/payments'));
  const extremos = [...new Set(pagos.map(v => v.plan))].filter(k => k && k !== 'Sin plan').flatMap((k) => { const l = pagos.filter(v => v.plan === k), m = mediana(l.map(v => v.monto)); return l.length < 8 ? [] : l.filter(v => v.monto < m / 4 || v.monto > m * 6).map(v => ({ v, k, m })); });
  if (extremos.length) { const { v, k, m } = extremos.sort((x, y) => Math.abs(Math.log(y.v.monto / y.m)) - Math.abs(Math.log(x.v.monto / x.m)))[0]; raros.push(fila('Pagos con un valor extraño', `${extremos.length}; el más raro, ${cop(v.monto)} en plan ${k}, donde lo normal es ${cop(m)}`, '/admin/payments')); }
  const fuentes = `Clientes y Planificador: ${activos.length} activos. Pagos: ${pagos.length} y Bajas: ${sal.length}, del último año.`;
  if (!falta.length && raros.length) return { texto: `Revisé ${activos.length} clientes activos, ${pagos.length} pagos y ${sal.length} bajas del último año. No falta nada importante, pero hay datos que no cuadran.`, filas: raros, estudio: { fuentes, noSupe: ['Si son errores: hay que mirarlos uno por uno.'], accion: `Revisa primero esto: ${raros[0].titulo.toLowerCase()}.` } };
  if (!falta.length) return { texto: `Revisé ${activos.length} clientes activos, ${pagos.length} pagos y ${sal.length} bajas del último año y no encontré datos importantes sin llenar.` };
  falta.sort((a, b) => b.k / b.de - a.k / a.de);
  const f = falta[0];
  return {
    texto: `Revisé ${activos.length} clientes activos, ${pagos.length} pagos y ${sal.length} bajas del último año. Encontré ${n(falta.length, 'dato incompleto', 'tipos de datos incompletos')}. Lo que más falta: ${f.titulo[0].toLowerCase()}${f.titulo.slice(1)} (${porc(f.k, f.de)}%), y por eso ${f.efecto}.`,
    filas: [...falta.map(x => fila(x.titulo, `${x.k} de ${x.de} · ${x.efecto}`, x.a)), ...raros], nota: 'Complétalos cuando hables con cada cliente: mejora todos los demás análisis.',
    estudio: { fuentes, noSupe: raros.length ? ['Si los datos extraños son errores: hay que mirarlos uno por uno.'] : [], accion: `Empieza por completar esto: ${f.titulo[0].toLowerCase()}${f.titulo.slice(1)} (${f.k}).` }, sugerencias: ['Clientes sin teléfono', 'Investiga las bajas'],
  };
}

// ── El negocio: lo más llamativo de cada parte ──────────────────────────────
async function negocio(texto) {
  const d = await datos(), activos = d.clientes.filter(c => c.activo), desde = masMeses(d.hoy.slice(0, 7), -12), pagos = d.pagos.filter(v => v.mes >= desde && v.cliente), filas = [];
  const v = await ventas(texto), por = new Map();
  for (const x of pagos) por.set(x.cliente, (por.get(x.cliente) || 0) + x.monto);
  const orden = [...por].sort((a, b) => b[1] - a[1]), total = suma(orden, x => x[1]), k = Math.max(1, Math.ceil(orden.length / 10));
  if (orden.length >= 10) filas.push(fila('Dependencia de pocos clientes', `el 10% que más paga (${k}) pone el ${porc(suma(orden.slice(0, k), x => x[1]), total)}% del ingreso`));
  const riesgo = orden.slice(0, Math.max(k, 10)).filter(([c]) => c.activo && !c.cortesia && c.vence != null && c.vence <= 8);
  for (const [c, m] of riesgo.slice(0, 4)) filas.push(fila(`Cuidar a ${c.nombre}`, `${vence(c.vence)} · pagó ${cop(m)} en el año`, ruta(c.id)));
  const fallan = activos.filter(c => c.fallas >= 2).sort((a, b) => b.fallas - a.fallas);
  if (fallan.length) filas.push(fila('Clientes con 2 fallas o más', `${fallan.length}; el que más, ${fallan[0].nombre} con ${fallan[0].fallas}`, ruta(fallan[0].id)));
  const mens = activos.filter(c => c.planes.includes('Mensual') && c.pagos.length >= 6 && !c.cortesia);
  if (mens.length) filas.push(fila('Mensuales fieles', `${mens.length} con 6 pagos o más: ofréceles semestral o anual`));
  const refieren = d.clientes.filter(c => c.refirio > 0).sort((a, b) => b.refirio - a.refirio);
  if (refieren.length) filas.push(fila('Quien más te recomienda', `${refieren[0].nombre}, ${n(refieren[0].refirio, 'cliente', 'clientes')}`, ruta(refieren[0].id)));
  const sinTel = activos.filter(c => !c.telefono).length;
  if (sinTel) filas.push(fila('Activos sin teléfono', String(sinTel), '/admin/clients'));
  return { texto: `${mayus(v.texto)}${riesgo.length ? ` Ojo: ${n(riesgo.length, 'cliente de los que más pagan está', 'clientes de los que más pagan están')} por vencer o vencido${riesgo.length === 1 ? '' : 's'}.` : ''}`, filas,
    estudio: {
      fuentes: `${v.estudio ? `${v.estudio.fuentes} ` : ''}Pagos de 12 meses: ${pagos.length}, de ${n(orden.length, 'cliente', 'clientes')}. Fallas del último año.`,
      noSupe: [...(v.estudio?.noSupe || ['Cómo van las ventas de un mes al otro: faltan pagos para comparar.']), 'La ganancia después de gastos fijos: está en Gastos y Metas.'],
      accion: riesgo.length ? `Asegura primero a ${riesgo[0][0].nombre}: pagó ${cop(riesgo[0][1])} en el año y ${vence(riesgo[0][0].vence)}.` : v.estudio?.accion || 'Registra los pagos que falten: sin ellos no se puede ver cómo va el negocio.',
    }, enlaces: [{ texto: 'Abrir Dashboard', a: '/admin' }], sugerencias: ['Investiga las ventas', 'Investiga las bajas', 'Revisa qué datos faltan'] };
}

const INVESTIGA = /\b(investig\w*|averigu\w*|indaga\w*|profundiz\w*|a fondo|en detalle|al detalle|examin\w*|estudi(a|ar|ame|o)\b|analiz\w*|analisis|hallazgos?|patron(es)?)\b/;
const CALIDAD = /\b(datos|informacion|registros|fichas)\b.*\b(falta\w*|incomplet\w*|errores|mal|vaci[oa]s|sin llenar|inconsisten\w*)\b|\b(falta\w*|incomplet\w*|inconsisten\w*)\b.*\b(datos|informacion|registros|fichas)\b|\b(revisa\w*|calidad de|investig\w*) (los |mis )?datos\b/;
const PATRON_BAJAS = /\bque tienen en comun\b|\b(quien(es)?|que clientes) (se )?(pueden?|podrian?|van?) (a )?(ir|irse|cancelar|retirar\w*)\b|\bclientes? en riesgo\b|\briesgo de (irse|perder\w*|cancelar)\b/;

const temaDe = (texto, { esCliente }) => {
  const t = plano(texto);
  if (!esCliente && CALIDAD.test(t)) return 'calidad';
  if (!esCliente && PATRON_BAJAS.test(t)) return 'bajas';
  if (!INVESTIGA.test(t)) return null;
  // "investiga qué clientes deben" pide esa lista, no un estudio del negocio
  if (!esCliente && /\b(que|cuantos|cuales) clientes\b|\bclientes (que|con|de|sin)\b/.test(t)) return null;
  if (esCliente) return 'cliente';
  if (/\b(bajas?|se (van|fueron)|cancel\w*|perdid\w*|perdi|retencion|retir\w*|riesgo)\b/.test(t)) return 'bajas';
  if (/\b(vent\w*|vend\w*|ingres\w*|pagos?|plata|dinero|renovaciones)\b/.test(t)) return 'ventas';
  if (/\b(negocio|empresa|todo|clientes?|crm|hallazgos?|patron(es)?)\b/.test(t) || t.split(' ').length <= 3) return 'negocio';
  return null;
};
async function investigar(texto, { clienteId, tema } = {}) {
  if (clienteId) return cliente(clienteId);
  return ({ calidad, bajas, ventas }[tema] || negocio)(texto);
}

module.exports = { investigar, temaDe };
