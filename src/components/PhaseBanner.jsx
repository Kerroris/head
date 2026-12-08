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

export default function PhaseBanner({ state, mode, me, position, isJammed }) {
  const active = state.players[state.active];
  const resolution = resolutionLabel(state, me.id);
  const instruction = isJammed
    ? 'Mano bloqueada: completa la jugada con calor.'
    : INSTRUCTIONS[mode] || (active ? 'Turno de ' + active.name : 'Se resuelve la ronda.');
  const phase = PHASE_NAMES[state.phase] + ' · Ronda ' + state.round;
  const heat = 'Calor ' + me.engine + '/' + me.heatTotal + ' · ' + position + '.º';
  const compactText = [phase, resolution, heat, instruction].filter(Boolean).join(' · ');
  return (
    <div className="min-w-0">
      <p className="race-phase-compact hidden truncate text-xs font-bold text-brass-light" title={compactText}>
        {compactText}
      </p>
      <div className="race-phase-full flex items-center justify-between gap-x-2 text-xs font-bold leading-4">
        <p className="min-w-0 text-brass-light">
          {resolution || (
            <>
              {phase}
              <span className="hidden lg:inline"> · {gameMode(state.mode).name}</span>
            </>
          )}
        </p>
        <p className={'shrink-0 lg:hidden ' + (me.engine <= 1 ? 'text-ember-glow' : '')}>
          {heat}
        </p>
      </div>
      <p className="race-phase-full mt-0.5 text-xs leading-4 text-ivory">
        {resolution && <>{PHASE_NAMES[state.phase]} · </>}
        {instruction}
      </p>
    </div>
  );
}
