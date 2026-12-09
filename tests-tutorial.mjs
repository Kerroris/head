import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Motor from './src/lib/motor.js';
import { loadTutorialProgress, saveTutorialProgress } from './src/lib/storage.js';
import { slipGain } from './src/lib/gameModes.js';
import LESSONS from './src/tutorial/lessons.js';
import { allowedSet, permits, permitsCard } from './src/tutorial/controls.js';
import { createTutorialPersistence, restoreSession } from './src/tutorial/persistence.js';
import { buildScenario, SCENARIOS, seededRng } from './src/tutorial/scenarios.js';
import {
  answerSession, backSession, canAdvanceAI, finishPracticeSession, GuideError, nextSession, openSession,
  playSession, practiceHint, restartSession, skipSession, stepOf,
} from './src/tutorial/session.js';
import { allowOf, TutorialProvider, useTutorialDirector } from './src/tutorial/useTutorial.js';

let passed = 0;
function test(name, check) {
  check();
  passed++;
  console.log('OK ' + name);
}

const send = (session, type, value) => playSession(session, { type, value });
const act = (session, value) => send(session, 'action', value);

function withStorage(check) {
  const items = new Map();
  const writes = [];
  globalThis.window = {
    localStorage: {
      getItem: (key) => items.get(key) ?? null,
      setItem: (key, value) => {
        items.set(key, value);
        writes.push(Buffer.byteLength(value));
      },
      removeItem: (key) => items.delete(key),
    },
  };
  try {
    check(items, writes);
  } finally {
    delete globalThis.window;
  }
}

function assertScenario(game, lesson) {
  assert.equal(game.track, 0);
  assert.equal(game.laps, 1);
  assert.equal(game.mode, 'sprint');
  assert.strictEqual(Motor.tracks[game.track].length, 64);
  assert.deepEqual(Motor.tracks[game.track].corners, [[15, 4], [23, 5], [36, 2], [46, 2], [63, 2]]);
  assert.deepEqual(game.players.map((player) => [player.name, player.human]),
    [['Tú', true], ['Instructora', false], ['Sombra', false]]);
  assert.equal(new Set(game.players.map(({ pos, lane }) => ((pos + 64) % 64) + ':' + lane)).size, 3);
  let stress = game.stressPool;
  for (const player of game.players) {
    assert(Number.isInteger(player.pos) && player.pos >= -1 && player.pos < 64);
    assert([0, 1].includes(player.lane));
    assert(player.gear >= 1 && player.gear <= 4);
    assert(player.engine >= 0 && player.engine <= player.heatTotal);
    const committed = game.plans[player.id]?.played ?? [];
    const cards = [...player.hand, ...player.deck, ...player.discard, ...committed];
    stress += cards.filter((card) => card.type === 'stress').length;
    assert.equal(player.engine + cards.filter((card) => card.type === 'heat').length, player.heatTotal);
    assert.equal(cards.filter((card) => card.type !== 'heat').length, 17);
    assert.equal(player.hand.length + committed.length, 7);
    if (game.phase === 'planning') {
      const candidate = Motor.aiPlan(game, player);
      assert(candidate);
      assert.equal(Motor.validate(player, candidate), '');
    }
  }
  assert.equal(stress, 37);
  assert.equal(Boolean(game.turn), Boolean(SCENARIOS[lesson.id]?.openingPlan));
  if (lesson.practice) assert(game.players.every(({ pos, gear, engine }) => pos <= 0 && gear === 1 && engine === 6));
}

test('Los 15 escenarios son reproducibles, legales y conservan el calor y el estrés', () => {
  for (const lesson of LESSONS) {
    assertScenario(buildScenario(lesson.id), lesson);
    assert.deepEqual(buildScenario(lesson.number), buildScenario(lesson.id));
    assert(lesson.steps.length >= 2 && lesson.steps.length <= 5);
    for (const { target } of lesson.steps) {
      if (target?.startsWith('corner-')) {
        assert(Motor.tracks[0].corners.some(([at]) => target === `corner-${at}`), target);
      }
    }
  }
});

function doTask(session, step) {
  const { type, value } = step.await;
  if (type === 'card') {
    for (let length = 1; length <= value.length; length++) {
      session = send(session, 'card', value.slice(0, length));
    }
    return session;
  }
  if (type === 'confirm') {
    if (session.frame.draft.gear !== value.gear) session = send(session, 'gear', value.gear);
    if (session.frame.draft.cards.length !== value.cards.length) session = send(session, 'card', value.cards);
    assert.equal(Motor.validate(session.frame.game.players[0], value), '');
  }
  if (type === 'react') return act(session, { type: value });
  if (type === 'slip') return act(session, { type, use: value });
  if (type === 'discard') return act(send(session, 'card', value), { type: 'discard', cards: value });
  return send(session, type, value);
}

