import Motor from '../lib/motor.js';
import { slipForecast, turnCurveHeat } from '../lib/forecast.js';
import { heatInHand } from '../lib/race.js';
import { actionAnchor, permits, permitsCard } from './controls.js';
import LESSONS from './lessons.js';
import { buildScenario, DRIVER, SCENARIOS, seededRng, submitScenarioAIs } from './scenarios.js';

export class GuideError extends Error {
  name = 'GuideError';
}

export function lessonOf(session) {
  return LESSONS[session.lessonIndex];
}

export function stepOf(session) {
  return lessonOf(session).steps[session.stepIndex];
}

function newFrame(id) {
  const game = buildScenario(id);
  return {
    game,
    draft: { gear: game.players[DRIVER].gear, cards: [] },
    ctx: { summary: { position: null, heatUsed: 0, slipstreams: 0, spins: 0 } },
  };
}

export function openSession(id = LESSONS[0].id, previous) {
  const index = LESSONS.findIndex((lesson) => lesson.id === id || lesson.number === id);
  if (index < 0) return previous ?? openSession();
  const frame = newFrame(LESSONS[index].id);
  return {
    lessonIndex: index,
    stepIndex: 0,
    frame,
    entries: [{ frame, prediction: null }],
    progress: previous?.progress ?? {},
    runId: (previous?.runId ?? 0) + 1,
    prediction: null,
    recovery: false,
    completed: false,
  };
}

function enterStep(session, stepIndex, frame = session.frame, prediction = null) {
  const entries = lessonOf(session).steps.slice(0, stepIndex).map((_, index) => session.entries[index] ?? null);
  entries[stepIndex] = { frame, prediction };
  return { ...session, frame, stepIndex, entries, prediction, recovery: false };
}

function following(session, markDone = true) {
  const lesson = lessonOf(session);
  const progress = markDone ? { ...session.progress, [lesson.id]: 'done' } : session.progress;
  if (lesson.number + 1 === LESSONS.length) return { ...session, progress, completed: true };
  return openSession(lesson.number + 1, { ...session, progress });
}

function advance(session) {
  return session.stepIndex + 1 < lessonOf(session).steps.length
    ? enterStep(session, session.stepIndex + 1)
    : following(session);
}

export function backSession(session) {
  const index = session.entries.slice(0, session.stepIndex).findLastIndex(Boolean);
  if (index < 0) return session;
  const { frame, prediction } = session.entries[index];
  return { ...enterStep(session, index, frame, prediction), runId: session.runId + 1, completed: false };
}

export function restartSession(session) {
  return openSession(session.lessonIndex, session);
}

export function skipSession(session) {
  return following(session, false);
}

const sameCards = (a, b) => a.length === b.length && a.every((index) => b.includes(index));

function matches(event, expected) {
  if (event.type !== expected.type) return false;
  if (expected.value === undefined) return true;
  if (event.type === 'card' || event.type === 'discard') return sameCards(event.value, expected.value);
  if (event.type === 'confirm') {
    return event.value.gear === expected.value.gear && sameCards(event.value.cards, expected.value.cards);
  }
  return event.value === expected.value;
}

function record(session, events) {
  const step = stepOf(session);
  if (step.await?.type === 'finish' && events.some(({ type }) => type === 'finish')) return finishPracticeSession(session);
  if (step.kind === 'do' && events.some((event) => matches(event, step.await))) return advance(session);
  if (step.advanceCar && events.some(({ type }) => type === 'reveal' || type === 'roundEnd')) return advance(session);
  return session;
}

function checkAllowed(step, anchor) {
  if (!permits(step.allow, anchor)) throw new GuideError('Por ahora, usa el control que indica la guía.');
}

