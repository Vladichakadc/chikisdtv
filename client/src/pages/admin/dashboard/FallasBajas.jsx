import { AlertTriangle, ArrowRight, Banknote, CheckCircle2, Clock, MessageSquareWarning, Undo2, UserMinus, UserX } from 'lucide-react'
import { cn } from '../../../utils/cn'
import { formatDate } from '../../../utils/excelUtils'
import { EnlaceCliente } from '../../../components/ui/EnlaceCliente'
import { Panel } from '../../../components/ui/Panel'
import { TarjetaIndicador } from '../../../components/ui/TarjetaIndicador'
import { Columnas, Ranking } from '../inventario/GraficasInventario'
import { BajasPorMes, MotivosRanking } from '../bajas/GraficasBajas'
import { conMotivoReal, fmtPesos, fmtPesosCorto, variacion } from '../bajas/lecturas'
import { DIAS_BAJA, MUCHAS, VENTANA, dias } from '../fallas/resumen'
import { nombreMes } from '../pagos/lecturas'

// Pestaña "Fallas y bajas" del Dashboard y su resumen. No calcula nada propio:
// las fallas salen de fallas/resumen.js (Fallas y Soporte) y las bajas de
// GET /admin/bajas/analisis (Análisis de Bajas), con las mismas cifras.

const plural = (n, uno, varios) => `${Number(n).toLocaleString('es-CO')} ${n === 1 ? uno : varios}`
const decimal = (v) => (v == null ? '—' : v.toLocaleString('es-CO', { maximumFractionDigits: 1 }))
const cuantoHace = (d) => (d <= 0 ? 'hoy' : `hace ${plural(d, 'día', 'días')}`)
const cambio = (a, b) => (b > 0 ? Math.round(((a - b) / b) * 1000) / 10 : null)
const Ver = ({ onClick, children }) => <button type="button" onClick={onClick} className="inline-flex min-h-[40px] items-center gap-1 text-[13px] font-semibold text-brand-dark hover:underline">{children} <ArrowRight size={14} aria-hidden /></button>
const NoCargo = ({ que }) => <p className="py-6 text-center text-sm text-slate-600">No se pudieron cargar {que}. Toca Sincronizar para intentarlo de nuevo.</p>

function Cifras({ filas }) {
  return (
    <dl className="divide-y divide-slate-100 text-[13px]">
      {filas.map(([t, v, alerta]) => <div key={t} className="flex justify-between gap-3 py-1.5"><dt className="text-slate-600">{t}</dt><dd className={cn('text-right font-semibold tabular-nums', alerta ? 'text-red-700' : 'text-brand-accent')}>{v}</dd></div>)}
    </dl>
  )
}

// En la pestaña Resumen: lo esencial y el paso al detalle
export function ResumenFallasBajas({ fallas: f, bajas: b, onVer }) {
  if (!f && !b) return null
  const r = b?.porPeriodo.ultimos12.resumen, motivo = b && conMotivoReal(b.motivos.ultimos12.categorias)[0], mes = b?.porMes.at(-1)
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {f && (
        <Panel titulo="Fallas y reportes" detalle={`Últimos ${VENTANA} días`}
          accion={<span className={cn('dash-num text-2xl font-bold', f.abiertas.length ? 'text-red-700' : 'text-brand-accent')}>{f.abiertas.length} <span className="text-[13px] font-semibold">sin arreglar</span></span>}>
          <Cifras filas={[['Pantallas sin servicio hoy', f.afectadas, f.afectadas > 0], ['Reportes', f.recientes], ['Lo que más falla', f.tipos[0]?.nombre || 'Sin fallas'], ['Días en arreglarse', decimal(f.promedio)]]} />
          <div className="mt-2"><Ver onClick={() => onVer('db-fallas')}>Ver fallas</Ver></div>
        </Panel>
      )}
      {b && (
        <Panel titulo="Bajas de clientes" detalle="Últimos 12 meses" accion={<span className="dash-num text-2xl font-bold text-brand-accent">{r.bajas}</span>}>
          <Cifras filas={[['Este mes', mes?.bajas ?? 0], ['Motivo más repetido', motivo?.nombre || 'Sin motivos registrados'], ['Ingreso mensual que se fue', fmtPesos(r.ingresoPerdido)], ['Volvieron', `${r.recuperados} de ${r.bajas}`]]} />
          <div className="mt-2"><Ver onClick={() => onVer('db-bajas')}>Ver bajas</Ver></div>
        </Panel>
      )}
    </div>
  )
}

