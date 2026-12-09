// Stand-in for the value useTutorial returns (docs/TUTORIAL.md, section 3), so the coach can be built
// and checked before the real director exists. Not imported by the app.

export const MOCK_LESSONS = [
  { id: 'bienvenida', number: 0, title: 'Bienvenida', recap: 'Gana quien cruce la meta primero.' },
  { id: 'marcha', number: 1, title: 'Marcha y cartas', recap: 'Velocidad = la suma de tus cartas.' },
  { id: 'orden', number: 2, title: 'Orden de la ronda', recap: 'Mueve primero quien va adelante.' },
  {
    id: 'curvas',
    number: 3,
    title: 'Curvas y calor',
    recap: 'Cada punto sobre el límite cuesta **1** de calor.',
  },
];

/**
 * A director in the middle of "Curvas y calor". Every action only records its call in `calls`
 * (`[['next'], ['answer', 2]]`); pass `overrides` to set any field of the contract.
 */
export function createMockDirector(overrides = {}) {
  const calls = [];
  const record = (name) => (...args) => {
    calls.push([name, ...args]);
  };
  return {
    active: true,
    lesson: MOCK_LESSONS[3],
    step: { id: 'marcha-3', kind: 'do' },
    stepIndex: 1,
    stepCount: 4,
    lessonIndex: 3,
    lessonCount: 12,
    text: 'Sube a **3**: así juegas tres cartas y llegas a la curva.',
    target: 'gear',
    kind: 'do',
    allow: ['gear'],
    question: null,
    options: null,
    progress: { bienvenida: 'done', marcha: 'done', orden: 'done' },
    next: record('next'),
    back: record('back'),
    skipLesson: record('skipLesson'),
    restartLesson: record('restartLesson'),
    exit: record('exit'),
    answer: record('answer'),
    openLesson: record('openLesson'),
    calls,
    ...overrides,
  };
}