const results = {
  velocidad: { speed: 5, distance: 5, shiftHeat: 0 },
  'ronda-completa': { round: 3 },
  'calor-pagado': { speed: 6, heatPaid: 2, spin: false, position: 20 },
  'calor-recuperado': { cooled: 3, engine: 7 },
  'rebufo-tomado': { slipGain: 2, speed: 3, heatPaid: 0, spin: false, position: 16 },
  'impulso-revelado': { boostCard: 4, speed: 6, reactionHeat: 1 },
  'adrenalina-usada': { cooled: 1, speed: 3 },
  'estres-revelado': { speed: 3, distance: 3 },
  trompo: { spin: true, position: 22, speed: 9, heatPaid: 1, gear: 1, stressGained: 2 },
  'curva-segura': { spin: false, position: 23, heatPaid: 0, speed: 3 },
  'calor-del-salto': { shiftHeat: 1, gear: 3, jammed: false },
  'sin-movimiento': { shiftHeat: 0, distance: 0, gear: 1, jammed: true },
  'mano-repuesta': { discarded: 2, handSize: 7 },
};

let session = openSession();
const guidedPredictions = {};
test('El bot completa las 14 lecciones con acciones reales y obtiene cada resultado previsto', () => {
  for (const lesson of LESSONS.filter((lesson) => !lesson.practice)) {
    assert.equal(session.lessonIndex, lesson.number);
    for (const step of lesson.steps) {
      assert.equal(stepOf(session).id, step.id);
      const { game, ctx } = session.frame;
      if (step.id === 'lider') assert.equal(game.active, 1);
      if (step.id === 'clasificacion') {
        assert.deepEqual(game.order, [1, 2, 0]);
        assert.equal(game.active, 2);
        assert.equal(game.cursor, 1);
      }
      if (step.id === 'tu-turno') assert.equal(game.active, 0);
      if (step.id === 'toma-rebufo') {
        assert.equal(game.phase, 'slip');
        assert.equal(game.players[0].pos, game.players[2].pos);
        assert(Motor.slipAvailable(game));
      }
      if (step.id === 'usa-adrenalina') assert(game.turn.eligible);
      if (step.id === 'plan-seguro') assert.deepEqual(game, buildScenario(9));
      if (step.kind === 'feedback' && results[step.id]) {
        for (const [name, actual] of Object.entries(results[step.id])) assert.equal(ctx[name], actual, step.id + '/' + name);
        if (step.id === 'velocidad') {
          assert.equal(guidedPredictions[lesson.id], ctx.speed);
          assert.deepEqual(ctx.played, [2, 3]);
          assert.match(step.say({ ...ctx, played: [1, 4] }), /\*\*1\*\* \+ \*\*4\*\*/);
        }
        if (step.id === 'calor-pagado') assert.equal(guidedPredictions[lesson.id], ctx.heatPaid);
      }
      if (step.kind === 'do') session = doTask(session, step);
      else if (step.kind === 'predict') {
        assert(step.hidePreview);
        assert.notEqual(step.target, 'preview');
        const answer = step.answer(game);
        guidedPredictions[lesson.id] = answer;
        session = answerSession(session, step.options.find((option) => option !== answer));
        assert.equal(session.prediction.answer, answer);
        assert.notEqual(session.prediction.option, answer);
      } else session = nextSession(session);
    }
    assert.equal(session.progress[lesson.id], 'done');
  }
});

test('Las tres preguntas de repaso corresponden a las reglas del motor', () => {
  const state = buildScenario('carrera');
  const driver = { ...state.players[0], gear: 2, hand: buildScenario(1).players[0].hand };
  const [gear, heat, slip] = LESSONS.find((lesson) => lesson.practice).steps.map((step) => step.answer?.(state));
  assert.equal(Motor.validate(driver, { gear: 3, cards: [0, 1, 2] }), '');
  assert(Motor.validate(driver, { gear: 3, cards: [0, 1] }));
  assert.equal(gear, 3);
  assert.equal(heat, 3);
  assert.equal(heat, Motor.cost(state, { pos: 33 }, 5));
  assert.equal(slip, slipGain(state));
  for (const answer of [gear, heat, slip]) session = answerSession(session, answer);
  assert.equal(stepOf(session).id, 'corre');
});

