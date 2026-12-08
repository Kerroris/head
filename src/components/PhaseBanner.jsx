import { useEffect, useState } from 'react';
import { gameMode } from '../lib/gameModes.js';
import { PHASE_NAMES, resolutionLabel } from '../lib/race.js';
import { MODES } from '../lib/turnMode.js';

const INSTRUCTIONS = {
  [MODES.PLAN]: 'Elige tu marcha y tus cartas.',
  [MODES.WAITING]: 'Jugada guardada. Espera a los demás.',
  [MODES.REACT]: 'Ajusta tu jugada y termina la reacción.',
  [MODES.SLIP]: 'Decide si aprovechas el rebufo.',
  [MODES.DISCARD]: 'Marca las cartas de velocidad que descartarás.',
  [MODES.OUT]: 'Cruzaste la meta. Sigue la carrera.',
};

function TurnCountdown({ deadline }) {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    let timer;
    function tick() {
      const current = Date.now();
      const remaining = deadline - current;
      setNow(current);
      if (remaining > 0) timer = window.setTimeout(tick, Math.ceil(remaining % 1000 || 1000));
    }
    tick();
    return () => window.clearTimeout(timer);
  }, [deadline]);

  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  const display = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  const tone = seconds <= 5 ? 'text-ember-glow' : 'text-brass-light';
  return (
    <span role="timer" aria-label={`${seconds} segundos restantes`} aria-live="off"
      className={`tabular inline-flex h-4 shrink-0 items-center rounded bg-gunmetal px-1 text-xs font-bold ${tone}`}>
      {display}
    </span>
  );
}

export default function PhaseBanner({ state, mode, me, position, isJammed, deadline }) {
  const active = state.players[state.active];
  const resolution = resolutionLabel(state, me.id);
  const instruction = isJammed
    ? 'Mano bloqueada: completa la jugada con calor.'
    : INSTRUCTIONS[mode] || (active ? 'Turno de ' + active.name : 'Se resuelve la ronda.');
  const isTimed = Number.isFinite(deadline);
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-x-2 text-xs font-bold leading-4">
        <p className={'min-w-0 flex-1 text-brass-light' + (isTimed ? ' truncate' : '')}>
          {resolution || (
            <>
              {PHASE_NAMES[state.phase]} · Ronda {state.round}
              <span className="hidden lg:inline"> · {gameMode(state.mode).name}</span>
            </>
          )}
        </p>
        <p className={'shrink-0 lg:hidden ' + (me.engine <= 1 ? 'text-ember-glow' : '')}>
          Calor {me.engine}/{me.heatTotal} · {position}.º
        </p>
        {isTimed && <TurnCountdown deadline={deadline} />}
      </div>
      <p className="mt-0.5 text-xs leading-4 text-ivory">
        {resolution && <>{PHASE_NAMES[state.phase]} · </>}
        {instruction}
      </p>
    </div>
  );
}
