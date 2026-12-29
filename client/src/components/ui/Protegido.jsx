import { Component } from 'react'
import { faltaArchivo, recargarUnaVez } from '../../utils/recarga'
import { Button } from './Button'

// Si algo falla al dibujar, muestra qué hacer en vez de dejar la pantalla en
// blanco. `callado`: para lo que acompaña (Chiki, avisos), que solo desaparece.
export default class Protegido extends Component {
  state = { error: null, recargando: false }

  static getDerivedStateFromError(error) { return { error } }

  componentDidCatch(error) {
    console.error('[PANTALLA]', error)
    if (faltaArchivo(error) && !this.props.callado && recargarUnaVez()) this.setState({ recargando: true })
  }

  render() {
    const { error, recargando } = this.state
    if (!error) return this.props.children
    if (this.props.callado) return null
    if (recargando) return <p role="status" className="py-24 text-center text-sm text-slate-600">Hay una versión nueva. Actualizando…</p>
    const sinInternet = navigator.onLine === false, version = faltaArchivo(error)
    return (
      <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-20 text-center">
        <h1 className="text-xl font-bold text-slate-800">{sinInternet ? 'No hay internet' : 'No se pudo mostrar esta página'}</h1>
        <p className="text-sm leading-relaxed text-slate-600">{sinInternet ? 'Revisa la conexión y vuelve a cargar.' : version ? 'No se pudo descargar. Vuelve a cargar en unos segundos.' : 'Lo que ya guardaste está a salvo. Vuelve a cargar; si sigue igual, usa otra página del menú mientras se revisa.'}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Button onClick={() => window.location.reload()}>Volver a cargar</Button>
          <Button variant="secondary" onClick={() => { window.location.href = '/admin' }}>Ir al Dashboard</Button>
        </div>
      </div>
    )
  }
}
