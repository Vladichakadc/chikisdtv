import { Button } from '../ui/Button'
import { pasosInstalar } from './voz'

// Por qué no suena el asistente y qué hacer. Nunca se queda mudo sin decirlo.
export default function AvisoVoz({ motivo, onAceptar, onReintentar, onCerrar }) {
  return (
    <div role="status" className="border-b border-brand-primary/40 bg-orange-50 px-4 py-3 text-sm text-slate-700">
      {motivo === 'internet' && (
        <>
          <p className="font-semibold text-slate-800">Este equipo solo tiene voz por internet</p>
          <p className="mt-1">Para leer en voz alta, el navegador enviaría el texto de cada respuesta a Google o Microsoft, con nombres y deudas de tus clientes. Si prefieres que nada salga del equipo, instala una voz:</p>
        </>
      )}
      {motivo === 'falta' && (
        <>
          <p className="font-semibold text-slate-800">Este equipo no tiene una voz en español</p>
          <p className="mt-1">Se instala una sola vez y es gratis:</p>
        </>
      )}
      {motivo === 'fallo' && (
        <>
          <p className="font-semibold text-slate-800">El navegador no reprodujo la voz</p>
          <p className="mt-1">Sube el volumen, revisa que la pestaña no esté silenciada y, en iPhone, que el botón lateral no esté en silencio.</p>
        </>
      )}
      {motivo !== 'fallo' && (
        <ol className="mt-2 list-decimal space-y-1 pl-5">{pasosInstalar().map(p => <li key={p}>{p}</li>)}</ol>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {motivo === 'internet' && <Button size="sm" onClick={onAceptar}>Usar voz por internet</Button>}
        {motivo !== 'internet' && <Button size="sm" onClick={onReintentar}>Probar de nuevo</Button>}
        <Button size="sm" variant="secondary" onClick={onCerrar}>Ahora no</Button>
      </div>
    </div>
  )
}
