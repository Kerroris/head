import { turnCurveHeat } from '../lib/forecast.js';
import { MODES } from '../lib/turnMode.js';
import MiniCard from './MiniCard.jsx';
import PilotBadge from './PilotBadge.jsx';

/**
 * What the car acting now revealed: cards, speed and what has happened (cooling, boost, curves,
 * spins). For the viewer's own react and slip phases it adds the heat the curves will cost.
 */
export default function TurnFeed({ state, me, mode }) {
  const { turn, active } = state;
  if (!turn || active === null) return null;
  const actor = state.players[active];
  const isMine = active === me.id;
  const isDeciding = isMine && (mode === MODES.REACT || mode === MODES.SLIP);
  const curves = isDeciding ? turnCurveHeat(state, me) : null;
  return (
    <section aria-label="Jugada revelada" className="border-2 border-ink bg-paper px-3 py-2">
      <p className="flex items-center gap-2 font-bold">
        <PilotBadge id={actor.id} size={24} />
        {isMine ? 'Tu jugada' : actor.name}
        <span className="display ml-auto text-xl">{turn.speed} de velocidad</span>
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-1">
        {turn.played.map((card, index) => <MiniCard key={index} card={card} />)}
      </div>
      {curves && (
        <p className={'mt-2 text-sm font-semibold ' + (curves.willSpin ? 'text-racing-deep' : '')}>
          {curves.willSpin
            ? 'Las curvas cuestan ' + curves.heat + ' de calor y tu motor tiene ' + me.engine
              + ': habrá trompo.'
            : 'Curvas cruzadas: ' + curves.heat + ' de calor (motor: ' + me.engine + ').'}
        </p>
      )}
      {turn.messages.length > 0 && (
        <ul className="mt-2 list-disc pl-5 text-sm font-semibold">
          {turn.messages.map((message, index) => <li key={index}>{message}</li>)}
        </ul>
      )}
    </section>
  );
}
