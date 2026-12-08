import { isOnGrid, lapOf, rankPlayers, readyIds, spaceOf, trackOf } from '../lib/race.js';
import PilotBadge from './PilotBadge.jsx';

const ROW = 'flex items-center gap-2 border-2 px-2 py-1 ';

function describePlace(state, player) {
  if (player.finish !== null) return 'Terminó ' + player.finish + 'º';
  if (isOnGrid(state, player)) return 'En parrilla';
  const space = spaceOf(player.pos, trackOf(state).length);
  return 'Casilla ' + space + ' · vuelta ' + lapOf(state, player);
}

function describeStatus(state, player) {
  if (state.phase !== 'planning' || player.finish !== null) return '';
  return readyIds(state).includes(player.id) ? 'Listo' : 'Eligiendo';
}

// "(tú)" only makes sense when each person has their own device; in hot-seat the row says whose turn it is.
const youTag = (id, meId, isHotSeat) => {
  if (id !== meId) return '';
  return isHotSeat ? ' (en turno)' : ' (tú)';
};

/** Ordered list of every car with its lap, casilla and (while planning) whether it is ready. */
export default function Standings({ state, meId, isHotSeat = false }) {
  return (
    <section aria-label="Clasificación" className="panel p-3">
      <h2 className="display mb-2 text-xl">Clasificación</h2>
      <ol className="space-y-1">
        {rankPlayers(state).map((player, index) => (
          <li
            key={player.id}
            className={ROW + (player.id === meId ? 'border-ink bg-brass-light' : 'border-transparent')}
          >
            <span className="display w-6 text-lg">{index + 1}</span>
            <PilotBadge id={player.id} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">
                {player.name}{youTag(player.id, meId, isHotSeat)}
              </span>
              <span className="block text-xs font-semibold text-ink-soft">
                {player.human ? 'Persona' : 'Piloto automático'} · {describePlace(state, player)}
              </span>
            </span>
            <span className="text-xs font-extrabold uppercase">{describeStatus(state, player)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
