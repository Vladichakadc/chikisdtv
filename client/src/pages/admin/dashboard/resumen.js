// "Resumen" del Dashboard: qué exige atención hoy, en orden de urgencia.
// Solo ordena cifras que ya calculan otros módulos. Se prueba en resumen.test.js.
import { fmtPesos } from '../pagos/lecturas'
import { avance, fechaCorta } from '../gastos/lecturas'

const n = (v, uno, varios) => `${v} ${v === 1 ? uno : varios}`
const ORDEN = { alerta: 0, atencion: 1 }

// Meta atrasada: lleva menos de lo que corresponde a los días que ya pasaron
export function ritmoMeta(plan, hoy = new Date()) {
  const a = plan && avance(plan.actual.ingresos, plan.meta?.ingresos, plan.actual.diasRestantes)
  if (!a) return null
  const dias = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate()
  const esperado = Math.round((hoy.getDate() / dias) * 100)
  return { ...a, esperado, atrasada: !a.cumplida && a.pct < esperado - 10 }
}

export function atencion({ operacion, stats, plan, pulso, fallas } = {}, hoy = new Date()) {
  const lista = []
  const agregar = (si, item) => si && lista.push(item)
  const v = operacion?.vencidas, p = operacion?.porVencer, cap = operacion?.capacidad
  agregar(v?.clientes > 0, { id: 'vencidos', tono: 'alerta', titulo: `${n(v?.clientes, 'cliente vencido', 'clientes vencidos')} sin renovar`,
    detalle: `${n(v?.pantallas, 'pantalla', 'pantallas')}${v?.venceHoy ? ` · ${v.venceHoy} ${v.venceHoy === 1 ? 'vence' : 'vencen'} hoy` : ''}`, accion: 'Contactar', vista: 'operacion' })
  const f = fallas?.abiertas.length
  agregar(f > 0, { id: 'fallas', tono: 'alerta', titulo: `${n(f, 'falla', 'fallas')} sin arreglar`,
    detalle: `${n(fallas?.afectadas, 'pantalla afectada', 'pantallas afectadas')} · ${!fallas?.masAntigua ? 'desde hoy' : `${f === 1 ? 'desde' : 'la más antigua,'} hace ${n(fallas.masAntigua, 'día', 'días')}`}`, accion: 'Ver fallas', vista: 'fallas' })
  const caja = plan?.caja
  agregar(caja?.saldo && caja.primeraEnRojo, { id: 'caja', tono: 'alerta', titulo: 'La caja no alcanzaría',
    detalle: caja?.primeraEnRojo && `Desde la semana del ${fechaCorta(caja.primeraEnRojo)}, según la proyección a 90 días`, accion: 'Ver caja', ruta: '/admin/gastos-y-metas' })
  const churn = pulso?.tarjetas.find(t => t.id === 'churn')
  agregar(['alerta', 'atencion'].includes(churn?.tono), { id: 'abandono', tono: churn?.tono, titulo: `Abandono de ${Number(churn?.valor).toLocaleString('es-CO')}% el último mes`,
    detalle: churn?.detalle, accion: 'Ver retención', ruta: '/admin/retencion' })
  const meta = ritmoMeta(plan, hoy)
  agregar(meta?.atrasada, { id: 'meta', tono: 'atencion', titulo: `La meta del mes va en ${meta?.pct}%`,
    detalle: `Por los días que han pasado debería ir cerca del ${meta?.esperado}%`, accion: 'Ver meta', ruta: '/admin/gastos-y-metas' })
  const cop = stats?.montoDeudaTotal || 0, usd = stats?.montoDeudaUSD || 0
  agregar(stats?.clientesConDeuda > 0, { id: 'deuda', tono: 'atencion', titulo: `${[cop > 0 && fmtPesos(cop), usd > 0 && `US$${Number(usd).toLocaleString('en-US')}`].filter(Boolean).join(' + ') || 'Saldos'} por cobrar`,
    detalle: `${n(stats?.clientesConDeuda, 'cliente', 'clientes')} con saldo pendiente`, accion: 'Cobrar', categoria: 'debe' })
  agregar(p?.clientes > 0, { id: 'porVencer', tono: 'atencion', titulo: `${n(p?.clientes, 'cliente vence', 'clientes vencen')} en ${operacion?.diasAlerta ?? 8} días`,
    detalle: `${n(p?.pantallas, 'pantalla', 'pantallas')} para renovar a tiempo`, accion: 'Anticipar', categoria: 'alerta' })
  agregar(cap?.total > 0 && cap.libres <= 3, { id: 'cupos', tono: 'atencion', titulo: cap?.libres ? `Solo ${cap.libres === 1 ? 'queda 1 cupo' : `quedan ${cap.libres} cupos`} para vender` : 'No quedan cupos para vender',
    detalle: 'La próxima venta puede necesitar otra cuenta padre', accion: 'Ver cuentas', ruta: '/admin/cuentas-padre' })
  return lista.sort((a, b) => ORDEN[a.tono] - ORDEN[b.tono])
}
