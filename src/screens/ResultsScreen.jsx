import { motion } from 'framer-motion';
import { Flag } from 'lucide-react';
import PilotBadge from '../components/PilotBadge.jsx';
import { trackOf } from '../lib/race.js';

// Podium columns left to right: second, first, third.
const PODIUM_SLOTS = [
  { place: 2, height: 'h-28' },
  { place: 1, height: 'h-40' },
  { place: 3, height: 'h-20' },
];

// Hot-seat shares one device, so nobody is "tú" on the final table.
const youTag = (id, meId, isHotSeat) => (id === meId && !isHotSeat ? ' (tú)' : '');

function PodiumColumn({ state, place, height, meId, isHotSeat, index }) {
  const player = state.players[state.results[place - 1]];
  if (!player) return <div className="flex-1" />;
  return (
    <motion.li
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 * index, type: 'spring', stiffness: 220, damping: 22 }}
      className="flex flex-1 flex-col items-center justify-end"
    >
      <PilotBadge id={player.id} size={40} />
      <p className="mt-1 max-w-full truncate text-center font-extrabold">
        {player.name}{youTag(player.id, meId, isHotSeat)}
      </p>
      <div
        className={
          'display mt-2 grid w-full place-items-center border-2 border-ink text-4xl ' + height
          + (place === 1 ? ' bg-brass-light' : ' bg-paper-deep')
        }
      >
        {place}º
      </div>
    </motion.li>
  );
}

/** Final classification with a podium for the first three and the full order below. */
export default function ResultsScreen({ state, meId, isHotSeat = false, onNewRace }) {
  const winner = state.players[state.results[0]];
  const rest = state.results.slice(3);
  return (
    <div className="mx-auto max-w-2xl space-y-5 p-4 py-8">
      <header className="text-center">
        <p className="eyebrow text-racing">Clasificación final · {trackOf(state).name}</p>
        <h1 className="display text-4xl sm:text-5xl">Victoria de {winner.name}</h1>
        <p className="mt-1 text-sm font-medium">Todos los pilotos cruzaron la meta.</p>
      </header>
      <ol aria-label="Podio" className="panel flex items-end gap-2 p-4">
        {PODIUM_SLOTS.map((slot, index) => (
          <PodiumColumn
            key={slot.place}
            state={state}
            meId={meId}
            isHotSeat={isHotSeat}
            index={index}
            {...slot}
          />
        ))}
      </ol>
      {rest.length > 0 && (
        <ol start={4} className="panel divide-y-2 divide-ink/15">
          {rest.map((id, index) => (
            <li key={id} className="flex items-center gap-3 px-3 py-2">
              <span className="display w-8 text-lg">{index + 4}º</span>
              <PilotBadge id={id} />
              <span className="font-bold">
                {state.players[id].name}{youTag(id, meId, isHotSeat)}
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="flex justify-center">
        <button type="button" onClick={onNewRace} className="btn btn-primary">
          <Flag aria-hidden="true" className="h-4 w-4" />Nueva carrera
        </button>
      </div>
    </div>
  );
}
