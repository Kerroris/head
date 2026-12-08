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

const HAND_TRAY = 'on-dark border-2 border-ink bg-forest-deep px-3 pb-1 text-paper';
// The hand and its buttons form a dock at the bottom of the side column on desktop. On phones it is
// pinned to the bottom of the screen only while cards must be chosen (planning, discarding): the
// reaction buttons are too tall to stay pinned.
const DOCK = 'lg:shrink-0 ';
const DOCK_PINNED = 'sticky bottom-0 z-10 shadow-[0_-6px_12px_rgb(0_0_0/0.18)] lg:static lg:shadow-none';
const ACTION_BAR = 'border-2 border-t-4 border-ink bg-paper px-2 pb-2 pt-2';
const HEAT_REASON = 'El calor no se juega: se recupera enfriando.';
const DISCARD_REASON = 'Solo se descartan cartas de velocidad.';
const FLY_OUT_MS = 280;

/**
 * The viewer's control panel for one phase. It owns the draft (chosen gear and cards), so the race
 * screen remounts it with a new `key` whenever the round, phase or acting car changes. `children`
 * (the standings) go at the end of the scrolling part.
 */
export default function Cockpit({ state, me, mode, busy, onPlan, onAction, raceId, children }) {
  const [gear, setGear] = useState(me.gear);
  const [leaving, setLeaving] = useState([]);
  const { selected, toggle, clear } = useCardSelection();
  const reducedMotion = usePrefersReducedMotion();
  const timer = useRef(0);
  const isPlanning = mode === MODES.PLAN;
  const isDiscarding = mode === MODES.DISCARD;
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
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="space-y-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1">
        <PhaseBanner state={state} mode={mode} context={bannerContext} />
        <TurnFeed state={state} me={me} mode={mode} raceId={raceId} />
        <section aria-label="Cabina" className="panel space-y-3 p-3">
          <EngineMeter engine={me.engine} total={me.heatTotal} handHeat={heatInHand(me)} />
          <GearShifter
            currentGear={me.gear}
            chosenGear={isPlanning ? gear : me.gear}
            engineHeat={me.engine}
            interactive={isPlanning}
            onSelect={handleGear}
          />
        </section>
        <section aria-label="Tu coche" className="panel p-3">
          <PilotStats state={state} me={me} />
        </section>
        {children}
      </div>
      <div className={DOCK + (isPlanning || isDiscarding ? DOCK_PINNED : '')}>
        <section aria-label="Tu mano" className={HAND_TRAY}>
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
          {isPlanning && (
            <p className="mb-1 text-center text-sm font-bold">
              Marcha {gear}: juegas {gear} carta{gear === 1 ? '' : 's'} ({selected.length}/{gear})
            </p>
          )}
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
