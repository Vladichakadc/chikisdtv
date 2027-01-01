// Consultas de análisis: retención, costos, recargas, gastos, metas, caja,
// ventas de equipos y comparaciones. Igual que consultas.js: solo leen y toman
// las cifras de los servicios de cada página.
const { CostoPantalla, VentaEquipo } = require('../models');
const { analisisRetencion } = require('../services/retencion');
const { retencionBajas } = require('../services/retencionBajas');
const { planFinanciero } = require('../services/planFinanciero');
const { analisisFinanciero, claveMes } = require('../services/finanzas');
const { enCache } = require('../utils/cacheDashboard');
const { computeGarantia } = require('../utils/garantia');
const { getPeriodoActual } = require('../utils/dateUtils');
const { diasDichos, mesDe, mesesDe, aniosDe, mencionaMes, nombreMes } = require('./entidades');
const { notaMes } = require('./consultasCalculo');
const { festejoDe } = require('./superados');
const { avance, columnas, conBarras, indicador, mesCorto } = require('./graficos');
const { plano, dias, cop, recortar, ruta } = require('./texto');

const num = (v) => Number(v) || 0;
const pct = (v) => (v == null ? 'sin datos' : `${String(Math.round(v * 10) / 10).replace('.', ',')}%`);
// Una pérdida o un faltante se escribe con el signo antes del peso
const signo = (n) => `${n < 0 ? '-' : ''}${cop(Math.abs(n))}`;
const cambio = (a, b) => (b > 0 ? `${a >= b ? 'subió' : 'bajó'} ${pct(Math.abs((a - b) / b) * 100)}` : null);
const fila = (titulo, detalle, a) => ({ titulo, detalle, a });
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const plan = () => enCache('plan-financiero', () => planFinanciero());

// Promedio del costo por pantalla y del dólar con la misma regla de Análisis
// Costo Pantalla (client: costoPantalla/lecturas.js): pesan más las recargas
// con más cuentas o más dólares, y una fila sin el dato no baja el promedio.
function ponderado(filas, campo, peso) {
  let suma = 0, pesos = 0;
  for (const f of filas) {
    if (!(num(f[campo]) > 0)) continue;
    const p = num(f[peso]) || 1;
    suma += num(f[campo]) * p; pesos += p;
  }
  return pesos ? suma / pesos : null;
}
const resumenCosto = (filas) => ({
  recargas: filas.length, gasto: filas.reduce((s, f) => s + num(f.costoCOP) + num(f.impuesto4x100COP), 0),
  pantalla: ponderado(filas, 'costoPantallaCOP', 'itemQuantity'), cuenta: ponderado(filas, 'costoUnitarioCuentaCOP', 'itemQuantity'), trm: ponderado(filas, 'trm', 'costoUSD'),
});

// Estas dos cuentas siempre miran el mismo plazo: si pidieron otro, se dice
const otroPlazo = (texto, dias) => { const n = diasDichos(texto || ''); return n != null && n !== dias ? ` Pediste ${plural(n, 'día', 'días')}, pero esta cuenta siempre mira los próximos ${dias}.` : ''; };

