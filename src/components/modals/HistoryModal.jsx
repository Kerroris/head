import { teamOf } from '../../lib/team.js';
import Modal from '../Modal.jsx';
import MiniCard from '../MiniCard.jsx';
import PilotBadge from '../PilotBadge.jsx';
import { spaceOf, trackOf } from '../../lib/race.js';

function RoundTable({ state, round }) {
  const length = trackOf(state).length;
  return (
    <section aria-label={'Ronda ' + round.round}>
      <h4 className="display text-lg">Ronda {round.round}</h4>
      <ul className="divide-y divide-rivet overflow-hidden rounded-md border border-rivet bg-gunmetal">
        {round.players.map((entry) => (
          <li key={entry.id} className="flex flex-wrap items-center gap-2 px-2 py-1.5">
            <PilotBadge id={entry.id} team={teamOf(state.players[entry.id])} size={24} />
            <span className="min-w-24 flex-1 font-bold">{state.players[entry.id].name}</span>
            <span className="flex gap-1">
              {(entry.played || []).map((card, index) => <MiniCard key={index} card={card} />)}
            </span>
            <span className="tabular w-28 text-right text-xs text-steel">
              {entry.speed} de velocidad · casilla {spaceOf(entry.pos, length)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Last finished rounds (state.history) and the event log (state.log). */
export default function HistoryModal({ state, onClose }) {
  const history = state.history || [];
  return (
    <Modal title="Historial de carrera" onClose={onClose} wide>
      <div className="space-y-5">
        <div className="space-y-3">
          <h3 className="display text-xl text-brass-light">Rondas terminadas</h3>
          {history.length === 0 && <p className="text-sm text-steel">Todavía no termina ninguna ronda.</p>}
          {history.map((round) => <RoundTable key={round.round} state={state} round={round} />)}
        </div>
        <div>
          <h3 className="display text-xl text-brass-light">Bitácora</h3>
          <ol className="mt-1 space-y-1 text-sm text-ivory/90">
            {(state.log || []).map((entry, index) => (
              <li key={index}><span className="tabular font-bold text-brass-light">R{entry.round}</span> · {entry.text}</li>
            ))}
          </ol>
        </div>
      </div>
    </Modal>
  );
}
