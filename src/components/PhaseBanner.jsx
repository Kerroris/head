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

/** Presents the current phase and the authority's deadline within the existing status row. */
export default function PhaseBanner({ state, mode, me, position, isJammed, deadline, tutorial }) {
  const active = state.players[state.active];
  const resolution = resolutionLabel(state, me.id);
  const instruction = isJammed
    ? 'Mano bloqueada: completa la jugada con calor.'
    : INSTRUCTIONS[mode] || (active ? 'Turno de ' + active.name : 'Se resuelve la ronda.');
  const phase = PHASE_NAMES[state.phase] + ' · Ronda ' + state.round;
  const compactPhase = ({ planning: 'Planificación', discard: 'Descarte' }[state.phase] || PHASE_NAMES[state.phase])
    + ' · Ronda ' + state.round;
  const modeName = gameMode(state.mode).name;
  const heat = 'Calor ' + me.engine + '/' + me.heatTotal;
  const place = position + '.º';
  const compactDetails = [place, resolution, instruction].filter(Boolean).join(' · ');
  const isTimed = Number.isFinite(deadline);
  const heatAnchor = tutorial ? 'heat' : undefined;

  return (
    <div data-tutorial={tutorial ? 'phase' : undefined} className="min-w-0">
      <div className="flex min-w-0 items-start gap-2">
        <p data-tutorial={heatAnchor} className="race-phase-compact hidden min-w-0 flex-1 items-center gap-1 text-xs font-bold text-brass-light"
          title={`${phase} · ${heat} · ${compactDetails}`}>
          <span className="race-phase-name shrink-0 whitespace-nowrap">{compactPhase}</span>
          <span className={'race-phase-heat shrink-0 whitespace-nowrap' + (me.engine <= 1 ? ' text-ember-glow' : '')}>{heat}</span>
          <span className="min-w-0 truncate">· {compactDetails}</span>
        </p>
        <div className="race-phase-full flex min-w-0 flex-1 items-center justify-between gap-2 text-xs font-bold leading-4">
          <p className={'min-w-0 text-brass-light' + (isTimed ? ' truncate' : '')}
            title={isTimed ? (resolution || `${phase} · ${modeName}`) : undefined}>
            {resolution || (
              <>
                {phase}
                <span className="hidden lg:inline"> · {modeName}</span>
              </>
            )}
          </p>
          <p data-tutorial={heatAnchor} className={'shrink-0 lg:hidden ' + (me.engine <= 1 ? 'text-ember-glow' : '')}>
            {heat} · {place}
          </p>
        </div>
        {isTimed && <TurnCountdown deadline={deadline} />}
      </div>
      <p className="race-phase-full mt-0.5 text-xs leading-4 text-ivory">
        {resolution && <>{PHASE_NAMES[state.phase]} · </>}
        {instruction}
      </p>
    </div>
  );
}
