import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { parseViewBox } from '../board/geometry.js';
import Board from '../board/Board.jsx';
import { TEAM_COLORS } from '../board/palette.js';
import Cockpit from '../components/Cockpit.jsx';
import { RECONNECTING } from '../components/race/RaceAnnouncer.jsx';
import Standings from '../components/Standings.jsx';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion.js';
import Motor from '../lib/motor.js';
import { trackOf } from '../lib/race.js';
import { getMode } from '../lib/turnMode.js';
import { useTutorialDirector } from '../tutorial/useTutorial.js';
import ResultsScreen from './ResultsScreen.jsx';

const CELEBRATION_MS = 2500;

// Hidden until it receives keyboard focus; a translate alone left it visible over the header on phones.
const SKIP_LINK = 'sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 '
  + 'focus:inline-flex focus:min-h-11 focus:items-center bg-ivory px-3 py-2 font-bold text-oil';

// RaceAnnouncer reads these messages. Keep the visible copies outside the live region.
function RaceMessage({ children, onDismiss, error }) {
  return (
    <div className={'flex items-center justify-between gap-2 rounded-md border border-l-4 px-2 py-1 text-sm font-medium '
      + (error ? 'border-rosso-bright bg-[#2a1214]' : 'border-brass bg-gunmetal')}>
      <p>{children}</p>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Cerrar aviso"
          className="-my-1 grid h-11 w-11 shrink-0 place-items-center rounded-md text-steel hover:text-ivory">
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

// Keep the board visible briefly for the final moves and celebration.
export default function RaceScreen({ race, raceStatusSlot }) {
  const { state, meId } = race;
  const reducedMotion = usePrefersReducedMotion();
  const tutorial = useTutorialDirector();
  const inTutorial = Boolean(race.tutorialInput);
  const isFinished = state.phase === 'finished';
  const finishPractice = tutorial?.finishPractice;

  // The practice race ends on the coach's summary, over the board, before any results screen.
  useEffect(() => {
    if (tutorial?.active && inTutorial && isFinished) finishPractice();
  }, [tutorial?.active, inTutorial, isFinished, finishPractice]);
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

  const notices = (race.isReconnecting || race.error || race.expiryNotice || race.exitNotice) && (
    <>
      {race.expiryNotice && <RaceMessage onDismiss={race.dismissExpiryNotice}>{race.expiryNotice}</RaceMessage>}
      {race.isReconnecting && <RaceMessage>{RECONNECTING}</RaceMessage>}
      {race.error && <RaceMessage error onDismiss={race.dismissError}>{race.error}</RaceMessage>}
      {race.exitNotice && <RaceMessage onDismiss={race.dismissExitNotice}>{race.exitNotice}</RaceMessage>}
    </>
  );

  if (isFinished && showResults && !inTutorial) {
    return (
      <>
        {notices && <div className="mx-auto max-w-2xl space-y-1 px-4 pt-4">{notices}</div>}
        <ResultsScreen state={state} meId={meId} isHotSeat={race.isHotSeat} onNewRace={race.exit} />
      </>
    );
  }
  const me = state.players[meId];
  const track = trackOf(state);
  const { w, h } = parseViewBox(track);
  const boardStyle = { '--track-height': `calc((100vw - 18px) * ${h / w} + 6px)` };
  // The cockpit keeps the viewer's draft, so a new round, phase or acting car starts a fresh one.
  const draftKey = [meId, state.round, state.phase, state.active].join(':');
  return (
    <div className="race-screen on-dark">
      {!isFinished && <a href="#mis-controles" className={SKIP_LINK}>Ir a mis controles</a>}
      <section aria-label={'Tablero de ' + track.name} className="race-board min-h-0 min-w-0" style={boardStyle}>
        <Board state={state} tracks={Motor.tracks} meId={meId} palette={TEAM_COLORS}
          tutorial={inTutorial} allowed={race.allowed} onTutorialLocate={race.onTutorialLocate} />
        {notices && <div className="race-notice space-y-1">{notices}</div>}
      </section>
      {isFinished ? (
        <div className="race-side rounded-md border border-brass bg-gunmetal p-3 text-center">
          <h2 className="display text-3xl">¡Bandera a cuadros!</h2>
          <p className="mt-1 text-sm font-semibold">Todos cruzaron la meta. Calculando el podio…</p>
        </div>
      ) : (
        <Cockpit
          key={draftKey}
          deadline={race.deadline}
          raceStatusSlot={raceStatusSlot}
          state={state}
          me={me}
          mode={getMode(state, meId)}
          busy={race.busy}
          onPlan={race.submitPlan}
          onAction={race.submitAction}
          raceId={race.raceId}
          isHotSeat={race.isHotSeat}
          allowed={race.allowed}
          tutorialInput={race.tutorialInput}
          hidePreview={race.hidePreview}
        >
          <Standings state={state} meId={meId} isHotSeat={race.isHotSeat}
            data-tutorial={inTutorial ? 'standings' : undefined} />
        </Cockpit>
      )}
    </div>
  );
}