test('La carrera clasifica a los 3 coches, guarda por ronda y marca el resumen antes de salir', () => withStorage((_items, writes) => {
  const persist = createTutorialPersistence();
  const stats = { spins: 0, heatUsed: 0, slipstreams: 0 };
  const advance = (next) => {
    const previous = session;
    session = next;
    const count = writes.length;
    persist(session, previous);
    const boundary = session.frame.game.round !== previous.frame.game.round || session.stepIndex !== previous.stepIndex;
    assert.equal(writes.length - count, Number(boundary));
  };
  for (let turn = 0; stepOf(session).id === 'corre'; turn++) {
    assert(turn < 500);
    const { game } = session.frame;
    const player = game.players[0];
    if (canAdvanceAI(session)) {
      advance(send(session, 'ai'));
      continue;
    }
    const heat = player.engine;
    const phase = game.phase;
    let use = false;
    let cooling = false;
    if (phase === 'planning') advance(send(session, 'confirm', Motor.aiPlan(game, player)));
    if (phase === 'react') {
      cooling = !game.turn.gearCooled && player.gear <= 2 && player.hand.some((card) => card.type === 'heat');
      advance(act(session, { type: cooling ? 'coolGear' : 'finishReact' }));
    }
    if (phase === 'slip') {
      const turnStart = game.turn.from;
      use = Motor.cost(game, { pos: turnStart }, game.turn.speed, player.pos + slipGain(game) - turnStart) <= heat;
      advance(act(session, { type: 'slip', use }));
    }
    if (phase === 'discard') advance(act(session, { type: 'discard', cards: [] }));
    const after = session.frame.game;
    if (!cooling) stats.heatUsed += Math.max(0, heat - after.players[0].engine);
    if (use) stats.slipstreams++;
    if (phase !== 'discard' && after.phase === 'discard' && after.turn.spin) stats.spins++;
  }
  assert.equal(stepOf(session).id, 'resumen');
  const { game, ctx } = session.frame;
  assert.equal(game.phase, 'finished');
  assert.equal(game.results.length, 3);
  assert(game.players.every((player) => player.pos >= 64));
  assert.deepEqual(ctx.summary, { ...stats, position: game.players[0].finish });
  assert.equal(session.progress.carrera, 'done');
  assert.equal(session.completed, false);
  assert.equal(finishPracticeSession(session), session);
  assert.equal(stepOf(restoreSession(loadTutorialProgress())).id, 'resumen');
  assert(writes.length <= game.round + 1);
  const maxBytes = Math.max(...writes);
  assert(maxBytes < Buffer.byteLength(JSON.stringify(session)));
  console.log(`Práctica: ${writes.length} guardados en ${game.round} rondas, máximo ${maxBytes} bytes.`);
  session = nextSession(session);
  assert.equal(session.completed, true);
  assert.equal(Object.keys(session.progress).length, 15);
}));

test('Restringe controles, permite volver, omite pasos y reintenta desde el mismo estado', () => {
  let exercise = openSession(1);
  assert.throws(() => send(exercise, 'gear', 3), { name: 'GuideError', message: /marcha 2/ });
  assert.throws(() => send(exercise, 'confirm', { gear: 1, cards: [0] }), GuideError);
  assert.equal(send(exercise, 'card', [0]), exercise);
  exercise = nextSession(exercise);
  assert.equal(exercise.frame.draft.gear, 2);
  assert.equal(send(exercise, 'card', [2]), exercise);
  exercise = nextSession(exercise);
  assert.deepEqual(exercise.frame.draft.cards, [0, 1]);
  assert.deepEqual(backSession(exercise).frame.draft, { gear: 2, cards: [] });
  assert.equal(stepOf(skipSession(exercise)).id, 'lider');
  assert.deepEqual(skipSession(exercise).progress, {});
  let draft = nextSession(openSession(5));
  draft = act(draft, { type: 'slip', use: false });
  assert(draft.recovery);
  assert.equal(nextSession(draft).frame.game.phase, 'slip');
  const alternate = send(openSession(5), 'confirm', { gear: 1, cards: [1] });
  assert(alternate.recovery);
  assert(alternate.frame.game.plans[0]);
  assert.deepEqual(nextSession(alternate).frame.game, buildScenario(5));
});

