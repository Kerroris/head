// Game modes (Motor.modes): read defensively, so an engine without modes still offers "Clásico".
import Motor from './motor.js';

const CLASSIC = {
  id: 'clasico',
  name: 'Clásico',
  description: 'Las reglas de siempre, con las vueltas de la pista.',
};
const BASE_SLIP = 2;
const MAX_LAPS = 4;

export const GAME_MODES = Array.isArray(Motor.modes) && Motor.modes.length ? Motor.modes : [CLASSIC];
export const DEFAULT_MODE = GAME_MODES[0].id;

/** Mode with this id, or the default one. */
export const gameMode = (id) => GAME_MODES.find((mode) => mode.id === id) || GAME_MODES[0];

/** Laps the mode imposes on `track`, or null when the player chooses them (mirrors Motor.create). */
export function modeLaps(id, track) {
  const { laps } = gameMode(id);
  if (laps === 'track+1') return Math.min(MAX_LAPS, track.laps + 1);
  return typeof laps === 'number' ? laps : null;
}

/** Spaces the slipstream gives in this race. */
export const slipGain = (state) => BASE_SLIP + (gameMode(state.mode).slipBonus || 0);

/** Change the mode makes to every corner limit (0 for most modes). */
export const cornerDelta = (modeId) => gameMode(modeId).cornerDelta || 0;
