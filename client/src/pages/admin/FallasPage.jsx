import { useEffect, useMemo, useState } from 'react'
import { Activity, GitBranch, AlertTriangle, BookOpen, Check, Clock, ClipboardList, LifeBuoy, MessageCircle, MessageSquareWarning, Pencil, Plus, Search, Trash2, UserX, X } from 'lucide-react'
import { EnlaceCliente } from '../../components/ui/EnlaceCliente'
import api from '../../config/api'
import { useUi } from '../../context/UiContext'
import { useApiResource } from '../../hooks/useApiResource'
import { useEsMovil } from '../../hooks/useEsMovil'
import { formatDate } from '../../utils/excelUtils'
import { filtrosIniciales } from '../../utils/filtrosGuardados'
import { BotonExcel } from '../../components/ui/BotonExcel'
import { Button } from '../../components/ui/Button'
import { DataTable } from '../../components/ui/DataTable'
import { GuardarFiltros } from '../../components/ui/GuardarFiltros'
import { KpiCard } from '../../components/ui/KpiCard'
import { KpiExplainModal } from '../../components/ui/KpiExplainModal'
import { MultiSelect } from '../../components/ui/MultiSelect'
import { Panel, SelectorMedida } from '../../components/ui/Panel'
import { PanelPestana, Pestanas, usePestana } from '../../components/ui/Pestanas'
import { Ranking, Vacio } from './inventario/GraficasInventario'
import { AvisoFallaModal } from './fallas/AvisoFallaModal'
import { CentroOperaciones } from './fallas/CentroOperaciones'
import { GuiasSoporte } from './fallas/GuiasSoporte'
import { ArbolCasos } from './bajas/ArbolCasos'
import { PorEquipo } from './fallas/PorEquipo'
import { FallaModal } from './fallas/FallaModal'
import { DIAS_BAJA, MUCHAS, SIN_CAUSA, VENTANA, bajasTrasFalla, contar, diasEnResolver, estadoDe, filtrarFallas, pantallasAfectadas, porCliente, porCuenta, porEquipo } from './fallas/resumen'

