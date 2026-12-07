// Pure planning of car animations between two consecutive states. No DOM, no framer-motion.

export const STEP_MS = 80;
export const BACK_STEP_MS = 45;
const MIN_STEP_MS = 25;
const MAX_MOVE_MS = 2600;
const SPIN_MS = 480;
const LANE_SLIDE_MS = 140;

/** Racing cars of a public state as `Map(id -> { pos, lane })`; finished cars are parked elsewhere. */
export function readCars(state) {
  const cars = new Map();
  for (const player of state.players) {
    if (player.finish === null) cars.set(player.id, { pos: player.pos, lane: player.lane });
  }
  return cars;
}

/** Ids that spun this turn and are still shown with their final position. */
export function spinningIds(state) {
  const isSpinning = state.active !== null && state.active !== undefined && state.turn?.spin;
  return isSpinning ? [state.active] : [];
}

function moveDuration(steps, goesBack) {
  const base = goesBack ? BACK_STEP_MS : STEP_MS;
  const stepMs = Math.max(MIN_STEP_MS, Math.min(base, MAX_MOVE_MS / Math.max(steps, 1)));
  return Math.max(steps, 1) * stepMs;
}

function planOne(id, before, after, spinIds) {
  const steps = Math.abs(after.pos - before.pos);
  const goesBack = after.pos < before.pos;
  const hasSpun = goesBack || spinIds.includes(id);
  const moveMs = steps === 0 ? LANE_SLIDE_MS : moveDuration(steps, goesBack);
  let spin = 'none';
  if (hasSpun) spin = goesBack ? 'before' : 'after';
  return {
    id,
    from: before.pos,
    to: after.pos,
    laneFrom: before.lane,
    laneTo: after.lane,
    spin,
    moveMs,
    spinMs: hasSpun ? SPIN_MS : 0,
    totalMs: moveMs + (hasSpun ? SPIN_MS : 0),
    delayMs: 0,
  };
}

/**
 * Moves for every car whose slot changed, one car after another following `orderIds`
 * (cars missing from it go last, by id). Each move carries the delay it must wait.
 */
export function planMoves(previous, next, orderIds, spinIds) {
  const rank = (id) => {
    const index = orderIds.indexOf(id);
    return index === -1 ? orderIds.length : index;
  };
  const changed = [...next.keys()]
    .filter((id) => previous.has(id))
    .filter((id) => {
      const before = previous.get(id);
      const after = next.get(id);
      return before.pos !== after.pos || before.lane !== after.lane;
    })
    .sort((a, b) => rank(a) - rank(b) || a - b);
  let elapsed = 0;
  return changed.map((id) => {
    const move = planOne(id, previous.get(id), next.get(id), spinIds);
    move.delayMs = elapsed;
    elapsed += move.totalMs;
    return move;
  });
}
