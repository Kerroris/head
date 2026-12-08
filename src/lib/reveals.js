// Reveals that already flipped face up, so a card does not flip again when the cockpit remounts
// (for example when the phase changes from reaction to slipstream). Keys carry the race id, so the
// memory lives outside any screen and needs no reset between races.
const MAX_KEPT = 400;
const seen = new Set();

export const hasRevealed = (key) => seen.has(key);

export function markRevealed(key) {
  if (seen.size >= MAX_KEPT) seen.clear();
  seen.add(key);
}
