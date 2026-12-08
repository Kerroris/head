import assert from 'node:assert/strict';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REQUIRED_CUES = [
  'card', 'cardBack', 'shuffle', 'reveal', 'confirm', 'gear', 'gearAcross',
  'engineShort', 'engine', 'engineFast', 'boost', 'spin', 'crash', 'slip',
  'cool', 'heat', 'start', 'finishLine', 'finish',
];
const REQUIRED_LOOPS = ['engineIdle', 'ambience'];
const MAX_BYTES = 3_000_000;
const MAX_LOOP_SECONDS = 4;
const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));

export function checkSoundBank(bank) {
  const { files, cues, loops } = bank;
  assert.equal(bank.version, 1, 'version must be 1');
  for (const [name, section] of Object.entries({ files, cues, loops })) {
    assert(section && typeof section === 'object' && !Array.isArray(section), name + ' must be an object');
  }

  const publicDir = realpathSync(PUBLIC_DIR);
  const loopFiles = new Set(Object.values(loops).map(({ file }) => file));
  const assets = new Map();
  for (const [id, { src, duration }] of Object.entries(files)) {
    assert(typeof src === 'string' && src.startsWith('assets/audio/') && !/[\\?#%]/.test(src)
      && src.split('/').every((part) => part && part !== '.' && part !== '..'), id + ' has an invalid src');
    if (loopFiles.has(id)) assert(extname(src).toLowerCase() === '.wav', id + ' loop file must be .wav');
    assert(Number.isFinite(duration) && duration > 0, id + ' must declare a positive duration');
    const path = realpathSync(resolve(publicDir, src));
    const local = relative(publicDir, path);
    assert(!isAbsolute(local) && local !== '..' && !local.startsWith('..' + sep), src + ' must stay under public/');
    const stats = statSync(path);
    assert(stats.isFile(), src + ' must be a file');
    assets.set(id, { path, size: stats.size, duration });
  }

  const referenced = new Map();
  function useAsset({ file, gain }, label) {
    assert(Number.isFinite(gain) && gain >= 0.2 && gain <= 1.5, label + ' has gain outside 0.2-1.5');
    const asset = assets.get(file);
    assert(asset, label + ' references an unknown file');
    referenced.set(asset.path, asset.size);
    return asset;
  }

  const cuePaths = new Set();
  for (const name of REQUIRED_CUES) assert(Object.hasOwn(cues, name), 'Missing cue ' + name);
  for (const [name, variants] of Object.entries(cues)) {
    assert(Array.isArray(variants) && variants.length, name + ' needs a variant');
    variants.forEach((variant, index) => {
      const label = name + '[' + index + ']';
      const asset = useAsset(variant, label);
      cuePaths.add(asset.path);
      const { offset, duration } = variant;
      assert(Number.isFinite(offset) && offset >= 0 && Number.isFinite(duration) && duration > 0,
        label + ' has an invalid offset or duration');
      assert(offset + duration <= asset.duration + 1e-9, label + ' exceeds the file duration');
    });
  }

  for (const name of REQUIRED_LOOPS) assert(Object.hasOwn(loops, name), 'Missing loop ' + name);
  for (const [name, loop] of Object.entries(loops)) {
    const { path, duration } = useAsset(loop, name);
    const { loopStart, loopEnd, baseGear = 1 } = loop;
    assert(Number.isFinite(loopStart) && Number.isFinite(loopEnd)
      && 0 <= loopStart && loopStart < loopEnd && loopEnd <= duration, name + ' has invalid loop bounds');
    assert(loopEnd - loopStart <= MAX_LOOP_SECONDS, name + ' loop span exceeds 4 s');
    if (!cuePaths.has(path)) assert(duration <= MAX_LOOP_SECONDS, name + ' loop-only file exceeds 4 s');
    assert(Number.isInteger(baseGear) && baseGear > 0, name + ' baseGear must be a positive integer');
  }

  const bytes = [...referenced.values()].reduce((sum, size) => sum + size, 0);
  assert(bytes <= MAX_BYTES, 'Referenced audio exceeds 3 MB (' + bytes + ' bytes)');
  return { fileCount: referenced.size, bytes };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const bank = JSON.parse(readFileSync(new URL('../src/lib/soundBank.json', import.meta.url), 'utf8'));
    const { fileCount, bytes } = checkSoundBank(bank);
    console.log('soundBank.check: ok (' + fileCount + ' files, ' + bytes + ' bytes)');
  } catch (error) {
    console.error('soundBank.check: ' + error.message);
    process.exitCode = 1;
  }
}