function applyDraft(session, event, step) {
  const { game, draft } = session.frame;
  const me = game.players[DRIVER];
  const planning = game.phase === 'planning' && !game.plans[DRIVER] && me.finish === null;
  const discarding = game.phase === 'discard' && game.active === DRIVER;
  if (event.type === 'gear') {
    if (!planning) return session;
    checkAllowed(step, 'gear');
    const gear = event.value;
    if (step.await?.type === 'gear' && step.allow && gear !== step.await.value) {
      throw new GuideError('Para este ejercicio, usa la marcha ' + step.await.value + '.');
    }
    if (gear < 1 || gear > 4 || !Number.isInteger(gear) || Math.abs(gear - me.gear) > 2
      || (Math.abs(gear - me.gear) === 2 && !me.engine)) return session;
    return { ...session, frame: { ...session.frame, draft: { gear, cards: [] } } };
  }
  if (!planning && !discarding) return session;
  const cards = event.value;
  if (new Set(cards).size !== cards.length) return session;
  if (discarding && cards.some((index) => me.hand[index]?.type !== 'speed')) return session;
  if (planning && (cards.length > draft.gear || cards.some((index) => !me.hand[index]
    || (me.hand[index].type === 'heat' && !Motor.blocked(me, draft.gear))))) return session;
  const changed = [...draft.cards, ...cards].filter((index) => draft.cards.includes(index) !== cards.includes(index));
  if (!changed.length || changed.some((index) => !permitsCard(step.allow, index))) return session;
  return { ...session, frame: { ...session.frame, draft: { ...draft, cards } } };
}

function resolveOne(game, rng) {
  if (game.phase === 'react') Motor.action(game, game.active, { type: 'finishReact' }, rng);
  if (game.phase === 'slip') Motor.action(game, game.active, { type: 'slip', use: false }, rng);
  if (game.phase === 'discard') Motor.action(game, game.active, { type: 'discard', cards: [] }, rng);
}

function gameEvents(before, game, events) {
  if (game.active !== null && (before.active !== game.active || before.round !== game.round)
    && !events.some((event) => event.type === 'reveal' && event.value.active === game.active)) {
    events.push({ type: 'reveal', value: { active: game.active, speed: game.turn.speed } });
  }
  if (before.round !== game.round || (before.phase !== 'finished' && game.phase === 'finished')) {
    events.push({ type: 'roundEnd', value: before.round });
  }
  if (before.phase !== 'finished' && game.phase === 'finished') events.push({ type: 'finish' });
}

function applyPlan(game, ctx, plan, lesson, guided, rng, events) {
  const me = game.players[DRIVER];
  const before = me.pos;
  const engine = me.engine;
  const problem = Motor.validate(me, plan);
  if (problem) throw new GuideError(problem);
  const jammed = Motor.blocked(me, plan.gear);
  submitScenarioAIs(game, SCENARIOS[lesson.id], rng);
  Motor.submit(game, DRIVER, plan, rng);
  events.push({ type: 'confirm', value: plan });
  if (guided && !lesson.practice) {
    while (game.active !== null && game.active !== DRIVER && !jammed) {
      if (lesson.skipAIReactions) resolveOne(game, rng);
      else Motor.autoTurn(game, rng);
    }
  }
  const shiftHeat = engine - me.engine;
  ctx.summary.heatUsed += shiftHeat;
  Object.assign(ctx, {
    speed: game.active === DRIVER ? game.turn.speed : me.lastSpeed,
    played: me.lastPlayed.map(({ value }) => value),
    shiftHeat, jammed, distance: me.pos - before, position: me.pos, gear: me.gear,
  });
  if (guided && game.active === DRIVER && lesson.autoFinishReact) {
    events.push({ type: 'reveal', value: { active: DRIVER, speed: game.turn.speed } });
    applyAction(game, ctx, { type: 'finishReact' }, rng, events);
  }
}

