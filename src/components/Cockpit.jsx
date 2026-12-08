import { useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion.js';
import useCardSelection from '../hooks/useCardSelection.js';
import { RaceAudioContext } from '../hooks/useRaceAudio.js';
import Motor from '../lib/motor.js';
import { heatInHand, rankPlayers } from '../lib/race.js';
import { MODES } from '../lib/turnMode.js';
import { playSound } from '../lib/sound.js';
import { actionAnchor, permits, permitsCard } from '../tutorial/controls.js';
import EngineMeter from './EngineMeter.jsx';
import GearShifter from './GearShifter.jsx';
import Hand from './Hand.jsx';
import PhaseActions from './PhaseActions.jsx';
import PhaseBanner from './PhaseBanner.jsx';
import RaceDetails from './race/RaceDetails.jsx';

const HEAT_REASON = 'El calor no se juega: se recupera enfriando.';
const DISCARD_REASON = 'Solo se descartan cartas de velocidad.';
const FLY_OUT_MS = 280;
// Keep in sync with the phone-landscape media queries in src/index.css.
const LANDSCAPE_QUERY = '(orientation: landscape) and (max-height: 500px) and (max-width: 1023px)';

function subscribeLandscape(onChange) {
  const media = window.matchMedia(LANDSCAPE_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

const isLandscape = () => window.matchMedia(LANDSCAPE_QUERY).matches;
const noLandscape = () => false;

const countOf = (hand, type) => (hand || []).filter((card) => card.type === type).length;

/**
 * The viewer's control panel for one phase. It owns the draft (chosen gear and cards), so the race
 * screen remounts it with a new `key` whenever the round, phase or acting car changes.
 */
export default function Cockpit({
  state, me, mode, busy, onPlan, onAction, raceId, isHotSeat, raceStatusSlot, deadline, children,
  allowed, tutorialInput, hidePreview,
}) {
  const [localGear, setGear] = useState(me.gear);
  const raceAudio = useContext(RaceAudioContext);
  const [leaving, setLeaving] = useState([]);
  const { selected: localSelected, toggle, clear } = useCardSelection();
  const isPlanning = mode === MODES.PLAN;
  const isDiscarding = mode === MODES.DISCARD;
  const tutorial = Boolean(tutorialInput);
  const tutorialDraft = isPlanning || isDiscarding ? tutorialInput?.draft : undefined;
  const gear = tutorialDraft?.gear ?? localGear;
  const selected = tutorialDraft?.cards ?? localSelected;
  const reducedMotion = usePrefersReducedMotion();
  const compactLandscape = useSyncExternalStore(subscribeLandscape, isLandscape, noLandscape);
  const timer = useRef(0);
  const showHand = mode !== MODES.REACT && mode !== MODES.SLIP;
  const isJammed = isPlanning && Motor.blocked(me, gear);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const canPick = (card, index) => {
    if (!permitsCard(allowed, index)) return false;
    if (isPlanning) return card.type !== 'heat' || isJammed;
    return isDiscarding && card.type === 'speed';
  };
  let blockedReason = '';
  if (isPlanning) blockedReason = HEAT_REASON;
  if (isDiscarding) blockedReason = DISCARD_REASON;
  const handleGear = (next) => {
    if (!permits(allowed, 'gear') || (tutorialInput && !tutorialInput.onGear(next))) return;
    const crossesGate = (next <= 2) !== (gear <= 2);
    playSound(crossesGate ? 'gearAcross' : 'gear', { volume: 0.70, rate: 0.96 + next * 0.025 });
    raceAudio?.chooseGear(next);
    setGear(next);
    clear();
  };
  const handleCard = (index) => {
    const limit = isPlanning ? gear : Infinity;
    const picked = selected.includes(index);
    if (!picked && selected.length >= limit) return;
    if (tutorialDraft) {
      const cards = picked ? selected.filter((id) => id !== index) : [...selected, index];
      if (!tutorialInput.onCard(cards)) return;
    } else {
      toggle(index, limit);
    }
    playSound(picked ? 'cardBack' : 'card', { volume: 0.53, rate: 0.96 + (index % 5) * 0.025 });
  };
  const handlePlan = async (plan) => {
    if (!permits(allowed, 'confirm')) return;
    if (await onPlan(plan)) playSound('confirm', { volume: 0.66 });
  };
  const submitAction = async (action) => {
    const accepted = await onAction(action);
    if (accepted && action.type === 'discard' && action.cards.length) {
      playSound('confirm', { volume: 0.60, rate: 1.16 });
    }
    return accepted;
  };
  // Timed actions reach the authority before any discard animation.
  const handleAction = (action) => {
    if (leaving.length || !permits(allowed, actionAnchor(action))) return;
    if (action.type !== 'discard' || !selected.length || reducedMotion || Number.isFinite(deadline)) {
      submitAction(action);
      return;
    }
    setLeaving(selected);
    // If the server or engine refuses the discard, the cards come back so the person can try again.
    timer.current = window.setTimeout(async () => {
      if (!(await submitAction(action))) setLeaving([]);
    }, FLY_OUT_MS);
  };
  const position = rankPlayers(state).findIndex((player) => player.id === me.id) + 1;
  const shifter = (
    <GearShifter
      currentGear={me.gear}
      chosenGear={gear}
      engineHeat={me.engine}
      interactive={isPlanning}
      data-tutorial={tutorial ? 'gear' : undefined}
      allowed={allowed}
      onSelect={handleGear}
    />
  );
  const actions = (
    <PhaseActions
      mode={mode}
      state={state}
      me={me}
      gear={gear}
      selected={selected}
      busy={busy || leaving.length > 0}
      tutorial={tutorial}
      allowed={allowed}
      hidePreview={hidePreview}
      onPlan={handlePlan}
      onAction={handleAction}
    />
  );

  const status = (
    <aside className="race-side flex min-h-0 min-w-0 flex-col gap-1.5 lg:gap-2" aria-label="Estado de carrera">
      <section className="race-phase rounded-md border border-rivet border-l-rosso-bright bg-carbon px-2 py-1 lg:px-2 lg:py-1.5">
        <PhaseBanner state={state} mode={mode} me={me} position={position} isJammed={isJammed} deadline={deadline} tutorial={tutorial} />
      </section>
      <section
        aria-label="Cabina"
        className="hidden shrink-0 grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-center gap-2 rounded-md border border-rivet bg-carbon p-2 lg:grid"
      >
        <EngineMeter data-tutorial={tutorial ? 'heat' : undefined} engine={me.engine} total={me.heatTotal} handHeat={heatInHand(me)}
          handStress={countOf(me.hand, 'stress')} />
        {shifter}
      </section>
      <RaceDetails state={state} me={me} mode={mode} raceId={raceId} isHotSeat={isHotSeat} allowed={allowed} tutorial={tutorial} />
      <section aria-labelledby="race-standings-title" className="hidden min-h-0 flex-col gap-1 lg:flex">
        <h2 id="race-standings-title" className="display text-sm text-steel">Clasificación</h2>
        <div className="min-h-0 overflow-y-auto overscroll-contain">{children}</div>
      </section>
    </aside>
  );

  return (
    <>
      {compactLandscape && raceStatusSlot ? createPortal(status, raceStatusSlot) : status}
      <section
        id="mis-controles"
        tabIndex={-1}
        aria-label="Controles de turno"
        data-mode={mode}
        className="race-dock min-w-0 rounded-md border border-rivet bg-carbon"
      >
        {isPlanning && <div className="race-dock-shifter px-2 pt-1 lg:hidden">{shifter}</div>}
        <section data-tutorial={tutorial ? 'hand' : undefined} aria-label="Cartas en mano" data-show={showHand} className={'race-hand min-w-0 bg-gunmetal ' + (showHand ? '' : 'max-lg:hidden')}>
          <Hand
            hand={me.hand || []}
            selected={selected}
            leaving={leaving}
            canPick={canPick}
            blockedReason={blockedReason}
            tutorial={tutorial}
            allowed={allowed}
            onToggle={handleCard}
          />
        </section>
        <div className="race-actions min-w-0 px-2 py-1.5 empty:hidden lg:p-2">{actions}</div>
      </section>
    </>
  );
}
