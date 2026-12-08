import { SPIN_PHRASE } from './fxPlan.js';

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

const MAX_UNSEEN_LOG = 40;

/** Log lines (newest first in the state) that appeared after `previous`. */
export function newLogLines(previous, state) {
  const lines = state.log || [];
  const last = previous?.log?.[0];
  let count = last ? lines.findIndex((line) => line.round === last.round && line.text === last.text) : -1;
  if (count < 0) count = Math.min(lines.length, MAX_UNSEEN_LOG);
  return lines.slice(0, count);
}

// A spin leaves the car on the space just before a corner line.
const sitsBeforeCorner = (track, player) =>
  (track.corners || []).some(([at]) => (((player.pos + 1 - at) % track.length) + track.length) % track.length === 0);

/**
 * Ids that spun since `previous`: the acting car when `turn.spin` is new, and every car named by a
 * structured log line (`{ spin: true, id }`) that appeared since. Saved games from before those lines
 * existed only have the wording, so lines without `spin` that read like a spin count when the pilot
 * name is unique and the car sits right before a corner (a repeated name is never guessed).
 */
export function spinningIds(state, previous = null, track = null) {
  const ids = new Set();
  const hadSpun = previous?.turn?.spin && previous.active === state.active && previous.round === state.round;
  if (state.active !== null && state.active !== undefined && state.turn?.spin && !hadSpun) {
    ids.add(state.active);
  }
  for (const line of newLogLines(previous, state)) {
    if (line.spin) {
      if (Number.isInteger(line.id)) ids.add(line.id);
      continue;
    }
    const colon = line.text.indexOf(':');
    if (colon < 1 || !line.text.includes(SPIN_PHRASE)) continue;
    const named = state.players.filter((candidate) => candidate.name === line.text.slice(0, colon));
    if (named.length === 1 && named[0].finish === null && track && sitsBeforeCorner(track, named[0])) {
      ids.add(named[0].id);
    }
  }
  return [...ids];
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
  const isStill = steps === 0 && before.lane === after.lane;
  let moveMs = steps === 0 ? LANE_SLIDE_MS : moveDuration(steps, goesBack);
  if (isStill) moveMs = 0; // a spin on the spot: only the spin is animated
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
 * Moves for every car whose slot changed or that spun on the spot, one car after another following `orderIds`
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
      const moved = before.pos !== after.pos || before.lane !== after.lane;
      return moved || spinIds.includes(id);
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
