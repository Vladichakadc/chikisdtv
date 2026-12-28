// Consultas del asistente: solo leen. Usan los mismos servicios que las páginas
// para que las cifras coincidan, y nunca piden usuario ni contraseña de cuentas.
const { Planificador, CuentaPadre, Plan, FallaCuenta, Baja } = require('../models');
const { indicadoresOperacion } = require('../services/dashboardOperacion');
const { tareasDiarias } = require('../services/tareasDiarias');
const { nombreCompleto } = require('../services/fallasCuenta');
const { categoriaMotivo } = require('../utils/motivosBaja');
const { enCache } = require('../utils/cacheDashboard');
const { calcDias, varianteDe } = require('../utils/planificadorAlerta');
const { CAUSAS_PROBABLES, SOLUCIONES_PROBABLES, GUIA_FALLA } = require('../utils/catalogoFallas');
const { buscarClientes } = require('./clientes');
const { diasDe, tipoFallaDe, nombreDe, periodoDe, enPeriodo } = require('./entidades');
const { consultasNegocio } = require('./consultasNegocio');
const { consultasConsejo } = require('./consultasConsejo');
const { respuestaCliente } = require('./fichaHablada');
const { aspectoDe } = require('./contexto');
const { parecida } = require('./lenguaje');
const { dias, cop, deuda, vence, recortar, ruta, palabras } = require('./texto');

const EJEMPLOS = ['¿Cómo va el negocio?', '¿Qué tengo que hacer hoy?', '¿Quién vence esta semana?', '¿Quién me debe?', '¿Hay pantallas libres?', '¿Cómo van las ventas del mes?'];
const nPantallas = (n) => `${n} pantalla${n === 1 ? '' : 's'}`;
const nClientes = (n) => `${n} cliente${n === 1 ? '' : 's'}`;

const operacion = () => enCache('operacion', () => indicadoresOperacion());
const tareas = () => enCache('tareas', () => tareasDiarias());

// Una fila por cliente aunque tenga varias pantallas
function porCliente(pantallas, detalle) {
  const m = new Map();
  for (const p of pantallas) {
    const clave = String(p.customerId || '').trim() || `p:${p.idPantalla}`;
    if (!m.has(clave)) m.set(clave, []);
    m.get(clave).push(p);
  }
  return [...m.values()].map(ps => ({ titulo: nombreCompleto(ps[0]) || ps[0].idPantalla, detalle: detalle(ps), a: ruta(ps[0].customerId) }));
}
const conPantallas = (texto, ps) => (ps.length > 1 ? `${texto} · ${nPantallas(ps.length)}` : texto);

const PREGUNTA = { deuda: '¿Cuánto debe', vence: '¿Cuándo vence', pago: 'Último pago de', plan: '¿Qué plan tiene', telefono: 'Teléfono de', fallas: 'Fallas de', equipos: 'Equipos de', antiguedad: '¿Desde cuándo es cliente' };
const TAREA = { llamar: 'llamar, ya venció', recordar: 'recordar la renovación', cobrar: 'cobrar la deuda' };

