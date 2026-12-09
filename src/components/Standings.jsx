import { rankPlayers, readyIds, resolutionOrder } from '../lib/race.js';
import { teamOf } from '../lib/team.js';
import PilotBadge from './PilotBadge.jsx';

function describeStatus(state, player, leader, ready, actingId, turnIndex) {
  if (turnIndex >= 0) {
    if (actingId === player.id) return 'Moviendo';
    return turnIndex < state.cursor ? 'Ya movió' : 'Por mover';
  }
  if (player.finish !== null) return 'Meta';
  if (actingId === player.id) return 'En turno';
  if (state.phase === 'planning') return ready.has(player.id) ? 'Listo' : 'Eligiendo';
  const gap = leader.pos - player.pos;
  return gap > 0 ? '+' + gap + ' cas.' : 'Líder';
}

export default function Standings({ state, meId, isHotSeat, 'data-tutorial': tutorialAnchor }) {
  const ranked = rankPlayers(state);
  const actingId = isHotSeat && state.phase === 'planning' ? meId : state.active;
  const ready = new Set(readyIds(state));
  const order = resolutionOrder(state);
  return (
    <ol data-tutorial={tutorialAnchor} aria-label="Clasificación" className="divide-y divide-rivet rounded border border-rivet bg-oil">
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
          <span className="flex flex-wrap justify-end gap-x-1 text-xs font-semibold text-brass-light">
            {isHotSeat && <span>{player.human ? 'Persona' : 'Automático'} ·</span>}
            <span>{describeStatus(state, player, ranked[0], ready, actingId, order.indexOf(player.id))}</span>
            {order.includes(player.id) && state.adrenaline?.includes(player.id) && (
              <span className="text-ember-glow">Adrenalina</span>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}
