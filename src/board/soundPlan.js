import bank from '../lib/soundBank.json' with { type: 'json' };
import { ENGINE_PASS_CUES } from '../lib/soundLogic.js';

export const MOVE_EASE = [0.42, 0, 0.3, 1];
const PASS_RATE = [[0, 0.93], [0.45, 1.11], [0.69, 1.04], [1, 0.82]];
const BURST_RATE = [[0, 0.99], [0.27, 1.21], [1, 0.81]];
const IDLE_RATE = [[0, 1], [0.22, 1.1], [0.66, 1.25], [1, 1]];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const screenPan = (screenX) => clamp(screenX * 1.2 - 0.6, -0.6, 0.6);

// Invert the car's distance curve to schedule audio at a given space in the move.
export function moveTimeAt(progress) {
  if (progress <= 0 || progress >= 1) return clamp(progress, 0, 1);
  const bezier = (t, a, b) => 3 * t * (1 - t) * ((1 - t) * a + t * b) + t ** 3;
  const [x1, y1, x2, y2] = MOVE_EASE;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 20; i += 1) {
    const mid = (low + high) / 2;
    if (bezier(mid, y1, y2) < progress) low = mid;
    else high = mid;
  }
  return bezier((low + high) / 2, x1, x2);
}

export function slideTiming(move, reducedMotion) {
  const spinDelay = move.spin === 'before' ? (reducedMotion ? 180 : move.spinMs) : 0;
  return {
    delayMs: move.delayMs + spinDelay,
    durationMs: reducedMotion ? Math.min(330, move.moveMs) : move.moveMs,
  };
}

export function slipstreamPass(move, extraSteps, draftFrom, cars, meId, trackLength) {
  const from = draftFrom ?? move.to - extraSteps;
  const targets = [];
  for (const [id, { pos }] of cars) {
    if (id === move.id) continue;
    const gap = ((pos - from) % trackLength + trackLength) % trackLength;
    if (gap <= 1 && from + gap < move.to) targets.push({ id, gap });
  }
  const viewer = targets.find(({ id }) => id === meId);
  const ahead = viewer ?? targets.find(({ gap }) => gap === 1) ?? targets[0];
  if (!ahead) return null;
  return { alongside: from + ahead.gap, viewerPassed: Boolean(viewer) };
}

const engineSlices = ENGINE_PASS_CUES.map((cue) => (
  [cue, Math.min(...bank.cues[cue].map(({ duration }) => duration))]
)).sort((a, b) => a[1] - b[1]);

const engineCue = (durationMs) => (
  engineSlices.find(([, seconds]) => seconds * 1000 >= durationMs) ?? engineSlices.at(-1)
)[0];

function slipCues(move, timing, slip, screenX, local, rate) {
  const steps = move.to - move.from;
  if (!slip || steps <= 0) return [];
  const alongside = clamp((slip.alongside - move.from) / steps, 0, 1);
  const elapsed = timing.durationMs * moveTimeAt(alongside);
  const remaining = timing.durationMs - elapsed;
  const delayMs = timing.delayMs + elapsed;
  const center = screenPan(screenX(alongside));
  const direction = (screenX(1) < screenX(Math.max(0, alongside - 0.15)) ? -1 : 1)
    * (slip.viewerPassed ? -1 : 1);
  const sweep = [
    [0, clamp(center - direction * 0.48, -0.6, 0.6)],
    [1, clamp(center + direction * 0.48, -0.6, 0.6)],
  ];
  const lead = Math.min(34, remaining * 0.22);
  return [
    ['slip', {
      delayMs, durationMs: clamp(remaining * 0.8, 95, 140), rate: 1.18,
      attackMs: 12, panEnvelope: [[0, sweep[0][1]], [1, center]],
      volume: local ? 0.86 : slip.viewerPassed ? 0.59 : 0.45,
    }],
    ['engineShort', {
      delayMs: delayMs + lead, durationMs: remaining - lead, rate: rate * 1.12,
      attackMs: 19, rateEnvelope: BURST_RATE, panEnvelope: sweep,
      volume: local ? 0.75 : slip.viewerPassed ? 0.48 : 0.35,
      priority: local ? 121 : slip.viewerPassed ? 93 : 77,
    }],
  ];
}

