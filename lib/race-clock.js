(function () {
'use strict';

const DEFAULT_TIME_MODE = 'turnos';
const TIME_EXPIRED = 'Se acabó el tiempo: la IA jugó tu turno';

function timeExpiredMessage(pilotName) {
  return pilotName ? `Se acabó el tiempo: la IA jugó el turno de ${pilotName}` : TIME_EXPIRED;
}

const TIME_MODES = [
  { value: 'corto', label: 'Corto', planningSeconds: 30, turnSeconds: 15 },
  { value: 'mediano', label: 'Mediano', planningSeconds: 60, turnSeconds: 30 },
  { value: DEFAULT_TIME_MODE, label: 'Por turnos', planningSeconds: 0, turnSeconds: 0 },
];

const findTimeMode = (value) => TIME_MODES.find((mode) => mode.value === value);

function nextClock(state, pace, previous, now, planningActor) {
  if (!state || state.phase === 'finished') return null;
  const mode = findTimeMode(pace);
  const planning = state.phase === 'planning';
  const seconds = planning ? mode?.planningSeconds : mode?.turnSeconds;
  if (!seconds) return null;
  const segment = planning ? 'plan:' + (planningActor ?? 'all') : 'turn:' + state.active;
  const key = state.round + ':' + segment;
  if (previous?.key === key && Number.isFinite(previous.deadline)) return previous;
  return { key, deadline: now + seconds * 1000 };
}

function logRaceEvent(state, text, details = {}) {
  const entry = { round: state.round, text, ...details };
  state.log = [entry, ...(Array.isArray(state.log) ? state.log.slice(0, 79) : [])];
}

function playExpired(Motor, state, actor) {
  const { round, phase } = state;
  let pilots;
  if (state.phase === 'planning') {
    pilots = Motor.order(state).filter((pilot) => !state.plans[pilot.id] && (actor == null || pilot.id === actor));
    for (const pilot of pilots) {
      const plan = Motor.aiPlan(state, pilot);
      if (!plan) throw Error('IA sin plan válido.');
      Motor.submit(state, pilot.id, plan);
    }
  } else {
    pilots = [state.players[state.active]];
    Motor.autoTurn(state);
  }
  Motor.auto(state);
  for (const pilot of pilots) {
    logRaceEvent(state, 'Se acabó el tiempo de ' + pilot.name + ': la IA jugó su turno.', {
      round, expiredPilot: pilot.id, expiredPhase: phase,
    });
  }
}

const api = { DEFAULT_TIME_MODE, TIME_EXPIRED, TIME_MODES, findTimeMode, nextClock, playExpired, logRaceEvent, timeExpiredMessage };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
globalThis.KillEngineClock = api;
})();
