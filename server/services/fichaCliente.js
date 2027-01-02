// Todo lo de un cliente en un solo lugar, leído de cada módulo por su ID.
// Solo lectura: nada se copia ni se guarda aparte. Las cifras salen de la misma
// función que usa el módulo Clientes para que siempre coincidan.
const { Op, fn, col, where: comparar } = require('sequelize');
const { Client, TablaCliente, Planificador, Venta, VentaEquipo, Baja, Device, FallaCuenta, AvisoFalla, OfertaRegreso, Recordatorio } = require('../models');
const { calcularServicioClientes, esLibre } = require('./servicioClientes');
const { conCuentaPadre } = require('./cuentaPadreDatos');
const { sinPassword, enrichPantalla } = require('../utils/pantallaVista');
const { todayStr } = require('../utils/dateUtils');

const txt = (v) => String(v ?? '').trim();
const nombreDe = (r) => [r.nombre, r.apellido].map(txt).filter(Boolean).join(' ');
const plano = (t) => txt(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
const dia = (v) => new Date(v).toLocaleDateString('en-CA');
const recientes = (campo) => (a, b) => (txt(a[campo]) < txt(b[campo]) ? 1 : -1);
const deId = (id) => comparar(fn('trim', col('customerId')), id);

// Registros con su mismo nombre completo pero sin ID: no entran en la ficha
async function sinIdConNombre(nombre) {
  if (!nombre.includes(' ')) return {}; // solo el nombre de pila no identifica a nadie
  const where = { [Op.or]: [{ customerId: null }, deId('')] };
  const buscar = (M) => M.findAll({ where, attributes: ['nombre', 'apellido'], raw: true });
  const listas = await Promise.all([Venta, VentaEquipo, Baja, Planificador].map(buscar));
  const [pagos, equipos, bajas, pantallas] = listas.map(l => l.filter(r => plano(nombreDe(r)) === plano(nombre)).length);
  return { pagos, equipos, bajas, pantallas };
}

async function fichaCliente(customerId) {
  const id = txt(customerId);
  if (!id) return null;
  const where = deId(id);
  const [ficha, cuenta, filas, pagos, equipos, bajas, fallas, avisos, recordatorios, referidos] = await Promise.all([
    TablaCliente.findOne({ where, raw: true }),
    Client.findOne({ where, attributes: ['id', 'phone', 'observaciones'], raw: true }),
    Planificador.findAll({ where, order: [['duracionReal', 'ASC'], ['idPantalla', 'ASC']], raw: true }),
    Venta.findAll({ where, raw: true }),
    VentaEquipo.findAll({ where, raw: true }),
    Baja.findAll({ where, raw: true }),
    FallaCuenta.findAll({ where: { [Op.or]: [{ customerId: id }, { clientes: { [Op.like]: `%${JSON.stringify(id)}%` } }] }, raw: true }),
    AvisoFalla.findAll({ where: { clave: `c:${id}` }, raw: true }),
    Recordatorio.findAll({ where, raw: true }),
    TablaCliente.findAll({ where: { referido: id }, attributes: ['customerId', 'nombre', 'apellido'], raw: true }),
  ]);
  const base = ficha || [...filas, ...pagos, ...equipos, ...bajas][0];
  if (!base) return null;

  const enUso = filas.filter(p => !esLibre(p.nickname));
  const [pantallas, registrados, ofertas, avisadas, referidoPor, sinId] = await Promise.all([
    conCuentaPadre(enUso),
    cuenta ? Device.findAll({ where: { clientId: cuenta.id }, attributes: ['id', 'nombre', 'tipo', 'mac', 'activo'], raw: true }) : [],
    OfertaRegreso.findAll({ where: { idBaja: bajas.map(b => b.idBaja).filter(Boolean) }, raw: true }),
    FallaCuenta.findAll({ where: { id: avisos.map(a => a.fallaId) }, attributes: ['id', 'tipo', 'cuentaId'], raw: true }),
    ficha?.referido ? TablaCliente.findOne({ where: deId(txt(ficha.referido)), attributes: ['customerId', 'nombre', 'apellido'], raw: true }) : null,
    sinIdConNombre(nombreDe(base)),
  ]);
  const hoy = todayStr();
  const vacio = { pantallas: 0, estado: 'sin_servicio', proximoVence: null, diasVence: null, ultimoPago: null, diasSinPagar: null, totalPagado: 0, pagos: 0, recaudo12m: 0, compras: 0, unidades: 0, totalEquipos: 0, equipos12m: 0, bajas: 0 };
  const suma = (l, campo) => l.reduce((s, x) => s + (Number(x[campo]) || 0), 0);
  const deben = enUso.filter(p => p.debe), equiposDeben = equipos.filter(e => e.debe === 'SI');
  const fallaDe = new Map(avisadas.map(f => [f.id, f]));

  return {
    hoy,
    cliente: {
      customerId: id, nombre: txt(base.nombre), apellido: txt(base.apellido), enTabla: !!ficha,
      telefono: txt(cuenta?.phone) || txt(ficha?.movil) || null, movil: txt(ficha?.movil) || null,
      pais: txt(ficha?.pais) || null, ciudad: txt(ficha?.ciudad) || null, genero: txt(ficha?.genero) || null,
      tipoCliente: txt(ficha?.tipoCliente) || null, canal: ficha?.canal || null, referido: txt(ficha?.referido) || null,
      observaciones: txt(cuenta?.observaciones) || null,
      desde: [...pagos.flatMap(v => [v.fechaAlta, v.fecha]), ...equipos.map(v => v.fecha)].filter(Boolean).map(f => String(f).slice(0, 10)).filter(f => f <= hoy).sort()[0] || null,
    },
    referidoPor: referidoPor && { customerId: referidoPor.customerId, nombre: nombreDe(referidoPor) },
    referidos: referidos.map(r => ({ customerId: r.customerId, nombre: nombreDe(r) || r.customerId })),
    servicio: calcularServicioClientes({ pantallas: filas, ventas: pagos, equipos, bajas }, { hoy })[id] || vacio,
    deuda: { cop: suma(deben, 'montoDebe') + suma(equiposDeben, 'saldoDebe'), usd: suma(deben, 'montoDebeUSD'), registros: deben.length + equiposDeben.length },
    pantallas: pantallas.map(p => sinPassword(enrichPantalla(p))),
    pagos: pagos.sort(recientes('fecha')).map(v => ({ id: v.idVM, fecha: v.fecha, tipoPago: v.tipoPago, tipoPlan: v.tipoPlan, nickname: v.nickname, idPantalla: v.idPantalla, precioVenta: v.precioVenta, medioPago: v.medioPago })),
    equipos: equipos.sort(recientes('fecha')).map(v => ({ id: v.idVM, fecha: v.fecha, equipo: v.tipoFire || v.sku, serial: v.serial, garantia: v.garantia, precioVenta: v.precioVenta, saldoDebe: v.debe === 'SI' ? v.saldoDebe : null })),
    registrados,
    fallas: fallas.sort(recientes('fecha')).map(f => ({ id: f.id, fecha: f.fecha, cuentaId: f.cuentaId, idPantalla: f.idPantalla, tipo: f.tipo, detalle: f.detalle, causa: f.causa, solucion: f.solucion, solucionada: f.solucionada })),
    bajas: bajas.sort(recientes('fechaBaja')).map(b => ({ id: b.idBaja || b.id, fechaBaja: b.fechaBaja, nickname: b.nickname, tipoPlan: b.tipoPlan, pantallas: b.pantallas, motivo: b.motivo, observaciones: b.observaciones })),
    mensajes: [
      ...recordatorios.map(r => ({ id: `r${r.id}`, fecha: dia(r.createdAt), tipo: r.tipo, canal: r.canal, detalle: r.nickname || r.idPantalla })),
      ...avisos.map(a => ({ id: `a${a.id}`, fecha: dia(a.createdAt), tipo: { arreglada: 'falla_arreglada', confirmar: 'falla_confirmar' }[a.etapa] || 'falla', canal: a.canal, detalle: [fallaDe.get(a.fallaId)?.tipo, fallaDe.get(a.fallaId)?.cuentaId].filter(Boolean).join(' · ') })),
      ...ofertas.map(o => ({ id: `o${o.id}`, fecha: o.fecha, tipo: 'oferta', canal: o.medio, detalle: [o.plan, o.descuento ? `${o.descuento}% de descuento` : null].filter(Boolean).join(' · ') })),
    ].sort(recientes('fecha')),
    sinId,
  };
}

module.exports = { fichaCliente };
