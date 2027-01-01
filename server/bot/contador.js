// Chiki como analista financiero y contador: saca conclusiones, arma el estado de
// resultados, los indicadores, un balance parcial y escenarios de caja. Todo sale
// de los mismos servicios de Análisis Financiero y Gastos y Metas; las varas con
// que se juzga cada cifra están en VARAS y se dicen en la respuesta. Lo que no se
// puede saber con lo registrado (patrimonio, impuestos) se dice, no se inventa.
const { analisisFinanciero } = require('../services/finanzas');
const { planFinanciero, gastosDelMes, masMeses } = require('../services/planFinanciero');
const { indicadoresOperacion } = require('../services/dashboardOperacion');
const { inventario } = require('../services/inventario');
const { enCache } = require('../utils/cacheDashboard');
const { mesesCorridos } = require('../utils/corridos');
const { todayStr } = require('../utils/dateUtils');
const { datos } = require('./perfiles');
const { periodoDe, enPeriodo, nombreMes } = require('./entidades');
const { plano, cop, usd, deuda, ruta } = require('./texto');

const FINANCIERO = { texto: 'Abrir Análisis Financiero', a: '/admin/analisis-financiero' }, GASTOS = { texto: 'Abrir Gastos y Metas', a: '/admin/gastos-y-metas' };
const CAMPOS = ['ingLicencias', 'ingEquipos', 'recargas', 'impuesto', 'costoEquipos', 'ingresos', 'costos', 'ganancia'];
// Hasta dónde una cifra está bien y desde dónde es un problema. Son guías para
// este negocio, no una norma contable.
const VARAS = { margen: [60, 40], cobertura: [1.5, 1], crecimiento: [0, -10], cartera: [15, 50], dependencia: [10, 20] };

