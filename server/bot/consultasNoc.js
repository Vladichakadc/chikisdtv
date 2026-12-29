// El centro de operaciones de Fallas y Soporte, contado y dibujado por Chiki.
// Las cifras salen de services/noc.js, con las mismas reglas de la página.
const { DIAS_SERVICIO, SEMANAS_MAPA, ESTADOS, GRAVEDAD, estadoServicio } = require('../services/noc');
const { periodoDe } = require('./entidades');
const { columnas } = require('./graficos');
const { MESES, plano, recortar, ruta } = require('./texto');

const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const pct = (v) => `${v.toLocaleString('es-CO', { maximumFractionDigits: 2 })}%`;
const dia = (f) => `${Number(f.slice(8))} de ${MESES[Number(f.slice(5, 7)) - 1]}`;
const corto = (f) => `${Number(f.slice(8))} ${MESES[Number(f.slice(5, 7)) - 1].slice(0, 3)}`;
const lista = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0] || '');
const hace = (d) => (d <= 0 ? 'hoy' : `hace ${n(d, 'día', 'días')}`);
const enlaces = [{ texto: 'Abrir Centro de operaciones', a: '/admin/fallas' }];

// ── Reconocer el tema ── `dibujo`: ya pidieron una gráfica, basta con menos
const ARREGLO = '(arregl\\w*|soluciona\\w*|resuelt\\w*|resuelv\\w*|cerrad\\w*|cierran)';
const TEMAS = [
  ['calor', /\bmapas? de calor\b/],
  ['flujo', new RegExp(`\\b(fallas?|reportes?|entran|entraron|abiertas|nuevas)\\b.*\\b(y|contra|vs|versus|frente a) (las |los )?(que )?(se )?${ARREGLO}\\b`)],
  ['disponibilidad', /\bdisponibilidad\b(?!.*\b(hay|tengo|tenemos|pantallas?|cupos?|equipos?|fire|cuentas?|clientes?|agenda)\b)|\buptime\b/],
  ['movimientos', /\bultimos movimientos\b.*\b(fallas?|soporte)\b/],
  ['cuentas', /\bmapa de (las |mis )?cuentas\b|\bestado de (todas )?(las|mis) cuentas$/],
  ['centro', /\bcentro de operaciones\b|\bnoc\b|\b(estado del servicio|como (esta|va|anda|sigue) el servicio)( hoy| ahora)?$/],
];
const NO_ES = /\b(donde|para que|significa\w*|que es|explic\w*)\b/;
const FRASE = { flujo: 'fallas que entran y se arreglan' };
function temaNoc(texto, dibujo) {
  const t = plano(texto).replace(/[¿?¡!.,;:]/g, ' ').replace(/\s+/g, ' ').trim();
  if (/\b(para que|que es|que significa|explic\w*)\b/.test(t) && /\bcentro de operaciones\b|\bnoc\b|\bdisponibilidad( del servicio)?$/.test(t)) return 'explica';
  if (NO_ES.test(t)) return null;
  if (dibujo && new RegExp(`\\bfallas? (ya )?${ARREGLO}\\b`).test(t) && !/\bsin\b/.test(t)) return 'flujo';
  return TEMAS.find(([, re]) => re.test(t))?.[0] || null;
}

// ── Dibujos ── Además de las columnas: línea, mapa de calor y casillas (Grafico.jsx)
const textoCuenta = (c) => (c.estado === 'caida' ? 'Caída' : c.abiertas ? n(c.abiertas, 'falla', 'fallas') : c.estado === 'vigilar' ? 'Vigilar' : 'Normal');
const casillas = (d) => (d.cuentas.length ? { tipo: 'cuentas', resumen: `Mapa de ${n(d.cuentas.length, 'cuenta', 'cuentas')}: ${porEstado(d)}.`, cuentas: d.cuentas.map(c => ({ nombre: c.cuentaId, estado: c.estado, texto: textoCuenta(c) })) } : undefined);
const porEstado = (d) => lista(Object.entries(ESTADOS).map(([k, t]) => [t.toLowerCase(), d.cuentas.filter(c => c.estado === k).length]).filter(([, k]) => k).map(([t, k]) => `${k} ${k > 1 && /^(caída|normal)$/.test(t) ? `${t}${t === 'normal' ? 'es' : 's'}` : t}`));
const incidentes = (d) => d.abiertas.map(f => ({ titulo: f.cliente || `Cuenta ${f.cuentaId}`, detalle: `${GRAVEDAD[f.nivel]} · ${f.tipo} · ${hace(f.edad)}`, a: ruta(f.customerId) }));

