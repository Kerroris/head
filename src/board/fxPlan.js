// Pure reading of what happened between two consecutive states, to decide which effects to play.
// No DOM. The engine words its turn messages in Spanish ("2 calor en curva 18", "trompo antes de 18",
// "rebufo +2"); the patterns below follow them.

import { wrapSpace } from './geometry.js';

const HEAT_IN_CORNER = /^(\d+) calor en curva (\d+)/;
/** Words the engine uses in the log and turn messages when a car spins (also read by moves.js). */
export const SPIN_PHRASE = 'trompo antes de';
// "rebufo +2", or +3 in modes with a slipstream bonus.
const SLIPSTREAM = /^rebufo \+(\d+)$/;
const BOOST = /^impulso \+\d+$/;
const COOLING = /^(?:adrenalina )?enfría [1-9]\d*$/;

/** Messages of the acting car that are new since `previous` (all of them for a fresh turn). */
export function newTurnMessages(previous, state) {
  const turn = state.turn;
  if (!turn || state.active === null || state.active === undefined) return [];
  const before = previous?.turn;
  const sameTurn = before && previous.active === state.active && previous.round === state.round
    && before.from === turn.from;
  return sameTurn ? turn.messages.slice(before.messages.length) : turn.messages;
}

/** Track and cockpit effects from the public turn messages. */
export function readTurnEvents(messages) {
  const events = { heat: [], slipstream: 0, boost: false, cooling: false };
  for (const message of messages) {
    const heat = HEAT_IN_CORNER.exec(message);
    const slip = SLIPSTREAM.exec(message);
    if (heat) events.heat.push({ heat: Number(heat[1]), at: Number(heat[2]) });
    else if (slip) events.slipstream = Number(slip[1]);
    else if (BOOST.test(message)) events.boost = true;
    else if (COOLING.test(message)) events.cooling = true;
  }
  return events;
}

/** Auto-resolved turns may only be visible in the log, after the active turn has changed. */
export function loggedSlipstreams(lines, players, trackLength) {
  const results = new Map();
  for (const { text, id } of lines) {
    const slip = text.split(' · ').slice(1).map((part) => SLIPSTREAM.exec(part)).find(Boolean);
    if (!slip) continue;
    const matches = players.filter((player) => (id == null || id === player.id)
      && text.startsWith(player.name + ': espacio ' + wrapSpace(player.pos, trackLength) + ' · '));
    if (matches.length === 1 && !results.has(matches[0].id)) results.set(matches[0].id, Number(slip[1]));
  }
  return results;
}

/** Ids of cars that crossed the final line since `previous` (their `finish` was just set). */
export function newFinisherIds(previous, state) {
  if (!previous) return [];
  const finished = (player) => player.finish !== null;
  const done = new Set(previous.players.filter(finished).map((player) => player.id));
  return state.players.filter((player) => finished(player) && !done.has(player.id)).map((player) => player.id);
}
