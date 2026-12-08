import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkSoundBank } from '../../../scripts/check-sound-bank.mjs';
import { loggedSlipstreams, readTurnEvents } from '../fxPlan.js';
import { planMoves } from '../moves.js';
import { carCues, moveTimeAt, slipstreamPass } from '../soundPlan.js';
import { deckWasShuffled, fitSlicePlayback, fitSliceRates, gearToRate, pickVariant, rankCarSounds, voicesToSteal } from '../../lib/soundLogic.js';

const a = { file: 'one' };
const b = { file: 'one' };
const c = { file: 'two' };
const ready = () => true;
assert.equal(pickVariant([a, b, c], a, ready, () => 0), b);
assert.equal(pickVariant([a, b, c], a, ready, () => 0.99), c);
assert.equal(pickVariant([a], a, ready), a);
assert.equal(pickVariant([a, c], null, (file) => file === 'two'), c);
assert.equal(pickVariant([a, c], c, (file) => file === 'two'), undefined);
assert.equal(pickVariant([a], null, () => false), undefined);

assert.equal(gearToRate(1), 1);
assert.equal(gearToRate(2), 1.12);
assert.equal(gearToRate(4, 3), 1.12);
assert.ok(Math.abs(gearToRate(1, 2) * gearToRate(2) - 1) < 1e-10);

const voice = (name, priority = 100) => ({ name, priority });
const engines = [voice('engineShort', 120), voice('engineFast', 70), voice('boost', 80)];
assert.deepEqual(voicesToSteal(engines, voice('engine', 80)), [engines[1]]);
assert.equal(voicesToSteal(engines, voice('engine', 60)), null);
const cards = Array.from({ length: 4 }, () => voice('card'));
const full = [...cards, ...Array.from({ length: 12 }, () => voice('reveal'))];
assert.deepEqual(voicesToSteal(full, voice('card')), [cards[0]], 'one steal enforces both caps');
assert.deepEqual(voicesToSteal(full, voice('finish', 130)), [cards[0]], 'global cap steals the oldest');
assert.equal(voicesToSteal(full, voice('engine', 80)), null, 'remote engines yield to foreground cues');
assert.deepEqual(voicesToSteal(full.slice(1), voice('finish')), []);

const moves = [20, 18, 31, 2, 15, 22, 9, 75, 98, 80].map((from, id) => ({
  id, from, to: from + 1, spin: 'none',
}));
assert.deepEqual(rankCarSounds(moves, 7, 0, 100), [7, 8, 3], 'viewer, then nearest around the lap seam');
assert.deepEqual(rankCarSounds(moves.slice(0, 2), 7, 0, 100), [1, 0]);
const spin = { id: 0, from: 10, to: 11, laneTo: 0, spin: 'after', delayMs: 0, moveMs: 90 };
for (const spinLoss of [1, 2]) {
  assert.equal(carCues(spin, { gear: 1 }, 0, { spinLoss }, false, -1)[0][0], 'spin');
}
assert.equal(carCues(spin, { gear: 1 }, 0, { spinLoss: 3 }, false, -1)[0][0], 'crash');
assert.equal(carCues(spin, { gear: 1 }, 1, { spinLoss: 3 }, false, -1)[0][0], 'spin');
assert.equal(carCues(spin, { gear: 1 }, 1, { spinLoss: 4 }, false, -1)[0][0], 'crash');

assert.equal(deckWasShuffled({ deckCount: 3, discardCount: 8 }, { deckCount: 6, discardCount: 0 }), true);
assert.equal(deckWasShuffled({ deckCount: 1, discardCount: 2 }, { deckCount: 0, discardCount: 0 }), true);
assert.equal(deckWasShuffled({ deckCount: 4, discardCount: 2 }, { deckCount: 1, discardCount: 6 }), false);
assert.equal(deckWasShuffled(null, { deckCount: 11, discardCount: 0 }), false);

const bank = JSON.parse(readFileSync(new URL('../../lib/soundBank.json', import.meta.url), 'utf8'));
checkSoundBank(bank);

const moveAcross = (steps) => {
  const before = new Map([[0, { pos: 90, lane: 0 }]]);
  const after = new Map([[0, { pos: 90 + steps, lane: 1 }]]);
  return { ...planMoves(before, after, [0], [])[0], delayMs: 275 };
};
for (const [steps, cue] of [[1, 'engineShort'], [6, 'engineShort'], [7, 'engine'], [11, 'engine'], [12, 'engineFast'], [40, 'engineFast']]) {
  const move = moveAcross(steps);
  const planned = carCues(move, { gear: 4 }, 0, {}, false, 0, (progress) => progress);
  assert.equal(planned[0][0], cue);
  const { delayMs, durationMs, panEnvelope } = planned[0][1];
  assert.equal(delayMs, move.delayMs);
  assert.equal(durationMs, move.moveMs, 'pass-by targets the end of the slide');
  assert.equal(planned[1][0], 'engineIdle');
  assert.equal(planned[1][1].durationMs, move.moveMs, 'idle rev covers the same slide');
  assert.equal(planned[1][1].rateEnvelope.at(-1)[1], 1, 'idle settles at baseline');
  assert.deepEqual([panEnvelope[0], panEnvelope.at(-1)], [[0, -0.6], [1, 0.6]]);
}

