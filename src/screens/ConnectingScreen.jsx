import Notice from '../components/Notice.jsx';

const BUTTON = 'inline-flex min-h-11 items-center justify-center border-2 border-rivet bg-gunmetal px-5 py-2 '
  + 'font-display font-extrabold uppercase tracking-wide text-ivory hover:border-brass';

/** Shown while the saved seat is being checked against the server. */
export default function ConnectingScreen({ isRetrying, onCancel }) {
  return (
    <div className="on-dark mx-auto my-10 max-w-md space-y-4 border border-rivet bg-carbon p-6 text-center text-ivory">
      <h1 className="display text-3xl">Entrando a tu sala…</h1>
      <p aria-live="polite" className="text-base">
        {isRetrying ? 'No hay respuesta del servidor. Seguimos intentando.' : 'Conectando con la sala.'}
      </p>
      {isRetrying && <Notice tone="error">Conexión interrumpida.</Notice>}
      <button type="button" onClick={onCancel} className={BUTTON}>Salir de la sala</button>
    </div>
  );
}
