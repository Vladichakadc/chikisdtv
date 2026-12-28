import { useState } from 'react'
import { LifeBuoy, X } from 'lucide-react'
import api from '../../../config/api'
import { useUi } from '../../../context/UiContext'
import { todayStr } from '../../../utils/dateUtils'
import { Button } from '../../../components/ui/Button'
import { Input, Select } from '../../../components/ui/Input'
import { MultiSelect } from '../../../components/ui/MultiSelect'
import { SelectorMedida } from '../../../components/ui/Panel'
import { Ventana } from '../gastos/GastoModal'
import { AvisoFallaModal } from './AvisoFallaModal'
import { estaEn, opcionesCausa, opcionesSolucion } from './opciones'
import { contiene } from './resumen'

const MAX_RESULTADOS = 6
const OTRA = '__otra'
const texto = (p) => `${p.cliente} ${p.nickname} ${p.idPantalla} ${p.customerId || ''}`

// Busca al cliente por nombre, nickname, ID o pantalla
function BuscarCliente({ pantallas, elegida, onElegir }) {
  const [q, setQ] = useState('')
  if (elegida) {
    return (
      <div>
        <p className="text-sm font-medium text-brand-accent mb-1">Cliente que reporta</p>
        <div className="flex items-center justify-between gap-2 rounded-lg border border-ui-border bg-slate-50 pl-3 pr-1 py-1">
          <p className="min-w-0 text-sm"><strong className="block truncate">{elegida.cliente}</strong><span className="text-slate-500">{elegida.nickname} · pantalla {elegida.idPantalla} · cuenta {elegida.cuentaId}</span></p>
          <button type="button" onClick={() => onElegir(null)} aria-label="Elegir otro cliente" className="p-2.5 rounded-lg text-slate-500 hover:bg-slate-200"><X size={16} /></button>
        </div>
      </div>
    )
  }
  const hallados = q.trim() ? pantallas.filter(p => contiene(texto(p), q.trim())) : []
  return (
    <div>
      <Input label="Cliente que reporta" aria-label="Cliente que reporta" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Nombre, nickname o pantalla" autoComplete="off" />
      {q.trim() && (
        <ul className="mt-1 rounded-lg border border-ui-border divide-y divide-slate-100 overflow-hidden">
          {hallados.slice(0, MAX_RESULTADOS).map(p => (
            <li key={p.idPantalla}>
              <button type="button" onClick={() => onElegir(p)} className="w-full text-left px-3 py-2.5 md:py-2 text-sm hover:bg-orange-50 focus:bg-orange-50 focus:outline-none">
                <span className="font-semibold text-brand-accent">{p.cliente}</span> <span className="text-slate-500">{p.nickname} · {p.idPantalla}</span>
              </button>
            </li>
          ))}
          {hallados.length === 0 && <li className="px-3 py-2.5 text-sm text-slate-500">Ningún cliente con servicio coincide.</li>}
          {hallados.length > MAX_RESULTADOS && <li className="px-3 py-2 text-xs text-slate-500">Hay {hallados.length - MAX_RESULTADOS} más. Escribe algo más para encontrarlo.</li>}
        </ul>
      )}
    </div>
  )
}

// Un grupo que solo tiene la opción de su mismo nombre ("Otra") va sin título
const Opciones = ({ grupo, lista }) => (lista.length === 1 && lista[0] === grupo
  ? <option>{grupo}</option>
  : <optgroup label={grupo}>{lista.map(o => <option key={o}>{o}</option>)}</optgroup>)

