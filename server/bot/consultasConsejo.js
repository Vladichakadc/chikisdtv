// Preguntas de criterio: cómo va el negocio, qué atender primero, qué cambió de
// un mes a otro, quién paga más. Solo cuentas con datos del CRM: no adivina
// causas. Las cifras salen de los mismos servicios que usan las páginas.
const { Venta, VentaEquipo, Baja, FallaCuenta, CuentaPadre } = require('../models');
const { indicadoresOperacion } = require('../services/dashboardOperacion');
const { tareasDiarias } = require('../services/tareasDiarias');
const { planFinanciero } = require('../services/planFinanciero');
const { analisisFinanciero, claveMes, diaDe } = require('../services/finanzas');
const { analisisPagos, medioNormal, familiaPlan } = require('../services/analisisPagos');
const { getPeriodoActual } = require('../utils/dateUtils');
const { categoriaMotivo } = require('../utils/motivosBaja');
const { esPago } = require('../utils/ingresos');
const { calcDias } = require('../utils/planificadorAlerta');
const { enCache } = require('../utils/cacheDashboard');
const { ventanaVence, periodoDe, mesesHastaHoy, enPeriodo, nombreMes } = require('./entidades');
const { medioDicho } = require('./medios');
const { lineaDe, POR, PAGOS_DE } = require('./linea');
const { conLinea, equiposVendidos } = require('../services/lineas');
const { notaMes } = require('./consultasCalculo');
const { alMismoDia, festejoDe, mesesComunes } = require('./superados');
const { columnas, conBarras, mesCorto } = require('./graficos');
const { plano, dias, cop, deuda, recortar, ruta } = require('./texto');

const num = (v) => Number(v) || 0;
const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const fila = (titulo, detalle, a) => ({ titulo, detalle, a });
const signo = (v) => `${v < 0 ? '-' : ''}${cop(Math.abs(v))}`;
const pct = (v) => `${String(Math.round(v * 10) / 10).replace('.', ',')}%`;
const contra = (a, b) => (b > 0 ? a === b ? 'los mismos' : `${pct(Math.abs((a - b) / b) * 100)} ${a >= b ? 'más' : 'menos'}` : null);
const mayus = (t) => t[0].toUpperCase() + t.slice(1);

const operacion = () => enCache('operacion', () => indicadoresOperacion());
const tareas = () => enCache('tareas', () => tareasDiarias());
const plan = () => enCache('plan-financiero', () => planFinanciero());
const pagos = () => enCache('asistente-pagos', async () => (await Venta.findAll({
  attributes: ['fecha', 'anio', 'mes', 'precioVenta', 'tipoPago', 'tipoPlan', 'medioPago', 'customerId', 'nickname', 'nombre', 'apellido'], raw: true,
})).filter(esPago));
const bajas = () => enCache('asistente-bajas', async () => (await Baja.findAll({ attributes: ['customerId', 'fechaBaja', 'motivo'], raw: true }))
  .map(b => ({ ...b, categoria: categoriaMotivo(b.motivo) })).filter(b => b.categoria.clave !== 'cambio_cuenta'));

// "nequi" y "Nequi" son el mismo medio: se muestra como más se ha escrito
function nombreMedio(todos) {
  const veces = new Map();
  for (const v of todos) { const m = medioNormal(v.medioPago), g = veces.get(plano(m)) || new Map(); g.set(m, (g.get(m) || 0) + 1); veces.set(plano(m), g); }
  const mejor = new Map([...veces].map(([k, g]) => [k, [...g].sort((a, b) => b[1] - a[1])[0][0]]));
  return (v) => mejor.get(plano(medioNormal(v.medioPago)));
}
const agrupar = (l, clave) => {
  const m = new Map();
  for (const x of l) { const k = clave(x), g = m.get(k) || { nombre: k, total: 0, veces: 0 }; g.total += num(x.precioVenta); g.veces += 1; m.set(k, g); }
  return [...m.values()];
};
// Sin decir período, los últimos 12 meses: un solo mes engaña al comparar
const doce = (texto) => { const p = periodoDe(texto); return p.dicho ? p : { ...periodoDe('ultimos 12 meses'), nombre: 'los últimos 12 meses' }; };
const enlace = (texto, a) => [{ texto, a }];

