import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Board from '../board/Board.jsx';
import { TEAM_COLORS } from '../board/palette.js';
import Cockpit from '../components/Cockpit.jsx';
import Notice from '../components/Notice.jsx';
import Standings from '../components/Standings.jsx';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion.js';
import Motor from '../lib/motor.js';
import { PHASE_NAMES, trackOf } from '../lib/race.js';
import { getMode } from '../lib/turnMode.js';
import ResultsScreen from './ResultsScreen.jsx';

const CELEBRATION_MS = 2500;

// Hidden until it receives keyboard focus; a translate alone left it visible over the header on phones.
const SKIP_LINK = 'sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 '
  + 'focus:inline-flex focus:min-h-11 focus:items-center bg-ivory px-3 py-2 font-bold text-oil';

// One persistent live region (outside the keyed Cockpit) announces phase, turn and engine danger.
function announcement(state, me) {
  const turn = state.active === null ? '' : '. Turno de ' + state.players[state.active].name;
  const danger = me.engine <= 1 && state.phase !== 'finished' ? '. Motor con ' + me.engine + ' de calor' : '';
  const arrived = state.players.filter((player) => player.finish !== null)
    .sort((a, b) => a.finish - b.finish);
  const finish = arrived.length ? '. Llegada: ' + arrived.map((player) => player.name).join(', ') : '';
  return PHASE_NAMES[state.phase] + ', ronda ' + state.round + turn + danger + finish;
}

// Keep the board visible briefly for the final moves and celebration.
export default function RaceScreen({ race }) {
  const { state, meId } = race;
  const reducedMotion = usePrefersReducedMotion();
  const boardRef = useRef(null);
  const finishCount = state.players.filter((player) => player.finish !== null).length;
  const isFinished = state.phase === 'finished';
  // A race that is already over when the screen opens goes straight to the results.
  const [showResults, setShowResults] = useState(isFinished);

  // Starting a race from the bottom of a long form must not open the race scrolled down.
  // Braces matter: newer browsers return a Promise from scrollTo, and React would call it as the clean-up.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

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

  // The finish strip stays readable on the board. RaceScreen announces arrivals with the phase.
  useLayoutEffect(() => {
    if (finishCount) boardRef.current?.querySelector('[aria-label="Llegada"] ol')?.setAttribute('aria-live', 'off');
  }, [finishCount, state.track, showResults]);

  if (isFinished && showResults) {
    return <ResultsScreen state={state} meId={meId} isHotSeat={race.isHotSeat} onNewRace={race.exit} />;
  }

  const me = state.players[meId];
  const track = trackOf(state);
  // The cockpit keeps the viewer's draft, so a new round, phase or acting car starts a fresh one.
  const draftKey = [meId, state.round, state.phase, state.active].join(':');
  const hasNotice = Boolean(race.isReconnecting || race.error);

  return (
    <div className="race-screen on-dark">
      {!isFinished && (
        <>
          <a href="#mis-controles" className={SKIP_LINK + ' lg:hidden lg:focus:hidden'}>Ir a mis controles</a>
          <a href="#mis-controles-escritorio" className={SKIP_LINK + ' hidden lg:focus:inline-flex lg:block'}>Ir a mis controles</a>
        </>
      )}
      <p aria-live="polite" className="sr-only">{announcement(state, me)}</p>
      {hasNotice && (
        <div className="race-notice space-y-1">
          {race.isReconnecting && <Notice>Conexión interrumpida. Reintentando…</Notice>}
          {race.error && <Notice tone="error" onDismiss={race.dismissError}>{race.error}</Notice>}
        </div>
      )}
      <section aria-label={'Tablero de ' + track.name} ref={boardRef} className="race-board min-h-0 min-w-0">
        <Board state={state} tracks={Motor.tracks} meId={meId} palette={TEAM_COLORS} />
      </section>
      {isFinished ? (
        <div className="race-side rounded-md border border-brass bg-gunmetal p-3 text-center">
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
          <Standings state={state} meId={meId} />
        </Cockpit>
      )}
    </div>
  );
}