const RESPUESTAS = {
  explica: () => ({
    texto: 'El centro de operaciones muestra cómo está el servicio ahora mismo: qué cuentas están caídas, qué fallas siguen abiertas y cuáles son más graves. Es la primera pestaña de Fallas y Soporte.',
    filas: [{ titulo: 'Disponibilidad', detalle: `pantallas con servicio en ${DIAS_SERVICIO} días, estimada` }, { titulo: 'Crítica', detalle: 'cayó toda la cuenta' }, { titulo: 'Alta', detalle: 'varios clientes de la misma cuenta, o 2 días o más abierta' }, { titulo: 'En vigilancia', detalle: 'funciona, pero falló 3 veces o más en 90 días' }], sugerencias: ['Muéstrame el centro de operaciones'],
  }),
  centro(d) {
    const caidas = d.cuentas.filter(c => c.estado === 'caida').map(c => c.cuentaId), s = d.servicio;
    const estado = { incidente: `Incidente en curso: ${caidas.length === 1 ? 'está caída la cuenta' : 'están caídas las cuentas'} ${lista(caidas)}.`, reportes: 'Hay reportes abiertos, pero ninguna cuenta caída.', normal: 'Operación normal: no hay fallas abiertas.' }[d.estado];
    return {
      texto: [estado, d.abiertas.length && `${d.abiertas.length === 1 ? 'Hay 1 falla abierta' : `Hay ${d.abiertas.length} fallas abiertas`} y ${d.afectadas} de ${s.total} pantallas sin servicio.`, s.pct != null && `La disponibilidad de los últimos ${DIAS_SERVICIO} días es ${pct(s.pct)}, estimada.`,
        d.reparacion != null && `En promedio se arreglan en ${String(d.reparacion).replace('.', ',')} días.`, d.sinAvisar && `${d.sinAvisar === 1 ? 'Hay 1 falla' : `Hay ${d.sinAvisar} fallas`} sin avisar por WhatsApp.`].filter(Boolean).join(' '),
      grafico: casillas(d), ...(d.abiertas.length && recortar(incidentes(d))), grave: d.estado === 'incidente', sugerencias: ['Gráfica de disponibilidad del servicio', 'Mapa de calor de fallas', 'Fallas que entran y se arreglan'],
    };
  },
  disponibilidad(d) {
    const s = d.servicio;
    if (s.pct == null) return { texto: 'No hay pantallas en uso, así que no se puede medir la disponibilidad.' };
    const peor = s.dias.reduce((a, b) => (b.sin >= a.sin ? b : a)), piso = Math.max(0, Math.floor((peor.pct - 2) / 5) * 5), malos = s.dias.filter(x => x.sin).reverse();
    return {
      texto: `La disponibilidad de los últimos ${DIAS_SERVICIO} días es ${pct(s.pct)}. ${malos.length ? `El peor día fue el ${dia(peor.fecha)}, con ${pct(peor.pct)}: ${n(peor.sin, 'pantalla', 'pantallas')} sin servicio de ${s.total}.` : 'Todos los días hubo servicio completo.'} Es un estimado: el día en que empieza una falla cuenta completo, y no entran las del internet o el equipo de un cliente.`,
      grafico: { tipo: 'linea', piso: `${piso}%`, desde: corto(s.dias[0].fecha), hasta: corto(s.dias.at(-1).fecha), puntos: s.dias.map(x => Math.round(((x.pct - piso) / (100 - piso)) * 1000) / 1000), resumen: `Línea de disponibilidad de ${DIAS_SERVICIO} días: ${pct(s.pct)} en promedio y ${pct(peor.pct)} en el peor día.` },
      ...(malos.length && recortar(malos.map(x => ({ titulo: dia(x.fecha), detalle: `${pct(x.pct)} · ${n(x.sin, 'pantalla sin servicio', 'pantallas sin servicio')}` })))), sugerencias: ['Muéstrame el centro de operaciones', '¿Qué fallas hay abiertas?'],
    };
  },
  calor(d) {
    const { semanas, max } = d.calor, l = semanas.flat().filter(x => x.n), total = l.reduce((s, x) => s + x.n, 0), top = [...l].sort((a, b) => b.n - a.n || (a.fecha < b.fecha ? 1 : -1));
    if (!total) return { texto: `No hubo reportes en las últimas ${SEMANAS_MAPA} semanas.` };
    const iguales = l.filter(x => x.n === max).length;
    return {
      texto: `En las últimas ${SEMANAS_MAPA} semanas hubo ${n(total, 'reporte', 'reportes')} en ${n(l.length, 'día', 'días')}. ${iguales === 1 ? `El día con más fue el ${dia(top[0].fecha)}, con ${max}.` : `Lo más alto fue ${n(max, 'reporte', 'reportes')} en un día, y pasó ${iguales} veces.`}`,
      grafico: { tipo: 'calor', resumen: `Mapa de calor de ${SEMANAS_MAPA} semanas: ${n(total, 'reporte', 'reportes')} en ${n(l.length, 'día', 'días')}. El día con más tuvo ${max}.`,
        semanas: semanas.map(s => s.map(x => (x.n ? Math.min(4, Math.ceil((x.n / Math.max(4, max)) * 4)) : x.n))),
        meses: semanas.map((s, i) => { const m = s[0].fecha.slice(5, 7); return (i ? m !== semanas[i - 1][0].fecha.slice(5, 7) : s[0].fecha.slice(8) <= '21') ? MESES[Number(m) - 1].slice(0, 3) : ''; }) },
      ...recortar(top.map(x => ({ titulo: dia(x.fecha), detalle: n(x.n, 'reporte', 'reportes') }))), sugerencias: ['Gráfica de fallas por tipo', 'Gráfica de fallas por semana'],
    };
  },
  flujo(d) {
    const l = d.flujo.slice(-6), entran = l.reduce((s, x) => s + x.entran, 0), salen = l.reduce((s, x) => s + x.arregladas, 0), quedan = l.at(-1).pendientes;
    if (!entran && !salen && !quedan) return { texto: 'No hubo fallas en las últimas 6 semanas.' };
    return {
      texto: `En las últimas 6 semanas entraron ${n(entran, 'falla', 'fallas')} y se ${salen === 1 ? 'arregló' : 'arreglaron'} ${salen}. ${quedan ? `${quedan === 1 ? 'Queda' : 'Quedan'} ${n(quedan, 'pendiente', 'pendientes')} hoy.` : 'Hoy no queda ninguna pendiente.'}`,
      grafico: columnas(l.map(x => ({ nombre: corto(x.desde), titulo: `Semana del ${dia(x.desde)}`, valor: x.entran, otro: x.arregladas, parcial: x.parcial })), { dinero: false, series: ['Entraron', 'Se arreglaron'] }),
      filas: [...l].reverse().map(x => ({ titulo: `Semana del ${dia(x.desde)}`, detalle: `entraron ${x.entran} · se arreglaron ${x.arregladas} · pendientes ${x.pendientes}` })), sugerencias: ['¿Qué fallas hay abiertas?', 'Muéstrame el centro de operaciones'],
    };
  },
  cuentas(d) {
    if (!d.cuentas.length) return { texto: 'No hay cuentas padre registradas.' };
    const orden = ['caida', 'reportes', 'vigilar'], l = d.cuentas.filter(c => c.estado !== 'normal').sort((a, b) => orden.indexOf(a.estado) - orden.indexOf(b.estado));
    return {
      texto: `De ${n(d.cuentas.length, 'cuenta padre', 'cuentas padre')}: ${porEstado(d)}.${l.some(c => c.estado === 'vigilar') ? ' En vigilancia quiere decir que hoy funciona, pero tuvo 3 o más fallas en 90 días.' : ''}`, grafico: casillas(d),
      ...(l.length && recortar(l.map(c => ({ titulo: `Cuenta ${c.cuentaId}`, detalle: [ESTADOS[c.estado], c.abiertas ? n(c.abiertas, 'falla abierta', 'fallas abiertas') : `${c.recientes} en 90 días`].join(' · ') })))), grave: d.caidas > 0, sugerencias: ['¿Qué fallas hay abiertas?', '¿Qué cuentas fallan más?'],
    };
  },
  movimientos: (d) => (d.eventos.length ? { texto: 'Lo último que pasó en Fallas y Soporte:', ...recortar(d.eventos.map(e => ({ titulo: e.quien, detalle: `${e.cierra ? 'Arreglada' : 'Reporte'} · ${e.tipo} · ${dia(e.fecha)}` }))), sugerencias: ['Muéstrame el centro de operaciones'] } : { texto: 'Aún no hay fallas registradas.' }),
};
// Lo que mide cada una es fijo, como en la página: si pidieron otra fecha, se dice
const MIDE = { disponibilidad: `los últimos ${DIAS_SERVICIO} días`, calor: `las últimas ${SEMANAS_MAPA} semanas`, flujo: 'las últimas 6 semanas', centro: 'la situación de hoy', cuentas: 'la situación de hoy' };

async function noc(texto) {
  const tema = temaNoc(texto) || 'centro', r = RESPUESTAS[tema](await estadoServicio()), p = periodoDe(texto);
  if (p.dicho && p.nombre !== 'hoy' && MIDE[tema]) r.texto += ` Ojo: esto siempre muestra ${MIDE[tema]}, no la fecha que dijiste.`;
  return { ...r, enlaces };
}

module.exports = { FRASE, noc, temaNoc };