const sumar = (l) => l.reduce((s, m) => { for (const k of ['ingresos', 'costos', 'ganancia', 'ingLicencias', 'ingEquipos']) s[k] += m[k]; return s; }, { ingresos: 0, costos: 0, ganancia: 0, ingLicencias: 0, ingEquipos: 0 });

const consultasConsejo = {
  async finanzas(texto) {
    const p = periodoDe(texto), enlaces = enlace('Abrir Análisis Financiero', '/admin/analisis-financiero'), linea = lineaDe(texto);
    if (p.tipo === 'dias') {
      // Por día solo hay ventas: los costos se registran por mes
      const [lic, equ] = await Promise.all([pagos(), VentaEquipo.findAll({ attributes: ['fecha', 'precioVenta'], raw: true })]);
      const a = lic.filter(v => enPeriodo(p, v.fecha)), b = equ.filter(v => enPeriodo(p, v.fecha));
      const suma = (l) => l.reduce((s, v) => s + num(v.precioVenta), 0);
      if (linea !== 'todas') { const l = linea === 'equipos' ? b : a; return { texto: l.length ? `${mayus(p.nombre)} entraron ${cop(suma(l))} ${POR[linea]}, en ${linea === 'equipos' ? n(l.length, 'venta', 'ventas') : n(l.length, 'pago', 'pagos')}.` : `No hay ${PAGOS_DE[linea]} ${p.nombre}.`, enlaces, sugerencias: ['¿Y este mes?'] }; }
      if (!a.length && !b.length) return { texto: `No hay ventas registradas ${p.nombre}.`, enlaces, sugerencias: ['¿Y este mes?'] };
      return {
        texto: `${mayus(p.nombre)} entraron ${cop(suma(a) + suma(b))}.`,
        filas: [fila('Licencias', `${cop(suma(a))} en ${n(a.length, 'pago', 'pagos')}`), fila('Equipos', b.length ? `${cop(suma(b))} en ${n(b.length, 'venta', 'ventas')}` : 'ninguno')],
        enlaces, sugerencias: ['¿Y la semana pasada?', '¿Y este mes?'],
      };
    }
    const { serie } = await analisisFinanciero({});
    const l = serie.filter(m => enPeriodo(p, m.mes));
    // Solo se pidió una línea: su ingreso, sus costos y lo que dejó
    if (linea !== 'todas' && l.length) {
      const t = sumar(l), eq = linea === 'equipos', entro = eq ? t.ingEquipos : t.ingLicencias, costo = l.reduce((s, m) => s + (eq ? m.costoEquipos : m.recargas + m.impuesto), 0);
      return { texto: `En ${p.nombre} entraron ${cop(entro)} ${POR[linea]} y dejaron ${signo(entro - costo)}, antes de gastos fijos.${l.some(m => m.parcial) ? ' Incluye el mes en curso, que aún no cierra.' : ''}`, filas: [fila('Ingresos', cop(entro)), fila(eq ? 'Costo de los equipos' : 'Recargas y 4x1000', cop(costo)), fila('Margen', entro > 0 ? pct(((entro - costo) / entro) * 100) : 'sin ingresos')], enlaces, sugerencias: [`¿Cuánto entró ${eq ? 'por licencias' : 'por equipos'}?`, '¿Licencias o equipos?'] };
    }
    if (!l.length) return { texto: `No hay movimientos registrados en ${p.nombre}.`, enlaces };
    const t = sumar(l), parcial = l.some(m => m.parcial);
    const previo = p.tipo === 'mes' && !parcial ? serie[serie.indexOf(l[0]) - 1] : null;
    let cierre = '';
    if (previo && contra(t.ingresos, previo.ingresos)) cierre = ` Son ${contra(t.ingresos, previo.ingresos)} ingresos que en ${nombreMes(previo.mes)}.`;
    else if (parcial && p.tipo === 'mes') {
      const c = (await analisisPagos({ filtros: { linea: 'licencias' } })).resumen.enCurso;
      cierre = ` El mes aún no cierra.${c.mismaAlturaMesAnterior ? ` Por fecha de pago, en licencias llevas ${cop(c.ingresos)}; a esta altura del mes pasado ibas en ${cop(c.mismaAlturaMesAnterior)}.` : ''}`;
    } else if (parcial) cierre = ' Incluye el mes en curso, que aún no cierra.';
    // Contra el año pasado. Un mes abierto solo se menciona si ya lo pasó
    const anio = Number(l[0].anio), unMes = p.tipo === 'mes', van = unMes ? l : p.tipo === 'anio' ? l.filter(m => mesesComunes(serie, anio).includes(m.mes.slice(5))) : [];
    const antes = van.map(m => { const x = serie.find(y => y.mes === `${anio - 1}-${m.mes.slice(5)}`); return unMes ? x : alMismoDia(x); }), hoyMismo = van.some(m => m.parcial), a = sumar(van).ingresos, b = van.length && antes.every(Boolean) ? sumar(antes).ingresos : 0;
    const festejo = festejoDe(unMes ? `mes_${l[0].mes}` : `ingresos_${anio}`, `ingresos de ${p.nombre}`, a, b, unMes ? `en ${nombreMes(antes[0]?.mes || l[0].mes)}` : `en ${anio - 1}, en ${hoyMismo ? 'las mismas fechas' : 'los mismos meses'}`);
    if (b > 0 && a !== b && (a > b || !(unMes && parcial))) cierre += ` ${unMes ? `Frente a ${nombreMes(antes[0].mes)}` : `En ${hoyMismo ? 'las mismas fechas' : 'los mismos meses'}, frente a ${anio - 1}`}, los ingresos ${a > b ? 'subieron' : 'bajaron'} ${pct(Math.abs((a - b) / b) * 100)}.`;
    // Finanzas usa el mes facturado; Pagos, la fecha en que entró la plata
    const porFecha = (await pagos()).filter(v => v.fecha && enPeriodo(p, v.fecha)).reduce((s, v) => s + num(v.precioVenta), 0);
    return {
      texto: `En ${p.nombre} entraron ${cop(t.ingresos)} y la ganancia fue ${signo(t.ganancia)}, antes de gastos fijos.${cierre}`,
      grafico: columnas(l.map(m => ({ nombre: mesCorto(m.mes), titulo: mayus(nombreMes(m.mes)), valor: m.ingresos, parcial: m.parcial }))),
      filas: [fila('Licencias', cop(t.ingLicencias)), ...(Math.round(porFecha) === Math.round(t.ingLicencias) ? [] : [fila('Licencias por fecha de pago', `${cop(porFecha)}, como en Pagos`)]), fila('Equipos', cop(t.ingEquipos)), fila('Costos', cop(t.costos)), fila('Margen', t.ingresos > 0 ? pct((t.ganancia / t.ingresos) * 100) : 'sin ingresos')],
      festejo, enlaces, sugerencias: p.tipo === 'mes' ? ['¿Y el mes pasado?', '¿Qué cambió frente al mes anterior?'] : undefined,
    };
  },

  // Qué cambió entre dos meses: en qué parte del ingreso está la diferencia
  async explicar(texto) {
    const enlaces = enlace('Abrir Análisis Pagos', '/admin/analisis-pagos');
    const { serie } = await analisisFinanciero({});
    const p = periodoDe(texto), conDato = serie.filter(m => !m.parcial || m.ingresos > 0);
    // El mes en curso se compara con el anterior hasta el mismo día: entero, siempre "baja"
    const i = p.dicho && p.tipo === 'mes' && !p.enCurso ? conDato.findIndex(m => m.mes === p.desde) : conDato.length - 1;
    const a = conDato[i], va = !!a?.parcial, previo = conDato[i - 1], b = va && previo?.alDia ? { ...previo.alDia, mes: previo.mes } : previo, { dia } = getPeriodoActual();
    if (!a || !b) return { texto: 'Aún no hay dos meses para comparar.', enlaces };
    const todos = await pagos();
    const parte = (m) => {
      const l = todos.filter(v => claveMes(v) === m.mes && (!va || diaDe(v) <= dia)), g = { renovaciones: [], 'activaciones nuevas': [], 'otros pagos': [] };
      for (const v of l) g[/^renov/i.test(v.tipoPago || '') ? 'renovaciones' : /^activ/i.test(v.tipoPago || '') ? 'activaciones nuevas' : 'otros pagos'].push(v);
      return [...Object.entries(g).map(([k, x]) => [k, x.reduce((s, v) => s + num(v.precioVenta), 0), x.length]), ['equipos', m.ingEquipos, null]];
    };
    const antes = parte(b), dif = a.ingresos - b.ingresos;
    const partes = parte(a).map(([k, v, c], j) => ({ k, v, c, antes: antes[j][1], cAntes: antes[j][2], d: v - antes[j][1] })).filter(x => x.v || x.antes);
    // Lo que más empujó en la misma dirección que el total
    const fuerte = [...partes].sort((x, y) => (dif < 0 ? x.d - y.d : y.d - x.d))[0];
    const [na, nb] = await Promise.all([a, b].map(m => bajasDe(m.mes)));
    if (!dif || !fuerte) return { texto: `${mayus(nombreMes(a.mes))} y ${nombreMes(b.mes)} tuvieron el mismo ingreso${va ? ' a esta altura' : ''}.`, enlaces };
    return {
      texto: `En ${nombreMes(a.mes)} ${va ? 'van' : 'entraron'} ${cop(a.ingresos)}, ${cop(Math.abs(dif))} ${dif < 0 ? 'menos' : 'más'} que en ${nombreMes(b.mes)}${va ? ' el mismo día' : ''}. `
        + `Lo que más pesó: ${fuerte.k}, con ${cop(Math.abs(fuerte.d))} ${fuerte.d < 0 ? 'menos' : 'más'}${fuerte.c == null ? '' : ` (${n(fuerte.c, 'pago', 'pagos')}, antes ${fuerte.cAntes})`}. Esto muestra dónde está la diferencia, no el motivo de cada cliente.`,
      filas: [...partes.map(x => fila(mayus(x.k), `${cop(x.v)}, antes ${cop(x.antes)}`)), fila('Bajas de clientes', `${na}, antes ${nb}`)],
      enlaces, sugerencias: [`Investiga las ventas de ${nombreMes(a.mes)}`, '¿Por qué se van los clientes?', '¿A quién puedo recuperar?'],
    };
  },

  async diagnostico() {
    const [o, t, p, f, fallas, padres] = await Promise.all([
      operacion(), tareas(), plan(), analisisFinanciero({}),
      FallaCuenta.findAll({ where: { solucionada: null }, attributes: ['fecha'], raw: true }),
      CuentaPadre.findAll({ attributes: ['fechaFin'], raw: true }),
    ]);
    const cerrados = f.serie.filter(m => !m.parcial), [b, a] = [cerrados.at(-2), cerrados.at(-1)], va = f.serie.find(m => m.parcial);
    const hacer = []; // en orden: primero lo que entra o se pierde ya
    const x = t.totales, porVencerPadre = padres.map(c => calcDias(c.fechaFin)).filter(d => d != null && d <= 7).length;
    if (p.caja.primeraEnRojo) hacer.push(fila('Cuidar la caja', `la semana del ${p.caja.primeraEnRojo} quedaría en rojo`, '/admin/gastos-y-metas'));
    if (porVencerPadre) hacer.push(fila('Recargar cuentas padre', `${n(porVencerPadre, 'vencida o vence', 'vencidas o vencen')} en 7 días`, '/admin/cuentas-padre'));
    if (x.llamar + x.recordar) hacer.push(fila('Cobrar renovaciones', `${n(x.llamar + x.recordar, 'cliente', 'clientes')}${x.renovacion ? `, ${cop(x.renovacion)} en juego` : ''}`, '/admin'));
    if (o.deuda.clientes) hacer.push(fila('Cobrar deudas', `${n(o.deuda.clientes, 'cliente', 'clientes')}${deuda(o.deuda.cop, o.deuda.usd) ? `, ${deuda(o.deuda.cop, o.deuda.usd)}` : ''}`, '/admin'));
    if (fallas.length) hacer.push(fila('Resolver fallas', n(fallas.length, 'abierta', 'abiertas'), '/admin/fallas'));
    if (o.capacidad.libres) hacer.push(fila('Vender pantallas libres', `${o.capacidad.libres} de ${o.capacidad.total}`, '/admin/planificador'));
    const falta = p.meta?.ingresos > 0 ? p.meta.ingresos - p.actual.ingresos : 0;
    const partes = [];
    if (va) partes.push(`En ${nombreMes(va.mes)}, hasta hoy, van ${cop(va.ingresos)}${a?.alDia && contra(va.ingresos, a.alDia.ingresos) ? `: ${contra(va.ingresos, a.alDia.ingresos)} que el mes pasado el mismo día` : ''}.`);
    if (a) partes.push(`En ${nombreMes(a.mes)}, el último mes completo, entraron ${cop(a.ingresos)} y la ganancia fue ${signo(a.ganancia)}${b && contra(a.ingresos, b.ingresos) ? `: ${contra(a.ingresos, b.ingresos)} ingresos que el mes anterior` : ''}.`);
    if (falta > 0) partes.push(`Para la meta de este mes faltan ${cop(falta)}.`);
    partes.push(hacer.length ? `Yo empezaría por ${hacer[0].titulo.toLowerCase()}: ${hacer[0].detalle}.` : 'No veo nada urgente por atender.');
    return { texto: partes.join(' '), filas: hacer, enlaces: enlace('Abrir Dashboard', '/admin'), sugerencias: ['¿Qué cambió frente al mes anterior?', '¿A quién llamo hoy?', '¿Cuánto entra si todos renuevan?'] };
  },

  async mejores_clientes(texto) {
    const p = periodoDe(texto), todo = !p.dicho, seguido = /\bmas (seguido|veces|frecuente\w*)\b/.test(plano(texto));
    const l = (await pagos()).filter(v => todo || enPeriodo(p, v.fecha)).filter(v => String(v.customerId || '').trim() || v.nickname);
    const porId = new Map();
    for (const v of l) {
      const id = String(v.customerId || '').trim(), k = id || `n:${plano(v.nickname)}`;
      const c = porId.get(k) || { id, nombre: '', total: 0, veces: 0 };
      c.nombre ||= [v.nombre, v.apellido].filter(Boolean).join(' ').trim() || v.nickname; c.total += num(v.precioVenta); c.veces += 1;
      porId.set(k, c);
    }
    const orden = [...porId.values()].filter(c => c.total > 0).sort((a, b) => (seguido ? b.veces - a.veces : 0) || b.total - a.total), total = orden.reduce((s, c) => s + c.total, 0);
    const cuando = todo ? 'en todo el historial' : `en ${p.nombre}`;
    if (!orden.length) return { texto: `No hay pagos registrados ${cuando}.` };
    const diez = orden.slice(0, 10).reduce((s, c) => s + c.total, 0);
    return {
      texto: seguido ? `Quien más veces ha pagado ${cuando} es ${orden[0].nombre}: ${n(orden[0].veces, 'pago', 'pagos')} por ${cop(orden[0].total)}.` : `Quien más ha pagado en licencias ${cuando} es ${orden[0].nombre}, con ${cop(orden[0].total)}.${orden.length > 10 ? ` Los 10 primeros suman ${pct((diez / total) * 100)} del ingreso.` : ''}`,
      ...recortar(conBarras(orden.map(c => fila(c.nombre, `${cop(c.total)} · ${n(c.veces, 'pago', 'pagos')}`, ruta(c.id))), orden.map(c => (seguido ? c.veces : c.total)))),
      enlaces: enlace('Abrir Análisis Clientes', '/admin/analisis-clientes'), sugerencias: todo ? ['¿Y este año?', '¿Y el año pasado?'] : undefined,
    };
  },

  async planes_vendidos(texto) {
    const p = doce(texto), l = agrupar((await pagos()).filter(v => enPeriodo(p, v.fecha)), v => familiaPlan(v.tipoPlan)).sort((a, b) => b.veces - a.veces);
    if (!l.length) return { texto: `No hay pagos registrados en ${p.nombre}.` };
    const total = l.reduce((s, x) => s + x.veces, 0), plata = [...l].sort((a, b) => b.total - a.total)[0];
    return {
      texto: `En ${p.nombre} el plan que más se vendió es ${l[0].nombre}: ${l[0].veces} de ${total} pagos.${plata.nombre !== l[0].nombre ? ` El que más dinero dejó es ${plata.nombre}, con ${cop(plata.total)}.` : ''}`,
      filas: conBarras(l.map(x => fila(x.nombre, `${n(x.veces, 'pago', 'pagos')} · ${cop(x.total)}`)), l.map(x => x.veces)), enlaces: enlace('Abrir Análisis Pagos', '/admin/analisis-pagos'),
    };
  },

  async medios_pago(texto) {
    const p = doce(texto), t = plano(texto), linea = lineaDe(texto), todos = conLinea(linea, await pagos(), await equiposVendidos());
    const l = agrupar(todos.filter(v => enPeriodo(p, v.fecha)), nombreMedio(todos)).sort((a, b) => b.total - a.total), dicho = medioDicho(t, todos);
    if (!l.length) return { texto: `No hay ${PAGOS_DE[linea]} en ${p.nombre}.` };
    const total = l.reduce((s, x) => s + x.total, 0), uno = dicho && l.find(x => plano(x.nombre) === plano(dicho));
    if (dicho && !uno) return { texto: `No entró nada por ${dicho} en ${p.nombre}, en ${PAGOS_DE[linea]}.`, enlaces: enlace('Abrir Análisis Pagos', '/admin/analisis-pagos') };
    const parte = (x) => (total ? pct((x.total / total) * 100) : '0%');
    return {
      texto: uno ? `En ${p.nombre} entraron ${cop(uno.total)} por ${uno.nombre}, el ${parte(uno)} de ${{ todas: 'lo que entró', licencias: 'los pagos de licencias', equipos: 'las ventas de equipos' }[linea]}.` : `En ${p.nombre} la mayor parte${linea === 'todas' ? '' : ` de ${linea}`} entró por ${l[0].nombre}: ${cop(l[0].total)}, el ${parte(l[0])}.`,
      ...recortar(conBarras(l.map(x => fila(x.nombre, `${cop(x.total)} · ${parte(x)}`)), l.map(x => x.total))), enlaces: enlace('Abrir Análisis Pagos', '/admin/analisis-pagos'), sugerencias: ['¿Y este mes?', '¿Y el mes pasado?'],
    };
  },

  async mejor_mes(texto) {
    const { serie } = await analisisFinanciero({}), p = periodoDe(texto), peor = /\b(peor|menos|mas bajo|mas malo|flojo)\b/.test(plano(texto));
    const l = serie.filter(m => (!m.parcial || !peor) && m.ingresos > 0 && (p.tipo !== 'anio' || enPeriodo(p, m.mes))).sort((a, b) => (peor ? a.ingresos - b.ingresos : b.ingresos - a.ingresos));
    if (!l.length) return { texto: 'Aún no hay meses con ventas.' };
    const gana = [...l].sort((a, b) => (peor ? a.ganancia - b.ganancia : b.ganancia - a.ganancia))[0];
    return {
      texto: `El ${peor ? 'mes con menos' : 'mes con más'} ingresos${p.tipo === 'anio' ? ` de ${p.nombre}` : ''} fue ${nombreMes(l[0].mes)}, con ${cop(l[0].ingresos)}${l[0].parcial ? ', y aún no termina' : ''}.${gana.mes === l[0].mes ? ` También fue el de ${peor ? 'menor' : 'mayor'} ganancia: ${signo(gana.ganancia)}.` : ` El de ${peor ? 'menor' : 'mayor'} ganancia fue ${nombreMes(gana.mes)}, con ${signo(gana.ganancia)}.`}${await notaMes([l[0]])}`,
      grafico: columnas([...l].sort((a, b) => (a.mes < b.mes ? -1 : 1)).map(m => ({ nombre: mesCorto(m.mes), titulo: mayus(nombreMes(m.mes)), valor: m.ingresos, marcado: m === l[0], parcial: m.parcial }))),
      filas: l.slice(0, 5).map(m => fila(mayus(nombreMes(m.mes)), `${cop(m.ingresos)} · ganancia ${signo(m.ganancia)}`)), enlaces: enlace('Abrir Análisis Financiero', '/admin/analisis-financiero'),
    };
  },

  async nuevos(texto) {
    const p = periodoDe(texto), clave = (v) => String(v.customerId || '').trim() || `n:${plano(v.nickname)}`;
    const todos = (await pagos()).filter(v => v.fecha).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
    const activ = todos.filter(v => /^activ/i.test(v.tipoPago || '') && enPeriodo(p, v.fecha));
    // Nuevo de verdad: su primer pago es de este período. Los demás ya eran clientes
    const primero = new Map();
    for (const v of todos) if (!primero.has(clave(v))) primero.set(clave(v), v.fecha);
    const vistos = new Map();
    for (const v of activ) if (enPeriodo(p, primero.get(clave(v)))) vistos.set(clave(v), v);
    const l = [...vistos.values()].reverse(), en = p.tipo === 'dias' ? p.nombre : `en ${p.nombre}`;
    return {
      texto: activ.length ? `${mayus(en)} hubo ${n(activ.length, 'activación', 'activaciones')} y ${n(l.length, 'cliente nuevo', 'clientes nuevos')}.${activ.length > l.length ? ` ${l.length ? 'Las otras son' : 'Son'} pantallas adicionales de clientes que ya tenías o que volvieron.` : ''}${l.length ? ` Los nuevos pagaron ${cop(activ.filter(v => vistos.has(clave(v))).reduce((s, v) => s + num(v.precioVenta), 0))} en licencias.` : ''}` : `No hay activaciones registradas ${en}.`,
      ...recortar(l.map(v => fila([v.nombre, v.apellido].filter(Boolean).join(' ') || v.nickname || 'Sin nombre', `${v.fecha} · ${familiaPlan(v.tipoPlan)}`, ruta(v.customerId)))),
      enlaces: enlace('Abrir Pagos', '/admin/payments'), sugerencias: ['¿Y el mes pasado?', '¿Cuántas bajas hubo este mes?'],
    };
  },

  async por_cobrar(texto) {
    const { guia, vencidas } = await operacion();
    const r = ventanaVence(texto), pedidos = Math.max(0, r.max), tope = Math.min(pedidos, guia.length - 1), desde = Math.max(0, r.min), l = guia.filter(d => d.dias >= desde && d.dias <= tope);
    if (desde > tope) return { texto: `Solo puedo estimar los próximos ${dias(guia.length - 1)}, y eso es más adelante.`, sugerencias: ['¿Cuánto entra esta semana?'], enlaces: enlace('Abrir Dashboard', '/admin') };
    const valor = l.reduce((s, d) => s + d.valor, 0), sin = l.reduce((s, d) => s + d.sinPago, 0), clientes = l.reduce((s, d) => s + d.clientes.length, 0);
    const cuando = tope === 0 ? 'Hoy' : desde ? `${mayus(r.cuando)}${r.cuando.includes(',') ? ',' : ''}` : `De hoy a ${dias(tope)}`;
    return {
      texto: (clientes ? `${cuando} entrarían ${cop(valor)} si ${clientes === 1 ? 'renueva el cliente que vence y paga' : `renuevan ${clientes} clientes que vencen y pagan`} lo mismo que la última vez.` : `${cuando} no vence nadie.`)
        + `${sin ? ` ${n(sin, 'pantalla no tiene', 'pantallas no tienen')} un pago anterior y no se ${sin === 1 ? 'suma' : 'suman'}.` : ''}${pedidos > tope ? ` Solo puedo estimar ${dias(guia.length - 1)}.` : ''}${vencidas.clientes ? ` Aparte hay ${n(vencidas.clientes, 'cliente ya vencido', 'clientes ya vencidos')}.` : ''}`,
      ...recortar(l.filter(d => d.clientes.length).map(d => fila(d.dias === 0 ? 'Hoy' : d.dias === 1 ? 'Mañana' : new Date(`${d.fecha}T12:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'short' }), `${cop(d.valor)} · ${n(d.clientes.length, 'cliente', 'clientes')}`))),
      enlaces: enlace('Abrir Dashboard', '/admin'),
    };
  },

  async motivos_baja(texto) {
    // Un mes en curso sí cuenta aquí: se suman bajas, no se comparan meses
    const p = periodoDe(texto).dicho ? doce(texto) : mesesHastaHoy(), l = (await bajas()).filter(b => enPeriodo(p, b.fechaBaja)), enlaces = enlace('Abrir Análisis Bajas', '/admin/analisis-bajas');
    if (!l.length) return { texto: `No hay bajas registradas en ${p.nombre}.`, enlaces };
    // "¿cuántos se fueron por precio?": el motivo que nombró
    const dicho = plano(texto).match(/\bpor (?:el |la |los |las |un |una )?(?!que\b|cual\b)([a-z]{4,})/)?.[1];
    if (dicho) {
      const suyas = l.filter(b => plano(`${b.categoria.nombre} ${b.motivo || ''}`).includes(dicho.slice(0, 6)));
      return { texto: `${suyas.length ? n(suyas.length, 'baja', 'bajas') : 'Ninguna'} de las ${l.length} de ${p.nombre} ${suyas.length > 1 ? 'mencionan' : 'menciona'} "${dicho}" en el motivo.`, enlaces, sugerencias: ['¿Por qué se van los clientes?'] };
    }
    const g = agrupar(l, b => b.categoria.nombre).sort((a, b) => b.veces - a.veces), sin = g.find(x => x.nombre === 'Sin motivo registrado'), con = g.filter(x => x !== sin);
    return {
      texto: `${con.length ? `El motivo más repetido en ${p.nombre} es "${con[0].nombre}": ${con[0].veces} de ${n(l.length, 'baja', 'bajas')}.` : `Ninguna de las ${l.length} bajas de ${p.nombre} tiene el motivo escrito.`}${sin && con.length ? ` ${n(sin.veces, 'no tiene', 'no tienen')} motivo escrito.` : ''}`,
      ...recortar(conBarras(g.map(x => fila(x.nombre, `${x.veces} · ${pct((x.veces / l.length) * 100)}`)), g.map(x => x.veces))), enlaces, sugerencias: ['Investiga las bajas', '¿A quién puedo recuperar?', '¿Cuántas bajas hubo este mes?'],
    };
  },
};

async function bajasDe(ym) { return (await bajas()).filter(b => String(b.fechaBaja || '').startsWith(ym)).length; }

module.exports = { consultasConsejo };