const plan = () => enCache('plan-financiero', () => planFinanciero());
const operacion = () => enCache('operacion', () => indicadoresOperacion());
const suma = (l, k) => l.reduce((s, m) => s + (Number(m[k]) || 0), 0);
const total = (l) => Object.fromEntries(CAMPOS.map(k => [k, suma(l, k)]));
const num = (v, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');
const pct = (v) => `${num(v)}%`;
const signo = (v) => `${v < 0 ? '-' : ''}${cop(Math.abs(v))}`;
const parte = (a, b) => (b > 0 ? (a / b) * 100 : null);
const cambio = (a, b) => (b > 0 ? ((a - b) / b) * 100 : null);
const mayus = (t) => t[0].toUpperCase() + t.slice(1);
const verDia = (f) => String(f || '').slice(0, 10).split('-').reverse().join('-');
const fila = (titulo, detalle, a) => ({ titulo, detalle, a });
// Licencias vendidas sin ninguna recarga anotada: ese costo falta, y su ganancia no sirve para comparar
const sinCosto = (x) => x.ingLicencias > 0 && !(x.recargas > 0);
const SIN_RECARGAS = 'Si la ganancia mejoró frente al período anterior: ahí no hay recargas registradas, así que solo comparo ingresos.';
const movio = (v) => (Math.abs(v) < 0.05 ? 'quedaron iguales' : `${v > 0 ? 'subieron' : 'bajaron'} ${pct(Math.abs(v))}`);
// `alto`: más es mejor. Sin él, menos es mejor.
const nivel = (v, [bien, mal], alto = true) => (alto ? (v >= bien ? 'bien' : v >= mal ? 'ojo' : 'mal') : (v < bien ? 'bien' : v < mal ? 'ojo' : 'mal'));

// Lo que comparten las respuestas: los últimos 12 meses hasta hoy, los 12 de antes
// y lo que queda después de gastos fijos en los meses que los tienen registrados
async function base() {
  const [f, p, op] = await Promise.all([analisisFinanciero({}), plan(), operacion()]);
  const corridos = mesesCorridos(f.serie, CAMPOS, todayStr().slice(0, 7)), l = corridos.slice(-12);
  const cerrados = p.meses.filter(m => !m.parcial), conGastos = cerrados.length ? cerrados : p.meses;
  return { f, p, op, meses: l.length, a: total(l), b: corridos.length >= 24 ? total(corridos.slice(-24, -12)) : null, conGastos, neto: suma(conGastos, 'real'), ingNeto: suma(conGastos, 'ingresos') };
}
const SIN_DATOS = { texto: 'Aún no hay ventas ni costos registrados para sacar conclusiones.', enlaces: [FINANCIERO] };
// Quién pesa más en lo que entró por licencias en el último año
async function mayorCliente() {
  const d = await datos(), desde = masMeses(d.hoy.slice(0, 7), -11), l = d.pagos.filter(v => v.mes >= desde), por = new Map();
  for (const v of l) if (v.cliente) por.set(v.cliente, (por.get(v.cliente) || 0) + v.monto);
  const [c, monto] = [...por].sort((x, y) => y[1] - x[1])[0] || [];
  return c && por.size >= 5 ? { c, monto, pct: parte(monto, suma(l, 'monto')) } : null;
}
// Ventas al mes de los últimos 3 meses cerrados frente a lo que cuesta sostener el negocio
const cobertura = (p) => (p.equilibrio && p.referencia.promedio3 ? p.referencia.promedio3 / p.equilibrio : null);

// ── Conclusiones ─────────────────────────────────────────────────────────
const ESTADO = { mal: 'atención', ojo: 'con cuidado', bien: 'bien' }, ORDEN = { mal: 0, ojo: 1, bien: 2 };
async function conclusiones() {
  const { f, p, op, meses, a, b, conGastos, neto, ingNeto } = await base();
  if (!a.ingresos) return SIN_DATOS;
  const l = [], noSupe = [], poner = (tono, titulo, detalle, accion) => l.push({ tono, titulo, detalle, accion });
  const mb = parte(a.ganancia, a.ingresos), mn = parte(neto, ingNeto);

  poner(nivel(mb, VARAS.margen), 'Rentabilidad', `De cada $100 que entran quedan $${num(mb, 0)} después de recargas y equipos${mn == null || !p.gastoMensual ? '' : `, y $${num(mn, 0)} después de gastos fijos`}.`, 'Revisa el precio del plan que menos margen deja y las pantallas libres que ya pagaste.');
  if (mn != null && neto < 0) poner('mal', 'Resultado final', `Después de gastos fijos se perdieron ${cop(-neto)} en ${conGastos.length === 1 ? nombreMes(conGastos[0].mes) : `los ${conGastos.length} meses con gastos registrados`}.`, 'Baja el gasto fijo más grande o vende hasta pasar el punto de equilibrio.');

  if (b?.ingresos) {
    const vi = cambio(a.ingresos, b.ingresos), falta = sinCosto(b), vc = falta ? null : cambio(a.costos, b.costos), menos = !falta && a.ganancia < b.ganancia, t = nivel(vi, VARAS.crecimiento);
    poner(t === 'bien' && menos ? 'ojo' : t, 'Crecimiento', `Los ingresos ${movio(vi)} frente a los 12 meses anteriores${vc == null ? '' : ` y los costos ${movio(vc)}`}.${falta ? '' : ` La ganancia pasó de ${signo(b.ganancia)} a ${signo(a.ganancia)}.`}`,
      vi < 0 ? 'Recupera ingresos: escríbeles primero a los clientes vencidos y a los que se fueron.' : 'Cuida el costo: entra más, pero queda menos que hace un año.');
    if (falta) noSupe.push(SIN_RECARGAS);
  } else noSupe.push('Si el negocio crece de un año a otro: hacen falta 24 meses de historia.');

  const c = cobertura(p);
  if (c != null) poner(nivel(c, VARAS.cobertura), 'Punto de equilibrio', `Vendes ${num(c)} veces lo necesario para cubrir los gastos fijos: ${cop(p.referencia.promedio3)} al mes en promedio, y necesitas ${cop(p.equilibrio)}.`, `Vende al menos ${cop(Math.max(0, p.equilibrio - p.referencia.promedio3))} más al mes, o baja gastos fijos, para no perder.`);
  else if (!p.gastoMensual) noSupe.push('Cuánto queda de verdad: no hay gastos fijos registrados en Gastos y Metas (internet, sueldos, publicidad).');

  const k = p.caja;
  if (k.saldo) {
    const roja = k.primeraEnRojo;
    poner(roja ? 'mal' : 'bien', 'Caja', roja ? `A este ritmo la caja no alcanza desde la semana del ${verDia(roja)}.` : `La caja alcanza en los próximos ${k.dias} días. El punto más bajo sería de ${signo(k.peorSemana.saldo)}, en la semana del ${verDia(k.peorSemana.desde)}.`, 'Cobra lo que te deben y adelanta renovaciones antes de esa semana.');
  } else noSupe.push('Si la caja alcanza: falta escribir cuánto dinero tienes hoy en Gastos y Metas.');

  const mensual = a.ingresos / meses, debe = op.deuda, cartera = parte(debe.cop, mensual);
  if (debe.cop || debe.usd) poner(nivel(cartera, VARAS.cartera, false), 'Cartera', `Te deben ${deuda(debe.cop, debe.usd)}${debe.cop ? `: los pesos equivalen al ${pct(cartera)} de un mes de ventas` : ''}.`, `Cobra la cartera: ${debe.clientes === 1 ? 'es 1 cliente' : `son ${debe.clientes} clientes`}.`);

  const m = await mayorCliente();
  if (m) poner(nivel(m.pct, VARAS.dependencia, false), 'Dependencia', `${m.c.nombre} es quien más pesa: ${pct(m.pct)} de lo que entró por licencias en 12 meses.`, `Asegura a ${m.c.nombre}: si se va, los ingresos bajan ${pct(m.pct)}.`);

  const servir = f.distribuido.porServir;
  l.sort((x, y) => ORDEN[x.tono] - ORDEN[y.tono]);
  const mal = l.filter(x => x.tono === 'mal'), ojo = l.filter(x => x.tono === 'ojo'), nombres = (g) => g.map(x => x.titulo.toLowerCase()).join(', ');
  const gana = mn != null && p.gastoMensual ? neto > 0 : a.ganancia > 0;
  if (f.equiposSinCosto.sinCosto) noSupe.push(`La ganancia exacta de los equipos: a ${f.equiposSinCosto.sinCosto} de ${f.equiposSinCosto.total} ventas les falta el costo.`);
  return {
    texto: `El negocio ${gana ? 'es rentable' : 'está perdiendo dinero'}: en ${meses === 1 ? 'el último mes' : `los últimos ${meses} meses`}, hasta hoy, entraron ${cop(a.ingresos)} y quedaron ${signo(a.ganancia)} antes de gastos fijos. `
      + (mal.length ? `Lo que pide atención: ${nombres(mal)}.` : ojo.length ? `No hay nada grave; mira con cuidado: ${nombres(ojo)}.` : 'Todo lo que pude medir está bien.'),
    filas: [...l.map(x => fila(`${x.titulo}: ${ESTADO[x.tono]}`, x.detalle)), ...(servir ? [fila('Dinero que aún debes en servicio', `${cop(servir)} ya cobrados son de meses que faltan por dar. No los cuentes como ganancia libre.`)] : [])],
    nota: `Mido así: margen sano desde ${VARAS.margen[0]}%, ventas de ${num(VARAS.cobertura[0])} veces el punto de equilibrio y ningún cliente con más del ${VARAS.dependencia[0]}%. Son guías, no una norma contable.`,
    estudio: {
      fuentes: `Análisis Financiero: ${meses} ${meses === 1 ? 'mes' : 'meses'} de ventas, recargas y equipos. Gastos y Metas: ${p.gastos.length} ${p.gastos.length === 1 ? 'gasto registrado' : 'gastos registrados'}. Planificador: cartera de hoy.`,
      noSupe, accion: (mal[0] || ojo[0])?.accion || 'Sigue igual y revisa estas cifras cada mes: hoy no hay una alerta financiera.',
    },
    enlaces: [FINANCIERO, GASTOS], sugerencias: ['Estado de resultados', 'Indicadores financieros', 'Escenarios de caja'],
  };
}

// ── Estado de resultados ─────────────────────────────────────────────────
async function estadoResultados(texto) {
  const f = await analisisFinanciero({}), { gastos } = await plan(), hoy = todayStr().slice(0, 7), q = periodoDe(texto);
  const porDias = q.dicho && q.tipo === 'dias', suelto = !q.dicho;
  // Los costos se guardan por mes: una semana o un día se contestan con el mes en curso
  const r = porDias ? { desde: hoy, hasta: hoy, nombre: nombreMes(hoy) } : q;
  const corridos = suelto ? mesesCorridos(f.serie, CAMPOS, hoy) : null;
  const l = suelto ? corridos.slice(-12) : f.serie.filter(m => enPeriodo(r, m.mes) && m.mes <= hoy);
  const cuando = suelto ? `los últimos ${l.length} meses, hasta hoy` : `${r.nombre}${l.some(m => m.mes === hoy) && !/hasta hoy/.test(r.nombre) ? ', hasta hoy' : ''}`;
  if (!l.length || !(suma(l, 'ingresos') || suma(l, 'costos'))) return { texto: `No hay movimientos registrados en ${cuando}.`, enlaces: [FINANCIERO] };
  const x = total(l);

  // Los mismos meses un año antes; el que va en curso, hasta el mismo día
  const antes = suelto ? (corridos.length >= 24 ? corridos.slice(-24, -12) : [])
    : l.map(m => { const v = f.serie.find(s => s.mes === masMeses(m.mes, -12)); return v && (m.mes === hoy ? v.alDia : v); });
  const y = antes.length === l.length && antes.every(Boolean) ? total(antes) : null;

  // Gastos fijos: solo si están registrados desde el primer mes; si no, el neto sería falso
  const inicio = gastos.map(g => g.desde).sort()[0], completos = inicio && inicio <= l[0].mes;
  const fijos = completos ? l.reduce((s, m) => s + gastosDelMes(gastos, m.mes), 0) : null, neto = completos ? x.ganancia - fijos : null;
  const con = (v) => `${signo(v)}${x.ingresos > 0 ? ` · ${pct(parte(v, x.ingresos))} de las ventas` : ''}`;
  const vi = y && cambio(x.ingresos, y.ingresos);
  return {
    texto: `En ${cuando}${/hasta hoy$/.test(cuando) ? ',' : ''} entraron ${cop(x.ingresos)}, los costos fueron ${cop(x.costos)} y la ganancia bruta ${signo(x.ganancia)}.${neto == null ? '' : ` Después de ${cop(fijos)} de gastos fijos ${neto >= 0 ? `quedaron ${cop(neto)}` : `se perdieron ${cop(-neto)}`}.`}${vi == null ? '' : ` Las ventas ${movio(vi)} frente a ${suelto ? 'los 12 meses anteriores' : 'lo mismo del año anterior'}${sinCosto(y) ? '. Entonces no había recargas registradas, así que no comparo la ganancia' : `, y la ganancia bruta era de ${signo(y.ganancia)}`}.`}${porDias ? ' Los costos se guardan por mes: te muestro el mes en curso.' : ''}`,
    filas: [
      fila('Ventas de licencias', cop(x.ingLicencias)), fila('Ventas de equipos', cop(x.ingEquipos)), fila('Total de ingresos', cop(x.ingresos)),
      fila('Recargas de créditos', con(x.recargas)), fila('Impuesto 4x1000', con(x.impuesto)), fila('Costo de los equipos vendidos', con(x.costoEquipos)),
      fila('Ganancia bruta', con(x.ganancia)), ...(neto == null ? [] : [fila('Gastos fijos', con(fijos)), fila('Resultado del período', con(neto))]),
    ],
    nota: `Cuenta el dinero cuando entra, no cuando se presta el servicio. No descuenta impuestos de renta ni IVA.${neto != null && l.some(m => m.mes === hoy) ? ' El mes en curso lleva los gastos del mes completo.' : ''}`,
    ...(neto == null ? { estudio: { fuentes: `Análisis Financiero: ${l.length} ${l.length === 1 ? 'mes' : 'meses'} de ventas, recargas y equipos.`, noSupe: [inicio ? `El resultado después de gastos fijos: están registrados desde ${nombreMes(inicio)} y el período empieza antes.` : 'El resultado después de gastos fijos: no hay ninguno registrado en Gastos y Metas.'], accion: inicio ? 'Si pagabas gastos antes de esa fecha, cámbiales el mes de inicio en Gastos y Metas.' : 'Registra tus gastos fijos en Gastos y Metas: sin ellos no se sabe cuánto queda de verdad.' } } : {}),
    enlaces: [FINANCIERO, GASTOS], sugerencias: ['Dame conclusiones financieras', 'Estado de resultados del año pasado', 'Indicadores financieros'],
  };
}

// ── Indicadores ──────────────────────────────────────────────────────────
async function indicadores(texto) {
  const { p, op, meses, a, b, neto, ingNeto } = await base();
  if (!a.ingresos) return SIN_DATOS;
  const mb = parte(a.ganancia, a.ingresos), mbAntes = b && !sinCosto(b) && parte(b.ganancia, b.ingresos), mn = p.gastoMensual ? parte(neto, ingNeto) : null, c = cobertura(p), m = await mayorCliente();
  const lee = (v, vara, alto) => ESTADO[nivel(v, vara, alto)], cartera = op.deuda.cop / (a.ingresos / 365), salidas = p.caja.totales.sale / (p.caja.dias / 30), reserva = p.caja.saldo && salidas > 0 ? p.caja.saldo.monto / salidas : null;
  // Si pide uno, se contesta ese; los demás van en la lista
  const t = plano(texto), pide = /\bliquidez\b/.test(t) ? (reserva == null ? 'Para medir tu liquidez falta saber cuánto dinero tienes hoy y qué pagos vienen: escríbelos en Gastos y Metas.' : `Tu caja aguantaría ${num(reserva)} meses de gastos y recargas sin que entre nada: es ${reserva < 1 ? 'poca reserva' : 'una reserva aceptable'}.`)
    : /\bneto\b/.test(t) ? (mn == null ? 'El margen neto no lo sé todavía: faltan los gastos fijos en Gastos y Metas.' : `Tu margen neto es de ${pct(mn)}: de cada $100 que entran quedan $${num(mn, 0)} después de recargas, equipos y gastos fijos.`) : null;
  return {
    texto: pide || `Tu margen bruto es de ${pct(mb)}${!mbAntes ? '' : `, ${Math.abs(mb - mbAntes) < 0.05 ? 'igual que' : `${num(Math.abs(mb - mbAntes))} puntos ${mb > mbAntes ? 'más' : 'menos'} que`} hace un año`}${mn == null ? '' : `, y el neto, de ${pct(mn)}`}. Son los indicadores que se pueden sacar con lo que registras.`,
    filas: [
      fila('Margen bruto', `${pct(mb)}, ${lee(mb, VARAS.margen)} · lo que queda después de recargas y equipos`),
      ...(mn == null ? [] : [fila('Margen neto', `${pct(mn)} · lo que queda después de gastos fijos`)]),
      ...(a.costos > 0 ? [fila('Ganancia por cada $1 de costo', `$${num(a.ganancia / a.costos, 2)}`)] : []),
      ...(b?.ingresos ? [fila('Crecimiento de ingresos', `${pct(cambio(a.ingresos, b.ingresos))} frente a los 12 meses anteriores, ${lee(cambio(a.ingresos, b.ingresos), VARAS.crecimiento)}`)] : []),
      ...(c == null ? [] : [fila('Cobertura de gastos fijos', `vendes ${num(c)} veces el punto de equilibrio, ${lee(c, VARAS.cobertura)}`)]),
      ...(reserva == null ? [] : [fila('Meses de reserva en caja', `${num(reserva)} · lo que aguantaría la caja sin que entre nada`)]),
      fila('Días de venta por cobrar', `${num(cartera)}${op.deuda.usd ? ` · aparte hay ${usd(op.deuda.usd)}` : ''}`),
      ...(m ? [fila('Peso del cliente más grande', `${pct(m.pct)}, ${lee(m.pct, VARAS.dependencia, false)} · ${m.c.nombre}`, ruta(m.c.id))] : []),
    ],
    estudio: {
      fuentes: `Análisis Financiero (${meses} ${meses === 1 ? 'mes' : 'meses'}, hasta hoy), Gastos y Metas y la cartera del Planificador.`,
      noSupe: [b && sinCosto(b) && SIN_RECARGAS, mn == null && 'El margen neto: faltan los gastos fijos.', reserva == null && 'Los meses de reserva: falta escribir cuánto dinero hay en caja.', 'Endeudamiento y rentabilidad del patrimonio: la aplicación no guarda préstamos ni bienes.'].filter(Boolean),
      accion: mn == null ? 'Registra tus gastos fijos para conocer el margen neto.' : reserva == null ? 'Escribe cuánto dinero tienes hoy en Gastos y Metas para medir tu reserva.' : reserva < 1 ? 'Junta una reserva de al menos un mes de gastos y recargas.' : 'Compara estos indicadores el mes que viene: lo que importa es hacia dónde se mueven.',
    },
    enlaces: [FINANCIERO, GASTOS], sugerencias: ['Dame conclusiones financieras', 'Estado de resultados', '¿Qué es el margen neto?'],
  };
}

// ── Balance parcial ──────────────────────────────────────────────────────
async function balance() {
  const [f, p, op, inv] = await Promise.all([analisisFinanciero({}), plan(), operacion(), inventario()]), s = p.caja.saldo;
  const servir = f.distribuido.porServir, bodega = suma(inv.filter(i => i.situacion === 'En Bodega'), 'costoTotal');
  return {
    texto: 'Un balance general completo no lo puedo hacer: faltan préstamos, bienes y lo que hay en los bancos. Esto es lo que sí está registrado hoy.',
    filas: [
      fila('Tienes: caja', s ? `${cop(s.monto)}, anotada el ${verDia(s.fecha)}` : 'sin registrar'),
      fila('Tienes: por cobrar a clientes', deuda(op.deuda.cop, op.deuda.usd) || cop(0)),
      fila('Tienes: equipos en bodega, al costo', cop(bodega)),
      fila('Debes: servicio ya cobrado', `${cop(servir)} de meses que faltan por dar`),
    ],
    nota: 'No resto lo uno de lo otro: sin las deudas y los bienes, ese total sería falso.',
    enlaces: [GASTOS, FINANCIERO], sugerencias: ['Estado de resultados', '¿Cuánto capital tengo en bodega?', '¿Quién me debe?'],
  };
}

// ── Escenarios de caja ───────────────────────────────────────────────────
const BAJON = 0.8;
async function escenarios() {
  const { caja: k } = await plan(), t = k.totales, inicial = k.saldo?.monto || 0;
  if (!t.posible && !t.sale) return { texto: `No hay renovaciones ni gastos esperados en los próximos ${k.dias} días para armar escenarios.`, enlaces: [GASTOS] };
  const casos = [['Si renuevan menos', Math.round(t.entra * BAJON), 'entra 20% menos de lo esperado'], ['Lo esperado', t.entra, k.renovacion.tasa == null ? 'sin historia para calcular cuántos renuevan' : `renueva el ${k.renovacion.tasa}%, como en el último año`], ['Si renuevan todos', t.posible, 'nadie se va']].map(([titulo, entra, por]) => ({ titulo, entra, por, fin: inicial + entra - t.sale }));
  const [bajo, , alto] = casos, donde = (v) => (k.saldo ? `terminarías con ${signo(v)}` : `el movimiento sería de ${signo(v)}`);
  return {
    texto: `En los próximos ${k.dias} días ${donde(casos[1].fin)}. En el peor caso, ${signo(bajo.fin)}; si renuevan todos, ${signo(alto.fin)}. Las salidas esperadas son ${cop(t.sale)}: ${cop(t.recargas)} de recargas y ${cop(t.gastos)} de gastos.`,
    filas: casos.map(c => fila(c.titulo, `entran ${cop(c.entra)}, queda ${signo(c.fin)} · ${c.por}`)),
    nota: 'Es una cuenta con lo que vence, no un pronóstico: no suma ventas nuevas, equipos, deudas ni clientes ya vencidos.',
    estudio: { fuentes: `Gastos y Metas: renovaciones, gastos y recargas de ${k.dias} días${k.renovacion.casos ? `, con ${k.renovacion.casos} vencimientos del último año` : ''}.`, noSupe: k.saldo ? [] : ['En cuánto terminaría la caja: falta escribir cuánto dinero tienes hoy.'],
      accion: bajo.fin < 0 ? `Asegura las renovaciones: si entra 20% menos, ${k.saldo ? `faltarían ${cop(-bajo.fin)}` : 'saldría más dinero del que entra'}.` : 'Aun con menos renovaciones alcanza: recuérdales a tiempo a los que vencen y mantén los gastos.' },
    enlaces: [GASTOS], sugerencias: ['¿Me alcanza la caja?', '¿Cuánto puedo retirar?', '¿Quién vence esta semana?'],
  };
}

// ── ¿Cuánto puedo sacar? ─────────────────────────────────────────────────
async function retiro() {
  const p = await plan(), k = p.caja;
  if (!k.saldo) return { texto: 'Para decirte cuánto puedes sacar necesito saber cuánto dinero tienes hoy. Escríbelo en Gastos y Metas, en “¿Cuánto dinero tienes hoy para el negocio?”.', enlaces: [GASTOS], sugerencias: ['¿Cuánto me quedó el mes pasado después de gastos?'] };
  const bajo = Math.min(k.saldo.monto, k.peorSemana.saldo), libre = Math.max(0, bajo - p.gastoMensual);
  return {
    texto: libre > 0 ? `Podrías sacar hasta ${cop(libre)} sin que la caja quede en rojo en los próximos ${k.dias} días, dejando un mes de gastos fijos de reserva.` : `Por ahora no conviene sacar dinero: el punto más bajo de la caja sería de ${signo(bajo)}${p.gastoMensual ? ` y un mes de gastos fijos vale ${cop(p.gastoMensual)}` : ''}.`,
    filas: [fila('Caja anotada', `${cop(k.saldo.monto)}, del ${verDia(k.saldo.fecha)}`), fila(`Punto más bajo en ${k.dias} días`, `${signo(bajo)}`), fila('Reserva de un mes de gastos fijos', p.gastoMensual ? cop(p.gastoMensual) : 'sin gastos registrados')],
    nota: 'Es una cuenta con lo registrado: si la caja anotada está vieja, actualízala primero. La decisión es tuya y de tu contador.', enlaces: [GASTOS], sugerencias: ['Escenarios de caja', '¿Cuáles son mis gastos fijos?'],
  };
}

// ── ¿Qué gasto puedo recortar? ───────────────────────────────────────────
async function recortes() {
  const [{ a, meses }, p] = [await base(), await plan()], mes = p.mes;
  const fijos = p.gastos.filter(g => g.cadaMeses && g.desde <= mes && (!g.hasta || g.hasta >= mes)).map(g => ({ t: g.nombre, v: g.monto / g.cadaMeses }));
  const l = [...fijos, { t: 'Recargas de créditos', v: (a.recargas + a.impuesto) / (meses || 1) }].filter(x => x.v > 0).sort((x, y) => y.v - x.v), todo = suma(l, 'v');
  if (!l.length) return { texto: 'No hay gastos ni recargas registrados para revisar.', enlaces: [GASTOS] };
  const g = fijos.sort((x, y) => y.v - x.v)[0];
  return {
    texto: `Lo que más pesa cada mes es ${l[0].t.toLowerCase()}: ${cop(l[0].v)}, el ${pct(parte(l[0].v, todo))} de lo que sale.${g ? ` Entre los gastos fijos, ${g.t.toLowerCase()}: ${cop(g.v)}. Bajarlo 10% te deja ${cop(g.v * 1.2)} más al año.` : ' No hay gastos fijos registrados.'} Cuál sobra solo lo sabes tú.`,
    filas: l.map(x => fila(x.t, `${cop(x.v)} al mes · ${pct(parte(x.v, todo))}`)), enlaces: [GASTOS], sugerencias: ['¿Cuánto cuesta cada pantalla?', '¿Hay pantallas libres?'],
  };
}

// ── Impuestos: no se calculan ────────────────────────────────────────────
async function impuestos() {
  const f = await analisisFinanciero({}), anio = todayStr().slice(0, 4), de = (y) => total(f.serie.filter(m => m.anio === String(y))), x = de(anio), y = de(anio - 1);
  return {
    texto: 'No calculo IVA, renta ni retenciones: dependen de tu régimen y de topes que cambian cada año, y un dato equivocado te puede costar una sanción. Eso lo define tu contador o la DIAN. Estas son las cifras que te va a pedir:',
    filas: [fila(`Ingresos de ${anio}, hasta hoy`, cop(x.ingresos)), fila(`Costos de ${anio}, hasta hoy`, cop(x.costos)), fila(`4x1000 de las recargas en ${anio}`, cop(x.impuesto)), fila(`Ingresos de ${anio - 1}`, cop(y.ingresos)), fila(`Costos de ${anio - 1}`, cop(y.costos))],
    enlaces: [FINANCIERO], sugerencias: [`Estado de resultados de ${anio - 1}`, 'Estado de resultados'],
  };
}

// Qué pide el mensaje; null si nada de esto. "¿qué es…?" lo explica guia.js
function contadorDe(t) {
  const dice = (re) => re.test(t);
  if (dice(/^(y )?que (es|son|significa|quiere decir)\b|\bdiferencia (hay )?entre\b|\b(gra[fp]ic\w*|donde (veo|esta|encuentro))\b/)) return null;
  if (dice(/\b(iva|dian|rete ?fuente|retencion en la fuente|declaracion de renta|impuesto de renta|industria y comercio|ica|regimen (simple|comun|ordinario|simplificado))\b|\bdeclarar\b.*\b(renta|impuestos?)\b|\bimpuestos\b.*\b(pag\w*|deb\w*|toca\w*|declar\w*)\b|\b(pag\w*|deb\w*|toca\w*|declar\w*)\b.*\bimpuestos\b/) && !dice(/\b(4 ?x ?1000|cuatro por mil)\b/)) return 'impuestos';
  if (dice(/\bbalance (general|contable|financiero|de situacion)\b|\bmis? (activos y pasivos|patrimonio|pasivos)\b|\bactivos y pasivos\b|\bpatrimonio\b/)) return 'balance';
  if (dice(/\b(estados? de (resultados?|perdidas|ganancias)|perdidas y ganancias|ganancias y perdidas|p ?y ?g|p&g)\b/)) return 'estado_resultados';
  if (dice(/\bcuant[oa]\b.*\b(4 ?x ?1000|cuatro por mil)\b/)) return 'costos';
  // Un resumen de un mes o un año es su estado de resultados
  if (dice(/\b(resumen|informe|reporte|balance) (financiero|economico|contable)\b/) && periodoDe(t).dicho) return 'estado_resultados';
  if (dice(/\b(cuanto|que tanto|cuanta plata) (me |nos )?(puedo|podemos|podria|podriamos|deberia) (sacar|retirar|gastarme|pagarme|pagar de sueldo|ponerme de sueldo|coger)\b|\b(puedo|podria) (sacar|retirar|pagarme)\b.*\b(plata|dinero|sueldo|ganancias?|caja)\b|\b(que|cuanto) sueldo (me )?(puedo|podria)\b/)) return 'retiro';
  if (dice(/\b(recort\w*|reduc\w*|bajar|ahorr\w*|sobra\w*)\b.*\b(gastos?|costos?)\b|\bgastos?\b.*\b(recort\w*|reduc\w*|bajar|quitar|ahorr\w*|sobra\w*|innecesari\w*)\b|\ben que (puedo|podria|podemos) ahorrar\b/)) return 'recortes';
  if (dice(/\bescenarios?\b.*\b(caja|financier\w*|econom\w*|ingresos?|plata|negocio)\b|^(y )?(dame |muestrame |haz )?(los |tres |3 )?escenarios$|\b(mejor|peor) (caso|escenario)\b|\bproyecci?on\w*\b.*\b(ingresos?|ventas?|financier\w*|finanzas|negocio)\b(?!.*\b(ano|anual)\b)|\bproyecta\w*\b.*\b(ingresos?|ventas?|finanzas)\b/)) return 'escenarios';
  if (dice(/\b(presupuesto|presupuestad\w*)\b.*\b(real|cumpl\w*|contra|vs)\b|\bcumpl\w*\b.*\bpresupuesto\b/)) return 'metas';
  if (dice(/\b(indicadores|razones|ratios?|metricas|kpis?) (financier[oa]s?|contables?|economic[oa]s?|del negocio)\b|\bmi liquidez\b|\bliquidez\b.*\b(tengo|negocio|hay)\b|\bque liquidez\b|\bmargen neto\b/)) return 'indicadores';
  const de = '(financier[oa]s?|economic[oa]s?|contables?|finanzas)';
  if (dice(new RegExp(`\\b(conclusion(es)?|concluy\\w*|diagnostic\\w*|informes?|reportes?|resumen|analisis|analiza\\w*|lectura|evalua\\w*|opin\\w*|recomend\\w*|recomiend\\w*|consejos?|salud|situacion|estado|revis\\w*|hallazgos?|mejorar|hablame|explicame)\\b.*\\b${de}\\b|\\bcomo (estan|van|vamos|estamos|andan)\\b.*\\bfinan\\w*`)) && !dice(/\b(analisis financiero)\b.*\b(pagina|abrir|abre|sirve)\b|^(abre|abrir|ve a|ir a|explicame) (el |la pagina (de )?)?analisis financiero$/)) return 'conclusiones';
  if (dice(/^(dame |saca |sacame |haz |genera |generame |hazme )?(las |tus |unas )?conclusiones( del negocio| del mes| del ano)?$|\bque concluyes\b|\b(contador|contadora|analista|asesor financiero|experto financiero)\b.*\b(dice|diria|ve|veria|opina\w*|recomend\w*|haria|negocio)\b/)) return 'conclusiones';
  if (dice(/\b(es|sigue siendo|somos) rentables?\b.*\bnegocio\b|\bnegocio\b.*\b(es |sigue siendo )?rentable\b|\b(estoy|estamos|voy|vamos) (perdiendo|ganando o perdiendo|perdiendo o ganando) ?(plata|dinero|plata o no)?$/)) return 'conclusiones';
  return null;
}

module.exports = { contadorDe, VARAS, nivel, consultasContador: { conclusiones, estado_resultados: estadoResultados, indicadores, balance, escenarios, retiro, recortes, impuestos } };
