import Board from '../board/Board.jsx';
import { TEAM_COLORS } from '../board/palette.js';
import Cockpit from '../components/Cockpit.jsx';
import Notice from '../components/Notice.jsx';
import Standings from '../components/Standings.jsx';
import Motor from '../lib/motor.js';
import { trackOf } from '../lib/race.js';
import { getMode } from '../lib/turnMode.js';
import ResultsScreen from './ResultsScreen.jsx';

/**
 * Race layout: the board on the left (on top on phones) and the cockpit with the standings beside
 * it. `race` is the shared session object (state, meId, busy, error, actions, exit).
 */
export default function RaceScreen({ race }) {
  const { state, meId } = race;
  if (state.phase === 'finished') return <ResultsScreen state={state} meId={meId} onNewRace={race.exit} />;

  const me = state.players[meId];
  const track = trackOf(state);
  // The cockpit keeps the viewer's draft, so a new round, phase or acting car starts a fresh one.
  const draftKey = [meId, state.round, state.phase, state.active].join(':');

  return (
    <div className="mx-auto grid max-w-[1600px] gap-4 p-3 lg:grid-cols-[minmax(0,1fr)_26rem]">
      <section aria-label={'Tablero de ' + track.name} className="lg:sticky lg:top-3 lg:self-start">
        <Board state={state} tracks={Motor.tracks} meId={meId} palette={TEAM_COLORS} />
      </section>
      <div className="space-y-3">
        {race.isReconnecting && <Notice>Conexión interrumpida. Reintentando…</Notice>}
        {race.error && <Notice tone="error" onDismiss={race.dismissError}>{race.error}</Notice>}
        <Cockpit
          key={draftKey}
          state={state}
          me={me}
          mode={getMode(state, meId)}
          busy={race.busy}
          onPlan={race.submitPlan}
          onAction={race.submitAction}
        />
        <Standings state={state} meId={meId} />
      </div>
    </div>
  );
}
