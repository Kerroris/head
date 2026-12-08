import bank from './soundBank.json';
import { ENGINE_CUES, pickVariant, voicesToSteal } from './soundLogic.js';
import { loadSoundEnabled, loadSoundLevels, saveSoundEnabled, saveSoundLevels } from './storage.js';

const MASTER_VOLUME = 0.58;
const FADE = 0.03;
const DUCK_GAIN = 10 ** (-6 / 20);
const DUCK_CUES = new Set(['start', 'finish', 'crash', 'finishLine']);
const BUS_LEVEL = { ui: 'effects', board: 'effects', race: 'effects', engine: 'motor', ambience: 'motor' };
const FIRST_FILES = new Set(
  ['card', 'cardBack', 'gear', 'gearAcross', 'confirm'].flatMap((name) => bank.cues[name].map(({ file }) => file)),
);
const noop = () => {};
const silentLoop = { alive: () => false, setRate: noop, setVolume: noop, stop: noop };

const buffers = new Map();
const voices = new Set();
const pending = new Set();
const ducking = new Set();
const lastVariant = new Map();
const readyListeners = new Set();
const buses = new Map();
let enabled = loadSoundEnabled();
let levels = loadSoundLevels();
let armed = false;
let context;
let loading;
let unlocking;

function ramp(param, value, seconds) {
  const now = context.currentTime;
  if (param.cancelAndHoldAtTime) {
    param.cancelAndHoldAtTime(now);
  } else {
    const current = param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(current, now);
  }
  param.linearRampToValueAtTime(value, now + seconds);
}

function initContext(Audio) {
  const ctx = new Audio();
  const master = ctx.createGain();
  master.gain.value = MASTER_VOLUME;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.knee.value = 12;
  limiter.ratio.value = 4;
  limiter.attack.value = 0.004;
  limiter.release.value = 0.14;
  master.connect(limiter);
  limiter.connect(ctx.destination);

  for (const [name, level] of Object.entries(BUS_LEVEL)) {
    const input = ctx.createGain();
    input.gain.value = levels[level] / 100;
    const duck = level === 'motor' ? ctx.createGain() : null;
    input.connect(duck ?? master);
    duck?.connect(master);
    buses.set(name, { input, duck });
  }
  ctx.addEventListener('statechange', notifyReady);
  context = ctx;
}

function notifyReady() {
  readyListeners.forEach((listener) => listener());
}

export function onSoundReady(listener) {
  readyListeners.add(listener);
  return () => readyListeners.delete(listener);
}

const canPlay = () => enabled && !document.hidden && context?.state === 'running';
export const isLoopReady = (name) => canPlay() && buffers.has(bank.loops[name]?.file);
export const loopBaseGear = (name) => bank.loops[name]?.baseGear ?? 1;

async function loadFile(id) {
  if (buffers.has(id)) return;
  try {
    const response = await fetch(import.meta.env.BASE_URL + bank.files[id].src);
    if (!response.ok) return;
    const buffer = await context.decodeAudioData(await response.arrayBuffer());
    buffers.set(id, buffer);
    notifyReady();
  } catch {
    // Unavailable files are silent. The next gesture can retry them.
  }
}

// Called within a trusted user gesture so the context can open and resume on mobile.
export function armSound() {
  armed = true;
  if (!enabled || document.hidden) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    if (!context) initContext(Audio);
    if (!loading && buffers.size < Object.keys(bank.files).length) {
      loading = Promise.all([...FIRST_FILES].map(loadFile))
        .then(() => Promise.all(Object.keys(bank.files).filter((id) => !FIRST_FILES.has(id)).map(loadFile)))
        .finally(() => { loading = undefined; });
    }
    if (context.state !== 'running' && !unlocking) {
      unlocking = context.resume().then(notifyReady).catch(noop).finally(() => { unlocking = undefined; });
    }
  } catch {
    // Some devices disable audio altogether. Keep the game interactive.
  }
}

export function stopSounds(channel) {
  for (const entry of [...pending, ...voices]) {
    if (channel === undefined || entry.channel === channel) entry.stop();
  }
}

export function setGameSound(enabledNext) {
  enabled = enabledNext;
  saveSoundEnabled(enabled);
  if (!enabled) stopSounds();
  else if (armed) armSound();
}