const MAX_LISTA = 6
function Lista({ filas, onMas, mas }) {
  return (
    <>
      <ul className="-my-1 divide-y divide-slate-100">
        {filas.map(x => (
          <li key={x.id} className="flex items-baseline justify-between gap-3 py-2.5">
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-brand-accent"><EnlaceCliente id={x.customerId}>{x.titulo}</EnlaceCliente></span>
              <span className="block text-[12.5px] leading-snug text-slate-600">{x.detalle}</span>
            </span>
            <span className={cn('shrink-0 text-right text-[12.5px] tabular-nums', x.alerta ? 'font-semibold text-red-700' : 'text-slate-600')}>{x.cuando}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2"><Ver onClick={onMas}>{mas}</Ver></div>
    </>
  )
}

function Fallas({ f, movil, hoy, onExplicar, onIr }) {
  const ver = { label: 'Ver Fallas y Soporte', onClick: () => onIr('/admin/fallas') }, problemas = f.cuentas.filter(c => c.problematica)
  const tarjetas = [
    { icon: AlertTriangle, titulo: 'Sin arreglar', valor: f.abiertas.length, tono: f.abiertas.length ? 'alerta' : 'bueno', detalle: f.abiertas.length ? plural(f.afectadas, 'pantalla sin servicio', 'pantallas sin servicio') : 'Todo funcionando',
      queEs: 'Fallas que siguen abiertas, sin importar cuándo empezaron.', comoSeCalcula: 'Registros sin fecha de solución. Si cayó toda la cuenta, sus pantallas se suman **una sola vez**.' },
    { icon: MessageSquareWarning, titulo: 'Reportes', valor: f.recientes, detalle: `En ${VENTANA} días`, cambio: { valor: cambio(f.recientes, f.antes), invertido: true, texto: `vs. los ${VENTANA} anteriores` },
      queEs: `Fallas registradas en los últimos ${VENTANA} días, de un cliente o de una cuenta completa.`, comoSeCalcula: `Se cuentan por la fecha en que empezaron y se comparan con los ${VENTANA} días anteriores. Fallas y Soporte también suma las **abiertas más antiguas**, por eso puede mostrar más.` },
    { icon: Clock, titulo: 'Días en arreglarse', valor: decimal(f.promedio), detalle: f.promedio === 0 ? 'Se arreglan el mismo día' : f.promedio == null ? 'Aún sin fallas arregladas' : 'En promedio',
      queEs: 'Cuánto espera un cliente hasta volver a tener servicio.', comoSeCalcula: `Promedio de días entre el inicio y la solución, en ${VENTANA} días. **0** significa el mismo día.` },
    { icon: UserX, titulo: 'Bajas tras una falla', valor: f.trasFalla.tras.length, detalle: `De ${plural(f.trasFalla.total, 'baja', 'bajas')} en 12 meses`,
      queEs: `Clientes que se fueron hasta ${DIAS_BAJA} días después de una falla que los afectó.`, comoSeCalcula: 'Se cruza cada baja con los clientes afectados por cada falla. **No prueba** que se fueran por eso. No cuenta las fallas del internet o del equipo del cliente.' },
  ]
  return (
    <section aria-labelledby="db-fallas" className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="db-fallas" className="dash-num text-2xl font-bold text-brand-accent">Fallas y reportes</h2>
        <Ver onClick={ver.onClick}>Abrir Fallas y Soporte</Ver>
      </header>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {tarjetas.map(({ icon, queEs, comoSeCalcula, ...t }) => <TarjetaIndicador key={t.titulo} {...t} onClick={() => onExplicar({ title: t.titulo, value: t.valor, icon, queEs, comoSeCalcula, origen: 'Fallas y Soporte.', action: ver })} />)}
      </div>
      {problemas.length > 0 && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          Con {MUCHAS} o más fallas en {VENTANA} días: <strong>{problemas.map(c => c.cuentaId).join(', ')}</strong>. Conviene reclamar al proveedor o mover esas pantallas a otra cuenta.
        </p>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel titulo="Fallas sin arreglar" detalle={f.abiertas.length > MAX_LISTA ? `Las ${MAX_LISTA} más antiguas, de ${f.abiertas.length}` : f.abiertas.length ? 'La más antigua primero' : undefined}>
          {f.abiertas.length ? <Lista onMas={ver.onClick} mas="Atender en Fallas y Soporte" filas={f.abiertas.slice(0, MAX_LISTA).map((x) => {
            const d = dias(x.fecha, hoy)
            return { id: x.id, customerId: x.customerId, titulo: x.cliente || `Cuenta ${x.cuentaId}`, detalle: `${x.tipo} · ${x.idPantalla ? `pantalla ${x.idPantalla}` : plural(x.pantallas, 'pantalla', 'pantallas')}`, cuando: cuantoHace(d), alerta: d >= 2 }
          })} /> : <p className="flex items-center gap-2 py-10 text-sm text-slate-700"><CheckCircle2 size={18} aria-hidden className="text-emerald-600" /> No hay fallas pendientes.</p>}
        </Panel>
        <Panel titulo="Reportes por mes" detalle={`Últimos ${movil ? 6 : 12} meses. El mes en curso va incompleto`}>
          <Columnas datos={f.meses.slice(movil ? -6 : -12)} campo="mes" valor="reportes" formato={String} color="#dc2626" etiqueta={(m) => nombreMes(m, { corto: true, conAnio: false })} anchoEje={28}
            detalle={(m) => [`${nombreMes(m.mes)}${m.parcial ? ' · en curso' : ''}`, plural(m.reportes, 'reporte', 'reportes')]} vacio="No hay reportes en estos meses." />
        </Panel>
        {f.registros > 0 && [['¿Qué falla más?', f.tipos, '#dc2626'], ['¿Por qué falla?', f.causas, '#ea580c']].map(([titulo, l, color]) => (
          <Panel key={titulo} titulo={titulo} detalle={`Últimos ${VENTANA} días, más lo que sigue abierto`}>
            <Ranking datos={l.slice(0, 5)} campo="nombre" valor="reportes" formato={String} color={color} movil={movil} nombresLargos detalle={(x) => [plural(x.reportes, 'reporte', 'reportes'), `${Math.round((x.reportes / f.registros) * 100)}% del total`]} />
          </Panel>
        ))}
      </div>
    </section>
  )
}

function Bajas({ b, ultimas, movil, onExplicar, onIr }) {
  const r = b.porPeriodo.ultimos12.resumen, m = b.motivos.ultimos12, v = variacion(r.bajas, b.bajasAnt12), motivos = conMotivoReal(m.categorias), mes = b.porMes.at(-1), sin = m.total - m.conMotivo
  const ver = { label: 'Ver Análisis de Bajas', onClick: () => onIr('/admin/analisis-bajas') }
  const tarjetas = [
    { icon: UserMinus, titulo: 'Bajas este mes', valor: mes?.bajas ?? 0, detalle: 'El mes aún no cierra', queEs: 'Clientes dados de baja en lo que va del mes.', comoSeCalcula: 'Bajas con fecha de este mes. Los **cambios de cuenta o de pantalla** no cuentan.' },
    { icon: UserMinus, titulo: 'Bajas en 12 meses', valor: r.bajas, detalle: v?.texto || plural(r.pantallas, 'pantalla', 'pantallas'), queEs: 'Clientes que se fueron en los últimos 12 meses.', comoSeCalcula: 'Conteo de las bajas registradas, sin **cambios de cuenta o de pantalla**. La retención cuenta a quien no renovó, por eso puede dar otro número.' },
    { icon: Banknote, titulo: 'Ingreso mensual perdido', valor: fmtPesosCorto(r.ingresoPerdido), completo: fmtPesos(r.ingresoPerdido), detalle: 'Lo que pagaban al mes', queEs: 'Cuánto dejó de entrar cada mes por los que se fueron en 12 meses.', comoSeCalcula: 'Última venta antes de la baja: **precio ÷ meses del plan**. No descuenta a los que volvieron.' },
    { icon: Undo2, titulo: 'Volvieron', valor: r.recuperados, detalle: `De ${plural(r.bajas, 'baja', 'bajas')}`, queEs: 'Cuántos volvieron a comprar después de irse.', comoSeCalcula: 'Bajas cuyo cliente tiene una venta, que no sea cortesía, **después** de la fecha de baja.' },
  ]
  return (
    <section aria-labelledby="db-bajas" className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="db-bajas" className="scroll-mt-24 dash-num text-2xl font-bold text-brand-accent">Bajas de clientes</h2>
        <Ver onClick={ver.onClick}>Abrir Análisis de Bajas</Ver>
      </header>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {tarjetas.map(({ icon, queEs, comoSeCalcula, completo, ...t }) => <TarjetaIndicador key={t.titulo} {...t} onClick={() => onExplicar({ title: t.titulo, value: completo || t.valor, icon, queEs, comoSeCalcula, origen: 'Módulo **Bajas**, cruzado con Pagos.', action: ver })} />)}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel titulo="¿Cuándo se fueron?" detalle="Bajas por mes y motivo, últimos 12 meses" className="lg:col-span-2">
          <BajasPorMes porMes={b.porMes.slice(-12)} top={b.topMotivos} catalogo={b.catalogo} movil={movil} />
        </Panel>
        <Panel titulo="¿Por qué se van?" detalle={sin > 0 ? `Últimos 12 meses. ${plural(sin, 'baja no tiene', 'bajas no tienen')} motivo` : 'Últimos 12 meses'}>
          <MotivosRanking categorias={motivos.slice(0, 6)} movil={movil} />
        </Panel>
        <Panel titulo="Últimas bajas">
          {ultimas?.length ? <Lista onMas={() => onIr('/admin/bajas')} mas="Abrir Bajas" filas={ultimas.slice(0, MAX_LISTA).map(x => ({ id: x.idBaja, customerId: x.customerId, titulo: x.cliente || 'Sin nombre', detalle: x.motivo || 'Sin motivo registrado', cuando: formatDate(x.fechaBaja) }))} />
            : <p className="py-10 text-center text-sm text-slate-600">{ultimas ? 'No hay bajas registradas.' : 'No se pudo cargar la lista.'}</p>}
        </Panel>
      </div>
    </section>
  )
}

export function FallasBajas({ fallas, bajas, movil, onExplicar, onIr }) {
  return (
    <div className="space-y-8">
      {fallas ? <Fallas f={fallas} movil={movil} hoy={fallas.hoy} onExplicar={onExplicar} onIr={onIr} /> : <NoCargo que="las fallas" />}
      {bajas ? <Bajas b={bajas} ultimas={fallas?.ultimasBajas} movil={movil} onExplicar={onExplicar} onIr={onIr} /> : <NoCargo que="las bajas" />}
    </div>
  )
}
