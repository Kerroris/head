import { useState } from 'react';
import { Check, Copy, Crown, LogOut, Play, X } from 'lucide-react';
import ColorPicker from '../components/ColorPicker.jsx';
import PilotBadge from '../components/PilotBadge.jsx';
import TeamCar from '../components/TeamCar.jsx';
import useCopyText from '../hooks/useCopyText.js';
import useLanOrigins from '../hooks/useLanOrigins.js';
import { gameMode } from '../lib/gameModes.js';
import { buildInviteUrl, isLanMode } from '../lib/invite.js';
import { DEFAULT_TIME_MODE, findTimeMode } from '../lib/raceClock.js';
import { teamOf } from '../lib/team.js';
import { teamCarName } from '../lib/art.js';

const COPY_LABELS = { idle: 'Copiar enlace', copied: 'Enlace copiado', manual: 'Copiar enlace' };

// The host always holds seat 0: the server re-numbers seats when the host is transferred.
const HOST_SEAT = 0;

function InviteLink({ link, status, copy }) {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-2 sm:flex-row">
      <input readOnly value={link} aria-label="Enlace de invitación"
        onFocus={(event) => event.target.select()} className="field text-sm" />
      <button type="button" onClick={() => copy(link)} className="btn shrink-0">
        <Copy aria-hidden="true" className="h-4 w-4" />{COPY_LABELS[status]}
      </button>
    </div>
  );
}

function Invitation({ code, mode, error }) {
  const { status, copy } = useCopyText();
  const [selectedOrigin, setSelectedOrigin] = useState('');
  const isLan = isLanMode(mode);
  const origins = useLanOrigins(mode === 'lan');
  const current = window.location.origin;
  const needsNetworkAddress = mode === 'lan' && !origins?.includes(current);
  const origin = needsNetworkAddress ? selectedOrigin || origins?.[0] : current;
  const link = origin ? buildInviteUrl(code, mode, origin) : '';
  const message = link
    ? { copied: 'Enlace copiado al portapapeles.', manual: 'Selecciona el enlace y cópialo manualmente.' }[status]
    : origins === null ? 'Buscando la dirección de red…' : 'Usa la dirección que aparece en la terminal del anfitrión.';

  return (
    <>
      {isLan && <p className="text-sm text-steel">Comparte el enlace con quienes estén en la misma red.</p>}
      {needsNetworkAddress && origins?.length > 1 && (
        <label className="mx-auto block max-w-md text-left text-sm text-steel">
          Dirección de red del anfitrión
          <select className="field mt-1" value={origin} onChange={(event) => setSelectedOrigin(event.target.value)}>
            {origins.map((address) => <option key={address}>{address}</option>)}
          </select>
        </label>
      )}
      {link && <InviteLink link={link} status={status} copy={copy} />}
      <p role="status" className="min-h-5 text-sm text-brass-light">
        {message}
        {error && <span className="sr-only"> {error}</span>}
      </p>
    </>
  );
}

function SeatRow({ seat, canTransfer, busy, onTransfer }) {
  if (!seat) {
    return (
      <li className="flex min-h-14 items-center gap-3 rounded-md border border-dashed border-rivet px-3 py-2">
        <span className="h-7 w-7 rounded-full border-2 border-dashed border-rivet" aria-hidden="true" />
        <span>
          <span className="block font-bold text-steel">Lugar libre</span>
          <span className="block text-xs text-steel">La IA lo ocupará al iniciar.</span>
        </span>
      </li>
    );
  }
  return (
    <li className="panel-raised flex min-h-14 items-center gap-3 px-3 py-2">
      <PilotBadge id={seat.id} team={teamOf(seat)} />
      <TeamCar id={seat.id} team={teamOf(seat)} width={72} decorative className="hidden min-[360px]:block" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{seat.name}</span>
        <span className="flex flex-wrap items-center gap-x-2 text-xs">
          <span className="capitalize text-steel">{teamCarName(teamOf(seat))}</span>
          {seat.id !== HOST_SEAT && (
            <span className={'font-bold ' + (seat.ready ? 'text-signal' : 'text-steel')}>
              {seat.ready ? 'Listo' : 'Pendiente'}
            </span>
          )}
        </span>
        {seat.id === HOST_SEAT && (
          <span className="eyebrow inline-flex items-center gap-1 text-brass-light">
            <Crown aria-hidden="true" className="h-3.5 w-3.5" />Anfitrión
          </span>
        )}
      </span>
      {canTransfer && seat.id !== HOST_SEAT && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (window.confirm('Al transferir el anfitrión sales de la sala. ¿Continuar?')) onTransfer(seat.id);
          }}
          aria-label={'Transferir anfitrión a ' + seat.name}
          className="btn text-sm"
        >
          Transferir anfitrión
        </button>
      )}
    </li>
  );
}

