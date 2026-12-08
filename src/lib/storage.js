// Browser storage for the room seat and the local (hot-seat) game. Failures are logged, not thrown:
// private mode or a full quota must never break the game.
import Motor from './motor.js';
import { isLanMode } from './invite.js';

const ROOM_KEY = 'motor-rojo-room-v3';
const LOCAL_KEY = 'motor-rojo-local-v3';
const CAR_DETAILS_KEY = 'motor-rojo-car-details-v3';
const SOUND_KEY = 'motor-rojo-sound';
const SOUND_LEVELS_KEY = 'motor-rojo-sound-levels-v3';
const TUTORIAL_KEY = 'motor-rojo-tutorial-v1';

function readJson(key) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch (error) {
    console.warn('kill-engine: could not read ' + key, error);
    return null;
  }
}

function writeJson(key, value) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn('kill-engine: could not write ' + key, error);
  }
}

// Credentials from before LAN support belong to the online mode.
export function loadCredentials() {
  const saved = readJson(ROOM_KEY);
  const isValid = saved && typeof saved.code === 'string' && typeof saved.token === 'string';
  return isValid ? { code: saved.code, token: saved.token, mode: isLanMode(saved.mode) ? saved.mode : 'online' } : null;
}

export const saveCredentials = (credentials) => writeJson(ROOM_KEY, credentials);

// Parse at the boundary: a saved game is only trusted when it has the shape the screens read.
export function loadLocalGame() {
  const saved = readJson(LOCAL_KEY);
  const hasShape = saved && Array.isArray(saved.players) && typeof saved.phase === 'string';
  return hasShape && Motor.tracks[saved.track] ? saved : null;
}

// Pass null to discard the saved game.
export const saveLocalGame = (state) => writeJson(LOCAL_KEY, state);

export const loadTutorialProgress = () => readJson(TUTORIAL_KEY);
export const saveTutorialProgress = (progress) => writeJson(TUTORIAL_KEY, progress);

export const loadCarDetails = () => readJson(CAR_DETAILS_KEY) || {};

export const saveCarDetails = (details) => writeJson(CAR_DETAILS_KEY, details);

export const loadSoundEnabled = () => readJson(SOUND_KEY) !== false;

export const saveSoundEnabled = (enabled) => writeJson(SOUND_KEY, enabled);

function soundLevel(value) {
  return Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : 100;
}

export function loadSoundLevels() {
  const saved = readJson(SOUND_LEVELS_KEY);
  return { effects: soundLevel(saved?.effects), motor: soundLevel(saved?.motor) };
}

export const saveSoundLevels = (levels) => writeJson(SOUND_LEVELS_KEY, levels);
