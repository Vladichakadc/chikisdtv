// Consultas del asistente: solo leen. Usan los mismos servicios que las páginas
// para que las cifras coincidan, y nunca piden usuario ni contraseña de cuentas.
const { Planificador, CuentaPadre, Plan, FallaCuenta, Baja } = require('../models');
const { indicadoresOperacion } = require('../services/dashboardOperacion');
const { tareasDiarias } = require('../services/tareasDiarias');
const { nombreCompleto } = require('../services/fallasCuenta');
const { categoriaMotivo } = require('../utils/motivosBaja');
const { enCache } = require('../utils/cacheDashboard');
const { calcDias, varianteDe, esCortesia } = require('../utils/planificadorAlerta');
const { filasPlanificador, unidades } = require('../services/filasPlanificador');
const { buscarClientes, porCliente, conPantallas, nPantallas, nClientes } = require('./clientes');
const { diasDichos, ventanaVence, rangoVence, umbralDias, umbralMonto, planDe, tipoFallaDe, nombreDe, periodoDe, enPeriodo } = require('./entidades');
const { consultasNegocio } = require('./consultasNegocio');
const { consultasCalculo } = require('./consultasCalculo');
const { graficar } = require('./graficar');
const { noc } = require('./consultasNoc');
const { deEsos } = require('./lista');
const { consultasConsejo } = require('./consultasConsejo');
const { consultasDetalle } = require('./consultasDetalle');
const { consultasModulos } = require('./consultasModulos');
const { consultasContador } = require('./contador');
const { consultasAnalisis } = require('./consultasAnalisis');
const { consultasRegistro } = require('./consultasRegistro');
const { familiaPlan } = require('../services/analisisPagos');
const { respuestaCliente } = require('./fichaHablada');
const { mensaje } = require('./mensajes');
const { FUENTE, clima, fraseClima, lugarDeZona, lugarEn } = require('../services/clima');
const { avisoFalla, avisados } = require('./avisoFalla');
const { comprobante } = require('./comprobante');
const { soporte, sigueIgual, yaFunciona } = require('./soporte');
const { opiniones } = require('./opiniones');
const { resumenDia } = require('./resumenDia');
const { bajasActivas } = require('./bajasActivas');
const { anioPasado } = require('./superados');
const { riesgo } = require('./riesgo');
const { consultasGraficos } = require('./consultasGraficos');
const { consultasPaneles } = require('./consultasPaneles');
const { consultasPaginas } = require('./consultasPaginas');
const { comoEnEquipo, mensajeCliente } = require('./mensajeCliente');
const { explorar } = require('./explorar');
const { investigar, temaDe } = require('./investigar');
const { aspectoDe } = require('./contexto');
const { parecida } = require('./lenguaje');
const { dias, cop, deuda, vence, recortar, ruta, palabras, plano } = require('./texto');

const EJEMPLOS = ['¿Cómo va el negocio?', '¿Qué tengo que hacer hoy?', '¿Quién vence esta semana?', '¿Quién me debe?', '¿Hay pantallas libres?', '¿Cómo van las ventas del mes?'];

const operacion = () => enCache('operacion', () => indicadoresOperacion());
const tareas = () => enCache('tareas', () => tareasDiarias());

const PREGUNTA = { deuda: '¿Cuánto debe', vence: '¿Cuándo vence', pago: 'Último pago de', plan: '¿Qué plan tiene', telefono: 'Teléfono de', fallas: 'Fallas de', equipos: 'Equipos de', antiguedad: '¿Desde cuándo es cliente' };
const TAREA = { llamar: 'llamar, ya venció', recordar: 'recordar la renovación', cobrar: 'cobrar la deuda' };

