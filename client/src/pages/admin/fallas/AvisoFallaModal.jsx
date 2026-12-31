// Aviso por WhatsApp a los clientes afectados por una falla, uno tras otro.
// Cada envío es un clic: WhatsApp solo deja abrir un chat a la vez.
import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Copy, MessageCircle, SkipForward } from 'lucide-react'
import api from '../../../config/api'
import { useUi } from '../../../context/UiContext'
import { normalizarTelefono, abrirWhatsApp, avisoWhatsApp } from '../../../utils/telefono'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { ModoWhatsApp } from '../../../components/ui/ModoWhatsApp'
import { SelectorMedida } from '../../../components/ui/Panel'
import { TextoWhatsApp } from '../cuentasPadre/AvisoCredencialesModal'
import { Ventana } from '../gastos/GastoModal'
import { clientesPorAvisar, mensajeFalla, pasosPara } from './mensajes'
import { GuiaImagenes } from './GuiaImagenes'
import { CONTROLES, EQUIPOS, dependeDelEquipo, preguntaControl } from './nivel1'

// `confirmar`: para preguntarle a cada uno si ya quedó o si nos conectamos
// `nivel1`: se abre para enviarle los pasos a quien reportó, aunque ya se le haya escrito
export function AvisoFallaModal({ ids, nivel1 = false, confirmar = false, onClose, onCambio }) {
  const { showToast } = useUi()
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState(null)
  const [quienes, setQuienes] = useState(nivel1 ? 'todos' : 'faltan')
  const [indice, setIndice] = useState(0)
  const [enviados, setEnviados] = useState(0)
  const [nota, setNota] = useState('')
  const [conPasos, setConPasos] = useState(true)
  const [equipo, setEquipo] = useState('fire')
  const [control, setControl] = useState('volumen')
  const lista = ids.join(',')

  useEffect(() => {
    let vivo = true
    api.get('/admin/fallas-cuenta/avisos', { params: { ids: lista } })
      .then(r => vivo && setDatos(confirmar ? { ...r.data, etapa: 'confirmar' } : r.data))
      .catch(e => vivo && setError(e.response?.data?.error || 'No se pudieron cargar los clientes.'))
    return () => { vivo = false }
  }, [lista, confirmar])

  const elegir = (v) => { setQuienes(v); setIndice(0); setEnviados(0) }
  const cola = useMemo(() => (datos ? clientesPorAvisar(datos.clientes, datos.etapa, quienes) : []), [datos, quienes])
  const cerrar = () => { if (enviados) onCambio(); onClose() }
  const arreglada = datos?.etapa === 'arreglada'
  const titulo = confirmar ? 'Preguntar si ya quedó' : arreglada ? 'Contarles que ya quedó' : nivel1 ? 'Nivel 1: solución paso a paso' : 'Avisar a los clientes'

  if (error || !datos) return <Ventana titulo={titulo} onClose={cerrar}><p role={error ? 'alert' : 'status'} className={error ? 'text-sm text-red-600' : 'text-sm text-slate-500'}>{error || 'Buscando a los clientes…'}</p></Ventana>

  const c = cola[indice]
  const tel = c && normalizarTelefono(c.telefono, c.pais)
  const mensaje = c && mensajeFalla({ ...datos, ...c, nota, conPasos, equipo, control })
  const total = datos.clientes.length
  const faltan = clientesPorAvisar(datos.clientes, datos.etapa, 'faltan').length

  const registrar = (canal) => {
    api.post('/admin/fallas-cuenta/avisos', { ids: c.fallas, clave: c.clave, etapa: datos.etapa, canal })
      .catch(() => showToast(`El mensaje a ${c.nombre} no quedó registrado. Podría aparecer de nuevo como pendiente.`, 'error'))
    setEnviados(n => n + 1)
    setIndice(i => i + 1)
  }
  const enviar = () => {
    // Sin await antes de abrir: el navegador solo lo permite dentro del clic
    const r = abrirWhatsApp(tel.numero, mensaje)
    if (r.copiado || !r.abierta) { const a = avisoWhatsApp(r, { numero: tel.numero }); showToast(a.texto, a.tipo) }
    registrar('whatsapp')
  }
  const copiar = async () => {
    try { await navigator.clipboard.writeText(mensaje) } catch { showToast('No se pudo copiar el mensaje.', 'error'); return }
    showToast('Mensaje copiado.', 'success')
    registrar('copiado')
  }

  return (
    <Ventana titulo={titulo} onClose={cerrar}>
      <p className="text-sm text-slate-600 mb-3">
        {ids.length > 1 && confirmar ? `${ids.length} fallas abiertas. Se le escribe una vez a cada cliente, aunque tenga varias.` : <>{datos.cuentas.length === 1 ? 'Cuenta' : 'Cuentas'} <strong>{datos.cuentas.join(', ')}</strong> · {datos.tipo}</>}
      </p>
      {!nivel1 && total > 0 && faltan !== total && indice === 0 && (
        <div className="mb-3"><SelectorMedida opciones={[['faltan', `${confirmar ? 'Sin preguntarles' : arreglada ? 'A quienes avisé' : 'Los que faltan'} (${faltan})`], ['todos', `Todos (${total})`]]} valor={quienes} onChange={elegir} /></div>
      )}
      {c ? (
        <div className="space-y-3">
          {!nivel1 && (
            <div>
              <div className="flex justify-between text-xs text-slate-500 mb-1" role="status"><span>Cliente {indice + 1} de {cola.length}</span><span>{enviados} {confirmar ? (enviados === 1 ? 'enviado' : 'enviados') : enviados === 1 ? 'avisado' : 'avisados'}</span></div>
              <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden" aria-hidden="true"><div className="h-full bg-emerald-600 transition-all" style={{ width: `${(indice / cola.length) * 100}%` }} /></div>
            </div>
          )}
          <p className="text-sm"><strong className="text-slate-900">{c.nombre}</strong> <span className="text-slate-500">{tel.numero ? `+${tel.numero}` : 'sin teléfono: elige el chat en WhatsApp'}</span>{confirmar && ids.length > 1 && <span className="block text-xs text-slate-500">{c.tipos.join(' · ')}</span>}</p>
          {tel.origen === 'sin_indicativo' && <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">El teléfono no tiene indicativo de país. WhatsApp podría no encontrar el chat.</p>}
          {conPasos && pasosPara({ ...datos, ...c }) && dependeDelEquipo(datos.tipo) && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-brand-accent">¿Qué equipo tiene?</span>
              <SelectorMedida opciones={EQUIPOS} valor={equipo} onChange={setEquipo} />
            </div>
          )}
          {conPasos && pasosPara({ ...datos, ...c }) && preguntaControl(datos.tipo) && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-brand-accent">¿Cómo es su control?</span>
                <SelectorMedida opciones={CONTROLES} valor={control} onChange={setControl} />
              </div>
              <p className="mt-1 text-xs text-slate-500">{control === 'microfono' ? 'Si con estos pasos no conecta, envíale los de «Con volumen»: algunos modelos los usan.' : 'Cada modelo se reinicia distinto. Si no lo sabes, pídele una foto del control.'}</p>
            </div>
          )}
          <div className="rounded-xl p-3" style={{ background: '#efeae2' }}>
            <div className="rounded-xl rounded-tr-sm bg-[#d9fdd3] px-3 py-2 text-[13.5px] leading-[1.5] text-[#111b21] break-words max-h-[36dvh] overflow-y-auto"><TextoWhatsApp texto={mensaje} /></div>
          </div>
          {pasosPara({ ...datos, ...c }) && (
            <label className="flex items-center gap-2 min-h-[40px] text-sm text-slate-700">
              <input type="checkbox" checked={conPasos} onChange={e => setConPasos(e.target.checked)} className="h-4 w-4 accent-orange-600" />
              Incluir los pasos para resolverlo
            </label>
          )}
          <Input label={nivel1 ? 'Nota (opcional)' : 'Nota para todos (opcional)'} aria-label={nivel1 ? 'Nota' : 'Nota para todos'} value={nota} onChange={e => setNota(e.target.value)} maxLength={200} placeholder={confirmar ? 'Ej.: hoy atendemos hasta las 8 pm' : arreglada ? 'Ej.: te sumamos un día a tu plan' : nivel1 ? 'Ej.: si prefieres, te llamamos' : 'Ej.: esperamos tenerlo listo esta noche'} />
          <div className="grid grid-cols-3 gap-2">
            <Button type="button" variant="secondary" onClick={() => setIndice(i => i + 1)}><SkipForward size={15} /> Saltar</Button>
            <Button type="button" variant="secondary" onClick={copiar}><Copy size={15} /> Copiar</Button>
            <button type="button" onClick={enviar} className="inline-flex items-center justify-center gap-1.5 rounded-lg text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 min-h-[40px]"><MessageCircle size={15} /> Enviar</button>
          </div>
          <ModoWhatsApp className="justify-center" />
        </div>
      ) : (
        <div className="text-center py-4">
          {total > 0 && (!nivel1 || enviados > 0) && <CheckCircle2 size={34} className="mx-auto text-emerald-600" />}
          <p className="mt-2 font-semibold text-slate-800">
            {total === 0 ? 'Esta falla no tiene clientes con servicio para avisar.'
              : cola.length && nivel1 ? (enviados ? 'Listo, mensaje preparado. Cuando el cliente responda, vuelve a la falla para cerrarla.' : 'No se le escribió al cliente. La falla quedó registrada.')
              : cola.length ? `Listo. ${confirmar ? 'Le preguntaste' : 'Avisaste'} a ${enviados} de ${cola.length}.`
                : arreglada && !datos.clientes.some(x => x.avisado) ? 'A nadie se le avisó de esta falla.' : confirmar ? 'Ya les preguntaste a todos.' : 'Ya les avisaste a todos.'}
          </p>
          {!nivel1 && cola.length > enviados && <p className="text-sm text-slate-500 mt-1">Los que saltaste siguen pendientes.</p>}
          {confirmar && enviados > 0 && <p className="text-sm text-slate-500 mt-1">A quien responda 1, márcale la falla con “Ya se arregló”.</p>}
          <Button type="button" variant="secondary" className="mt-4" onClick={cerrar}>Cerrar</Button>
        </div>
      )}
      {nivel1 && conPasos && !arreglada && total > 0 && <GuiaImagenes tipo={datos.tipo} equipo={equipo} control={control} />}
    </Ventana>
  )
}