const consultasNegocio = {
  async retencion() {
    const enlaces = [{ texto: 'Abrir Análisis Retención', a: '/admin/retencion' }];
    const r = await analisisRetencion({});
    if (!r.totalClientes) return { texto: 'Aún no hay activaciones suficientes para medir la retención.', enlaces };
    return {
      texto: `De ${plural(r.totalClientes, 'cliente activado', 'clientes activados')}, ${r.siguenHoy} ${r.siguenHoy === 1 ? 'sigue' : 'siguen'} contigo (${pct((r.siguenHoy / r.totalClientes) * 100)}), hasta hoy.`,
      filas: [
        ...r.hitos.filter(h => h.pct != null && h.medidos).map(h => fila(`Siguen a ${h.mes === 1 ? '1 mes' : `${h.mes} meses`}`, pct(h.pct))).map((f, i, todas) => (todas.length > 1 ? { ...f, barra: r.hitos.filter(h => h.pct != null && h.medidos)[i].pct / 100 } : f)),
        fila('Se fueron en 12 meses', `${r.ultimos12.seVan.valor}, antes ${r.ultimos12.seVan.antes}`),
      ],
      enlaces,
    };
  },

  async regreso() {
    const { candidatos, resumenOfertas: o } = await enCache('asistente-regreso', () => retencionBajas());
    // Un cliente con varias bajas se cuenta una vez, con la más reciente
    const vistos = new Set();
    const l = candidatos.filter(c => c.estado === 'por_recuperar').filter((c) => {
      const clave = c.customerId || c.idBaja || c.id;
      return !vistos.has(clave) && vistos.add(clave);
    });
    const ofertas = o.clientes ? ` Has hecho ofertas a ${plural(o.clientes, 'cliente', 'clientes')} y ${o.volvieron === 1 ? 'volvió 1' : `volvieron ${o.volvieron}`}.` : ' Aún no has registrado ofertas de regreso.';
    return {
      texto: (l.length ? `${plural(l.length, 'cliente se fue y no ha vuelto', 'clientes se fueron y no han vuelto')}.` : 'No hay clientes por recuperar.') + ofertas,
      ...recortar(l.map(c => fila(c.nombre || c.nickname || 'Sin nombre', [c.diasDesdeBaja == null ? 'sin fecha' : `hace ${dias(c.diasDesdeBaja)}`, c.categoriaNombre].filter(Boolean).join(' · '), ruta(c.customerId)))),
      enlaces: [{ texto: 'Abrir Bajas', a: '/admin/bajas' }],
    };
  },

  async costo_pantalla() {
    const enlaces = [{ texto: 'Abrir Análisis Costo Pantalla', a: '/admin/analisis-costo-pantalla' }];
    const todas = (await CostoPantalla.findAll({ attributes: ['anio', 'mes', 'itemQuantity', 'costoCOP', 'impuesto4x100COP', 'costoUSD', 'trm', 'costoUnitarioCuentaCOP', 'costoPantallaCOP'], raw: true }))
      .map(f => ({ ...f, ym: claveMes(f) })).filter(f => f.ym);
    if (!todas.length) return { texto: 'No hay recargas registradas.', enlaces };
    const { anioActual, mesesCerrados } = getPeriodoActual();
    const del = (anio, tope = 12) => resumenCosto(todas.filter(f => f.ym.startsWith(`${anio}-`) && Number(f.ym.slice(5)) <= tope));
    // Sin recargas este año se muestra el último que las tenga
    const anio = todas.some(f => f.ym.startsWith(`${anioActual}-`)) ? anioActual : Number(todas.map(f => f.ym).sort().at(-1).slice(0, 4));
    const t = del(anio), tope = anio === anioActual ? mesesCerrados : 12;
    const antes = del(anio - 1, tope).pantalla, ahora = del(anio, tope).pantalla;
    return {
      texto: `En ${anio} cada pantalla cuesta en promedio ${t.pantalla ? cop(t.pantalla) : 'un valor sin registrar'} al mes.${antes && ahora ? ` Frente a los mismos meses de ${anio - 1}, ${cambio(ahora, antes)}.` : ''}`,
      filas: [fila('Costo por cuenta', t.cuenta ? cop(t.cuenta) : 'sin registrar'), fila('Dólar promedio', t.trm ? cop(t.trm) : 'sin registrar'), fila('Gasto en recargas', `${cop(t.gasto)} en ${plural(t.recargas, 'recarga', 'recargas')}`)],
      enlaces,
    };
  },

  async recargas(texto) {
    const { caja: c } = await plan(), nota = otroPlazo(texto, c.dias);
    const r = c.recargas, compras = c.salidas.filter(s => s.tipo === 'recarga');
    return {
      texto: (r.cuentas ? `En los próximos ${dias(c.dias)} ${r.cuentas === 1 ? 'vence' : 'vencen'} ${plural(r.cuentas, 'cuenta padre', 'cuentas padre')}. ${r.packs ? `Tendrás que comprar ${plural(r.packs, 'pack', 'packs')} de 100 créditos${r.pack ? `, por ${cop(r.pack * r.packs)}` : ''}.` : 'Te alcanzan los créditos que tienes.'}` : `Ninguna cuenta padre vence en los próximos ${dias(c.dias)}.`) + nota,
      ...recortar(compras.map(s => fila(`Comprar antes del ${s.fecha}`, s.monto ? cop(s.monto) : 'sin precio registrado'))),
      enlaces: [{ texto: 'Abrir Proyección de Recargas', a: '/admin/proyeccion-recargas' }],
    };
  },

  async gastos() {
    const p = await plan();
    const enlaces = [{ texto: 'Abrir Gastos y Metas', a: '/admin/gastos-y-metas' }];
    const l = p.gastos.filter(g => g.cadaMeses && g.desde <= p.mes && (!g.hasta || g.hasta >= p.mes)).sort((a, b) => b.monto / b.cadaMeses - a.monto / a.cadaMeses);
    if (!l.length) return { texto: 'No hay gastos fijos vigentes registrados.', enlaces };
    return {
      texto: `Tus gastos fijos suman ${cop(p.gastoMensual)} al mes en promedio.${p.equilibrio ? ` Para cubrirlos necesitas ingresos de ${cop(p.equilibrio)} al mes.` : ''}`,
      ...recortar(conBarras(l.map(g => fila(g.nombre, `${cop(g.monto)}${g.cadaMeses === 1 ? ' al mes' : g.cadaMeses === 12 ? ' al año' : ` cada ${g.cadaMeses} meses`}`)), l.map(g => g.monto / g.cadaMeses))),
      enlaces,
    };
  },

  async metas() {
    const { actual: a, meta: m, referencia: r } = await plan();
    const enlaces = [{ texto: 'Abrir Gastos y Metas', a: '/admin/gastos-y-metas' }];
    const filas = [fila('Ingresos del mes', cop(a.ingresos)), fila('Renovaciones que faltan', `${cop(a.porRenovar)}, estimado`), ...[['Clientes nuevos', 'activaciones'], ['Renovaciones', 'renovaciones'], ['Clientes recuperados', 'recuperados']].map(([nombre, c]) => fila(nombre, m?.[c] ? `${a[c] || 0} de ${m[c]}` : `${a[c] || 0}, sin meta`))];
    if (!(m?.ingresos > 0)) return { texto: `Este mes no tiene meta de ingresos. Llevas ${cop(a.ingresos)}${r.promedio3 ? ` y el promedio de los últimos 3 meses es ${cop(r.promedio3)}` : ''}.`, filas, enlaces };
    const falta = m.ingresos - a.ingresos;
    return {
      texto: falta <= 0 ? `Meta cumplida: llevas ${cop(a.ingresos)} de ${cop(m.ingresos)}.` : `Llevas ${cop(a.ingresos)} de ${cop(m.ingresos)} (${pct((a.ingresos / m.ingresos) * 100)}). Faltan ${cop(falta)} y ${plural(a.diasRestantes, 'día', 'días')}, contando hoy.`,
      avance: avance(a.ingresos, m.ingresos), filas, enlaces,
    };
  },

  async caja(texto) {
    const { caja: c } = await plan(), nota = otroPlazo(texto, c.dias);
    const t = c.totales, enlaces = [{ texto: 'Abrir Gastos y Metas', a: '/admin/gastos-y-metas' }];
    const filas = [fila('Entra por renovaciones', cop(t.entra)), fila('Sale en gastos', cop(t.gastos)), fila('Sale en recargas', cop(t.recargas))];
    // Sin saldo inicial no se sabe cuánta plata hay: solo el movimiento
    if (!c.saldo) return { texto: `No has registrado cuánto tienes en caja. En ${dias(c.dias)} el movimiento estimado es de ${signo(t.entra - t.sale)}.${nota}`, filas, enlaces };
    return {
      texto: `Con ${cop(c.saldo.monto)} en caja, en ${dias(c.dias)} quedarían ${signo(t.queda)}, sin contar ventas nuevas.${c.primeraEnRojo ? ` Ojo: la semana del ${c.primeraEnRojo} quedaría en rojo.` : ' No se ve ninguna semana en rojo.'}${nota}`,
      filas, enlaces,
    };
  },

  async ventas_equipos(texto) {
    const enlaces = [{ texto: 'Abrir Análisis Dispositivos', a: '/admin/analisis-dispositivos' }];
    const conMes = mencionaMes(texto), m = mesDe(texto), anio = aniosDe(texto)[0] || m.anio;
    const cuando = conMes ? m.nombre : anio;
    const [f, todas] = await Promise.all([
      analisisFinanciero({ lineas: ['Equipos'], anios: [conMes ? m.anio : anio], ...(conMes && { meses: [m.mes] }) }),
      VentaEquipo.findAll({ attributes: ['fecha', 'debe', 'saldoDebe'], raw: true }),
    ]);
    const debe = todas.filter(v => v.debe === 'SI').reduce((s, v) => s + num(v.saldoDebe), 0);
    const garantia = todas.filter(v => computeGarantia(v.fecha) === 'SI').length;
    const unidades = f.tiposEquipo.reduce((s, t) => s + t.unidades, 0), sin = f.equiposSinCosto.sinCosto;
    return {
      texto: unidades ? `En ${cuando} vendiste ${plural(unidades, 'equipo', 'equipos')} por ${cop(f.totales.ingresos)}, con ganancia de ${signo(f.totales.ganancia)}.${sin ? ` ${sin === 1 ? '1 venta no tiene' : `${sin} ventas no tienen`} costo registrado, así que la ganancia real es menor.` : ''}` : `No hay ventas de equipos en ${cuando}.`,
      filas: [
        ...f.tiposEquipo.slice(0, 4).map(t => fila(t.nombre, `${t.unidades} · ${cop(t.ingresos)}`)),
        fila('En garantía hoy', `${garantia}, un año desde la venta`), fila('Por cobrar de equipos', cop(debe)),
      ],
      enlaces,
    };
  },

  async comparar(texto) {
    const enlaces = [{ texto: 'Abrir Análisis Financiero', a: '/admin/analisis-financiero' }];
    const t = plano(texto), p = getPeriodoActual(), anios = aniosDe(texto), meses = mesesDe(texto);
    const filasDe = (a, b, na, nb) => [['Ingresos', 'ingresos'], ['Costos', 'costos'], ['Ganancia', 'ganancia']].flatMap(([t, k]) => [fila(`${t} ${na}`, signo(a[k])), fila(`${t} ${nb}`, signo(b[k]))]);
    const frase = (a, b) => cambio(a.ingresos, b.ingresos) || 'no se puede comparar porque antes no hubo ingresos';

    // Años: los meses que existen en los dos; el que va en curso, hasta el mismo día. "Este año contra
    // 2024" son esos dos; "compara 2025" es contra el anterior.
    if (!meses.length && !mencionaMes(texto) && (anios.length || /\banos?\b/.test(t))) {
      const uno = Number(anios[0]) || p.anioActual;
      const par = anios.length > 1 ? anios.slice(0, 2) : anios.length && /\beste ano\b/.test(t) && uno !== p.anioActual ? [p.anioActual, uno] : [uno, uno - 1];
      const [y, x] = par.map(String).sort().reverse();
      const { serie } = await analisisFinanciero({ anios: [y, x] });
      const de = (a) => serie.filter(m => m.anio === a);
      const tope = Number(y) === p.anioActual ? p.mesActual : 12;
      const comunes = de(y).map(m => Number(m.numMes)).filter(n => n <= tope && de(x).some(m => Number(m.numMes) === n));
      if (!comunes.length) return { texto: `No hay meses con datos en ${y} y en ${x} para comparar.`, enlaces };
      const abierto = Number(y) === p.anioActual && comunes.includes(p.mesActual);
      const suma = (a) => de(a).filter(m => comunes.includes(Number(m.numMes))).map(m => (abierto && a === x && Number(m.numMes) === p.mesActual ? m.alDia : m)).reduce((s, m) => ({ ingresos: s.ingresos + m.ingresos, costos: s.costos + m.costos, ganancia: s.ganancia + m.ganancia }), { ingresos: 0, costos: 0, ganancia: 0 });
      const a = suma(y), b = suma(x);
      return { texto: `El ingreso de ${y} ${frase(a, b)} frente a ${x}, comparando ${comunes.length === 1 ? 'el mes que tiene' : `los ${comunes.length} meses que tienen`} datos en los dos años${abierto ? ', hasta el mismo día' : ''}.`, indicador: indicador(`Ingresos de ${y}`, a.ingresos, b.ingresos, x), filas: filasDe(a, b, y, x), festejo: Number(y) === Number(x) + 1 ? festejoDe(`ingresos_${y}`, `ingresos de ${y}`, a.ingresos, b.ingresos, `en ${x}, en ${abierto ? 'las mismas fechas' : 'los mismos meses'}`) : undefined, enlaces };
    }

    // Meses: los dos que diga; si dice uno o ninguno (el mes en curso), contra el
    // anterior o contra el mismo mes del año pasado
    const anterior = (m) => (/\bano (pasado|anterior)\b/.test(t) ? { ...m, anio: String(m.anio - 1) }
      : m.mes === '1' ? { anio: String(m.anio - 1), mes: '12' } : { anio: m.anio, mes: String(m.mes - 1) });
    let [a, b] = meses.length ? meses : [{ anio: String(p.anioActual), mes: String(p.mesActual) }];
    b ||= anterior(a);
    const clave = (m) => `${m.anio}-${String(m.mes).padStart(2, '0')}`;
    if (clave(a) < clave(b)) [a, b] = [b, a];
    const { serie } = await analisisFinanciero({});
    const [ma, mb] = [a, b].map(m => serie.find(s => s.mes === clave(m)));
    const [na, nb] = [a, b].map(m => nombreMes(clave(m)));
    if (!ma || !mb) return { texto: `No hay movimientos registrados en ${!ma ? na : nb}.`, enlaces };
    const abierto = ma.parcial ? ` ${na[0].toUpperCase()}${na.slice(1)} aún no cierra, así que la diferencia puede cambiar.` : '';
    return { texto: `El ingreso de ${na} ${frase(ma, mb)} frente a ${nb}.${abierto}${await notaMes([ma, mb])}`, indicador: indicador(`Ingresos de ${na}`, ma.ingresos, mb.ingresos, nb), festejo: Number(a.anio) === Number(b.anio) + 1 && Number(a.mes) === Number(b.mes) ? festejoDe(`mes_${clave(a)}`, `ingresos de ${na}`, ma.ingresos, mb.ingresos, `en ${nb}`) : undefined, grafico: columnas(serie.slice(Math.max(0, serie.indexOf(ma) - 5), serie.indexOf(ma) + 1).map(m => ({ nombre: mesCorto(m.mes), titulo: nombreMes(m.mes), valor: m.ingresos, marcado: m === ma || m === mb, parcial: m.parcial }))), filas: filasDe(ma, mb, na, nb), enlaces };
  },
};

module.exports = { consultasNegocio, ponderado };