test('Atrás después de Omitir repaso recupera la última pregunta visitada, incluso al recargar', () => withStorage(() => {
  const persist = createTutorialPersistence();
  const first = openSession('carrera');
  const second = answerSession(first, 3);
  for (const before of [first, second]) {
    const skipped = nextSession(before);
    assert.equal(stepOf(skipped).id, 'corre');
    persist(skipped, before);
    const restored = restoreSession(loadTutorialProgress());
    const back = backSession(restored);
    assert.equal(stepOf(back), stepOf(before));
    assert.deepEqual(back.frame, JSON.parse(JSON.stringify(before.frame)));
    assert.deepEqual(back.prediction, before.prediction);
  }
}));

test('Trompo en tercera gasta el calor, agrega dos cartas y distingue Reiniciar de Reintentar', () => {
  const start = openSession('trompo');
  const before = start.frame.game.players[0];
  const spin = nextSession(start);
  const after = spin.frame.game.players[0];
  assert.equal(before.gear, 3);
  assert.equal(after.gear, 1);
  assert.equal(after.pos, 22);
  assert.equal(after.engine, 0);
  assert.equal(spin.frame.game.stressPool, start.frame.game.stressPool - 2);
  assert.equal(after.hand.filter(({ type }) => type === 'stress').length, 3);
  assert.equal(stepOf(restartSession(spin)).id, 'demasiado-rapido');
  assert.equal(stepOf(nextSession(spin)).id, 'plan-seguro');
  assert.deepEqual(restartSession(spin).frame, start.frame);
  assert.deepEqual(nextSession(spin).frame, start.frame);
});

test('Saltar dos marchas cobra calor al confirmar y permite avanzar', () => {
  const { frame } = openSession('saltos');
  const shifted = nextSession(openSession('saltos'));
  const confirmed = nextSession(shifted);
  assert.equal(shifted.frame.game.players[0].engine, frame.game.players[0].engine);
  assert.equal(confirmed.frame.game.players[0].engine, frame.game.players[0].engine - 1);
  assert.equal(confirmed.frame.game.players[0].gear, 3);
  assert(confirmed.frame.game.players[0].pos > frame.game.players[0].pos);
  const { game } = confirmed.frame;
  assert.equal(Motor.cost(game, frame.game.players[0], game.turn.speed), 0);
});

test('Mano bloqueada juega calor, conserva la posición y baja a primera sin pagar un salto', () => {
  const start = openSession('mano-bloqueada');
  const resolved = nextSession(start);
  const player = resolved.frame.game.players[0];
  assert(Motor.blocked(start.frame.game.players[0], 3));
  assert(player.lastPlayed.some(({ type }) => type === 'heat'));
  assert.equal(player.pos, start.frame.game.players[0].pos);
  assert.equal(player.gear, 1);
  assert.equal(resolved.frame.ctx.shiftHeat, 0);
});

test('Terminar reacción lleva al descarte y conserva el turno del jugador', () => {
  const start = openSession('terminar-reaccion');
  assert.equal(start.frame.game.phase, 'react');
  const resolved = act(start, { type: 'finishReact' });
  assert.equal(resolved.frame.game.phase, 'discard');
  assert.equal(resolved.frame.game.active, 0);
  assert.equal(stepOf(resolved).id, 'reaccion-terminada');
});

test('Descartar solo permite velocidad, conserva calor y estrés, y repone la mano a siete', () => {
  const start = openSession('descarte');
  const hand = start.frame.game.players[0].hand;
  assert.deepEqual(hand.slice(1, 3).map(({ type }) => type), ['heat', 'stress']);
  assert.equal(send(start, 'card', [1, 2]), start);
  assert.throws(() => act(start, { type: 'discard', cards: [] }), GuideError);
  const selected = send(start, 'card', [0, 3]);
  assert.deepEqual(selected.frame.draft.cards, [0, 3]);
  const resolved = act(selected, { type: 'discard', cards: selected.frame.draft.cards });
  assert.equal(stepOf(resolved).id, 'mano-repuesta');
  const player = resolved.frame.game.players[0];
  assert.deepEqual(player.hand.slice(0, 2), hand.slice(1, 3));
  assert.equal(player.hand.length, 7);
  assert.deepEqual(player.discard.slice(-3, -1), [hand[0], hand[3]]);
});

test('La práctica avisa sobre trompo, rebufo, calor en mano y adrenalina según el momento', () => {
  let sample = openSession(9);
  sample = send(sample, 'card', [0, 1, 2]);
  assert.match(practiceHint(sample.frame), /\*\*4\*\* de calor.*trompo/);
  sample = nextSession(openSession(5));
  assert.match(practiceHint(sample.frame), /rebufo/);
  assert.match(practiceHint(openSession(4).frame), /calor en la mano/);
  sample = openSession('adrenalina');
  const { game } = sample.frame;
  game.players[0].hand = game.players[0].hand.filter((card) => card.type !== 'heat');
  assert.match(practiceHint(sample.frame), /último lugar/);
  assert.equal(practiceHint(openSession(1).frame), '');
});

