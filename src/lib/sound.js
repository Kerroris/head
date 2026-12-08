import cues from './soundCues.json';
import { loadSoundEnabled, saveSoundEnabled } from './storage.js';

const MASTER_VOLUME = 0.58;
const MAX_LOAD_DELAY_MS = 750;
const voices = new Set();
let enabled = loadSoundEnabled();
let context;
let master;
let sprite;
let loading;
let unlocking;

// AudioContext creation and resume must happen in a trusted user gesture, including on iOS.
export function armSound() {
  if (!enabled || document.hidden) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    if (!context) {
      context = new Audio();
      master = context.createGain();
      master.gain.value = MASTER_VOLUME;
      const compressor = context.createDynamicsCompressor();
      compressor.threshold.value = -15;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.14;
      master.connect(compressor);
      compressor.connect(context.destination);
    }
    if (context.state !== 'running' && !unlocking) {
      unlocking = context.resume().catch(() => {}).finally(() => { unlocking = undefined; });
    }
    if (!sprite && !loading) {
      loading = fetch(import.meta.env.BASE_URL + 'assets/audio/kill-engine.wav')
        .then((response) => {
          if (!response.ok) throw new Error('Audio no disponible');
          return response.arrayBuffer();
        })
        .then((data) => context.decodeAudioData(data))
        .then((buffer) => { sprite = buffer; })
        .catch(() => {})
        .finally(() => { loading = undefined; });
    }
  } catch {
    // Some devices disable audio altogether. Keep the game interactive.
  }
}

export function stopSounds(channel) {
  for (const voice of voices) {
    if (channel === undefined || channel === voice.channel) voice.stop();
  }
}

export function setGameSound(enabledNext) {
  enabled = enabledNext;
  saveSoundEnabled(enabled);
  if (enabled) armSound();
  else stopSounds();
}

/** Schedule one effects-sprite voice. The returned function fades or cancels it. */
export function playSound(name, { volume = 1, rate = 1, pan = 0, delayMs = 0, channel = 'ui' } = {}) {
  if (!enabled || !master || document.hidden || !cues[name]) return () => {};
  const due = performance.now() + delayMs;
  const [offset, duration] = cues[name];
  let source;
  let gain;
  let stereo;
  let startsAt;
  const voice = { channel, stop };

  function stop() {
    if (!voices.delete(voice) || !source) return;
    const now = context.currentTime;
    if (startsAt > now || document.hidden || context.state !== 'running') {
      source.stop();
      return;
    }
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.012);
    source.stop(now + 0.045);
  }

  const start = () => {
    if (!voices.has(voice)) return;
    const wait = due - performance.now();
    if (!sprite || context.state !== 'running' || document.hidden || wait < -MAX_LOAD_DELAY_MS) {
      voices.delete(voice);
      return;
    }
    source = context.createBufferSource();
    source.buffer = sprite;
    source.playbackRate.value = rate;
    gain = context.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    if (pan && context.createStereoPanner) {
      stereo = context.createStereoPanner();
      stereo.pan.value = pan;
      gain.connect(stereo);
      stereo.connect(master);
    } else {
      gain.connect(master);
    }
    source.onended = () => {
      voices.delete(voice);
      source.disconnect();
      gain.disconnect();
      stereo?.disconnect();
    };
    startsAt = context.currentTime + Math.max(0, wait) / 1000;
    source.start(startsAt, offset, duration);
  };

  voices.add(voice);
  if (sprite && context.state === 'running') start();
  else Promise.all([loading, unlocking]).then(start);
  return stop;
}
