import { useEffect, useRef, useState } from 'react';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion.js';
import useCardSelection from '../hooks/useCardSelection.js';
import Motor from '../lib/motor.js';
import { heatInHand, pendingPlayers } from '../lib/race.js';
import { MODES } from '../lib/turnMode.js';
import EngineMeter from './EngineMeter.jsx';
import GearShifter from './GearShifter.jsx';
import Hand from './Hand.jsx';
import PhaseActions from './PhaseActions.jsx';
import PhaseBanner from './PhaseBanner.jsx';
import PilotStats from './PilotStats.jsx';
import TurnFeed from './TurnFeed.jsx';

// RaceScreen's grid holds the pieces of the cockpit directly (this component renders `contents`):
//  - desktop: the side column scrolls, the hand sits under the board and the action bar under the side column;
//  - phones: one column ordered banner, feed, dock, gauges. While cards must be chosen (planning,
//    discarding) the dock goes last and sticks to the bottom of the screen; the reaction buttons are
//    too tall to stay pinned.
const SIDE = 'flex min-w-0 flex-col gap-3 max-lg:contents lg:relative lg:min-h-0 lg:[grid-area:side] '
  + 'lg:overflow-y-auto lg:pr-1';
const PANEL = 'border border-rivet bg-carbon p-3';
const DOCK = 'flex flex-col lg:contents ';
const DOCK_PINNED = 'max-lg:sticky max-lg:bottom-0 max-lg:z-20 max-lg:order-last max-lg:-mx-3 max-lg:-mb-3 '
  + 'max-lg:shadow-[0_-8px_16px_rgb(0_0_0/0.5)]';
const DOCK_FLOW = 'max-lg:order-4';
// Card width is shared with the hand's slots. The `!` overrides replace Hand's own responsive grid so the
// hand is one scrolling row at every size (the board and the action bar need the height).
const HAND_TRAY = 'min-w-0 border-t-2 border-rosso bg-gunmetal px-3 pb-1 [--card-w:72px] sm:[--card-w:84px] '
  + 'lg:border lg:border-rivet lg:[--card-w:92px] lg:[grid-area:hand] lg:[@media(max-height:780px)]:[--card-w:76px] '
  + '[&_ul]:!flex [&_ul]:!flex-nowrap [&_ul]:!overflow-x-auto [&_ul]:!px-1 [&_ul]:!pb-2 '
  + '[&_li]:!w-[var(--card-w)] [&_li]:!shrink-0';
const ACTION_BAR = 'empty:hidden border-t border-rivet bg-carbon px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 '
  + 'lg:[grid-area:action] lg:border lg:pb-3';
const HEAT_REASON = 'El calor no se juega: se recupera enfriando.';
const DISCARD_REASON = 'Solo se descartan cartas de velocidad.';
const FLY_OUT_MS = 280;

const countOf = (hand, type) => (hand || []).filter((card) => card.type === type).length;

/**
 * The viewer's control panel for one phase. It owns the draft (chosen gear and cards), so the race
 * screen remounts it with a new `key` whenever the round, phase or acting car changes. `children`
 * (the standings) go at the end of the side column.
 */
export default function Cockpit({ state, me, mode, busy, onPlan, onAction, raceId, children }) {
  const [gear, setGear] = useState(me.gear);
  const [leaving, setLeaving] = useState([]);
  const { selected, toggle, clear } = useCardSelection();
  const reducedMotion = usePrefersReducedMotion();
  const timer = useRef(0);
  const isPlanning = mode === MODES.PLAN;
  const isDiscarding = mode === MODES.DISCARD;
  // On phones the reaction buttons need the room: the hand is only a reference then.
  const isReacting = mode === MODES.REACT || mode === MODES.SLIP;
  const isJammed = isPlanning && Motor.blocked(me, gear);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const canPick = (card) => {
    if (isPlanning) return card.type !== 'heat' || isJammed;
    return isDiscarding && card.type === 'speed';
  };
  let blockedReason = '';
  if (isPlanning) blockedReason = HEAT_REASON;
  if (isDiscarding) blockedReason = DISCARD_REASON;
  const handleGear = (next) => {
    setGear(next);
    clear();
  };
  // The discarded cards fly out first, then the action is sent.
  const handleAction = (action) => {
    if (leaving.length) return;
    if (action.type !== 'discard' || !selected.length || reducedMotion) {
      onAction(action);
      return;
    }
    setLeaving(selected);
    // If the server or engine refuses the discard, the cards come back so the person can try again.
    timer.current = window.setTimeout(async () => {
      if (!(await onAction(action))) setLeaving([]);
    }, FLY_OUT_MS);
  };
  const bannerContext = {
    active: state.active === null ? null : state.players[state.active],
    pending: pendingPlayers(state),
    isJammed,
  };

  return (
    <div className="contents">
      <div className={SIDE}>
        <div className="max-lg:order-2"><PhaseBanner state={state} mode={mode} context={bannerContext} /></div>
        <div className="empty:hidden max-lg:order-3"><TurnFeed state={state} me={me} mode={mode} raceId={raceId} /></div>
        <section
          id="mis-controles"
          tabIndex={-1}
          aria-label="Cabina"
          className={PANEL + ' space-y-3 max-lg:order-5'}
        >
          <EngineMeter
            engine={me.engine}
            total={me.heatTotal}
            handHeat={heatInHand(me)}
            handStress={countOf(me.hand, 'stress')}
          />
          <GearShifter
            currentGear={me.gear}
            chosenGear={isPlanning ? gear : me.gear}
            engineHeat={me.engine}
            interactive={isPlanning}
            onSelect={handleGear}
          />
        </section>
        <div className="max-lg:order-6">{children}</div>
        <section aria-label="Tu coche" className={PANEL + ' max-lg:order-7'}>
          <PilotStats state={state} me={me} />
        </section>
      </div>
      <div className={DOCK + (isPlanning || isDiscarding ? DOCK_PINNED : DOCK_FLOW)}>
        <section aria-label="Tu mano" className={HAND_TRAY + (isReacting ? ' max-lg:hidden' : '')}>
          <Hand
            hand={me.hand || []}
            selected={selected}
            leaving={leaving}
            canPick={canPick}
            blockedReason={blockedReason}
            onToggle={(index) => toggle(index, isPlanning ? gear : Infinity)}
          />
        </section>
        <div className={ACTION_BAR}>
          <PhaseActions
            mode={mode}
            state={state}
            me={me}
            gear={gear}
            selected={selected}
            busy={busy || leaving.length > 0}
            onPlan={onPlan}
            onAction={handleAction}
          />
        </div>
      </div>
    </div>
  );
}