const consultas = {
  ...consultasNegocio,
  ...consultasConsejo,
  saludo: async () => ({ texto: 'Hola. ¿Qué necesitas revisar?', sugerencias: EJEMPLOS.slice(0, 4) }),
  gracias: async () => ({ texto: 'Con gusto.' }),
  ayuda: async () => ({
    texto: 'Te digo cómo va el negocio y qué atender primero. Consulto tareas, vencimientos, deudas, pantallas libres, cuentas padre, clientes, planes, equipos y soporte. '
      + 'También ventas, qué cambió de un mes a otro, mejores clientes, medios de pago, bajas y sus motivos, costos, recargas, metas y caja. '
      + 'Registro fallas y marco clientes contactados, siempre con tu confirmación.',
    sugerencias: [...EJEMPLOS, '¿Qué hago con el error 508?'],
  }),

  async tareas() {
    const { pendientes, totales: t } = await tareas();
    if (!pendientes.length) return { texto: 'No hay tareas pendientes por hoy.', enlaces: [{ texto: 'Abrir Dashboard', a: '/admin' }] };
    return {
      texto: `Tienes ${nClientes(t.clientes)} por contactar: ${t.llamar} con plan vencido, ${t.recordar} por vencer y ${t.cobrar} con deuda.`,
      ...recortar(pendientes.map(p => ({ titulo: p.nombre, detalle: [...new Set(p.motivos.map(m => TAREA[m.tipo]))].join(' y '), a: ruta(p.customerId) }))),
      enlaces: [{ texto: 'Ver todas las tareas', a: '/admin' }],
    };
  },

  async por_vencer(texto) {
    const n = diasDe(texto), hoyMas = (k) => { const d = new Date(); d.setDate(d.getDate() + k); return d.toLocaleDateString('es-CO', { weekday: 'long' }); };
    // Un día puntual ("mañana", "el viernes") no es lo mismo que "en 3 días"
    const puntual = /\b(manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/.test(palabras(texto).join(' '));
    const filas = (await Planificador.findAll({
      attributes: ['idPantalla', 'customerId', 'nombre', 'apellido', 'nickname', 'duracionReal', 'finalizacion', 'cortesia', 'alertaReal'], raw: true,
    }))
      .filter(p => !['libre', 'cortesia'].includes(varianteDe(p)) && !p.cortesia)
      .map(p => ({ ...p, dias: calcDias(p.duracionReal || p.finalizacion) }))
      .filter(p => p.dias != null && p.dias >= (puntual ? n : 0) && p.dias <= n)
      .sort((a, b) => a.dias - b.dias);
    const cuando = n === 0 ? 'hoy' : n === 1 && puntual ? 'mañana' : puntual ? `el ${hoyMas(n)}` : `en los próximos ${dias(n)}`;
    const clientes = porCliente(filas, ps => conPantallas(vence(ps[0].dias), ps));
    return {
      texto: clientes.length ? `${clientes.length === 1 ? 'Vence 1 cliente' : `Vencen ${clientes.length} clientes`} ${cuando}.` : `Nadie vence ${cuando}.`,
      ...recortar(clientes), enlaces: [{ texto: 'Abrir Planificador', a: '/admin/planificador' }],
    };
  },

  async vencidas() {
    const { vencidas, listas } = await operacion();
    // Primero lo reciente: es lo que más se recupera
    const filas = [...listas.vencidas].filter(p => !p.cortesia).sort((a, b) => b.diasRestantes - a.diasRestantes);
    return {
      texto: vencidas.pantallas ? `Hay ${nPantallas(vencidas.pantallas)} con el plan vencido, de ${nClientes(vencidas.clientes)}. ${vencidas.venceHoy} vence${vencidas.venceHoy === 1 ? '' : 'n'} hoy.` : 'No hay pantallas vencidas.',
      ...recortar(porCliente(filas, ps => conPantallas(vence(ps[0].diasRestantes), ps))),
      enlaces: [{ texto: 'Abrir Planificador', a: '/admin/planificador' }],
    };
  },

  async deudas() {
    const { deuda: d } = await operacion();
    if (!d.clientes) return { texto: 'Ningún cliente tiene deuda de licencias.' };
    const filas = await Planificador.findAll({ where: { debe: true }, attributes: ['idPantalla', 'customerId', 'nombre', 'apellido', 'nickname', 'montoDebe', 'montoDebeUSD'], raw: true });
    const suma = (ps, k) => ps.reduce((s, p) => s + (Number(p[k]) || 0), 0);
    filas.sort((a, b) => (b.montoDebe || 0) - (a.montoDebe || 0) || (b.montoDebeUSD || 0) - (a.montoDebeUSD || 0));
    return {
      texto: `${nClientes(d.clientes)} con deuda de licencias, por ${deuda(d.cop, d.usd) || 'un monto sin registrar'}.`,
      ...recortar(porCliente(filas, ps => deuda(suma(ps, 'montoDebe'), suma(ps, 'montoDebeUSD')) || 'sin monto registrado')),
      enlaces: [{ texto: 'Abrir Planificador', a: '/admin/planificador' }],
    };
  },

  async libres() {
    const { capacidad: c } = await operacion();
    const filas = (await Planificador.findAll({ attributes: ['idPantalla', 'cuentaId', 'nombre', 'apellido', 'nickname', 'pantallas'], raw: true })).filter(p => varianteDe(p) === 'libre');
    const cuentas = new Map();
    for (const p of filas) cuentas.set(p.cuentaId, (cuentas.get(p.cuentaId) || 0) + (Number(p.pantallas) || 0));
    return {
      texto: c.libres ? `Hay ${nPantallas(c.libres)} libre${c.libres === 1 ? '' : 's'} de ${c.total} (${c.pctOcupacion}% de ocupación).` : 'No hay pantallas libres.',
      ...recortar([...cuentas].filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ titulo: `Cuenta ${id}`, detalle: `${n} libre${n === 1 ? '' : 's'}`, a: null }))),
      enlaces: [{ texto: 'Abrir Planificador', a: '/admin/planificador' }],
    };
  },

  async cuentas_padre() {
    // Solo código y fecha: el usuario y la contraseña no se leen
    const filas = (await CuentaPadre.findAll({ attributes: ['cuentaId', 'fechaFin'], raw: true }))
      .map(c => ({ ...c, dias: calcDias(c.fechaFin) })).filter(c => c.dias != null && c.dias <= 30).sort((a, b) => a.dias - b.dias);
    const ya = filas.filter(c => c.dias <= 0).length;
    return {
      texto: filas.length ? `${ya} cuenta${ya === 1 ? '' : 's'} padre con la fecha cumplida y ${filas.length - ya} por vencer en los próximos 30 días.` : 'Ninguna cuenta padre vence en los próximos 30 días.',
      ...recortar(filas.map(c => ({ titulo: `Cuenta ${c.cuentaId}`, detalle: vence(c.dias), a: null }))),
      enlaces: [{ texto: 'Abrir Cuentas Padre', a: '/admin/cuentas-padre' }],
    };
  },

  async cliente(texto, { clienteId, aspecto = aspectoDe(texto) } = {}) {
    if (clienteId) return respuestaCliente(clienteId, aspecto);
    const tokens = nombreDe(texto);
    if (!tokens.length) return { texto: 'Dime el nombre, el nickname o el ID del cliente.' };
    let l = await buscarClientes(tokens);
    // "Luis Mora": "mora" es una palabra del oficio, pero aquí decide entre los Luis
    if (l.length > 1) {
      const todas = palabras(texto), puntos = (c) => palabras(c.nombre).filter(w => todas.includes(w)).length;
      const max = Math.max(...l.map(puntos));
      l = l.filter(c => puntos(c) === max);
    }
    const pregunta = (c) => `${PREGUNTA[aspecto] || 'Ficha de'} ${c.nombre || c.nicknames[0] || ''} ${c.customerId}`.replace(/ +/g, ' ');
    if (!l.length) {
      const cerca = (await buscarClientes(null)).filter(c => tokens.every(t => palabras([c.nombre, ...c.nicknames].join(' ')).some(w => w === t || (t.length >= 4 && parecida(w, t)))));
      if (cerca.length === 1) return respuestaCliente(cerca[0].customerId, aspecto);
      return {
        texto: `No encontré un cliente con "${tokens.join(' ')}".${cerca.length ? ' ¿Es alguno de estos?' : ' Revisa cómo está escrito.'}`,
        sugerencias: cerca.slice(0, 5).map(pregunta), enlaces: [{ texto: 'Abrir Clientes', a: '/admin/clients' }],
      };
    }
    if (l.length > 1) {
      return {
        texto: `Hay ${l.length} clientes que coinciden. ¿Cuál es?`,
        ...recortar(l.map(c => ({ titulo: c.nombre || c.nicknames[0] || c.customerId, detalle: `ID ${c.customerId}`, a: ruta(c.customerId) }))),
        sugerencias: aspecto ? l.slice(0, 5).map(pregunta) : undefined,
      };
    }
    return respuestaCliente(l[0].customerId, aspecto);
  },

  async bajas(texto) {
    const p = periodoDe(texto);
    // Un cambio de cuenta no es un cliente que se fue
    const l = (await Baja.findAll({ attributes: ['customerId', 'nombre', 'apellido', 'nickname', 'fechaBaja', 'motivo'], raw: true }))
      .filter(b => enPeriodo(p, b.fechaBaja) && categoriaMotivo(b.motivo).clave !== 'cambio_cuenta')
      .sort((a, b) => (a.fechaBaja < b.fechaBaja ? 1 : -1));
    return {
      texto: l.length ? `${l.length} baja${l.length === 1 ? '' : 's'} en ${p.nombre}, sin contar cambios de cuenta.` : `No hay bajas registradas en ${p.nombre}.`,
      ...recortar(l.map(b => ({ titulo: nombreCompleto(b) || 'Sin nombre', detalle: `${b.fechaBaja} · ${b.motivo || 'sin motivo'}`, a: ruta(b.customerId) }))),
      enlaces: [{ texto: 'Abrir Bajas', a: '/admin/bajas' }], sugerencias: l.length ? ['¿Por qué se van los clientes?', '¿A quién puedo recuperar?'] : undefined,
    };
  },

  async resumen() {
    const o = await operacion();
    return {
      texto: `Tienes ${nClientes(o.clientes.activos)} con pantalla asignada y ${o.capacidad.ocupadas} de ${o.capacidad.total} pantallas ocupadas.`,
      filas: [
        { titulo: 'Pantallas vencidas', detalle: String(o.vencidas.pantallas) }, { titulo: 'Pantallas por vencer', detalle: String(o.porVencer.pantallas) },
        { titulo: 'Clientes con deuda', detalle: String(o.deuda.clientes) }, { titulo: 'Pantallas libres', detalle: String(o.pantallas.libres) },
      ],
      enlaces: [{ texto: 'Abrir Dashboard', a: '/admin' }],
    };
  },

  async equipos() {
    const { equipos: e } = await operacion();
    return { texto: `Hay ${e.disponibles} equipo${e.disponibles === 1 ? '' : 's'} para vender, de ${e.total} registrados.`, enlaces: [{ texto: 'Abrir Inventario', a: '/admin/devices' }] };
  },

  async planes() {
    const l = await Plan.findAll({ where: { activo: true }, attributes: ['nombre', 'precio'], order: [['precio', 'ASC']], raw: true });
    return { texto: l.length ? 'Estos son los planes activos:' : 'No hay planes activos.', ...recortar(l.map(p => ({ titulo: p.nombre, detalle: cop(p.precio) }))), enlaces: [{ texto: 'Abrir Planes', a: '/admin/plans' }] };
  },

  async guia_falla(texto) {
    const tipo = tipoFallaDe(texto);
    const enlaces = [{ texto: 'Abrir Fallas y Soporte', a: '/admin/fallas' }];
    if (!tipo) return { texto: 'Dime el código de error o qué le pasa al cliente.', sugerencias: ['Error 508', 'Se congela', 'Sin señal', 'La aplicación no abre'], enlaces };
    if (GUIA_FALLA[tipo]) return { texto: `${tipo}. ${GUIA_FALLA[tipo].join(' ')}`, enlaces };
    return {
      texto: `${tipo}. Revisa primero estas causas:`,
      filas: (CAUSAS_PROBABLES[tipo] || []).slice(0, 4).map(c => ({ titulo: c, detalle: SOLUCIONES_PROBABLES[c]?.[0] || '' })), enlaces,
    };
  },

  async fallas_abiertas() {
    const l = await FallaCuenta.findAll({ where: { solucionada: null }, attributes: ['cuentaId', 'cliente', 'customerId', 'tipo', 'fecha'], order: [['fecha', 'DESC'], ['id', 'DESC']], raw: true });
    return {
      texto: l.length ? `${l.length} falla${l.length === 1 ? '' : 's'} sin solucionar.` : 'No hay fallas abiertas.',
      ...recortar(l.map(f => ({ titulo: f.cliente || `Cuenta ${f.cuentaId}`, detalle: `${f.tipo}, desde ${f.fecha}`, a: ruta(f.customerId) }))),
      enlaces: [{ texto: 'Abrir Fallas y Soporte', a: '/admin/fallas' }],
    };
  },
};

module.exports = { consultas, tareas, EJEMPLOS };
