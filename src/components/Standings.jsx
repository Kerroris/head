import { rankPlayers, readyIds } from '../lib/race.js';
import { teamOf } from '../lib/team.js';
import PilotBadge from './PilotBadge.jsx';

function describeStatus(state, player, leader, ready) {
  if (player.finish !== null) return 'Meta';
  if (state.phase === 'planning') return ready.has(player.id) ? 'Listo' : 'Eligiendo';
  if (state.active === player.id) return 'En turno';
  const gap = leader.pos - player.pos;
  return gap > 0 ? '+' + gap + ' cas.' : 'Líder';
}

export default function Standings({ state, meId }) {
  const ranked = rankPlayers(state);
  const ready = new Set(readyIds(state));
  return (
    <ol aria-label="Clasificación" className="divide-y divide-rivet rounded border border-rivet bg-oil">
      {ranked.map((player, index) => (
        <li
          key={player.id}
          aria-current={player.id === meId ? 'true' : undefined}
          className={'grid min-h-7 grid-cols-[1.25rem_auto_minmax(0,1fr)_auto] items-center gap-1.5 px-2 '
            + (player.id === meId ? 'bg-rosso-deep' : '')}
        >
          <span className="display text-center text-sm text-brass-light">{index + 1}</span>
          <PilotBadge id={player.id} team={teamOf(player)} />
          <span className="truncate text-sm font-bold" title={player.name}>{player.name}</span>
          <span className="text-xs font-semibold text-brass-light">
            {describeStatus(state, player, ranked[0], ready)}
          </span>
        </li>
      ))}
    </ol>
  );
}
