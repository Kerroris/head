import Motor from '../lib/motor.js';
import { slipGain } from '../lib/gameModes.js';
import { LESSON_IDS } from './scenarios.js';

const watch = (id, target, say, extra = {}) =>
  ({ id, kind: 'watch', target, say, next: 'button', ...extra });
const task = (id, target, say, type, value, allow) =>
  ({ id, kind: 'do', target, say, allow, await: { type, value } });
const feedback = (id, target, say, extra = {}) =>
  ({ id, kind: 'feedback', target, say, ...extra });
const predict = (id, target, question, options, answer, explain, extra = {}) =>
  ({ id, kind: 'predict', target, question, options, answer, explain, allow: [], hidePreview: true, ...extra });
const plan = (gear, ...cards) => ({ gear, cards });
const bold = (number) => '**' + number + '**';

const lessons = [
  {
    title: 'Bienvenida',
    recap: 'Cruza la meta antes que los demás y usa «Localizar mi coche» si lo pierdes de vista.',
    steps: [
      watch('pista', 'board', 'Cruza la línea de meta antes que los demás. Los círculos rojos marcan los límites de velocidad.',
        { allow: ['board', 'locate'] }),
      task('localiza', 'locate', 'Pulsa «Localizar mi coche» para encontrar tu lugar en la pista.', 'locate', undefined, ['locate']),
      feedback('tu-coche', 'my-car', 'Ese es tu coche: el aro dorado te ayuda a seguirlo en la pista.',
        { allow: ['board', 'locate'] }),
    ],
  },
  {
    title: 'Marcha y cartas',
    recap: 'La marcha indica cuántas cartas juegas y su suma es tu velocidad.',
    steps: [
      task('segunda', 'gear', 'Mueve la palanca a marcha **2**. Cambiar **1** marcha es gratis.', 'gear', 2, ['gear']),
      task('dos-cartas', 'hand', 'Elige las primeras cartas, de **2** y **3**. En marcha **2** juegas **2** cartas.', 'card', [0, 1], ['card-0', 'card-1']),
      predict('predice-velocidad', 'hand', '¿Cuántas casillas vas a avanzar?', [2, 5, 6],
        (state) => state.players[0].hand[0].value + state.players[0].hand[1].value,
        'sumas las velocidades de las cartas que elegiste'),
      task('confirma', 'confirm', 'Pulsa «Confirmar **2** cartas» para revelar la jugada.', 'confirm', plan(2, 0, 1), ['confirm']),
      feedback('velocidad', 'preview', ({ speed, distance, played }) =>
        `Avanzaste ${bold(distance)} casillas a velocidad ${bold(speed)}. Sumaste ${played.map(bold).join(' + ')}.`, { allow: [] }),
    ],
  },
  {
    title: 'Orden de la ronda',
    recap: 'Después de la planificación, los coches resuelven su turno en el orden que tenían al empezar la ronda.',
    steps: [
      watch('lider', 'phase', 'La Instructora iba adelante al empezar la ronda. Mira cómo la franja indica que ella mueve primero.',
        { advanceCar: true, allow: [] }),
      watch('clasificacion', 'standings', 'La Instructora ya movió y Sombra está moviendo. Tú sigues «Por mover».',
        { advanceCar: true, allow: ['standings'] }),
      watch('tu-turno', 'phase', 'Ahora es tu turno. Los demás ya terminaron el suyo.',
        { advanceCar: true, allow: [] }),
      feedback('ronda-completa', 'phase', ({ round }) => `Ya jugaron los **3** coches. En la ronda ${bold(round)} todos vuelven a planear.`,
        { allow: [] }),
    ],
  },
  {
    title: 'Curvas y calor',
    autoFinishReact: true,
    recap: 'Cada punto de velocidad sobre el límite cuesta **1** de calor del motor.',
    steps: [
      watch('limite', 'corner-15', 'La curva de la casilla **15** tiene límite de **4**. Vas a cruzarla a velocidad **6**.', { allow: [] }),
      task('tres-cartas', 'hand', 'Elige las primeras **3** cartas de **3**, **2** y **1**.', 'card', [0, 1, 2],
        ['card-0', 'card-1', 'card-2']),
      predict('predice-calor', 'corner-15', '¿Cuánto calor pagarás en la curva?', [1, 2, 4],
        (state) => Motor.cost(state, state.players[0], 6), 'pasas el límite por **2** (**6** − **4**)'),
      task('confirma-curva', 'confirm', 'Fíjate en «Curvas» y confirma tus **3** cartas.', 'confirm', plan(3, 0, 1, 2), ['confirm']),
      feedback('calor-pagado', 'heat', ({ speed, heatPaid }) =>
        `Pasaste a velocidad ${bold(speed)} y pagaste ${bold(heatPaid)} de calor (**6** − **4**). Esas cartas van al descarte y luego pueden estorbarte en la mano.`,
        { allow: [] }),
    ],
  },
  {
    title: 'Enfriar',
    recap: '«Enfriar marcha» devuelve calor al motor, hasta **3** en marcha **1** y hasta **1** en marcha **2**.',
    steps: [
      task('primera', 'gear', 'Baja a marcha **1** para poder enfriar más calor.', 'gear', 1, ['gear']),
      task('juega-primera', 'hand', 'Elige la primera carta, de **3**, y confirma.', 'confirm', plan(1, 0), ['card-0', 'confirm']),
      task('enfria', 'react-cool', 'Pulsa «Enfriar marcha» para devolver calor de tu mano al motor.', 'react', 'coolGear', ['react-cool']),
      feedback('calor-recuperado', 'heat', ({ cooled, engine }) =>
        `Devolviste ${bold(cooled)} de calor al motor. Ahora tienes ${bold(engine)} disponible.`, { allow: [] }),
    ],
  },
  {
    title: 'Rebufo',
    autoFinishReact: true,
    skipAIReactions: true,
    recap: 'Junto a un coche o justo detrás, el rebufo te da hasta **2** casillas sin subir la velocidad en esta carrera. Se decide antes de revisar las curvas y solo está disponible si las casillas extra te dejan antes de la meta.',
    steps: [
      task('alcanza-sombra', 'hand', 'En marcha **1**, juega la primera carta, de **3**, y confirma para alcanzar a Sombra.',
        'confirm', plan(1, 0)),
      task('toma-rebufo', 'slip-yes', 'En una casilla caben **2** coches y quedaste junto a Sombra. Pulsa «Usar rebufo +**2**».', 'slip', true),
      feedback('rebufo-tomado', 'my-car', ({ slipGain, speed, heatPaid }) =>
        `El rebufo te dio ${bold(slipGain)} casillas. Cruzaste la curva de límite **4** a velocidad ${bold(speed)} y pagaste ${bold(heatPaid)} de calor.`),
    ],
  },
  {
    title: 'Impulso',
    recap: 'El impulso gasta **1** de calor para sumar la velocidad de una carta básica.',
    steps: [
      task('prepara-impulso', 'hand', 'En marcha **1**, juega la primera carta, de **2**, y confirma.', 'confirm', plan(1, 0)),
      task('impulsate', 'react-boost', 'Pulsa «Impulso · **1** calor» y ve qué carta básica sale del mazo.', 'react', 'boost'),
      feedback('impulso-revelado', 'preview', ({ boostCard, speed, reactionHeat }) =>
        `Pagaste ${bold(reactionHeat)} de calor y salió una carta de ${bold(boostCard)}. Tu velocidad subió a ${bold(speed)}.`),
    ],
  },
  {
    title: 'Adrenalina',
    recap: 'El último coche al inicio de la ronda recibe adrenalina, o los **2** últimos si la carrera es de **5** coches o más. En el mismo turno puedes sumar **1** casilla y **1** de velocidad, y también enfriar **1** de calor.',
    steps: [
      task('juega-desde-atras', 'hand', 'Vas al final del grupo. En marcha **1**, juega la primera carta, de **2**, y confirma.',
        'confirm', plan(1, 0)),
      task('usa-adrenalina', 'react-adrenaline', 'Pulsa «Adrenalina +**1**» para sumar **1** casilla y **1** de velocidad.', 'react', 'adrenaline', ['react-adrenaline']),
      task('enfria-adrenalina', 'react-adrenaline-cool', 'Avanzaste **1** casilla más. Ahora pulsa «Enfriar adrenalina» en el mismo turno.', 'react', 'coolAdrenaline', ['react-adrenaline-cool']),
      feedback('adrenalina-usada', 'preview', ({ cooled, speed }) =>
        `Subiste a velocidad ${bold(speed)} y devolviste ${bold(cooled)} de calor al motor. Puedes usar las dos acciones en el mismo turno.`),
    ],
  },
  {
    title: 'Estrés',
    recap: 'Cada carta de estrés revela una carta básica de **1** a **4** de tu mazo al jugarse.',
    steps: [
      task('juega-estres', 'card-0', 'En marcha **1**, juega la primera carta, de estrés, y confirma.', 'confirm', plan(1, 0)),
      feedback('estres-revelado', 'preview', ({ speed, distance }) =>
        `El estrés reveló una carta básica de ${bold(speed)} y avanzaste ${bold(distance)} casillas. Hasta revelar, solo sabes que puede salir de **1** a **4**.`),
    ],
  },
  {
    title: 'Trompo',
    autoFinishReact: true,
    recap: 'Si el calor no alcanza, gastas todo el que te queda, paras antes de la curva y bajas a marcha **1**. Tomas **1** carta de estrés si ibas en marcha **1** o **2**, o **2** si ibas en **3** o **4**, según la reserva.',
    steps: [
      task('demasiado-rapido', 'hand', 'En marcha **3**, juega las primeras **3** cartas (**5**, **2** y **2**) y confirma. Vas a velocidad **9** hacia la curva de la casilla **23**, con límite de **5**.',
        'confirm', plan(3, 0, 1, 2)),
      feedback('trompo', 'my-car', ({ position, heatPaid, gear, stressGained }) =>
        `La curva pedía **4** de calor (**9** − **5**), así que gastaste el ${bold(heatPaid)} que te quedaba y paraste en la casilla ${bold(position)}. Bajaste a marcha ${bold(gear)} y recibiste ${bold(stressGained)} cartas de estrés.`,
        { nextLabel: 'Reintentar', retry: true }),
      task('plan-seguro', 'hand', 'Desde el mismo punto, en marcha **3**, juega las **3** cartas de **1** y confirma.',
        'confirm', plan(3, 3, 4, 5)),
      feedback('curva-segura', 'heat', ({ speed, heatPaid, position }) =>
        `A velocidad ${bold(speed)} cruzaste la curva de la casilla ${bold(position)}, con límite de **5**. Pagaste ${bold(heatPaid)} de calor.`),
    ],
  },
  {
    title: 'Saltar dos marchas',
    recap: 'Saltar **2** marchas cuesta **1** de calor del motor al confirmar.',
    steps: [
      task('salta-a-tercera', 'gear', 'Pasa de marcha **1** a marcha **3** en un solo movimiento.', 'gear', 3, ['gear']),
      task('confirma-salto', 'hand', 'Elige las primeras **3** cartas y confirma para hacer el salto.',
        'confirm', plan(3, 0, 1, 2), ['card-0', 'card-1', 'card-2', 'confirm']),
      feedback('calor-del-salto', 'heat', ({ shiftHeat }) =>
        `Saltaste **2** marchas y pagaste ${bold(shiftHeat)} de calor al confirmar.`, { allow: [] }),
    ],
  },
  {
    title: 'Mano bloqueada',
    recap: 'Si te faltan cartas jugables para la marcha elegida, juega todas las que tengas y completa con calor. Te quedas en tu casilla y bajas a marcha **1**.',
    steps: [
      task('mano-bloqueada', 'hand', 'Solo tienes **2** cartas jugables en marcha **3**. Selecciona las primeras **3** para completar con calor y confirma.',
        'confirm', plan(3, 0, 1, 2)),
      feedback('sin-movimiento', 'my-car', ({ position, gear }) =>
        `Tu mano estaba bloqueada y jugaste calor para completar el turno. Te quedaste en la casilla ${bold(position)} y bajaste a marcha ${bold(gear)}.`),
    ],
  },
  {
    title: 'Terminar reacción',
    recap: 'Al terminar la reacción, se ofrece el rebufo si está disponible y luego se revisan las curvas.',
    steps: [
      task('termina-reaccion', 'finish-react', 'Pulsa «Terminar reacción» para cerrar esta parte del turno.',
        'react', 'finishReact', ['finish-react']),
      feedback('reaccion-terminada', 'phase',
        'Terminaste la reacción y pasaste al descarte. Si hay rebufo disponible, lo decides antes de revisar curvas.', { allow: [] }),
    ],
  },
  {
    title: 'Descartar',
    recap: 'Puedes descartar cartas de velocidad. Al terminar el turno robas hasta tener **7** cartas, y conservas las de calor y estrés.',
    steps: [
      task('descarta-velocidad', 'hand', 'Selecciona las cartas de velocidad de **1** y **2** en la primera y cuarta posición. Pulsa «Descartar y terminar turno».',
        'discard', [0, 3], ['card-0', 'card-3', 'discard']),
      feedback('mano-repuesta', 'hand', ({ discarded, handSize }) =>
        `Descartaste ${bold(discarded)} cartas de velocidad y volviste a tener ${bold(handSize)} cartas. Las de estrés y calor siguen en tu mano.`,
        { allow: [] }),
    ],
  },
  {
    title: 'Carrera de prueba',
    practice: true,
    recap: 'Antes de confirmar, revisa la velocidad prevista, las curvas y cuánto calor te queda.',
    steps: [
      predict('repaso-marcha', null, 'En marcha **3**, ¿cuántas cartas juegas?', [1, 2, 3], () => 3,
        'la marcha indica cuántas cartas eliges', { optional: true, skipLabel: 'Omitir repaso' }),
      predict('repaso-calor', null, 'Vas a velocidad **5** y la curva de la casilla **36** tiene límite de **2**. ¿Cuánto calor pagas?', [0, 2, 3],
        (state) => Motor.cost(state, { pos: 33 }, 5), 'pagas la diferencia entre tu velocidad y el límite (**5** − **2**)',
        { optional: true, skipLabel: 'Omitir repaso' }),
      predict('repaso-rebufo', null, '¿Cuántas casillas extra te ofrece el rebufo en esta carrera?', [1, 2, 3], slipGain,
        'aquí el rebufo ofrece **2** casillas de movimiento sin sumar velocidad a tus cartas', { optional: true, skipLabel: 'Omitir repaso' }),
      task('corre', null, '', 'finish'),
      feedback('resumen', null, ({ summary }) =>
        `Terminaste en el lugar ${bold(summary.position)}. Gastaste ${bold(summary.heatUsed)} de calor, tomaste ${bold(summary.slipstreams)} ${summary.slipstreams === 1 ? 'rebufo' : 'rebufos'} e hiciste ${bold(summary.spins)} ${summary.spins === 1 ? 'trompo' : 'trompos'}.`,
        { nextLabel: 'Jugar una carrera real' }),
    ],
  },
];

export const LESSONS = lessons.map((lesson, number) => ({ ...lesson, id: LESSON_IDS[number], number }));
export default LESSONS;
