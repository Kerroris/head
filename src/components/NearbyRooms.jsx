import { useEffect, useState } from 'react';
import Notice from './Notice.jsx';
import { discoverLanRooms } from '../lib/api.js';

export default function NearbyRooms({ mode, autoSearch, busy, onJoin, onStatus }) {
  const [attempt, setAttempt] = useState(autoSearch ? 1 : 0);
  const [rooms, setRooms] = useState([]);
  const [status, setStatus] = useState(autoSearch ? 'searching' : 'idle');
  const message = status === 'searching' ? 'Buscando salas en tu red…'
    : status !== 'done' ? ''
    : rooms.length ? `${rooms.length} ${rooms.length === 1 ? 'sala disponible' : 'salas disponibles'}.`
    : 'No encontramos salas abiertas en tu red. También puedes entrar con un código.';

  useEffect(() => { onStatus(message); }, [message, onStatus]);
  useEffect(() => () => onStatus(''), [onStatus]);

  useEffect(() => {
    if (!attempt) return undefined;
    const controller = new AbortController();
    const cancel = controller.signal;
    const onRoom = (room) => {
      if (!cancel.aborted) setRooms((current) => [...current, room]);
    };
    discoverLanRooms(mode, { cancel, onRoom }).then(
      () => { if (!cancel.aborted) setStatus('done'); },
      () => { if (!cancel.aborted) setStatus('error'); },
    );
    return () => controller.abort();
  }, [attempt, mode]);

  const search = () => {
    setRooms([]);
    setStatus('searching');
    setAttempt((current) => current + 1);
  };

  return (
    <section aria-label="Salas cercanas" className="space-y-2 rounded-lg border border-rivet p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="eyebrow text-steel">Salas cercanas</h2>
        <button type="button" className="btn text-sm" onClick={search} disabled={busy || status === 'searching'}>
          {attempt ? 'Volver a buscar' : 'Buscar salas'}
        </button>
      </div>
      {message && <p className="text-sm text-steel">{message}</p>}
      {status === 'error' && <Notice tone="error">No pudimos buscar salas. Intenta de nuevo o usa un código.</Notice>}
      {rooms.length > 0 && (
        <ul className="space-y-2">
          {rooms.map((room) => (
            <li key={room.code} className="panel-raised flex flex-wrap items-center justify-between gap-2 p-3">
              <div className="min-w-0">
                <p className="truncate font-bold text-ivory">{room.host}</p>
                <p className="text-xs text-steel">
                  {room.code} · {room.status === 'racing'
                    ? `En carrera · ${room.available} ${room.available === 1 ? 'coche de IA' : 'coches de IA'}`
                    : `${room.seats} de ${room.capacity} pilotos`}
                </p>
                {room.status === 'racing' && <p className="text-xs text-steel">Tomas el coche y su mano actual.</p>}
              </div>
              <button type="button" className="btn btn-primary text-sm" disabled={busy}
                aria-label={`${room.status === 'racing' ? 'Relevar IA' : 'Unirme'} en la sala de ${room.host}, código ${room.code}`}
                onClick={() => onJoin(room.code)}>
                {room.status === 'racing' ? 'Relevar IA' : 'Unirme'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
