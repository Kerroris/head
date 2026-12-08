// Translate the board's move schedule and public turn events into audio cues.
export function carCues(move, player, meId, action, reducedMotion, engineRank) {
  const steps = Math.abs(move.to - move.from);
  const local = move.id === meId;
  const pan = local ? 0 : (move.laneTo === 0 ? -0.24 : 0.24);
  const mix = local ? 1 : 0.62;
  const motionDelay = move.spin === 'before' ? (reducedMotion ? 180 : move.spinMs) : 0;
  const rate = 0.90 + player.gear * 0.045 + Math.min(steps, 18) * 0.009 + (move.id % 3) * 0.021;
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
  if (engineRank >= 0) {
    let engine = 'engineShort';
    if (action.boost) engine = 'boost';
    else if (move.moveMs > 940) engine = 'engineFast';
    else if (move.moveMs > 420) engine = 'engine';
    const volume = action.slipstream ? 0.48 : (action.boost ? 0.82 : 0.68);
    add(engine, volume * (local ? 1 : 0.85 - 0.15 * engineRank), motionDelay, rate, local ? 120 : 80 - engineRank);
  }
  if (action.slipstream) add('slip', 0.81, motionDelay + 20, 1.04);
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
    cues.push(['slip', { volume: local ? 0.72 : 0.45, delayMs: delay }]);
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