// `falla` para editar (`arreglar`: propone hoy como fecha de solución);
// `pantallaInicial` para la de un cliente ya elegido; `cuentaId` para registrar la falla de una cuenta completa
export function FallaModal({ falla, arreglar, cuentaId, pantallaInicial = null, datos, onClose, onGuardado }) {
  const { showToast } = useUi()
  const [alcance, setAlcance] = useState(cuentaId ? 'cuentas' : 'cliente')
  const [pantalla, setPantalla] = useState(pantallaInicial)
  const [ids, setIds] = useState(cuentaId ? [cuentaId] : [])
  const [f, setF] = useState(() => ({
    fecha: falla?.fecha || todayStr(), tipo: falla?.tipo || '', detalle: falla?.detalle || '',
    solucionada: falla?.solucionada || (arreglar ? todayStr() : ''), causa: falla?.causa || '', solucion: falla?.solucion || '',
  }))
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [avisar, setAvisar] = useState(null)   // fallas recién guardadas cuyos clientes conviene avisar
  // Lo del equipo o el internet le pasa a una persona, no a toda la cuenta. Al
  // editar se deja la opción guardada aunque no corresponda.
  const deCuenta = falla ? !falla.idPantalla : alcance === 'cuentas'
  const grupos = datos.gruposTipos.filter(g => !deCuenta || !g.delCliente || g.afectaCuenta || g.tipos.includes(falla?.tipo))
  const listas = (x, cuenta) => ({
    causas: opcionesCausa(datos, { tipo: x.tipo, deCuenta: cuenta, guardada: falla?.causa }),
    soluciones: opcionesSolucion(datos, { tipo: x.tipo, causa: x.causa, deCuenta: cuenta, guardada: falla?.solucion }),
  })
  const { causas, soluciones } = listas(f, deCuenta)
  // Lo escrito a mano, incluido lo de antes de tener la lista, se edita como texto
  const [escribir, setEscribir] = useState(() => !!f.solucion && !estaEn(soluciones, f.solucion))
  const elegirSolucion = (e) => {
    const otra = e.target.value === OTRA
    setEscribir(otra); setF(x => ({ ...x, solucion: otra ? '' : e.target.value }))
  }
  // Al pasar a toda la cuenta se quita lo elegido que solo aplica a una persona
  const cambiarAlcance = (v) => {
    setAlcance(v); setError(null)
    if (v !== 'cuentas') return
    const l = listas(f, true)
    setF(x => ({
      ...x, tipo: datos.gruposTipos.some(g => g.delCliente && !g.afectaCuenta && g.tipos.includes(x.tipo)) ? '' : x.tipo,
      causa: estaEn(l.causas, x.causa) ? x.causa : '', solucion: escribir || estaEn(l.soluciones, x.solucion) ? x.solucion : '',
    }))
  }
  const poner = (k) => (e) => { const { value } = e.target; setF(x => ({ ...x, [k]: value })) }

  // Con `nivel1` la falla queda abierta y se pasa a enviarle los pasos al cliente
  const guardar = async (e, nivel1 = false) => {
    e.preventDefault()
    if (!falla && alcance === 'cliente' && !pantalla) { setError('Busca y elige el cliente que reporta.'); return }
    if (!falla && alcance === 'cuentas' && !ids.length) { setError('Elige al menos una cuenta padre.'); return }
    setGuardando(true); setError(null)
    try {
      const { data } = await (falla ? api.put(`/admin/fallas-cuenta/${falla.id}`, f)
        : api.post('/admin/fallas-cuenta', { ...f, ...(alcance === 'cliente' ? { idPantalla: pantalla.idPantalla } : { cuentas: ids }) }))
      showToast(arreglar ? 'Falla arreglada.' : falla ? 'Falla actualizada.' : 'Falla registrada.', 'success')
      onGuardado()
      // Al caerse una cuenta hay que avisar; al arreglarse, contarle a quien ya sabía
      const conAviso = falla ? arreglar && (falla.idPantalla || falla.avisados > 0)
        : alcance === 'cuentas' && datos.pantallas.some(p => ids.includes(p.cuentaId))
      if (conAviso || nivel1) setAvisar({ ids: falla ? [falla.id] : data.ids, nivel1 })
      else onClose()
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo guardar la falla.')
      setGuardando(false)
    }
  }

  if (avisar) return <AvisoFallaModal {...avisar} onClose={onClose} onCambio={onGuardado} />

  const quien = falla && (falla.cliente || `Cuenta ${falla.cuentaId}`)
  return (
    <Ventana titulo={arreglar ? `Falla arreglada: ${quien}` : falla ? `Falla de ${quien}` : 'Registrar falla'} onClose={onClose}>
      <form onSubmit={guardar} className="space-y-3">
        {!falla && !cuentaId && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-brand-accent">¿A quién le falla?</span>
            <SelectorMedida opciones={[['cliente', 'A un cliente'], ['cuentas', 'A toda la cuenta']]} valor={alcance} onChange={cambiarAlcance} />
          </div>
        )}
        {!falla && (alcance === 'cliente'
          ? <BuscarCliente pantallas={datos.pantallas} elegida={pantalla} onElegir={(p) => { setPantalla(p); setError(null) }} />
          : <MultiSelect label="Cuentas que fallaron" placeholder="Elige una o varias" options={datos.cuentas.map(c => ({ value: c, label: c }))} selected={ids} onChange={setIds} />)}
        {!arreglar && (
          <>
            <Select label="¿Qué pasó?" aria-label="¿Qué pasó?" value={f.tipo} onChange={poner('tipo')} required>
              <option value="">Elige una opción</option>
              {grupos.map(g => <Opciones key={g.grupo} grupo={g.grupo} lista={g.tipos} />)}
            </Select>
            {datos.guias[f.tipo] && (
              <div role="note" className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">
                <p className="font-semibold">Qué significa y cómo resolverlo</p>
                <ul className="mt-1 list-disc pl-4 space-y-1">{datos.guias[f.tipo].map(t => <li key={t}>{t}</li>)}</ul>
              </div>
            )}
            <Input label="Detalle (opcional)" aria-label="Detalle" value={f.detalle} onChange={poner('detalle')} maxLength={200} placeholder="Ej.: se cayó en el partido" />
          </>
        )}
        <div className="grid grid-cols-2 gap-3">
          {!arreglar && <Input label="¿Cuándo empezó?" aria-label="¿Cuándo empezó?" type="date" max={todayStr()} value={f.fecha} onChange={poner('fecha')} required />}
          <Input label="¿Cuándo se arregló?" aria-label="¿Cuándo se arregló?" type="date" min={f.fecha} max={todayStr()} value={f.solucionada} onChange={poner('solucionada')} required={arreglar} />
        </div>
        {!arreglar && <p className="text-xs text-slate-500">Deja la segunda fecha vacía si todavía está fallando.</p>}
        {(falla || f.solucionada) && (
          <>
            <Select label="¿Cuál fue la causa?" aria-label="¿Cuál fue la causa?" value={f.causa} onChange={poner('causa')}>
              <option value="">Aún no se sabe</option>
              {causas.map(g => <Opciones key={g.grupo} grupo={g.grupo} lista={g.lista} />)}
            </Select>
            <Select label="¿Qué se hizo? (opcional)" aria-label="¿Qué se hizo?" value={escribir ? OTRA : f.solucion} onChange={elegirSolucion}>
              <option value="">Sin registrar</option>
              {soluciones.map(g => <Opciones key={g.grupo} grupo={g.grupo} lista={g.lista} />)}
              <option value={OTRA}>Otra (escribirla)</option>
            </Select>
            {escribir && <Input label="Escribe qué se hizo" aria-label="Escribe qué se hizo" value={f.solucion} onChange={poner('solucion')} maxLength={200} required />}
          </>
        )}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {!deCuenta && !arreglar && !f.solucionada && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
            <button type="button" disabled={guardando} onClick={e => e.currentTarget.form.reportValidity() && guardar(e, true)} className="w-full inline-flex items-center justify-center gap-2 rounded-lg text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 min-h-[44px]"><LifeBuoy size={17} /> Nivel 1</button>
            <p className="mt-1.5 text-xs text-emerald-900 text-center">Guarda la falla y abre el WhatsApp con la solución paso a paso para el cliente.</p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</Button>
        </div>
      </form>
    </Ventana>
  )
}
