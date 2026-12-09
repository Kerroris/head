// Pure helpers that derive display data from a public game state.
import Motor from './motor.js';

export const PHASE_NAMES = {
  planning: 'Planificación secreta',
  react: 'Reacción',
  slip: 'Rebufo',
  discard: 'Descartar y reponer',
  finished: 'Bandera a cuadros',
};

export const trackOf = (state) => Motor.tracks[state.track];

export const spaceOf = (pos, length) => ((pos % length) + length) % length;

export function lapOf(state, player) {
  const track = trackOf(state);
  if (player.finish !== null) return state.laps;
  const lap = Math.floor(Math.max(0, player.pos) / track.length) + 1;
  return Math.min(state.laps, Math.max(1, lap));
}

export const spacesToFinish = (state, player) => Math.max(0, trackOf(state).length * state.laps - player.pos);

export function isOnGrid(state, player) {
  return player.pos <= 0 && state.round === 1;
}

// Finished cars first by arrival, then by distance and lane priority (A before B).
export function rankPlayers(state) {
  const rank = (player) => (player.finish === null ? 99 : player.finish);
  return [...state.players].sort(
    (a, b) => rank(a) - rank(b) || b.pos - a.pos || a.lane - b.lane || a.id - b.id,
  );
}

export function nextCurve(state, player) {
  const track = trackOf(state);
  return Motor.curves(state, player.pos, player.pos + track.length)[0] || null;
}

export const readyIds = (state) => state.ready || [];

// Only while a car is acting: the engine keeps the last order during planning and after the finish.
export const resolutionOrder = (state) => (state.active === null ? [] : state.order || []);

export function resolutionLabel(state, meId) {
  const order = resolutionOrder(state);
  const index = order.indexOf(state.active);
  if (index < 0) return null;
  const position = '(' + (index + 1) + ' de ' + order.length + ')';
  return state.active === meId
    ? 'Tu turno ' + position + (index < order.length - 1 ? ' · los coches de atrás esperan' : '')
    : 'Resolviendo · mueve ' + state.players[state.active].name + ' ' + position;
}

export const heatInHand = (player) => (player.hand || []).filter((card) => card.type === 'heat').length;

export const hasHeatInHand = (player) => heatInHand(player) > 0;