export function setSoundLevels(next) {
  levels = next;
  saveSoundLevels(levels);
  for (const [name, { input }] of buses) {
    ramp(input.gain, levels[BUS_LEVEL[name]] / 100, 0.08);
  }
}

function updateDucking() {
  const gain = ducking.size ? DUCK_GAIN : 1;
  const seconds = ducking.size ? FADE : 0.18;
  ramp(buses.get('engine').duck.gain, gain, seconds);
  ramp(buses.get('ambience').duck.gain, gain, seconds);
}

function createVoice({ name, channel, bus, priority, buffer, rate, volume, pan }) {
  const victims = voicesToSteal([...voices], { name, priority });
  if (!victims) return null;
  victims.forEach((voice) => voice.stop());

  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const gain = context.createGain();
  gain.gain.value = volume;
  source.connect(gain);
  let stereo;
  if (pan && context.createStereoPanner) {
    stereo = context.createStereoPanner();
    stereo.pan.value = pan;
    gain.connect(stereo);
  }
  (stereo ?? gain).connect(buses.get(bus).input);

  function stop(seconds = FADE) {
    if (!voices.delete(voice)) return;
    if (document.hidden || context.state !== 'running') {
      source.stop();
    } else {
      ramp(gain.gain, 0, seconds);
      source.stop(context.currentTime + seconds);
    }
  }

  const voice = { name, channel, priority, source, gain, stop };
  source.onended = () => {
    voices.delete(voice);
    if (ducking.delete(voice) && !ducking.size) updateDucking();
    source.disconnect();
    gain.disconnect();
    stereo?.disconnect();
  };
  voices.add(voice);
  return voice;
}

/** Schedule a loaded one-shot. The returned function cancels it or fades it out. */
export function playSound(name, { volume = 1, rate = 1, pan = 0, delayMs = 0, channel = 'ui', priority } = {}) {
  const variants = bank.cues[name];
  if (!canPlay() || !variants) return noop;
  const ready = new Set(variants.map(({ file }) => file).filter((file) => buffers.has(file)));
  if (!ready.size) return noop;
  const bus = ENGINE_CUES.has(name) ? 'engine' : (buses.has(channel) ? channel : 'ui');
  const ducks = DUCK_CUES.has(name);
  let timer;
  let voice;

  function start() {
    pending.delete(entry);
    if (!canPlay() || volume <= 0 || levels[BUS_LEVEL[bus]] === 0) return;
    const variant = pickVariant(variants, lastVariant.get(name), (file) => ready.has(file));
    if (!variant) return;
    voice = createVoice({
      name, channel, bus, pan,
      priority: priority ?? (ducks ? 130 : 100),
      buffer: buffers.get(variant.file),
      rate: rate * (0.97 + Math.random() * 0.06),
      volume: volume * variant.gain * 10 ** ((Math.random() * 3 - 1.5) / 20),
    });
    if (!voice) return;
    if (ducks) {
      ducking.add(voice);
      if (ducking.size === 1) updateDucking();
    }
    voice.source.start(0, variant.offset, variant.duration);
    lastVariant.set(name, variant);
  }

  const entry = {
    channel,
    stop() {
      if (pending.delete(entry)) window.clearTimeout(timer);
      voice?.stop();
    },
  };
  if (delayMs > 0) {
    pending.add(entry);
    timer = window.setTimeout(start, delayMs);
  } else {
    start();
  }
  return entry.stop;
}

export function startLoop(name, { bus = name === 'ambience' ? 'ambience' : 'engine', volume = 1, rate = 1 } = {}) {
  if (!isLoopReady(name) || !buses.has(bus)) return silentLoop;
  const { file, gain, loopStart, loopEnd } = bank.loops[name];
  const voice = createVoice({ name, channel: bus, bus, priority: 140, buffer: buffers.get(file), rate, volume: 0 });
  if (!voice) return silentLoop;
  voice.source.loop = true;
  voice.source.loopStart = loopStart;
  voice.source.loopEnd = loopEnd;
  voice.source.start(0, loopStart);
  ramp(voice.gain.gain, volume * gain, 0.14);
  return {
    alive: () => voices.has(voice),
    setRate: (next) => { if (voices.has(voice)) ramp(voice.source.playbackRate, next, 0.15); },
    setVolume: (next) => { if (voices.has(voice)) ramp(voice.gain.gain, next * gain, 0.12); },
    stop: voice.stop,
  };
}
