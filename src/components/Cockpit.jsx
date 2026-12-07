import { useState } from 'react';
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

const HAND_TRAY = 'on-dark border-2 border-ink bg-forest-deep px-3 pb-3 text-paper';
// On phones the buttons stay pinned to the bottom of the screen while the cockpit scrolls.
const ACTION_BAR = 'sticky bottom-0 z-10 -mx-1 border-t-4 border-ink bg-paper px-1 pb-2 pt-2 '
  + 'lg:static lg:border-0 lg:p-0';
const HEAT_REASON = 'El calor no se juega: se recupera enfriando.';
const DISCARD_REASON = 'Solo se descartan cartas de velocidad.';

/**
 * The viewer's control panel for one phase. It owns the draft (chosen gear and cards), so the race
 * screen remounts it with a new `key` whenever the round, phase or acting car changes.
 */
export default function Cockpit({ state, me, mode, busy, onPlan, onAction }) {
  const [gear, setGear] = useState(me.gear);
  const { selected, toggle, clear } = useCardSelection();
  const isPlanning = mode === MODES.PLAN;
  const isDiscarding = mode === MODES.DISCARD;
  const isJammed = isPlanning && Motor.blocked(me, gear);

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
  const bannerContext = {
    active: state.active === null ? null : state.players[state.active],
    pending: pendingPlayers(state),
    isJammed,
  };

  return (
    <div className="space-y-3">
      <PhaseBanner state={state} mode={mode} context={bannerContext} />
      <TurnFeed state={state} me={me} mode={mode} />
      <section aria-label="Cabina" className="panel space-y-3 p-3">
        <EngineMeter engine={me.engine} total={me.heatTotal} handHeat={heatInHand(me)} />
        <GearShifter
          currentGear={me.gear}
          chosenGear={isPlanning ? gear : me.gear}
          engineHeat={me.engine}
          interactive={isPlanning}
          onSelect={handleGear}
        />
        {isPlanning && (
          <p className="text-center text-sm font-bold">
            Marcha {gear}: juegas {gear} carta{gear === 1 ? '' : 's'} ({selected.length}/{gear})
          </p>
        )}
        <PilotStats state={state} me={me} />
      </section>
      <section aria-label="Tu mano" className={HAND_TRAY}>
        <Hand
          hand={me.hand || []}
          selected={selected}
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
          busy={busy}
          onPlan={onPlan}
          onAction={onAction}
        />
      </div>
    </div>
  );
}
