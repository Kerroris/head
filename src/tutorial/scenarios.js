import Motor from '../lib/motor.js';

export const LESSON_IDS = [
  'bienvenida', 'marcha-y-cartas', 'orden', 'curvas', 'enfriar', 'rebufo',
  'impulso', 'adrenalina', 'estres', 'trompo', 'saltos', 'mano-bloqueada',
  'terminar-reaccion', 'descarte', 'carrera',
];

export const DRIVER = 0;

export function seededRng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), seed | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// First entry in draw is the top of the deck. Unspecified cards keep their seeded order.
function stack(player, hand, draw = [], engine = player.engine) {
  const pool = [...player.deck, ...player.hand];
  for (let i = engine; i < player.engine; i++) pool.push({ type: 'heat', value: 0, upgrade: false });
  const take = (key) => {
    const index = pool.findIndex((card) =>
      (card.type === 'speed' ? card.value : card.type) === key);
    if (index < 0) throw new Error('Missing scenario card: ' + key);
    return pool.splice(index, 1)[0];
  };
  player.engine = engine;
  player.hand = hand.map(take);
  const top = draw.map(take);
  player.discard = pool.filter((card) => card.type === 'heat');
  player.deck = pool.filter((card) => card.type !== 'heat').concat(top.reverse());
}

const H = 'heat';
const S = 'stress';
const FIRST_CARD = { gear: 1, cards: [0] };
const AI_HAND = [1, 2, 3, 4, 1, 2, S];

const discardHand = [3, 1, H, S, 2, 4, 2];
export const SCENARIOS = {
  'marcha-y-cartas': { pos: [5, 2, 0], hand: [2, 3, 1, 4, 2, 3, S] },
  orden: {
    pos: [8, 12, 10], hand: [2, 3, 1, 4, 2, 3, S],
    forcedAI: { 1: FIRST_CARD, 2: FIRST_CARD }, openingPlan: FIRST_CARD,
  },
  curvas: { pos: [14, 9, 7], gear: 3, hand: [3, 2, 1, 4, 2, 3, S] },
  enfriar: { pos: [9, 6, 4], gear: 2, engine: 4, hand: [3, H, H, H, 1, 2, S] },
  rebufo: { pos: [11, 5, 13], hand: [3, 1, 2, 4, 2, 3, S], forcedAI: { 2: FIRST_CARD } },
  impulso: { pos: [7, 3, 1], hand: [2, 3, 1, 4, 2, 3, S], draw: [4] },
  adrenalina: { pos: [5, 12, 9], engine: 5, hand: [2, 3, 1, 4, 2, H, S] },
  estres: { pos: [7, 4, 1], hand: [S, 2, 1, 4, 2, 3, 5], draw: [0, S, 3] },
  trompo: { pos: [20, 14, 9], gear: 3, engine: 1, hand: [5, 2, 2, 1, 1, 1, S] },
  saltos: { pos: [6, 2, 0], engine: 2, hand: [2, 3, 1, 4, 2, 3, S] },
  'mano-bloqueada': { pos: [9, 5, 2], gear: 3, engine: 2, hand: [2, 3, H, H, H, H, H] },
  'terminar-reaccion': { pos: [7, 3, 0], hand: discardHand, openingPlan: FIRST_CARD },
  descarte: {
    pos: [7, 3, 0], hand: discardHand, openingPlan: FIRST_CARD, finishOpeningReaction: true,
  },
};

export function submitScenarioAIs(game, exercise, rng) {
  for (const player of Motor.order(game)) {
    if (player.human || game.plans[player.id]) continue;
    const plan = exercise?.forcedAI?.[player.id] ?? Motor.aiPlan(game, player);
    Motor.submit(game, player.id, plan, rng);
  }
}

export function buildScenario(lessonId) {
  const number = Number.isInteger(lessonId) ? lessonId : LESSON_IDS.indexOf(lessonId);
  if (!LESSON_IDS[number]) throw new RangeError('Unknown tutorial lesson: ' + lessonId);
  const id = LESSON_IDS[number];
  const rng = seededRng(57 + number);
  const game = Motor.create({
    track: 0, count: 3, humans: 1, mode: 'sprint', names: ['Tú', 'Instructora', 'Sombra'],
  }, rng);
  const exercise = SCENARIOS[id];
  if (!exercise) return game;

  game.round = 2;
  game.log = [];
  game.players.forEach((player, index) => {
    player.pos = exercise.pos[index];
    player.lane = 0;
  });
  const me = game.players[DRIVER];
  me.gear = exercise.gear ?? 1;
  stack(me, exercise.hand, exercise.draw, exercise.engine);

  for (const player of game.players.slice(1)) {
    if (exercise.forcedAI?.[player.id]) stack(player, AI_HAND);
  }
  if (exercise.openingPlan) {
    Motor.submit(game, DRIVER, exercise.openingPlan, rng);
    submitScenarioAIs(game, exercise, rng);
    if (exercise.finishOpeningReaction) Motor.action(game, DRIVER, { type: 'finishReact' }, rng);
  }
  return game;
}