// Translate the board's move schedule and public turn events into audio cues.
export function carCues(move, player, meId, action, reducedMotion, engineRank, screenX = () => 0.5) {
  const steps = Math.abs(move.to - move.from);
  const local = move.id === meId;
  const pan = local ? 0 : (move.laneTo === 0 ? -0.24 : 0.24);
  const mix = local ? 1 : 0.62;
  const timing = slideTiming(move, reducedMotion);
  const rate = 0.90 + player.gear * 0.045 + Math.min(steps, 18) * 0.009;
  const cues = [];
  const add = (name, volume, delay, pitch = rate, priority) => {
    cues.push([name, { volume: volume * mix, pan, delayMs: move.delayMs + delay, rate: pitch, priority }]);
  };
  if (move.spin !== 'none') {
    const braking = move.spin === 'after' ? Math.max(0, move.moveMs - 55) : 0;
    const lost = Math.max(move.from - move.to, action.spinLoss ?? 0);
    const heavy = lost >= (local ? 3 : 4);
    add(heavy ? 'crash' : 'spin', 0.88, reducedMotion ? Math.min(braking, 245) : braking, 0.94 + (move.id % 4) * 0.039);
  }
  if (timing.durationMs > 0) {
    const panEnvelope = Array.from({ length: 9 }, (_, i) => {
      const progress = i / 8;
      return [moveTimeAt(progress), screenPan(screenX(progress))];
    });
    if (engineRank >= 0) {
      const volume = action.slipstream ? 0.48 : steps && move.spin !== 'before' ? 0.68 : 0.39;
      cues.push([engineCue(timing.durationMs), {
        ...timing, rate, rateEnvelope: PASS_RATE, panEnvelope, followPan: true,
        volume: volume * mix * (local ? 1 : 0.85 - 0.15 * engineRank),
        priority: local ? 120 : 80 - engineRank,
      }]);
      if (action.boost) {
        cues.push(['boost', {
          ...timing, durationMs: Math.min(timing.durationMs, 220), rate, panEnvelope, volume: 0.46 * mix,
          priority: local ? 119 : 79 - engineRank,
        }]);
      }
    }
    if (local) {
      cues.push(['engineIdle', {
        ...timing, rate: action.idleRate, rateEnvelope: IDLE_RATE, panEnvelope, followPan: true,
        volume: 0.36, priority: 119,
      }]);
    }
    const pass = slipCues(move, timing, action.pass, screenX, local, rate);
    if (action.slipstream && !pass.length) {
      cues.push(['slip', { ...timing, durationMs: 120, rate: 1.15, pan, volume: 0.64 * mix }]);
    } else {
      cues.push(...(engineRank >= 0 || action.pass?.viewerPassed ? pass : pass.slice(0, 1)));
    }
  }
  return cues;
}

export function turnCues(previous, state, moves, events, meId, reducedMotion) {
  const cues = [];
  const move = moves.find(({ id }) => id === state.active);
  const delay = move?.delayMs ?? 0;
  const local = state.active === meId;
  const newTurn = state.turn && (
    !previous.turn || previous.active !== state.active || previous.round !== state.round
  );
  if (newTurn && state.turn.played.length) {
    cues.push(['reveal', { volume: local ? 0.64 : 0.39, delayMs: delay }]);
  }
  if (events.cooling) {
    cues.push(['cool', { volume: local ? 0.69 : 0.43, delayMs: delay }]);
  }
  if (events.boost && (!move || move.from === move.to)) {
    cues.push(['boost', { volume: local ? 0.75 : 0.47, delayMs: delay }]);
  }
  if (events.slipstream && !move) {
    cues.push(['slip', { volume: local ? 0.72 : 0.45, delayMs: delay, durationMs: 120, attackMs: 12 }]);
  }
  if (events.heat.length) {
    const impact = move ? Math.min(move.moveMs * 0.5, reducedMotion ? 210 : 900) : 0;
    cues.push(['heat', {
      volume: (local ? 1 : 0.66) * Math.min(0.81, 0.53 + events.heat[0].heat * 0.07),
      delayMs: delay + impact,
    }]);
  }
  return cues;
}