function applyAction(game, ctx, action, rng, events) {
  const me = game.players[DRIVER];
  const before = { heat: me.engine, pos: me.pos, speed: game.turn?.speed, stress: game.stressPool };
  Motor.action(game, DRIVER, action, rng);
  if (action.type === 'discard') {
    const cards = action.cards ?? [];
    Object.assign(ctx, { discarded: cards.length, handSize: me.hand.length });
    events.push({ type: 'discard', value: cards });
    return;
  }
  const change = before.heat - me.engine;
  const turn = game.turn;
  Object.assign(ctx, { speed: turn.speed, position: me.pos, gear: me.gear, engine: me.engine });
  if (action.type === 'slip') {
    events.push({ type: 'slip', value: action.use });
    if (action.use) ctx.summary.slipstreams++;
    ctx.slipGain = action.use && !turn.spin ? me.pos - before.pos : 0;
  } else {
    events.push({ type: 'react', value: action.type });
    ctx.reactionDistance = me.pos - before.pos;
    ctx.reactionHeat = Math.max(0, change);
    ctx.cooled = Math.max(0, -change);
    if (action.type === 'boost') ctx.boostCard = turn.speed - before.speed;
  }
  ctx.summary.heatUsed += Math.max(0, change);
  if (game.phase === 'discard') {
    ctx.heatPaid = change;
    ctx.spin = turn.spin;
    ctx.stressGained = before.stress - game.stressPool;
    events.push({ type: 'heat', value: change });
    if (turn.spin) {
      ctx.summary.spins++;
      events.push({ type: 'spin' });
    }
  }
}

export function canAdvanceAI(session) {
  const { game } = session.frame;
  if (stepOf(session).await?.type !== 'finish') return false;
  if (game.phase === 'planning') return game.players[DRIVER].finish !== null;
  return game.active !== null && game.active !== DRIVER;
}

export function finishPracticeSession(session) {
  const lesson = lessonOf(session);
  if (!lesson.practice || stepOf(session).await?.type !== 'finish' || session.frame.game.phase !== 'finished') return session;
  return advance({ ...session, progress: { ...session.progress, [lesson.id]: 'done' } });
}

export function playSession(session, input) {
  const step = stepOf(session);
  if (session.completed || session.recovery) return session;
  if (input.type === 'gear' || input.type === 'card') {
    const next = applyDraft(session, input, step);
    if (next === session) return session;
    return record({ ...next, prediction: null }, [input]);
  }
  if (input.type === 'locate') {
    checkAllowed(step, 'locate');
    return record(session, [input]);
  }
  const frame = structuredClone(session.frame);
  const { game, ctx } = frame;
  const lesson = lessonOf(session);
  const before = session.frame.game;
  const rng = seededRng(5700 + lesson.number * 1000 + game.revision);
  const events = [];
  let offScript = false;
  if (input.type === 'confirm') {
    checkAllowed(step, 'confirm');
    offScript = step.kind === 'do' && !lesson.practice && !matches(input, step.await);
    if (offScript && step.allow) throw new GuideError('Elige la marcha y las cartas que indica la guía.');
    applyPlan(game, ctx, input.value, lesson, !offScript, rng, events);
  } else if (input.type === 'action') {
    checkAllowed(step, actionAnchor(input.value));
    if (step.await?.type === 'discard' && !matches({ type: 'discard', value: input.value.cards ?? [] }, step.await)) {
      throw new GuideError('Selecciona las dos cartas de velocidad que indica la guía.');
    }
    applyAction(game, ctx, input.value, rng, events);
  } else if (input.type === 'ai') {
    if (!canAdvanceAI(session)) return session;
    if (game.phase === 'planning') submitScenarioAIs(game, SCENARIOS[lesson.id], rng);
    else Motor.autoTurn(game, rng);
  } else {
    return session;
  }
  if (before.round !== game.round || (game.phase === 'discard' && before.phase !== 'discard')) {
    frame.draft = { gear: game.players[DRIVER].gear, cards: [] };
  }
  ctx.summary.position = game.players[DRIVER].finish;
  gameEvents(before, game, events);
  // Guided feedback keeps the values of the action being explained.
  if (step.kind === 'feedback') frame.ctx = session.frame.ctx;
  const next = record({ ...session, frame, prediction: null }, events);
  const expectedPhase = step.await?.type === 'slip' ? 'slip' : step.await?.type === 'react' ? 'react' : null;
  if (offScript || (next.stepIndex === session.stepIndex && expectedPhase && game.phase !== expectedPhase)) {
    return { ...next, recovery: true };
  }
  return next;
}

