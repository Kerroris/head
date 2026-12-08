import { useEffect, useState } from 'react';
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

// Phones: one column (board, then the cockpit pieces ordered by Cockpit). Desktop: the board and the
// hand on the left, the cockpit on the right, filling the row App gives it below the header; the board
// shrinks to fit and only the side column scrolls.
const ROOT = 'on-dark relative mx-auto flex w-full max-w-[1760px] flex-col gap-3 p-3 text-ivory '
  + 'lg:grid lg:h-full lg:gap-x-3 lg:gap-y-2 lg:overflow-hidden '
  + 'lg:grid-cols-[minmax(0,1fr)_23rem] xl:grid-cols-[minmax(0,1fr)_25rem] ';
const GRID = "lg:grid-rows-[minmax(0,1fr)_auto] lg:[grid-template-areas:'board_side'_'hand_action'] ";
const GRID_WITH_NOTICE = 'lg:grid-rows-[auto_minmax(0,1fr)_auto] '
  + "lg:[grid-template-areas:'notice_notice'_'board_side'_'hand_action'] ";
// The board box sizes itself from its aspect ratio; on desktop it must take the height of its row.
const BOARD_SLOT = 'order-1 min-w-0 lg:min-h-0 lg:[grid-area:board] lg:[&>div]:!h-full lg:[&>div]:!max-h-none';
const FINISH_PANEL = 'order-2 border border-brass bg-gunmetal p-5 text-center lg:[grid-area:side]';
// Hidden until it receives keyboard focus; a translate alone left it visible over the header on phones.
const SKIP_LINK = 'sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 '
  + 'focus:inline-flex focus:min-h-11 focus:items-center bg-ivory px-3 py-2 font-bold text-oil';

// One persistent live region (outside the keyed Cockpit) announces phase, turn and engine danger.
function announcement(state, me) {
  const turn = state.active === null ? '' : '. Turno de ' + state.players[state.active].name;
  const danger = me.engine <= 1 && state.phase !== 'finished' ? '. Motor con ' + me.engine + ' de calor' : '';
  return PHASE_NAMES[state.phase] + ', ronda ' + state.round + turn + danger;
}

/**
 * Race layout: the board and the hand on the left (board on top on phones), the cockpit with the
 * standings and the action bar on the right. `race` is the shared session object (state, meId, busy, error, actions, exit). When the last car
 * finishes the board stays for a moment (confetti, last moves) before the results appear.
 */
export default function RaceScreen({ race }) {
  const { state, meId } = race;
  const reducedMotion = usePrefersReducedMotion();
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

  if (isFinished && showResults) {
    return <ResultsScreen state={state} meId={meId} isHotSeat={race.isHotSeat} onNewRace={race.exit} />;
  }

  const me = state.players[meId];
  const track = trackOf(state);
  // The cockpit keeps the viewer's draft, so a new round, phase or acting car starts a fresh one.
  const draftKey = [meId, state.round, state.phase, state.active].join(':');
  const hasNotice = Boolean(race.isReconnecting || race.error);

  return (
    <div className={ROOT + (hasNotice ? GRID_WITH_NOTICE : GRID)}>
      {!isFinished && <a href="#mis-controles" className={SKIP_LINK}>Ir a mis controles</a>}
      <p aria-live="polite" className="sr-only">{announcement(state, me)}</p>
      {hasNotice && (
        <div className="order-first space-y-2 lg:[grid-area:notice]">
          {race.isReconnecting && <Notice>Conexión interrumpida. Reintentando…</Notice>}
          {race.error && <Notice tone="error" onDismiss={race.dismissError}>{race.error}</Notice>}
        </div>
      )}
      <section aria-label={'Tablero de ' + track.name} className={BOARD_SLOT}>
        <Board state={state} tracks={Motor.tracks} meId={meId} palette={TEAM_COLORS} />
      </section>
      {isFinished ? (
        <div role="status" className={FINISH_PANEL}>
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
  );
}
