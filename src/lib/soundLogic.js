export const ENGINE_CUES = new Set(['engineShort', 'engine', 'engineFast', 'boost']);
export const MAX_VOICES = 16;

export function pickVariant(variants, previous, isReady, random = Math.random) {
  const choices = variants.filter((variant) =>
    isReady(variant.file) && (variants.length === 1 || variant !== previous),
  );
  return choices[Math.floor(random() * choices.length)];
}

export const gearToRate = (gear, baseGear = 1) => 1.12 ** (gear - baseGear);

export function rankCarSounds(moves, meId, mePos, trackLength) {
  const distance = ({ from, to }) => {
    const wrapped = (pos) => {
      const gap = Math.abs(pos - mePos) % trackLength;
      return Math.min(gap, trackLength - gap);
    };
    return Math.min(wrapped(from), wrapped(to));
  };
  return moves
    .filter(({ from, to, spin }) => to > from && spin !== 'before')
    .sort((a, b) => Number(b.id === meId) - Number(a.id === meId) || distance(a) - distance(b))
    .slice(0, 3)
    .map(({ id }) => id);
}

// Voices are passed in admission order. A full group can replace its oldest eligible voice.
export function voicesToSteal(voices, incoming) {
  const selected = new Set();
  const sameCue = (voice) => voice.name === incoming.name;
  const isEngine = (voice) => ENGINE_CUES.has(voice.name);
  const groups = [[sameCue, isEngine(incoming) ? 3 : 4]];
  if (isEngine(incoming)) groups.push([isEngine, 3]);
  groups.push([() => true, MAX_VOICES]);

  for (const [matches, limit] of groups) {
    const remaining = voices.filter((voice) => !selected.has(voice) && matches(voice));
    if (remaining.length < limit) continue;
    const oldest = remaining.find((voice) => voice.priority <= incoming.priority);
    if (!oldest) return null;
    selected.add(oldest);
  }
  return [...selected];
}

// The public state exposes counts for both piles, but there is no shuffle entry in the log.
export function deckWasShuffled(before, after) {
  return Boolean(before && after && (
    after.deckCount > before.deckCount || after.discardCount < before.discardCount
  ));
}