const VACIOS = { buscar: '', estados: [], cuentas: [], tipos: [], causas: [], periodo: 90 }
const PERIODOS = [[90, '90 días'], [365, '12 meses'], [0, 'Todo']]
const enPeriodo = { 90: 'en los últimos 90 días', 365: 'en los últimos 12 meses', 0: 'en todo el historial' }
const plural = (n, uno, varios) => `${n.toLocaleString('es-CO')} ${n === 1 ? uno : varios}`
const opciones = (l) => l.map(v => ({ value: v, label: v }))
const decimal = (n) => (n == null ? '—' : String(n).replace('.', ','))
const derecha = { className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap' }
// Al arreglarse solo importa si falta contarle a alguien que ya sabía
const textoAvisos = (x) => (x.solucionada
  ? x.porContar > 0 && `Falta contarle a ${plural(x.porContar, 'cliente', 'clientes')} que ya quedó`
  : x.avisados > 0 ? plural(x.avisados, 'cliente avisado', 'clientes avisados') : 'Sin avisar a los clientes')
const fecha = (key, label) => ({ key, label, cellClassName: 'whitespace-nowrap', render: (r) => formatDate(r[key]) })

const POR_CUENTA = [
  { key: 'cuentaId', label: 'Cuenta', render: (c) => <span className="font-semibold whitespace-nowrap">{c.cuentaId}{c.problematica && <span className="ml-2 text-[11px] px-2 py-0.5 rounded-full bg-red-100 text-red-800">Da problemas</span>}</span> },
  { key: 'recientes', barra: true, label: `Últimos ${VENTANA} días`, ...derecha },
  { key: 'total', barra: true, label: 'Fallas', ...derecha },
  { key: 'abiertas', label: 'Sin arreglar', ...derecha },
  { key: 'diasEnResolver', label: 'Días en arreglarse', ...derecha, render: (c) => decimal(c.diasEnResolver) },
  { key: 'tipoFrecuente', label: 'Lo más común', cellClassName: 'whitespace-nowrap' },
  { key: 'pantallas', label: 'Pantallas hoy', ...derecha },
  fecha('ultima', 'Última falla'),
]
const POR_CLIENTE = [
  { key: 'cliente', label: 'Cliente', cellClassName: 'font-semibold whitespace-nowrap', render: (r) => <EnlaceCliente id={r.customerId}>{r.cliente}</EnlaceCliente> },
  { key: 'reportes', barra: true, label: 'Reportes', ...derecha },
  { key: 'abiertas', label: 'Sin arreglar', ...derecha },
  { key: 'tipoFrecuente', label: 'Lo más común', cellClassName: 'whitespace-nowrap' },
  { key: 'cuentas', label: 'Cuentas' },
  fecha('ultima', 'Último reporte'),
]
const BAJAS = [
  { key: 'cliente', label: 'Cliente', cellClassName: 'font-semibold whitespace-nowrap', render: (r) => <EnlaceCliente id={r.customerId}>{r.cliente}</EnlaceCliente> },
  fecha('fechaBaja', 'Se fue'),
  { key: 'dias', label: 'Días tras la falla', ...derecha },
  { key: 'tipo', label: 'Qué falló', render: (b) => <span className="whitespace-nowrap">{b.tipo} <span className="text-slate-500">· {b.cuentaId}</span></span> },
  { key: 'motivo', label: 'Motivo que dio', render: (b) => b.motivo || 'Sin motivo registrado' },
]
const MAX_BARRAS = 10
const agrupadas = (grupos, clave) => grupos.flatMap(g => g[clave].map(v => ({ value: v, label: v, grupo: g.grupo })))
const cuantas = (l, texto) => (l.length > MAX_BARRAS ? `Las ${MAX_BARRAS} más reportadas, de ${l.length}` : texto)
const PESTANAS = [
  { clave: 'noc', texto: 'Centro de operaciones', icon: Activity },
  { clave: 'registros', texto: 'Registros y análisis', icon: ClipboardList },
  { clave: 'arbol', texto: 'Árbol', icon: GitBranch },
  { clave: 'guias', texto: 'Guías de soporte', icon: BookOpen },
]
const CADA = 60000 // el centro de operaciones se mantiene al día solo
const INICIAL = { hoy: '', gruposTipos: [], gruposCausas: [], guias: {}, cuentas: [], pantallas: [], bajas: [], fallas: [] }

export default function FallasPage() {
  const { showToast } = useUi()
  const movil = useEsMovil()
  const [pestana, abrirPestana] = usePestana(PESTANAS)
  const { data, setData, loading, error, reload } = useApiResource('/admin/fallas-cuenta', { initialData: INICIAL })
  const [f, setF] = useState(() => filtrosIniciales('fallas', VACIOS))
  const [vista, setVista] = useState('historial')
  const [modal, setModal] = useState(null)   // {} nueva · { falla } editar · { falla, arreglar }
  const [avisar, setAvisar] = useState(null)   // { ids, nivel1 }
  const [explicar, setExplicar] = useState(null)
  const poner = (k) => (v) => setF(x => ({ ...x, [k]: v }))
  const hayFiltros = JSON.stringify(f) !== JSON.stringify(VACIOS)
  const cargando = loading && !data.hoy

  // De fondo y en silencio: si la red falla un momento, quedan los datos que había
  const [actualizado, setActualizado] = useState(null)
  useEffect(() => { if (data.hoy) setActualizado(new Date()) }, [data])
  useEffect(() => {
    if (pestana !== 'noc') return undefined
    const traer = () => { if (!document.hidden) api.get('/admin/fallas-cuenta', { silent: true }).then(r => setData(r.data)).catch(() => {}) }
    const t = setInterval(traer, CADA)
    document.addEventListener('visibilitychange', traer)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', traer) }
  }, [pestana, setData])
  const verCuenta = (cuentaId) => { setF({ ...VACIOS, cuentas: [cuentaId] }); setVista('historial'); abrirPestana('registros') }

  const d = useMemo(() => {
    const fallas = filtrarFallas(data.fallas, f, data.hoy)
    // Una falla de hace más de lo que dura el periodo también pudo causar una baja reciente
    const paraBajas = filtrarFallas(data.fallas, { ...f, periodo: 0 }, data.hoy)
    return {
      fallas, abiertas: fallas.filter(x => !x.solucionada), afectadas: pantallasAfectadas(fallas), promedio: diasEnResolver(fallas),
      cuentas: porCuenta(fallas, data.pantallas, data.hoy), clientes: porCliente(fallas),
      tipos: contar(fallas, 'tipo', 'Otra'), causas: contar(fallas, 'causa', SIN_CAUSA),
      equipos: porEquipo(fallas, data.pantallas), lugares: contar(fallas, 'lugar', 'Sin causa anotada'),
      bajas: bajasTrasFalla(data.bajas, paraBajas, f.periodo, data.hoy),
    }
  }, [data, f])
  const problematicas = d.cuentas.filter(c => c.problematica)

  const borrar = async (x) => {
    if (!confirm(`¿Borrar la falla de ${x.cliente || x.cuentaId} del ${formatDate(x.fecha)}?`)) return
    try { await api.delete(`/admin/fallas-cuenta/${x.id}`); showToast('Falla borrada.', 'success'); reload() }
    catch (e) { showToast(e.response?.data?.error || 'No se pudo borrar la falla.', 'error') }
  }

  const HISTORIAL = [
    fecha('fecha', 'Fecha'),
    { key: 'cliente', label: 'A quién', sortValue: (x) => x.cliente || '', render: (x) => <span className="whitespace-nowrap"><strong><EnlaceCliente id={x.customerId}>{x.cliente || 'Toda la cuenta'}</EnlaceCliente></strong><span className="block text-xs text-slate-500">{x.idPantalla ? `Pantalla ${x.idPantalla}` : `Cuenta ${x.cuentaId} · ${plural(x.pantallas, 'pantalla', 'pantallas')}`}</span></span> },
    { key: 'tipo', label: 'Qué pasó', render: (x) => <><span className="whitespace-nowrap">{x.tipo}</span>{x.detalle && <span className="block text-xs text-slate-500 min-w-[10rem]">{x.detalle}</span>}</> },
    { key: 'solucionada', label: 'Estado y causa', sortValue: (x) => x.solucionada || '', render: (x) => {
      const nota = [x.causa, x.solucion].filter(Boolean).join(' · ')
      return <>{x.solucionada ? <span className="text-emerald-800 whitespace-nowrap">Arreglada el {formatDate(x.solucionada)}</span> : <span className="font-semibold text-red-700 whitespace-nowrap">Sin arreglar</span>}
        {nota && <span className="block text-xs text-slate-500 min-w-[10rem]">{nota}</span>}
        {textoAvisos(x) && <span className="block text-xs text-slate-600">{textoAvisos(x)}</span>}</>
    } },
    { key: 'actions', label: 'Acciones', render: (x) => {
      const quien = x.cliente || x.cuentaId
      return (
        <div className="grid grid-cols-2 w-max sm:flex gap-0.5">
          <button type="button" onClick={() => setAvisar({ ids: [x.id], nivel1: !x.solucionada && !!x.idPantalla })} title={x.solucionada ? 'Contarles que ya quedó' : x.idPantalla ? 'Nivel 1: enviarle los pasos por WhatsApp' : 'Avisar por WhatsApp'} aria-label={`Escribir por WhatsApp por la falla de ${quien}`} className="p-2 rounded-lg text-emerald-700 hover:bg-emerald-50"><MessageCircle size={15} /></button>
          {!x.solucionada && <button type="button" onClick={() => setModal({ falla: x, arreglar: true })} title="Ya se arregló" aria-label={`Marcar como arreglada la falla de ${quien}`} className="p-2 rounded-lg text-emerald-700 hover:bg-emerald-50"><Check size={15} /></button>}
          <button type="button" onClick={() => setModal({ falla: x })} title="Editar" aria-label={`Editar la falla de ${quien}`} className="p-2 rounded-lg text-indigo-600 hover:bg-indigo-50"><Pencil size={15} /></button>
          <button type="button" onClick={() => borrar(x)} title="Borrar" aria-label={`Borrar la falla de ${quien}`} className="p-2 rounded-lg text-red-500 hover:bg-red-50"><Trash2 size={15} /></button>
        </div>
      )
    } },
  ]

  if (error) return <p role="alert" className="p-8 text-center text-red-600">No se pudieron cargar las fallas: {error}</p>

  const kpis = [
    { icon: AlertTriangle, label: 'Sin arreglar', value: d.abiertas.length, tone: d.abiertas.length ? 'red' : 'emerald', sub: d.abiertas.length ? plural(d.afectadas, 'pantalla afectada', 'pantallas afectadas') : 'Todo funcionando',
      queEs: 'Fallas que siguen abiertas, sin importar cuándo empezaron.', comoSeCalcula: 'Se cuentan los registros sin fecha de solución. Si cayó toda la cuenta, sus pantallas se suman **una sola vez**, aunque varios clientes también la reporten.' },
    { icon: MessageSquareWarning, label: 'Reportes', value: d.fallas.length, tone: 'orange', sub: `${plural(d.clientes.length, 'cliente', 'clientes')} · ${plural(d.cuentas.length, 'cuenta', 'cuentas')}`,
      queEs: `Fallas registradas ${enPeriodo[f.periodo]}.`, comoSeCalcula: 'Se cuenta cada registro: el de un cliente o el de una cuenta completa. Las que siguen **sin arreglar** se incluyen aunque sean más antiguas.' },
    { icon: Clock, label: 'Días en arreglarse', value: decimal(d.promedio), tone: 'sky', sub: d.promedio === 0 ? 'Se arreglan el mismo día' : d.promedio == null ? 'Aún sin fallas arregladas' : 'En promedio',
      queEs: 'Cuánto espera un cliente hasta volver a tener servicio.', comoSeCalcula: 'Promedio de días entre el **inicio** y la **solución** de las fallas arregladas. 0 significa el mismo día.' },
    { icon: UserX, label: 'Bajas tras una falla', value: d.bajas.tras.length, tone: 'pink', sub: `De ${plural(d.bajas.total, 'baja', 'bajas')} ${f.periodo ? 'del periodo' : 'en total'}`,
      queEs: `Clientes que se fueron hasta ${DIAS_BAJA} días después de una falla que los afectó.`, comoSeCalcula: `Se cruza el cliente de cada **baja** con los clientes afectados por cada **falla**. No prueba que se fueran por eso. No se cuentan los cambios de cuenta ni las fallas por el internet, el equipo o el uso del cliente.`, origen: 'Bajas y Fallas y Soporte.' },
  ]

  return (
    <div className="space-y-5 pb-12">
      <KpiExplainModal info={explicar} onClose={() => setExplicar(null)} />
      {modal && <FallaModal {...modal} datos={data} onClose={() => setModal(null)} onGuardado={reload} />}
      {avisar && <AvisoFallaModal {...avisar} onClose={() => setAvisar(null)} onCambio={reload} />}

      <div className="encabezado relative rounded-3xl overflow-hidden p-4 sm:px-7 sm:py-8 flex flex-wrap items-end justify-between gap-4" style={{ background: 'linear-gradient(135deg,#7f1d1d 0%,#1c0a0a 100%)' }}>
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 mb-4">
            <LifeBuoy size={12} className="text-red-200" />
            <span className="text-red-200 text-xs font-semibold tracking-widest uppercase">Clientes</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white leading-tight" style={{ fontFamily: "'Plus Jakarta Sans',sans-serif", letterSpacing: '-0.02em' }}>Fallas y Soporte</h1>
          <p className="text-red-100/80 text-sm mt-2">Quién se quedó sin servicio, por qué y cuánto tardó en volver</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <BotonExcel modulo="fallas" nombre="Fallas" hojas={[d.fallas]} total={data.fallas.length} />
          <Button onClick={() => setModal({})} disabled={cargando} className="rounded-2xl font-bold"><Plus size={16} /> Registrar falla</Button>
        </div>
      </div>

      <div className="rounded-xl border border-ui-border bg-ui-surface shadow-card"><Pestanas etiqueta="Secciones de Fallas y Soporte" opciones={PESTANAS} activa={pestana} onChange={abrirPestana} /></div>

      <PanelPestana clave="noc" activa={pestana}>
        {cargando ? <Vacio>Cargando…</Vacio> : <CentroOperaciones datos={data} movil={movil} actualizado={actualizado} onCuenta={verCuenta}
          onAvisar={(x) => setAvisar({ ids: [x.id], nivel1: !!x.idPantalla })} onConfirmar={(l) => setAvisar({ ids: l.map(x => x.id), confirmar: true })} onArreglar={(x) => setModal({ falla: x, arreglar: true })} />}
      </PanelPestana>

      <PanelPestana clave="arbol" activa={pestana}><ArbolCasos de="fallas" titulo="¿De dónde salen las fallas?" /></PanelPestana>

      <PanelPestana clave="guias" activa={pestana}>{cargando ? <Vacio>Cargando…</Vacio> : <GuiasSoporte datos={data} />}</PanelPestana>

      <PanelPestana clave="registros" activa={pestana} className="space-y-5">
      <section aria-label="Filtros" className="bg-ui-surface rounded-xl shadow-card border border-ui-border p-4">
        <div className="flex flex-wrap items-center gap-3 mb-3">
          <div className="relative flex-1 min-w-[14rem]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input type="search" value={f.buscar} onChange={e => poner('buscar')(e.target.value)} aria-label="Buscar en las fallas" placeholder="Buscar cliente, cuenta o detalle"
              className="w-full pl-9 pr-3 py-2.5 md:py-2 text-base md:text-sm rounded-lg border border-ui-border focus:outline-none focus:ring-2 focus:ring-brand-primary" />
          </div>
          <SelectorMedida opciones={PERIODOS} valor={f.periodo} onChange={poner('periodo')} />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <MultiSelect label="Estado" placeholder="Todos" options={opciones(['Sin arreglar', 'Arreglada'])} selected={f.estados} onChange={poner('estados')} />
          <MultiSelect label="Cuenta" placeholder="Todas" options={opciones(data.cuentas)} selected={f.cuentas} onChange={poner('cuentas')} />
          <MultiSelect label="Qué pasó" placeholder="Todo" options={agrupadas(data.gruposTipos, 'tipos')} selected={f.tipos} onChange={poner('tipos')} />
          <MultiSelect label="Causa" placeholder="Todas" options={[...opciones([SIN_CAUSA]), ...agrupadas(data.gruposCausas, 'causas')]} selected={f.causas} onChange={poner('causas')} />
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mt-3 text-sm text-slate-600">
          <p role="status">Mostrando <strong>{d.fallas.length}</strong> de <strong>{data.fallas.length}</strong> registros. Todo en la página usa estos filtros.</p>
          {hayFiltros && <button type="button" onClick={() => setF(VACIOS)} className="inline-flex items-center gap-1 font-semibold text-brand-dark hover:underline"><X size={14} /> Limpiar filtros</button>}
          <GuardarFiltros modulo="fallas" valores={f} vacios={VACIOS} className="ml-auto" />
        </div>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map(({ queEs, comoSeCalcula, origen, ...k }) => (
          <KpiCard key={k.label} {...k} loading={cargando} onClick={() => setExplicar({ title: k.label, value: k.value, icon: k.icon, queEs, comoSeCalcula, origen: origen || 'Los registros de esta página.' })} />
        ))}
      </div>

      {problematicas.length > 0 && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          Con {MUCHAS} o más fallas en {VENTANA} días: <strong>{problematicas.map(c => c.cuentaId).join(', ')}</strong>. Conviene reclamar al proveedor o mover esas pantallas a otra cuenta.
        </p>
      )}

      <Panel titulo="Registros" accion={<SelectorMedida opciones={[['historial', 'Historial'], ['cuentas', 'Por cuenta'], ['clientes', 'Por cliente']]} valor={vista} onChange={setVista} />}>
        {cargando ? <Vacio>Cargando…</Vacio>
          : d.fallas.length === 0 ? <Vacio>{data.fallas.length ? 'Ninguna falla coincide con los filtros.' : 'Aún no hay fallas registradas. Anota cada una cuando un cliente te avise que no tiene servicio.'}</Vacio>
            : vista === 'historial' ? <DataTable key="h" columns={HISTORIAL} data={d.fallas} tono={x => (x.solucionada ? undefined : 'mal')} leyenda={[['mal', 'Sin arreglar']]} />
              : vista === 'cuentas' ? (d.cuentas.length ? <DataTable key="c" columns={POR_CUENTA} data={d.cuentas} tono={c => (c.abiertas ? 'mal' : c.problematica ? 'ojo' : undefined)} leyenda={[['mal', 'Con fallas sin arreglar'], ['ojo', 'Da problemas seguido']]} /> : <Vacio>Ninguna de las fallas filtradas fue por la cuenta padre.</Vacio>)
                : d.clientes.length ? <DataTable key="p" columns={POR_CLIENTE} data={d.clientes} tono={c => (c.abiertas ? 'mal' : undefined)} leyenda={[['mal', 'Con fallas sin arreglar']]} /> : <Vacio>Las fallas filtradas son de cuentas completas. Al registrar, elige &quot;A un cliente&quot; para ver quién reporta más.</Vacio>}
      </Panel>

      {d.fallas.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {[['¿Qué falla más?', cuantas(d.tipos, 'Reportes según lo que pasó'), d.tipos.slice(0, MAX_BARRAS), '#dc2626'], ['¿Por qué falla?', cuantas(d.causas, 'Reportes según la causa'), d.causas.slice(0, MAX_BARRAS), '#ea580c']].map(([titulo, detalle, datos, color]) => (
            <Panel key={titulo} titulo={titulo} detalle={detalle}>
              <Ranking datos={datos} campo="nombre" valor="reportes" formato={(v) => String(v)} color={color} movil={movil} nombresLargos
                detalle={(x) => [plural(x.reportes, 'reporte', 'reportes'), `${Math.round((x.reportes / d.fallas.length) * 100)}% del total`]} />
            </Panel>
          ))}
        </div>
      )}

      {d.fallas.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Panel titulo="¿Qué equipo falla más?" detalle="De los clientes que usan cada equipo, cuántos reportaron algo">
            <PorEquipo filas={d.equipos} />
          </Panel>
          <Panel titulo="¿Dónde estuvo el problema?" detalle="Según la causa anotada al cerrar cada falla">
            <Ranking datos={d.lugares} campo="nombre" valor="reportes" formato={(v) => String(v)} color="#2a6fd6" movil={movil} nombresLargos
              detalle={(x) => [plural(x.reportes, 'reporte', 'reportes'), `${Math.round((x.reportes / d.fallas.length) * 100)}% del total`]} />
          </Panel>
        </div>
      )}

      {!cargando && (
        <Panel titulo="¿Se van clientes por las fallas?" detalle={`Bajas ${enPeriodo[f.periodo]}`}>
          <p className="text-sm text-slate-700 mb-3">
            {d.bajas.total === 0 ? 'No hay bajas en este periodo.' : <>
              De <strong>{plural(d.bajas.total, 'baja', 'bajas')}</strong>, <strong>{d.bajas.tras.length}</strong> {d.bajas.tras.length === 1 ? 'llegó' : 'llegaron'} hasta {DIAS_BAJA} días después de una falla registrada
              {' '}y en <strong>{d.bajas.porMotivo}</strong> el motivo fue la señal, la aplicación o la atención.</>}
          </p>
          {d.bajas.tras.length > 0 && <DataTable columns={BAJAS} data={d.bajas.tras} maxHeight="22rem" />}
          <p className="mt-2 text-xs text-slate-500">Las fallas anotadas antes de esta página no guardaron qué clientes afectaron, así que no entran en este cruce.</p>
        </Panel>
      )}
      </PanelPestana>
    </div>
  )
}
