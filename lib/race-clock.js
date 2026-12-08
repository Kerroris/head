(function () {
'use strict';

const DEFAULT_TIME_MODE = 'turnos';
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

function playExpired(Motor, state, actor) {
  if (state.phase === 'planning') {
    const pending = Motor.order(state).filter((pilot) => !state.plans[pilot.id] && (actor == null || pilot.id === actor));
    for (const pilot of pending) {
      const plan = Motor.aiPlan(state, pilot);
      if (!plan) throw Error('IA sin plan válido.');
      Motor.submit(state, pilot.id, plan);
    }
  } else {
    Motor.autoTurn(state);
  }
  Motor.auto(state);
}

const api = { DEFAULT_TIME_MODE, TIME_MODES, findTimeMode, nextClock, playExpired };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
globalThis.KillEngineClock = api;
})();
