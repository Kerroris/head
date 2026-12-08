import { useEffect, useState } from 'react';
import Board from '../board/Board.jsx';
import { TEAM_COLORS } from '../board/palette.js';
import Cockpit from '../components/Cockpit.jsx';
import Notice from '../components/Notice.jsx';
import Standings from '../components/Standings.jsx';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion.js';
import Motor from '../lib/motor.js';
import { trackOf } from '../lib/race.js';
import { getMode } from '../lib/turnMode.js';
import ResultsScreen from './ResultsScreen.jsx';

const CELEBRATION_MS = 2500;

/**
 * Race layout: the board on the left (on top on phones) and the cockpit with the standings beside
 * it. `race` is the shared session object (state, meId, busy, error, actions, exit). When the last car
 * finishes the board stays for a moment (confetti, last moves) before the results appear.
 */
export default function RaceScreen({ race }) {
  const { state, meId } = race;
  const reducedMotion = usePrefersReducedMotion();
  const isFinished = state.phase === 'finished';
  // A race that is already over when the screen opens goes straight to the results.
  const [showResults, setShowResults] = useState(isFinished);

  useEffect(() => {
    if (!isFinished) {
      setShowResults(false);
      return undefined;
    }
    if (reducedMotion) {
      setShowResults(true);
      return undefined;
    }
    // Only time spent looking at the board counts: the timer pauses while the tab is hidden.
    let left = CELEBRATION_MS;
    let startedAt = 0;
    let timer = 0;
    const pause = () => {
      if (!startedAt) return;
      window.clearTimeout(timer);
      left -= performance.now() - startedAt;
      startedAt = 0;
    };
    const resume = () => {
      if (startedAt) return;
      startedAt = performance.now();
      timer = window.setTimeout(() => setShowResults(true), Math.max(0, left));
    };
    const handleVisibility = () => (document.hidden ? pause() : resume());
    if (!document.hidden) resume();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isFinished, reducedMotion]);

  if (isFinished && showResults) {
    return <ResultsScreen state={state} meId={meId} isHotSeat={race.isHotSeat} onNewRace={race.exit} />;
  }

  const me = state.players[meId];
  const track = trackOf(state);
  // The cockpit keeps the viewer's draft, so a new round, phase or acting car starts a fresh one.
  const draftKey = [meId, state.round, state.phase, state.active].join(':');

  return (
    <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-4 p-3 lg:grid-cols-[minmax(0,1fr)_26rem]">
      <section aria-label={'Tablero de ' + track.name} className="min-w-0 lg:sticky lg:top-3 lg:self-start">
        <Board state={state} tracks={Motor.tracks} meId={meId} palette={TEAM_COLORS} />
      </section>
      <div
        className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-3 lg:max-h-[calc(100dvh-6.5rem)] lg:self-start"
      >
        {race.isReconnecting && <Notice>Conexión interrumpida. Reintentando…</Notice>}
        {race.error && <Notice tone="error" onDismiss={race.dismissError}>{race.error}</Notice>}
        {isFinished ? (
          <div role="status" className="panel bg-brass-light p-5 text-center">
            <h2 className="display text-3xl">¡Bandera a cuadros!</h2>
            <p className="mt-1 text-sm font-semibold">Todos cruzaron la meta. Calculando el podio…</p>
          </div>
        ) : (
          <Cockpit
            key={draftKey}
            state={state}
            me={me}
            mode={getMode(state, meId)}
            busy={race.busy}
            onPlan={race.submitPlan}
            onAction={race.submitAction}
            raceId={race.raceId}
          >
            <Standings state={state} meId={meId} isHotSeat={race.isHotSeat} />
          </Cockpit>
        )}
      </div>
    </div>
  );
}