export function answerSession(session, option) {
  const step = stepOf(session);
  if (step.kind !== 'predict' || !step.options.includes(option)) return session;
  const answer = step.answer(session.frame.game);
  return enterStep(session, session.stepIndex + 1, session.frame, { option, answer, explain: step.explain });
}

export function nextSession(session) {
  const step = stepOf(session);
  if (session.recovery) {
    return {
      ...enterStep(session, session.stepIndex, session.entries[session.stepIndex].frame),
      runId: session.runId + 1,
    };
  }
  if (step.retry) {
    return {
      ...enterStep(session, session.stepIndex + 1, newFrame(lessonOf(session).id)),
      runId: session.runId + 1,
    };
  }
  if (step.kind === 'predict') {
    if (!step.optional) return advance(session);
    return enterStep(session, lessonOf(session).steps.findIndex((item) => item.await?.type === 'finish'));
  }
  if (step.advanceCar) {
    const frame = structuredClone(session.frame);
    const events = [];
    resolveOne(frame.game, seededRng(5702 + frame.game.revision));
    gameEvents(session.frame.game, frame.game, events);
    frame.ctx.round = frame.game.round;
    return record({ ...session, frame }, events);
  }
  if (step.kind !== 'do') return advance(session);
  const expected = step.await;
  if (expected.type === 'finish') return session;
  const value = expected.value;
  if (expected.type === 'react' || expected.type === 'slip') {
    const action = expected.type === 'slip' ? { type: 'slip', use: value } : { type: value };
    return playSession(session, { type: 'action', value: action });
  }
  if (expected.type === 'discard') return playSession(session, { type: 'action', value: { type: 'discard', cards: value } });
  return playSession(session, { type: expected.type, value });
}

export function practiceHint({ game, draft }) {
  const me = game.players[DRIVER];
  if (me.finish !== null) return '';
  if (game.phase === 'planning' && !game.plans[DRIVER]) {
    if (draft.cards.length === draft.gear && !Motor.blocked(me, draft.gear)) {
      const speed = draft.cards.reduce((sum, index) => {
        const card = me.hand[index];
        return sum + (card.type === 'stress' ? 4 : card.value);
      }, 0);
      const heat = Motor.cost(game, me, speed);
      const reserve = me.engine - (Math.abs(me.gear - draft.gear) === 2 ? 1 : 0);
      if (heat > reserve) return `Tu plan puede pedir **${heat}** de calor en curvas. Revisa la velocidad para evitar un trompo.`;
    }
    if (heatInHand(me)) return 'Tienes calor en la mano. Planea en primera o segunda para poder enfriar.';
    if (Motor.order(game).at(-1)?.id === DRIVER) return 'Vas en último lugar. Tendrás adrenalina durante la reacción.';
  }
  if (game.active !== DRIVER) return '';
  if (game.phase === 'slip') {
    if (slipForecast(game, me).willSpin) return 'Tienes rebufo, pero podrías hacer trompo al tomarlo. Revisa el calor de las curvas.';
    return 'Tienes rebufo. Revisa si las casillas extra te llevan a otra curva.';
  }
  if (game.phase !== 'react') return '';
  const { heat, willSpin } = turnCurveHeat(game, me);
  if (willSpin) return `Las curvas piden **${heat}** de calor y tienes **${me.engine}**. Si puedes, enfría antes de terminar la reacción.`;
  if (Motor.slipAvailable(game)) return 'Hay un coche a tu lado o justo delante. El rebufo se decide al terminar la reacción.';
  const { turn } = game;
  if (heatInHand(me) && ((me.gear <= 2 && !turn.gearCooled) || (turn.eligible && !turn.adrenalineCooled))) {
    return 'Puedes enfriar cartas de calor para devolverlas al motor.';
  }
  if (turn.eligible && !turn.adrenalineUsed) return 'Tienes adrenalina. Revisa las curvas antes de sumar **1** de velocidad.';
  return '';
}