/**
 * Multiplayer lobby: room code, invite link, the pilots with their team colours and, for the host,
 * the start and transfer controls. `room` is the useRoom result.
 */
export default function LobbyScreen({ room }) {
  const { view, busy, error, credentials } = room;
  const seats = Array.from({ length: view.count }, (_, index) => view.seats[index] || null);
  const mine = view.seats.find((seat) => seat.id === view.me);
  const guests = view.seats.filter((seat) => seat.id !== HOST_SEAT);
  const readyCount = guests.filter((seat) => seat.ready).length;
  const timeMode = findTimeMode(view.pace ?? DEFAULT_TIME_MODE);

  return (
    <div className="mx-auto max-w-2xl space-y-5 p-4 py-8">
      <header className="panel rivets space-y-3 p-5 text-center">
        <p className="eyebrow text-steel">
          {isLanMode(credentials.mode) ? 'Código de la sala en red local' : 'Código de la sala'}
        </p>
        <p className="display text-6xl tracking-[0.25em] text-ivory sm:text-7xl">
          <span aria-hidden="true">{view.code}</span>
          <span className="sr-only">{view.code.split('').join(' ')}</span>
        </p>
        <Invitation key={view.code} code={view.code} mode={credentials.mode} error={error} />
      </header>
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-md border border-rosso-bright bg-carbon px-3 py-2 text-sm">
          <p>{error}</p>
          <button type="button" onClick={room.dismissError} className="btn btn-ghost" aria-label="Cerrar aviso">
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      )}
      <section aria-label="Pilotos" className="space-y-2">
        <h2 className="display text-2xl text-ivory">Pilotos ({view.seats.length} de {view.count})</h2>
        <div className="flex flex-wrap justify-between gap-2 text-sm font-semibold">
          <p className="text-steel">{gameMode(view.mode).name} · {timeMode?.label}</p>
          {guests.length > 0 && (
            <p className={readyCount === guests.length ? 'text-signal' : 'text-steel'}>
              {readyCount} de {guests.length} listos
            </p>
          )}
        </div>
        <ul className="space-y-2">
          {seats.map((seat, index) => (
            <SeatRow
              key={index}
              seat={seat}
              canTransfer={view.host && credentials.mode !== 'peer'}
              busy={busy}
              onTransfer={room.transferHost}
            />
          ))}
        </ul>
      </section>
      {mine && (
        <ColorPicker legend="Cambiar color" id={mine.id} value={teamOf(mine)}
          disabled={busy} onChange={room.changeTeam} taken={view.seats.filter((seat) => seat !== mine).map(teamOf)} />
      )}
      {view.host && (
        <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
          <input type="checkbox" className="h-5 w-5 accent-brass" checked={view.allowRelief}
            disabled={busy} onChange={(event) => room.setAllowRelief(event.target.checked)} />
          Permitir relevos durante la carrera
        </label>
      )}
      <div className="flex flex-wrap gap-3">
        {mine && !view.host && (
          <button type="button" aria-pressed={Boolean(mine.ready)} disabled={busy}
            className="btn aria-pressed:border-signal aria-pressed:bg-signal aria-pressed:text-oil hover:aria-pressed:bg-signal"
            onClick={() => room.setReady(!mine.ready)}>
            <Check aria-hidden="true" className="h-4 w-4" />{mine.ready ? 'Quitar listo' : 'Listo'}
          </button>
        )}
        {view.host ? (
          <button type="button" disabled={busy} onClick={room.start} className="btn btn-primary">
            <Play aria-hidden="true" className="h-4 w-4" />Iniciar carrera
          </button>
        ) : (
          <p className="flex-1 self-center text-sm text-steel">Esperando a que el anfitrión inicie la carrera.</p>
        )}
        <button type="button" onClick={room.leave} disabled={busy} className="btn btn-ghost">
          <LogOut aria-hidden="true" className="h-4 w-4" />Salir de la sala
        </button>
      </div>
    </div>
  );
}