test('El guardado al ocultar recupera progreso, paso, selección y partida tras recargar', () => withStorage((items, writes) => {
  const persist = createTutorialPersistence();
  const step = nextSession(openSession(1, session));
  const before = send(step, 'card', [0]);
  persist(before, step);
  assert.equal(writes.length, 0);
  persist(before);
  persist(before);
  assert.equal(writes.length, 1);
  assert(items.has('motor-rojo-tutorial-v1'));
  const after = restoreSession(loadTutorialProgress());
  assert.deepEqual(after, before);
  assert.deepEqual(after.frame.draft, { gear: 2, cards: [0] });
  assert.equal(after.progress.bienvenida, 'done');
  assert.equal(stepOf(nextSession(after)).id, 'predice-velocidad');
  assert.deepEqual(Motor.publicState(after.frame.game, 0), Motor.publicState(before.frame.game, 0));
  assert.equal(loadTutorialProgress().games.length, 1);
  assert.deepEqual(restoreSession({ ...loadTutorialProgress(), version: 2 }), before);
  assert.equal(restoreSession({ version: 1 }).lessonIndex, 0);
  const legacy = nextSession(openSession('carrera', session));
  const migrated = restoreSession({ ...legacy, version: 1, lessonIndex: 11 });
  assert.equal(stepOf(migrated).id, 'corre');
  assert.equal(migrated.progress.bienvenida, 'done');
  const previousTrack = nextSession(openSession('curvas', session));
  persist(previousTrack);
  const retargeted = restoreSession({ ...loadTutorialProgress(), version: 2 });
  assert.equal(stepOf(retargeted).target, 'corner-15');
  assert.deepEqual(retargeted.frame.game, buildScenario('curvas'));
  assert.deepEqual(retargeted.progress, previousTrack.progress);
  saveTutorialProgress(null);
  assert.equal(loadTutorialProgress(), null);
}));

test('Un paso con allow vacío deshabilita los controles del juego', () => {
  const lockedSteps = LESSONS.flatMap((lesson) => lesson.steps).filter((step) => Array.isArray(step.allow) && !step.allow.length);
  assert(lockedSteps.length > 0);
  for (const step of lockedSteps) {
    const allowed = allowedSet(allowOf(step)); // the same path as race.allowed in useTutorialGame
    for (const id of ['gear', 'confirm', 'board', 'discard']) assert.equal(permits(allowed, id), false, step.id + ' ' + id);
    assert.equal(permitsCard(allowed, 0), false, step.id);
  }
});

test('Sin allowed no hay bloqueo ni efecto de tutorial en los controles compartidos', () => {
  const ordinaryRace = nextSession(openSession('carrera'));
  const allowed = stepOf(ordinaryRace).allow;
  assert.equal(allowed, undefined);
  for (const id of ['board', 'locate', 'confirm', 'finish-react', 'slip-yes', 'slip-no', 'discard']) {
    assert(permits(allowed, id));
  }
  assert(permitsCard(allowed, 0));
  for (const file of ['src/components/PhaseActions.jsx', 'src/components/ActionButton.jsx',
    'src/components/Hand.jsx', 'src/components/PlayingCard.jsx', 'src/board/Board.jsx']) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /use(?:Layout)?Effect/);
  }
  for (const file of ['src/components/Cockpit.jsx', 'src/components/PhaseActions.jsx',
    'src/components/Hand.jsx', 'src/board/Board.jsx', 'src/hooks/useTutorialGame.js']) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /useControlAnchors|\.inert\b|\.dataset\.tutorial\b|document\.(?:addEventListener|querySelector)/);
  }
});

test('Coach y carrera leen el mismo director del proveedor', () => {
  const director = { active: true };
  function Consumer() {
    assert.equal(useTutorialDirector(), director);
    return null;
  }
  renderToStaticMarkup(createElement(TutorialProvider, { director }, createElement(Consumer), createElement(Consumer)));
});

test('El generador acepta la misma semilla y produce la misma secuencia', () => {
  const first = seededRng(57);
  const second = seededRng(57);
  assert.equal(first(), second());
  assert.equal(first(), second());
});

console.log(passed + ' pruebas de tutorial aprobadas.');
