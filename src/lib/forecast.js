// Pure preview of a planned move, shown before the plan is sent.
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

// Heat the curves crossed so far this turn will cost, and whether the engine can pay it.
export function turnCurveHeat(state, me) {
  const turn = state.turn;
  const heat = Motor.cost(state, { pos: turn.from }, turn.speed, me.pos - turn.from);
  return { heat, willSpin: heat > me.engine };
}
