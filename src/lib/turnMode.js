// What the viewer can do right now. One pure function so screens never re-derive it.

export const MODES = {
  PLAN: 'plan',
  WAITING: 'waiting',
  REACT: 'react',
  SLIP: 'slip',
  DISCARD: 'discard',
  WATCH: 'watch',
  OUT: 'out',
  FINISHED: 'finished',
};

export function getMode(state, meId) {
  const me = state.players[meId];
  if (state.phase === 'finished') return MODES.FINISHED;
  if (me.finish !== null) return MODES.OUT;
  if (state.phase === 'planning') {
    const isReady = (state.ready || []).includes(meId);
    return isReady ? MODES.WAITING : MODES.PLAN;
  }
  if (state.active !== meId) return MODES.WATCH;
  return state.phase;
}
