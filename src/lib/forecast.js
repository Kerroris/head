// Pure preview of a planned move, shown before the plan is sent.
import { slipGain } from './gameModes.js';
import Motor from './motor.js';

const MAX_STRESS_FLIP = 4;

// Returns minimum and maximum speed (stress cards reveal a basic 1-4 later), the heat the printed
// curves would cost at base speed and whether the hand is blocked for this gear.
export function planForecast(state, me, gear, selected) {
  const cards = selected.map((index) => me.hand[index]).filter(Boolean);
  const stressCount = cards.filter((card) => card.type === 'stress').length;
  const base = cards.reduce((sum, card) => sum + (card.value || 0), 0);
  return {
    count: cards.length,
    stressCount,
    minSpeed: base + stressCount,
    maxSpeed: base + stressCount * MAX_STRESS_FLIP,
    curveHeat: Motor.cost(state, me, base + stressCount),
    isJammed: Motor.blocked(me, gear),
    jumpCost: Math.abs(gear - me.gear) === 2 ? 1 : 0,
  };
}

// Extra heat that using the slipstream (2 extra spaces, 3 in rain; same speed) would cost in curves,
// and whether the engine could not pay the total (a spin).
export function slipForecast(state, me) {
  const { turn } = state;
  const from = { pos: turn.from };
  const withSlip = Motor.cost(state, from, turn.speed, me.pos + slipGain(state) - turn.from);
  const extra = withSlip - Motor.cost(state, from, turn.speed, me.pos - turn.from);
  return { extra, willSpin: withSlip > me.engine };
}

// Heat the curves crossed so far this turn will cost, and whether the engine can pay it.
export function turnCurveHeat(state, me) {
  const turn = state.turn;
  const heat = Motor.cost(state, { pos: turn.from }, turn.speed, me.pos - turn.from);
  return { heat, willSpin: heat > me.engine };
}