const consultas = {
  ...consultasCalculo,
  ...consultasNegocio,
  ...consultasConsejo,
  ...consultasDetalle,
  ...consultasModulos,
  ...consultasRegistro,
  ...consultasAnalisis, ...consultasContador,
  ...consultasPaginas, ...consultasPaneles, ...consultasGraficos,
  explorar: (texto) => explorar(texto),
  async investigar(texto, { clienteId, nombre } = {}) {
    if (clienteId) return investigar(texto, { clienteId });
    if (!nombre?.length) return investigar(texto, { tema: temaDe(texto, {}) });
    const l = await buscarClientes(nombre);
    if (l.length > 1) return { texto: `Hay ${l.length} clientes que coinciden. ¿Cuál investigo?`, sugerencias: l.slice(0, 5).map(c => `Investiga a ${c.nombre || c.nicknames[0] || ''} ${c.customerId}`.replace(/ +/g, ' ')) };
    return l.length ? investigar(texto, { clienteId: l[0].customerId }) : { texto: `No encontré un cliente con "${nombre.join(' ')}".` };
  },
  graficar: (texto) => graficar(texto),
  noc,
  de_esos: (texto, ctx = {}) => deEsos(texto, ctx, consultas),
  mensaje: (texto, opciones) => mensaje(texto, { ...opciones, tareas }),
  saludo: async (texto) => ({ texto: `${{ dias: 'Buenos días', tardes: 'Buenas tardes', noches: 'Buenas noches' }[texto.match(/\bbuen[oa]s (dias|tardes|noches)\b/)?.[1]] || 'Hola'}. ¿Qué necesitas revisar?`, sugerencias: EJEMPLOS.slice(0, 4) }),
  gracias: async () => ({ texto: 'Con gusto.' }),
  entendido: async () => ({ texto: '¿Qué más necesitas revisar?', sugerencias: EJEMPLOS.slice(0, 4) }),
  // En la ciudad que nombre; si no dice, la de la hora de su equipo
  // Su ánimo es actuado (client: asistente/animo.js) y lo dice
  animo(texto, { zona } = {}) {
    let h; try { h = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: zona || 'America/Bogota' }).format(new Date())); } catch { h = new Date().getHours(); }
    const como = h >= 22 || h < 5 ? 'A esta hora ya tengo sueño' : [7, 12, 13, 19].includes(h) ? 'Es hora de comer y tengo hambre' : 'Estoy bien y con ganas de trabajar';
    return { texto: `${como}. Soy un programa, así que lo actúo según la hora y el rato que llevemos, pero nunca cambia lo que te respondo.`, sugerencias: EJEMPLOS.slice(0, 3) };
  },
  async clima(texto, { zona } = {}) {
    const t = plano(texto).replace(/[¿?¡!.,]+/g, ' ').trim(), dicha = lugarEn(texto), otra = !dicha && t.match(/\ben ((?!este|el|la|las|los|mi)[a-z][a-z ]+?)(?: (?:hoy|ahora|manana))?$/)?.[1];
    if (otra) return { texto: `No tengo el clima de "${otra}". Sé el de las ciudades principales de Colombia y varias capitales.`, sugerencias: ['¿Cómo está el clima en Bogotá?', '¿Cómo está el clima en Medellín?'] };
    if (/\bmanana\b/.test(t)) return { texto: 'Solo miro el clima de ahora y si puede llover en las próximas horas, no el de mañana.', sugerencias: ['¿Cómo está el clima?'] };
    const c = await clima(dicha || lugarDeZona(zona));
    return c ? { texto: fraseClima(c), nota: `Fuente: ${FUENTE}.`, cielo: c.tipo } : { texto: 'Ahora no pude consultar el clima. Intenta en unos minutos.' };
  },
  baila: async () => ({ texto: '¡Claro! Mírame.' }),
  anio_pasado: anioPasado, bajas_activas: bajasActivas,
  ayuda: async (texto) => ({
    texto: (/\b(eres|llamas)\b/.test(palabras(texto).join(' ')) ? 'Soy Chiki, el asistente de ChikidsTV. Soy un programa, no una persona. ' : '') + 'Te digo cómo va el negocio y qué atender primero. Consulto tareas, vencimientos, deudas, pantallas libres, cuentas padre, clientes, planes, equipos y soporte. '
      + 'También ventas, qué cambió de un mes a otro, mejores clientes, medios de pago, bajas y sus motivos, costos, recargas, metas y caja. '
      + 'Cruzo datos, como "clientes de Cali con plan anual que deben", e investigo a fondo las ventas, las bajas o un cliente. '
      + 'Explico cómo se hace cada cosa en la aplicación y preparo el mensaje de cobro, de renovación o la solución de una falla para que lo envíes tú. '
      + 'Registro fallas y marco clientes contactados, siempre con tu confirmación. También te muestro el usuario y la contraseña de una cuenta padre, listos para copiar o enviar.',
    sugerencias: [...EJEMPLOS, '¿Qué módulos conoces?', 'Investiga el negocio', '¿Qué ciudad me deja más plata?', '¿Cómo renuevo a un cliente?', '¿Qué hago con el error 508?', '¿A quién le avisé de las fallas?', '¿Qué preguntas no entendiste?'],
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
    const plan = planDe(texto), r = ventanaVence(texto);
    if (r.max < 0) return { texto: `Esa fecha ya pasó. Los que siguen sin renovar están en los vencidos.`, sugerencias: ['¿Quiénes están vencidos?'] };
    const todas = (await filasPlanificador(['idPantalla', 'customerId', 'nombre', 'apellido', 'nickname', 'pantallas', 'duracionReal', 'cortesia', 'alertaReal']))
      .filter(p => varianteDe(p) !== 'libre')
      .map(p => ({ ...p, dias: calcDias(p.duracionReal || p.finalizacion) }))
      .filter(p => p.dias != null && p.dias >= r.min && p.dias <= r.max && (!plan || familiaPlan(p.tipoPlan) === plan))
      .sort((a, b) => a.dias - b.dias);
    const cortesia = (p) => esCortesia(p.cortesia) || esCortesia(p.alertaReal), filas = todas.filter(p => !cortesia(p)), regaladas = nClientes(porCliente(todas.filter(cortesia), () => '').length);
    const cuando = `${r.cuando}${plan ? `, con plan ${plan.toLowerCase()}` : ''}`;
    const clientes = porCliente(filas, ps => conPantallas(vence(ps[0].dias), ps));
    return {
      texto: `${clientes.length ? `${clientes.length === 1 ? 'Vence 1 cliente' : `Vencen ${clientes.length} clientes`} ${cuando}.` : `Nadie vence ${cuando}.`}${todas.length > filas.length ? ` Aparte ${regaladas.startsWith('1 ') ? 'vence' : 'vencen'} ${regaladas} de cortesía, que no se cobra${regaladas.startsWith('1 ') ? '' : 'n'}.` : ''}`,
      ...recortar(clientes), enlaces: [{ texto: 'Abrir Planificador', a: '/admin/planificador' }],
    };
  },

  async vencidas(texto) {
    const { vencidas, listas } = await operacion();
    // Primero lo reciente: es lo que más se recupera
    const filas = [...listas.vencidas].sort((a, b) => b.diasRestantes - a.diasRestantes), hace = (ps) => conPantallas(`${vence(ps[0].diasRestantes)}${ps.every(p => p.cortesia) ? ' · cortesía' : ''}`, ps);
    const u = umbralDias(texto), p = periodoDe(texto), plan = planDe(texto), t = palabras(texto).join(' ');
    const porFecha = p.dicho && !p.enCurso && /\bvenci(o|eron|d)/.test(t);
    if (u || porFecha || plan) {
      const l = filas.filter(x => (!u || (u.mas ? -x.diasRestantes > u.n : -x.diasRestantes < u.n)) && (!porFecha || enPeriodo(p, x.duracionReal || x.finalizacion)) && (!plan || familiaPlan(x.tipoPlan) === plan));
      const de = [u && `con ${u.nombre} de vencido`, porFecha && `con vencimiento ${p.tipo === 'dias' ? p.nombre : `en ${p.nombre}`}`, plan && `con plan ${plan.toLowerCase()}`].filter(Boolean).join(', '), c = porCliente(l, hace);
      return { texto: c.length ? `${nClientes(c.length)} sin renovar ${de}.` : `No hay clientes sin renovar ${de}.`, ...recortar(c), enlaces: [{ texto: 'Abrir Planificador', a: '/admin/planificador' }], sugerencias: ['¿Quiénes están vencidos?'] };
    }
    return {
      texto: vencidas.pantallas ? `Hay ${nPantallas(vencidas.pantallas)} con el plan vencido, de ${nClientes(vencidas.clientes)}. ${vencidas.venceHoy} vence${vencidas.venceHoy === 1 ? '' : 'n'} hoy.` : 'No hay pantallas vencidas.',
      ...recortar(porCliente(filas, hace)),
      enlaces: [{ texto: 'Abrir Planificador', a: '/admin/planificador' }],
    };
  },

  async deudas(texto) {
    const { deuda: d } = await operacion();
    if (!d.clientes) return { texto: 'Ningún cliente tiene deuda de licencias.' };
    const filas = await Planificador.findAll({ where: { debe: true }, attributes: ['idPantalla', 'customerId', 'nombre', 'apellido', 'nickname', 'montoDebe', 'montoDebeUSD', 'debeDesde'], raw: true });
    const suma = (ps, k) => ps.reduce((s, p) => s + (Number(p[k]) || 0), 0);
    // Por lo que debe el cliente entre todas sus pantallas, no por cada una
    const de = (p) => String(p.customerId || p.nickname || p.idPantalla).trim(), totales = new Map();
    for (const p of filas) { const x = totales.get(de(p)) || { cop: 0, usd: 0 }; x.cop += Number(p.montoDebe) || 0; x.usd += Number(p.montoDebeUSD) || 0; totales.set(de(p), x); }
    filas.sort((a, b) => totales.get(de(b)).cop - totales.get(de(a)).cop || totales.get(de(b)).usd - totales.get(de(a)).usd);
    const m = umbralMonto(texto), u = umbralDias(texto), enlaces = [{ texto: 'Abrir Planificador', a: '/admin/planificador' }];
    const detalle = ps => deuda(suma(ps, 'montoDebe'), suma(ps, 'montoDebeUSD')) || 'sin monto registrado';
    if (m || u) {
      const llevan = (ps) => Math.max(...ps.map(p => (p.debeDesde ? -calcDias(p.debeDesde) : -1)));
      const sinFecha = u ? new Set(filas.filter(p => !p.debeDesde).map(p => String(p.customerId || p.idPantalla))).size : 0;
      const l = porCliente(filas, detalle, (ps) => {
        const total = suma(ps, m?.usd ? 'montoDebeUSD' : 'montoDebe'), hace = llevan(ps);
        return (!m || (total > 0 && (m.mas ? total > m.n : total < m.n))) && (!u || (hace >= 0 && (u.mas ? hace > u.n : hace < u.n)));
      });
      const cuales = [m && `${m.mas ? 'más' : 'menos'} de ${m.usd ? `US$${m.n}` : cop(m.n)}`, u && `desde hace ${u.nombre}`].filter(Boolean).join(', ');
      return { texto: `${l.length ? `${nClientes(l.length)} ${l.length === 1 ? 'debe' : 'deben'}` : 'Nadie debe'} ${cuales}.${sinFecha ? ` ${nClientes(sinFecha)} con deuda no ${sinFecha === 1 ? 'tiene' : 'tienen'} la fecha registrada.` : ''}`, ...recortar(l), enlaces, sugerencias: ['¿Quién me debe?'] };
    }
    // "¿quién es el que más me debe?" pide un nombre, no solo la lista
    const pide = plano(texto).match(/\b(mas|menos)\b/)?.[1], lista = pide ? porCliente(filas.filter(p => totales.get(de(p)).cop > 0), detalle) : [];
    const quien = !lista.length ? '' : lista.length === 1 ? `Quien te debe es ${lista[0].titulo}: ${lista[0].detalle}. ` : (() => {
      const x = pide === 'mas' ? lista[0] : lista.at(-1);
      return `Quien ${pide === 'mas' ? 'más' : 'menos'} te debe${d.usd > 0 ? ' en pesos' : ''} es ${x.titulo}: ${x.detalle}. `;
    })();
    return {
      texto: `${quien}${quien ? 'En total son ' : ''}${nClientes(d.clientes)} con deuda de licencias, por ${deuda(d.cop, d.usd) || 'un monto sin registrar'}.`,
      ...recortar(porCliente(filas, detalle)), enlaces,
    };
  },

  async libres() {
    const { capacidad: c } = await operacion();
    const filas = (await filasPlanificador(['idPantalla', 'nombre', 'apellido', 'nickname', 'pantallas'])).filter(p => varianteDe(p) === 'libre');
    const cuentas = new Map();
    for (const p of filas) cuentas.set(p.cuentaId, (cuentas.get(p.cuentaId) || 0) + unidades(p));
    return {
      texto: c.libres ? `Hay ${nPantallas(c.libres)} libre${c.libres === 1 ? '' : 's'} de ${c.total} (${c.pctOcupacion}% de ocupación).` : 'No hay pantallas libres.',
      ...recortar([...cuentas].filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ titulo: `Cuenta ${id}`, detalle: `${n} libre${n === 1 ? '' : 's'}`, a: null }))),
      enlaces: [{ texto: 'Abrir Planificador', a: '/admin/planificador' }],
    };
  },

  async cuentas_padre(texto) {
    const t = plano(texto), dicho = diasDichos(t) != null || !!rangoVence(t) || /\b(hoy|manana|semana|quincena|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/.test(t), total = await CuentaPadre.count();
    // Sin decir hasta cuándo, un mes. "Vencidas" son solo las que ya se pasaron
    const soloVencidas = !dicho && /\bvencid[oa]s?\b|\bvenci(o|eron)\b/.test(t), r = dicho ? ventanaVence(t) : ventanaVence('30 dias');
    // Solo código y fecha: el usuario y la contraseña no se leen
    const todas = (await CuentaPadre.findAll({ attributes: ['cuentaId', 'fechaFin'], raw: true })).map(c => ({ ...c, dias: calcDias(c.fechaFin) })).filter(c => c.dias != null).sort((a, b) => a.dias - b.dias);
    const enlaces = [{ texto: 'Abrir Cuentas Padre', a: '/admin/cuentas-padre' }], fila = (c) => ({ titulo: `Cuenta ${c.cuentaId}`, detalle: vence(c.dias), a: null }), cuantas = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
    const ya = todas.filter(c => c.dias < 0), pedidas = todas.filter(c => c.dias >= Math.max(0, r.min) && c.dias <= r.max);
    if (soloVencidas) return { texto: ya.length ? `${cuantas(ya.length, 'cuenta padre está vencida', 'cuentas padre están vencidas')}, de ${total}.` : `Ninguna de tus ${total} cuentas padre está vencida.`, ...recortar([...ya].reverse().map(fila)), enlaces, sugerencias: ['¿Qué cuentas padre vencen este mes?'] };
    if (r.max < 0) return { texto: `Esa fecha ya pasó. Hoy hay ${cuantas(ya.length, 'cuenta padre vencida', 'cuentas padre vencidas')}.`, ...recortar([...ya].reverse().map(fila)), enlaces };
    // Si en ese plazo no hay ninguna, se dice cuál es la próxima
    const proxima = todas.find(c => c.dias >= 0);
    return {
      texto: (pedidas.length ? `${cuantas(pedidas.length, 'cuenta padre vence', 'cuentas padre vencen')} ${r.cuando}, de ${total} que tienes.` : `Tienes ${total} cuentas padre y ninguna vence ${r.cuando}.${proxima ? ` La próxima es la ${proxima.cuentaId}, que ${vence(proxima.dias)}, el ${String(proxima.fechaFin).slice(0, 10)}.` : ''}`)
        + (ya.length ? ` Aparte ${cuantas(ya.length, 'ya está vencida', 'ya están vencidas')}.` : ''),
      ...recortar([...pedidas, ...(r.min > 0 ? [] : ya)].map(fila)),
      enlaces,
    };
  },

  async cliente(texto, { clienteId, aspecto = aspectoDe(texto), nombre } = {}) {
    if (clienteId) return respuestaCliente(clienteId, aspecto, texto);
    const tokens = nombre?.length ? nombre : nombreDe(texto);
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
      if (cerca.length === 1) return respuestaCliente(cerca[0].customerId, aspecto, texto);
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
    return respuestaCliente(l[0].customerId, aspecto, texto);
  },

  async bajas(texto) {
    let p = periodoDe(texto);
    // "la última baja" puede no ser de este mes
    if (!p.dicho && /\b(ultim[oa]s?|recientes?)\b/.test(palabras(texto).join(' '))) p = { desde: '0000-01', hasta: '9999-12', nombre: 'todo el historial, de la más reciente a la más antigua' };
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

  async planes() {
    const l = await Plan.findAll({ where: { activo: true }, attributes: ['nombre', 'precio'], order: [['precio', 'ASC']], raw: true });
    return { texto: l.length ? 'Estos son los planes activos:' : 'No hay planes activos.', ...recortar(l.map(p => ({ titulo: p.nombre, detalle: cop(p.precio) }))), enlaces: [{ texto: 'Abrir Planes', a: '/admin/plans' }] };
  },

  // Soporte de nivel 1. `paso`: lo que contestó después de probar
  guia_falla: (texto, ctx = {}) => ({ igual: sigueIgual, funciona: yaFunciona }[ctx.paso] || soporte)(texto, ctx),

  // El mensaje de una falla registrada, y a quién ya se le escribió (avisoFalla.js)
  aviso_falla: (texto, ctx = {}) => avisoFalla(texto, ctx),
  // El comprobante de pago, con el mismo diseño del Planificador (comprobante.js)
  comprobante: (texto, ctx = {}) => comprobante(texto, ctx),
  avisados: (texto) => avisados(texto),

  riesgo: async (texto) => riesgo(texto),
  al_dia: async () => resumenDia(),
  opiniones: async () => opiniones(),
  // Un mensaje pegado tal como lo escribió el cliente (mensajeCliente.js)
  como_equipo: async (texto) => comoEnEquipo(texto),
  mensaje_cliente: (texto, ctx = {}) => mensajeCliente(texto, ctx, consultas.cliente),

  async fallas_abiertas(texto) {
    const tipo = tipoFallaDe(texto), todas = await FallaCuenta.findAll({ where: { solucionada: null }, attributes: ['cuentaId', 'cliente', 'customerId', 'tipo', 'fecha'], order: [['fecha', 'DESC'], ['id', 'DESC']], raw: true });
    const l = tipo ? todas.filter(f => f.tipo === tipo) : todas;
    if (tipo && !l.length) return { texto: `No hay fallas abiertas de "${tipo}". De otros tipos hay ${todas.length}.`, enlaces: [{ texto: 'Abrir Fallas y Soporte', a: '/admin/fallas' }], sugerencias: ['¿Qué fallas hay abiertas?'] };
    return {
      texto: l.length ? `${l.length} falla${l.length === 1 ? '' : 's'} sin solucionar${tipo ? `, de "${tipo}"` : ''}.` : 'No hay fallas abiertas.',
      ...recortar(l.map(f => ({ titulo: f.cliente || `Cuenta ${f.cuentaId}`, detalle: `${f.tipo}, desde ${f.fecha}`, a: ruta(f.customerId) }))),
      enlaces: [{ texto: 'Abrir Fallas y Soporte', a: '/admin/fallas' }],
    };
  },
};

module.exports = { consultas, tareas, EJEMPLOS };
