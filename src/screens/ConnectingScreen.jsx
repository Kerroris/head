import Notice from '../components/Notice.jsx';

/** Shown while the saved seat is being checked against the server. */
export default function ConnectingScreen({ isRetrying, onCancel }) {
  return (
    <div className="mx-auto max-w-md space-y-4 p-6 py-16 text-center">
      <h1 className="display text-3xl">Entrando a tu sala…</h1>
      <p aria-live="polite" className="text-sm font-medium">
        {isRetrying ? 'No hay respuesta del servidor. Seguimos intentando.' : 'Conectando con la sala.'}
      </p>
      {isRetrying && <Notice tone="error">Conexión interrumpida.</Notice>}
      <button type="button" onClick={onCancel} className="btn">Salir de la sala</button>
    </div>
  );
}