for (const gear of [1, 2, 3, 4]) {
  let previousRates;
  for (let steps = 1; steps <= 40; steps += 1) {
    const [[cue, { durationMs, rate, rateEnvelope }]] = carCues(moveAcross(steps), { gear }, 0, {}, false, 0);
    const seconds = durationMs / 1000;
    const clip = bank.cues[cue][0].duration;
    const fitted = fitSliceRates(rateEnvelope, rate, seconds, clip);
    const { rates, duration } = fitSlicePlayback(rateEnvelope, rate, seconds, clip, true);
    rates.forEach(([, value], i) => {
      assert.ok(fitted[i][1] >= (rate * 0.88) * rateEnvelope[i][1], `pitch floor in gear ${gear} at ${steps} spaces`);
      assert.ok(!previousRates || value >= previousRates[i][1], `pitch fell in gear ${gear} at ${steps} spaces`);
    });
    assert.ok(rates[1][1] > rates[0][1] && rates.at(-1)[1] < rates[0][1], 'pitch rises and then falls');
    const consumed = rates.slice(1).reduce((total, [time, value], i) => {
      const [before, previous] = rates[i];
      return total + duration * (time - before) * (value + previous) / 2;
    }, 0);
    assert.ok(duration <= seconds && consumed <= clip + 1e-10, 'fade stays within the move and the slice');
    if (steps === 40) {
      assert.ok(duration < seconds && Math.abs(consumed - clip) < 1e-10, 'long passes fade at the slice end');
    }
    previousRates = rates;
  }
}

const limited = fitSlicePlayback([[0, 1], [1, 1]], 1.2, 2, 1);
assert.equal(limited.rates[0][1], 1.2 * 0.88, 'a timed slice stops slowing at the floor');
assert.equal(limited.duration * limited.rates[0][1], 1, 'the fade ends at the source boundary');

const draft = { ...moveAcross(3), from: 99, to: 102 };
const cars = new Map([[0, { pos: 99 }], [1, { pos: 0 }]]);
const localPass = slipstreamPass(draft, 3, undefined, cars, 0, 100);
assert.deepEqual(localPass, { alongside: 100, viewerPassed: false }, 'alongside across the lap seam');
const rivalPass = slipstreamPass(draft, 3, 99, cars, 1, 100);
assert.deepEqual(rivalPass, { alongside: 100, viewerPassed: true });
assert.equal(slipstreamPass({ ...draft, to: 100 }, 3, 99, cars, 1, 100), null, 'no pass if the slide stops alongside');
const eased = moveTimeAt(1 / 3);
assert.ok(Math.abs(moveTimeAt(0.5) - 0.395) < 1e-6, 'uses the slide curve rather than linear time');
const draftCues = (id, pass, screenX) => carCues(
  draft, { gear: 3 }, id, { slipstream: 3, pass }, false, 0, screenX,
);
const own = draftCues(0, localPass, (progress) => progress);
const rival = draftCues(1, rivalPass, (progress) => progress);
const rush = own.find(([cue]) => cue === 'slip')[1];
const burst = own.at(-1)[1];
const rivalBurst = rival.at(-1)[1];
assert.equal(rush.delayMs, draft.delayMs + draft.moveMs * eased, 'rush starts alongside the other car');
assert.ok(rush.delayMs < burst.delayMs && burst.delayMs < rush.delayMs + rush.durationMs);
assert.ok(Math.abs(burst.delayMs + burst.durationMs - draft.delayMs - draft.moveMs) < 1e-6);
assert.ok(burst.panEnvelope[0][1] < burst.panEnvelope[1][1], 'own pass pans toward the front');
assert.ok(rivalBurst.panEnvelope[0][1] > rivalBurst.panEnvelope[1][1], 'being passed reverses the sweep');
assert.ok(rivalBurst.volume < burst.volume);
const returning = draftCues(0, localPass, (progress) => 1 - progress).at(-1)[1];
assert.ok(returning.panEnvelope[0][1] > returning.panEnvelope[1][1], 'own pass follows a right-to-left track segment');

assert.equal(readTurnEvents(['rebufo +3']).slipstream, 3);
assert.deepEqual(
  loggedSlipstreams([{ text: 'P1: espacio 2 · rebufo +3' }], [
    { id: 0, name: 'P1', pos: 102 }, { id: 1, name: 'P1', pos: 103 },
  ], 100),
  new Map([[0, 3]]),
  'finds a batched slipstream even after the active turn changes',
);

function rejectsBank(change, error) {
  const invalid = structuredClone(bank);
  change(invalid);
  assert.throws(() => checkSoundBank(invalid), error);
}

rejectsBank(({ cues }) => { delete cues.card; }, /Missing cue card/);
rejectsBank(({ cues }) => { cues.card[0].gain = 2; }, /gain outside 0\.2-1\.5/);
rejectsBank(({ files, loops }) => {
  const loop = loops.engineIdle;
  loop.loopEnd = loop.loopStart + 4.1;
  const file = files[loop.file];
  file.duration = Math.max(file.duration, loop.loopEnd);
}, /loop span exceeds 4 s/);
rejectsBank(({ files, loops }) => { files[loops.engineIdle.file].src = 'assets/audio/invalid.mp3'; }, /loop file must be \.wav/);
for (const baseGear of [0, 1.5, '1']) {
  rejectsBank(({ loops }) => { loops.engineIdle.baseGear = baseGear; }, /baseGear must be a positive integer/);
}

console.log('sound.check: ok');
