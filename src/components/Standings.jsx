import { isOnGrid, lapOf, rankPlayers, readyIds, spaceOf, trackOf } from '../lib/race.js';
import PilotBadge from './PilotBadge.jsx';

const ROW = 'grid min-h-11 grid-cols-[1.75rem_auto_minmax(0,1fr)_auto] items-center gap-x-2 border-b '
  + 'border-rivet px-2 py-1 last:border-b-0 ';

function describePlace(state, player) {
  if (player.finish !== null) return 'Terminó ' + player.finish + 'º';
  if (isOnGrid(state, player)) return 'En parrilla';
  const space = spaceOf(player.pos, trackOf(state).length);
  return 'Vuelta ' + lapOf(state, player) + ' de ' + state.laps + ' · casilla ' + space;
}

// Timing-tower gap: casillas behind the leader; finished cars show their arrival instead.
function describeGap(player, leader) {
  if (player.finish !== null) return 'Meta';
  const gap = leader.pos - player.pos;
  if (player.id === leader.id || gap <= 0) return 'Líder';
  return '+' + gap + ' cas.';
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

/** Timing tower: every car in order with its team colour, lap, gap and (while planning) whether it is ready. */
export default function Standings({ state, meId, isHotSeat = false }) {
  const ranked = rankPlayers(state);
  const leader = ranked[0];
  return (
    <section aria-label="Clasificación" className="border border-rivet bg-carbon p-3">
      <h2 className="display mb-2 text-xl text-ivory">Clasificación</h2>
      <ol className="border border-rivet bg-oil">
        {ranked.map((player, index) => (
          <li
            key={player.id}
            aria-current={player.id === meId ? 'true' : undefined}
            className={ROW + (player.id === meId ? 'bg-rosso-deep' : '')}
          >
            <span className="display text-center text-lg text-brass-light">{index + 1}</span>
            <PilotBadge id={player.id} />
            <span className="min-w-0">
              <span className="block truncate font-bold text-ivory">
                {player.name}{youTag(player.id, meId, isHotSeat)}
              </span>
              <span className="block truncate text-xs text-steel">
                {player.human ? 'Persona' : 'Piloto automático'} · {describePlace(state, player)}
              </span>
            </span>
            <span className="text-right">
              <span className="display block text-sm text-ivory">{describeGap(player, leader)}</span>
              <span className="block text-[11px] font-bold uppercase text-brass-light">
                {describeStatus(state, player)}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
