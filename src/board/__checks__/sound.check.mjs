import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkSoundBank } from '../../../scripts/check-sound-bank.mjs';
import { carCues } from '../soundPlan.js';
import { deckWasShuffled, gearToRate, pickVariant, rankCarSounds, voicesToSteal } from '../../lib/soundLogic.js';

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
