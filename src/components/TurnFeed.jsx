import { turnCurveHeat } from '../lib/forecast.js';
import { MODES } from '../lib/turnMode.js';
import { teamOf } from '../lib/team.js';
import PilotBadge from './PilotBadge.jsx';
import RevealCard from './RevealCard.jsx';

/**
 * What the car acting now revealed: cards (they flip face up), speed and what has happened (cooling,
 * boost, curves, spins). For the viewer's own react and slip phases it adds the heat the curves will cost.
 */
export default function TurnFeed({ state, me, mode, raceId }) {
  const { turn, active } = state;
  if (!turn || active === null) return <p className="text-sm text-steel">Aún no hay una jugada revelada en esta ronda.</p>;
  const actor = state.players[active];
  const isMine = active === me.id;
  const isDeciding = isMine && (mode === MODES.REACT || mode === MODES.SLIP);
  const curves = isDeciding ? turnCurveHeat(state, me) : null;
  // One key per reveal (race, round, acting car, card): a card that already flipped never flips again.
  const flipKey = [raceId, state.round, active].join(':');
  return (
    <section
      aria-label="Jugada revelada"
      className="border border-rivet border-l-4 border-l-brass bg-carbon px-3 py-2 text-ivory"
    >
      <p className="flex items-center gap-2 font-bold">
        <PilotBadge id={actor.id} team={teamOf(actor)} size={28} />
        {isMine ? 'Tu jugada' : actor.name}
        <span className="display ml-auto text-xl text-brass-light">{turn.speed} de velocidad</span>
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {turn.played.map((card, index) => (
          <RevealCard
            key={flipKey + ':' + index}
            revealKey={flipKey + ':' + index + ':' + card.type + card.value}
            card={card}
            index={index}
          />
        ))}
      </div>
      {curves && (
        <p className={'mt-2 text-sm font-semibold ' + (curves.willSpin ? 'text-ember-glow' : '')}>
          {curves.willSpin
            ? 'Las curvas cuestan ' + curves.heat + ' de calor y tu motor tiene ' + me.engine
              + ': habrá trompo.'
            : 'Curvas cruzadas: ' + curves.heat + ' de calor (motor: ' + me.engine + ').'}
        </p>
      )}
      {turn.messages.length > 0 && (
        <ul className="mt-2 list-disc pl-5 text-sm">
          {turn.messages.map((message, index) => <li key={index}>{message}</li>)}
        </ul>
      )}
    </section>
  );
}
