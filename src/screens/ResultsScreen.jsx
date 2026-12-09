import { motion } from 'framer-motion';
import { Flag } from 'lucide-react';
import PilotBadge from '../components/PilotBadge.jsx';
import TeamCar from '../components/TeamCar.jsx';
import { gameMode } from '../lib/gameModes.js';
import { trackOf } from '../lib/race.js';
import { teamOf } from '../lib/team.js';

// Podium columns left to right: second, first, third.
const PODIUM_SLOTS = [
  { place: 2, height: 'h-28' },
  { place: 1, height: 'h-40' },
  { place: 3, height: 'h-20' },
];

const PLACE_TONES = {
  1: 'border-rosso-bright bg-rosso text-ivory',
  2: 'border-brass-light bg-brass text-oil',
  3: 'border-rivet bg-gunmetal text-brass-light',
};
// Chequered flag strip, drawn in CSS.
const CHEQUER = {
  backgroundImage: 'conic-gradient(var(--color-ivory) 25%, var(--color-oil) 0 50%, '
    + 'var(--color-ivory) 0 75%, var(--color-oil) 0)',
  backgroundSize: '12px 12px',
};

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
      className="flex min-w-0 flex-1 flex-col items-center justify-end"
    >
      <PilotBadge id={player.id} team={teamOf(player)} size={40} />
      <p className="mt-1 max-w-full truncate text-center font-bold text-ivory">
        {player.name}{youTag(player.id, meId, isHotSeat)}
      </p>
      <TeamCar id={player.id} team={teamOf(player)} width={160} className="relative z-10 -mb-3 mt-1 h-auto w-full max-w-40" />
      <div className={'display grid w-full place-items-center rounded-t-md border border-b-0 text-4xl '
        + height + ' ' + PLACE_TONES[place]}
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
        <span aria-hidden="true" style={CHEQUER} className="mx-auto mb-4 block h-3 max-w-sm rounded-sm border border-rivet" />
        <p className="eyebrow text-brass-light">
          Clasificación final · {trackOf(state).name} · modo {gameMode(state.mode).name}
        </p>
        <h1 className="display mt-1 text-4xl text-ivory sm:text-5xl">Victoria de {winner.name}</h1>
        <p className="mt-1 text-sm text-steel">Todos los pilotos cruzaron la meta.</p>
      </header>
      <ol aria-label="Podio" className="panel rivets flex items-end gap-2 px-4 pb-0 pt-5">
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
        <ol start={4} className="panel divide-y divide-rivet">
          {rest.map((id, index) => (
            <li key={id} className="flex min-h-12 items-center gap-3 px-3 py-2">
              <span className="display w-8 text-lg text-brass-light">{index + 4}º</span>
              <PilotBadge id={id} team={teamOf(state.players[id])} />
              <TeamCar id={id} team={teamOf(state.players[id])} width={56} />
              <span className="font-bold text-ivory">
                {state.players[id].name}{youTag(id, meId, isHotSeat)}
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="flex justify-center">
        <button type="button" onClick={onNewRace} className="btn btn-primary min-h-12 px-6 text-lg">
          <Flag aria-hidden="true" className="h-4 w-4" />Nueva carrera
        </button>
      </div>
    </div>
  );
}
