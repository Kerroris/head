export const ENGINE_PASS_CUES = ['engineShort', 'engine', 'engineFast'];
export const ENGINE_CUES = new Set([...ENGINE_PASS_CUES, 'boost']);
export const MAX_VOICES = 16;

export function pickVariant(variants, previous, isReady, random = Math.random) {
  const choices = variants.filter((variant) =>
    isReady(variant.file) && (variants.length === 1 || variant !== previous),
  );
  return choices[Math.floor(random() * choices.length)];
}

export const gearToRate = (gear, baseGear = 1) => 1.12 ** (gear - baseGear);

// The area under the rate curve is the amount of source material consumed per output second.
function averageRate(envelope) {
  let average = 0;
  for (let i = 1; i < envelope.length; i += 1) {
    const [from, start] = envelope[i - 1];
    const [to, end] = envelope[i];
    average += (to - from) * (start + end) / 2;
  }
  return average;
}

export function fitSliceRates(envelope, rate, duration, sliceDuration, preservePitch = false) {
  const base = preservePitch ? rate : Math.max(
    rate * 0.88, Math.min(rate, (sliceDuration - 0.002) / (duration * averageRate(envelope))),
  );
  return envelope.map(([time, relativeRate]) => [time, relativeRate * base]);
}

export function fitSlicePlayback(envelope, rate, duration, sliceDuration, preservePitch) {
  const rates = fitSliceRates(envelope, rate, duration, sliceDuration, preservePitch);
  return { rates, duration: Math.min(duration, sliceDuration / averageRate(rates)) };
}

export function rankCarSounds(moves, meId, mePos, trackLength) {
  const distance = ({ from, to }) => {
    const wrapped = (pos) => {
      const gap = Math.abs(pos - mePos) % trackLength;
      return Math.min(gap, trackLength - gap);
    };
    return Math.min(wrapped(from), wrapped(to));
  };
  return moves
    .filter(({ from, to, laneFrom, laneTo }) => from !== to || laneFrom !== laneTo)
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
