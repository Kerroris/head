# C6 · Tutorial "Aprende jugando": learning design and build contract

Shared by Codex (lessons, scenarios, director, game integration) and Claude Team (coach interface). The Foreman integrates in RaceScreen and HomeScreen.

## 1. Learning strategy

Goal: a new player finishes a practice race able to plan a turn alone and knows why each number on screen moves. Nobody reads a manual: every concept is learned by doing it once in a real engine state, seeing the consequence, and doing it again with less help.

Principles (each lesson follows all of them):
1. **One concept per lesson**, 2-5 steps, under 90 seconds. Never two new ideas in the same step.
2. **Do, then explain.** The coach asks for one concrete action ("Mueve la palanca a 2"), the game resolves it with the real engine, and the coach explains the result with the real numbers of that turn ("Avanzaste 5: 2 + 3").
3. **Predict before you see.** In key lessons the coach asks a quick question before the reveal ("¿Cuántas casillas vas a avanzar?" / "¿Cuánto calor pagarás?"), with 3 options. A wrong answer is answered kindly with the reason, never blocks.
4. **Scaffolding that fades.** Lessons 1-4: spotlight on the one control to use, everything else blocked. Lessons 5-9: spotlight only, other controls usable. Practice race: no spotlight, short hints only when something matters (risk of spin, rebufo available, heat in hand).
5. **Safe failure.** The spin lesson lets the player crash on purpose, explains it, and offers "Reintentar" from the same state.
6. **Immediate, specific feedback** taken from the engine (heat paid, spaces moved, rebufo gained), never generic praise.
7. **Recap and retrieval.** Each lesson ends with a one-line "Recuerda" card; the practice race starts with a 3-question check of the key rules (optional, skippable).
8. **Player in control.** Skip a step or lesson, go back one step, exit and resume later (progress saved), replay any lesson from a lesson list. The glossary is the existing rules text.
9. **Short copy.** Spanish (Mexico), second person, at most 2 sentences per bubble, numbers in bold, the same words the interface uses ("marcha", "calor", "rebufo", "impulso", "adrenalina", "estrés", "trompo").

## 2. Lesson script (in order)

Las 14 lecciones y la carrera de prueba usan el circuito Estados Unidos, de 64 casillas, en una sola vuelta. Las curvas están en las casillas 15, 23, 36, 46 y 63, con límites de 4, 5, 2, 2 y 2 respectivamente. Juegas con Instructora y Sombra. Cada lección tiene su propio escenario determinista y se puede abrir directamente.

| # | Lección | Qué haces | Qué explica la guía |
|---|---|---|---|
| 0 | Bienvenida | Pulsas «Localizar mi coche». | El aro dorado identifica tu coche y los círculos rojos indican los límites de velocidad. |
| 1 | Marcha y cartas | Cambias a segunda, eliges dos cartas, predices la velocidad y confirmas. | La marcha indica cuántas cartas juegas. La suma de las cartas da la velocidad. Cambiar una marcha es gratis. |
| 2 | Orden de la ronda | Observas cómo se resuelve la ronda. | Los coches juegan en el orden fijado al inicio de la ronda. La clasificación indica «Ya movió», «Moviendo» o «Por mover». |
| 3 | Curvas y calor | Planeas cruzar la curva 15 a velocidad 6, predices el calor y confirmas. | Pagas **2** de calor (**6** − **4**). Esas cartas van al descarte. La vista previa vuelve después de responder. |
| 4 | Enfriar | Juegas en primera y pulsas «Enfriar marcha». | Devuelves al motor hasta 3 cartas de calor en primera y hasta 1 en segunda. |
| 5 | Rebufo | Llegas junto a Sombra en la casilla 14 y tomas el rebufo hasta la 16. | El rebufo da dos casillas extra antes de revisar curvas y solo si el avance queda antes de la meta. Cruzas la curva 15 (límite 4) a velocidad 3 y pagas 0 de calor. |
| 6 | Impulso | Pulsas «Impulso · 1 calor». | Pagas un calor, revelas una carta básica y sumas su velocidad. |
| 7 | Adrenalina | Pulsas «Adrenalina +1» y «Enfriar adrenalina» en el mismo turno. | Al inicio de la ronda recibe adrenalina el último coche, o los dos últimos en carreras de cinco coches o más. Puedes sumar una casilla y un punto de velocidad, y también enfriar uno de calor. |
| 8 | Estrés | Juegas una carta de estrés. | Revelas una carta básica de tu mazo, con valor de 1 a 4. |
| 9 | Trompo | En tercera vas a velocidad 9 hacia la curva 23 (límite 5). Tras el trompo, pulsas «Reintentar» y la cruzas a velocidad 3 con 0 de calor. | La curva pide **4** de calor (**9** − **5**). Gastas el **1** disponible, paras en la casilla 22 y bajas a primera. Recibes una carta de estrés si ibas en primera o segunda, o dos si ibas en tercera o cuarta, según la reserva. |
| 10 | Saltar dos marchas | Saltas de primera a tercera, confirmas y llegas a la casilla 12 a velocidad 6. | Pagas 1 de calor al confirmar el salto. La primera curva queda en la casilla 15. |
| 11 | Mano bloqueada | Juegas las cartas disponibles y completas con calor. | Te quedas en tu casilla y bajas a primera. |
| 12 | Terminar reacción | Pulsas «Terminar reacción». | Si hay rebufo, lo decides antes de revisar las curvas. Después pasas al descarte. |
| 13 | Descartar | Seleccionas dos cartas de velocidad y pulsas «Descartar y terminar turno». | Conservas el estrés y el calor en la mano y robas hasta tener siete cartas. |
| 14 | Carrera de prueba | Contestas el repaso opcional y corres una vuelta. | El repaso pregunta cuánto calor cuesta cruzar la curva 36 a velocidad 5 con límite 2 (**5** − **2**). Recibes pistas durante la carrera y un resumen con lugar, calor gastado, rebufos y trompos. |

## 3. Data and code contract

### Codex owns (`src/tutorial/**`, game integration)

- `src/tutorial/scenarios.js`: `buildScenario(lessonId) -> engineState`. Pure and deterministic: `Motor.create({track:0, count:3, humans:1, mode:'sprint', names:[...]}, seededRng(lessonId))`, then set positions, gear, engine heat, hand, deck order and the order of the AI so the lesson's action is legal and produces the scripted result.
- `src/tutorial/lessons.js`: the lesson data:
  ```js
  { id: 'curvas', number: 3, title: 'Curvas y calor', recap: 'Cada punto sobre el límite cuesta 1 de calor.',
    steps: [
      { id: 'limite', kind: 'watch', target: 'corner-15', say: '…', next: 'button' },
      { id: 'tres-cartas', kind: 'do', target: 'hand', say: '…', allow: ['card-0', 'card-1', 'card-2'], await: { type: 'card', value: [0, 1, 2] } },
      { id: 'predice-calor', kind: 'predict', target: 'corner-15', hidePreview: true, question: '¿Cuánto calor pagarás en la curva?', options: [1, 2, 4], answer: (state) => Motor.cost(state, state.players[0], 6) },
      { id: 'confirma-curva', kind: 'do', target: 'confirm', say: '…', allow: ['confirm'], await: { type: 'confirm', value: { gear: 3, cards: [0, 1, 2] } } },
      { id: 'calor-pagado', kind: 'feedback', target: 'heat', say: (ctx) => `Pagaste **${ctx.heatPaid}** de calor (**6** − **4**).` },
    ] }
  ```
  `kind`: `watch` (Siguiente button), `do` (advances when the awaited game event happens), `predict` (3 options, then continues), `feedback` (text built from what happened).
- `src/tutorial/useTutorial.js` (the director): holds lesson and step, receives game events, exposes to the UI:
  ```js
  { active, lesson, step, stepIndex, stepCount, lessonIndex, lessonCount,
    text, target, kind, allow, question, options, hidePreview,
    next(), back(), skipLesson(), restartLesson(), finishPractice(), exit(), answer(option), openLesson(id),
    progress /* { [lessonId]: 'done' } */ }
  ```
  Game events it understands (emitted by the local game in tutorial mode): `gear(value)`, `card(picked ids)`, `confirm(plan)`, `reveal(active, speed)`, `react(action)`, `slip(use)`, `heat(paid)`, `spin`, `discard`, `roundEnd`, `finish`.
- `useTutorialGame` runs the engine from `buildScenario`. Lessons opt into `autoFinishReact`, `skipAIReactions` or `practice`. Scenarios can specify `openingPlan` and `forcedAI`.
- Anchors: add `data-tutorial="<id>"` to existing controls. Ids: `locate`, `board`, `my-car`, `corner-<at>`, `gear`, `hand`, `card-<index>`, `confirm`, `preview` (speed/heat preview), `heat` (heat meter), `phase` (phase strip), `standings`, `react-cool`, `react-adrenaline-cool`, `react-adrenaline`, `react-boost`, `finish-react`, `slip-yes`, `slip-no`, `discard`.
- Progress persisted with the existing storage helper (key under its namespace).
- Node tests: every scenario is a valid engine state; every `do` step's awaited action is legal in its scenario and gives the scripted result (speed, heat, rebufo, spin); every lesson can be completed by a scripted bot in order; predictions match the engine.

### Claude Team owns (`src/components/tutorial/**`)

- `Coach.jsx`: renders from the director object only (no game logic):
  - Spotlight: a dimmed overlay with a rounded cut-out around `[data-tutorial="<target>"]` (getBoundingClientRect, ResizeObserver, scroll and orientation aware, follows the element when the board pans or zooms; if the target is missing, no cut-out and the bubble centres).
  - Blocking: when `allow` is set, clicks outside the allowed targets are blocked and the bubble shakes gently with a hint; when not set, the overlay lets clicks through.
  - Bubble: text with **bold** numbers, progress "Lección 3 de 11 · Paso 2 de 4", buttons Siguiente (watch), Atrás, Saltar lección, Salir; options for `predict`; a short "Recuerda" card at the end of the lesson.
  - Placement: next to the target without covering it; on phones it docks to the top or bottom edge, whichever is away from the target; works in portrait, landscape and desktop; never adds page scroll.
  - Motion: soft spotlight transitions; `prefers-reduced-motion` turns them off.
  - Accessibility: the bubble is a labelled region that receives focus on each step, keyboard (Enter = Siguiente, Escape = Salir with confirmation), announcements go through the game's single aria-live region (use the existing announcer API, do not add another live region).
- `TutorialMenu.jsx`: lesson list with done marks, "Continuar donde me quedé", "Empezar desde el principio".
- Entry on the home screen: an "Aprende a jugar" card or button, and on the first visit a gentle suggestion to try it (dismissible, remembered).
- Styles in `src/components/tutorial/tutorial.css` with the theme tokens of `src/index.css` (brass, steel, rivet, rosso, ember, carbon, ivory).
- A `TutorialPreview` dev harness is not required; build against a mock director object in the component tests or a small Node check.

### Foreman

Mounts the director and the coach in RaceScreen, wires the home entry to start the tutorial game, integrates, captures every lesson in WebKit, commits.

## Implementación

- Monta una sola instancia de `useTutorialGame()` en el componente que coordina Inicio y Carrera. Devuelve `{ tutorial, race, start }`. Envuelve el menú y la carrera con `<TutorialProvider director={tutorial}>`. En los descendientes, `useTutorialDirector()` devuelve ese mismo director. Ambos se importan de `src/tutorial/useTutorial.js`. Si Coach recibe el director como prop, pásale el valor del contexto.
- Usa `start()` para continuar, `start('bienvenida')` para empezar desde el principio o `start(id)` para abrir una lección. El menú puede usar `LESSONS`, `tutorial.openLesson(id)` y `tutorial.progress`.
- Monta RaceScreen con `race={race}` y `key={race.raceId}`. En Cockpit pasa `allowed={race.allowed}`, `tutorialInput={race.tutorialInput}` y `hidePreview={race.hidePreview}`. `allowed` es un `Set` de anclas cuando el paso restringe controles. `tutorialInput` incluye `{ draft: { gear, cards }, onGear, onCard }` y restaura las selecciones al volver o recargar.
- En Board pasa `tutorial={Boolean(race.tutorialInput)}`, `allowed={race.allowed}` y `onTutorialLocate={race.onTutorialLocate}`. En la clasificación de escritorio pasa `data-tutorial={race.tutorialInput ? 'standings' : undefined}`. App pasa el aviso de Coach a `RaceAnnouncer` con la prop `message`; la burbuja se lee al recibir el foco. Para palanca, calor y clasificación, usa el ancla visible del diseño activo.
- El tablero usa la casilla de cada curva del motor para formar su ancla. «Curvas y calor» apunta a `corner-15` (límite 4), y «Trompo» apunta a `corner-23` (límite 5). El repaso de la carrera calcula el calor de la curva 36 (límite 2) con el motor.
- `tutorial.next()` avanza o, cuando `step.skipLabel` dice «Omitir repaso», salta las preguntas restantes. `tutorial.back()` restaura el último paso visitado. `tutorial.restartLesson()` vuelve al primer paso con el escenario inicial. En la explicación del trompo, «Reintentar» usa `tutorial.next()` para abrir el intento seguro con el escenario reconstruido.
- En RaceScreen, cuando `tutorial.active` y `race.state.phase === 'finished'`, llama a `tutorial.finishPractice()` desde un efecto. La llamada es idempotente y la transición del motor ya la aplica al cerrar la última ronda. Aplaza `ResultsScreen` mientras el tutorial esté activo en ese cierre. Conserva el tablero y Coach para mostrar `step.id === 'resumen'` con `step.summary` (`position`, `heatUsed`, `slipstreams`, `spins`). «Jugar una carrera real» llama a `tutorial.next()`, que cierra el tutorial. Si el flujo abre los resultados después del resumen, conserva el estado final de la carrera para esa pantalla.
- El paso y el estado necesarios para reanudar y volver se guardan en `motor-rojo-tutorial-v1` al cambiar de paso, terminar una ronda u ocultar la página. Las partidas guardadas antes del ajuste de curvas reinician «Curvas y calor», «Rebufo», «Trompo» o «Saltar dos marchas» si estabas en una de ellas, y conservan las marcas de progreso. `npm run test:tutorial` verifica los escenarios, la navegación y la frecuencia de escritura con el motor real y almacenamiento simulado.

## Montaje (interfaz del instructor)

Everything lives in `src/components/tutorial/`. No new dependencies; the only existing modules imported are `src/hooks/useLatest.js`, `src/components/Notice.jsx` and `lucide-react`.

| File | Job |
|---|---|
| `Coach.jsx` | Composes the coach over the race: spotlight, scrim, preview mask, step bubble. Imports `tutorial.css`. |
| `CoachBubble.jsx` | The bubble of one visit to a step: progress, copy, prediction options, `do` prompt, "Recuerda", buttons, exit confirmation, compact bar. |
| `TutorialMenu.jsx` | Lesson list with done marks, "Continuar donde me quedé", "Empezar desde el principio". |
| `TutorialEntry.jsx` | "Aprende a jugar" card for the home screen plus the dismissible first-visit suggestion. |
| `BoldText.jsx` | Renders `**n**` as `<strong>` with React elements (never HTML). |
| `coachLayout.js` | Pure: spotlight box, bubble placement (compact bar included), bold parsing, progress copy, skipped-feedback copy, action anchors, `do` prompt mode, pass keys, lesson progress. |
| `anchors.js` | DOM lookups of `[data-tutorial="<id>"]` (first visible copy wins), reachability (enabled, uncovered on screen), reveal inside a scrolling panel. |
| `useTargetTracking.js` | Target rect + viewport: requestAnimationFrame only while a step with a target is active; without a target, one measure plus window resize. |
| `useNaturalHeight.js` | The bubble's natural height (its content child, through a ResizeObserver), never the clipped one. |
| `useControlAvailability.js` | Whether a `do` step's control is reachable (checked twice a second). |
| `usePreviewMask.js` | Box and `aria-hidden` for the `preview` anchor while `step.hidePreview` and no answer. |
| `useCoachBlocker.js` | Stops presses, clicks, keys and wheel turns that act outside `allow` (capture on `document`). |
| `useCoachControls.js` | State per visit (nudges, notices, answer, compact bar, exit confirmation, skip), Escape, focus for the session. |
| `mockDirector.js` | Contract-shaped stand-in for `useTutorial`, used by the check. Not imported by the app. |
| `__checks__/coach.check.mjs` | `node src/components/tutorial/__checks__/coach.check.mjs` |

### Coach

```jsx
import Coach from '../components/tutorial/Coach.jsx';

<Coach director={tutorial} onAnnounce={setCoachMessage} />
```

- `director` (required): the object `useTutorial` returns (section 3 and the contract below). The coach renders nothing while `director.active` is false, so it can stay mounted.
- `onAnnounce(message)` (optional): `message` is `{ id, text }` or `null`. It sends `{ id, text }` when a tap or key is blocked ("Por ahora solo puedes usar lo que está iluminado.") with a new `id` every time, so the same text is announced again; `null` on every visit to a step and once when the session ends. Nothing is sent while the coach is mounted but inactive.
- It renders through a portal into `document.body` (the race sits inside a transformed `<main>`, which would trap `position: fixed`), so it can be mounted anywhere: next to `RaceAnnouncer` in `App.jsx` or inside `RaceScreen`.
- Layers: `z-index: 45`, above the race header (20) and the sound popover (40), below native `<dialog>` (top layer).
- Never adds page scroll: every layer is `position: fixed`, `placeBubble` keeps the bubble inside the viewport with an inner scroll, and "Ir al control" only scrolls the panel that holds the control (never the page or the race `<main>`). Focus moved inside the bubble (Siguiente after a prediction, the exit confirmation) scrolls only the bubble.
- Placement:
  - It is computed from the bubble's natural height (its content, measured once per text and width), never from the clipped height, so it cannot oscillate; each side caps the bubble at the room on that side.
  - On a `do` step it is placed from the control to use (the first anchor of `allow`, target first), not from the spotlight.
  - Phones (portrait and landscape) dock it to the top or bottom edge away from that control; desktop puts it beside the target, else above or below, shortened.
  - When a reachable control leaves less than 120 px on both sides, the bubble collapses to a 64 px bar (progress, one line of copy, "Ver paso", close). "Ver paso" expands it over the control and "Reducir" collapses it again. Other steps may overlap their target at 120 px instead.
  - A target with no part on screen gets no cut-out and the bubble centres.
- Blocking (`allow` set): every press, click, key and wheel turn is checked against the anchor it acts on and stopped before the game sees it.
  - Keys act on the focused element's anchor, except 1-6, which belong to `gear` because the lever listens on `window`; so `+`, `-`, `0` and the arrows do not reach the board.
  - Modifier combinations (Ctrl+0, Ctrl+=, Ctrl+-) are checked against the anchor first: outside an allowed anchor the board's handlers never run, but the browser's own shortcut (page zoom) still does. The same for Ctrl+wheel: page zoom yes, board zoom no.
  - Clicks and keys inside an open `<dialog>` pass, and so do Tab, Escape, modifier keys alone, function keys (`F1`-`F12`) and page keys (`PageUp`, `PageDown`, `Home`, `End`) wherever focus is. Key repeats never nudge.
- `do` steps:
  - A control is reachable when it is enabled (no `disabled`, no `aria-disabled="true"` on it or an ancestor) and its centre is on screen with no game element over it (`elementFromPoint`; the coach's own layers do not count), or it sits in a panel that can scroll it into view.
  - "Ir al control" tries the anchors in order: reveals each control inside its panel and focuses the first one that ends up uncovered on screen. If none does, the step counts as unreachable for that visit.
  - With `allow` set and nothing reachable, the bubble says so and offers "Saltar paso", so a locked step never strands the player. Without `allow` (spotlight only) the whole game is usable, so it only says "Te toca: hazlo en el juego."
  - "Saltar paso" calls `next()` without the awaited play. If the next step is a `feedback`, its copy becomes "Saltaste este paso; aquí tienes la idea clave." followed by the lesson's `recap` (the "Recuerda" card is then not repeated), because its `ctx` numbers never happened. The director still owns any other step that reads `ctx`.
- `step.retry`: the forward button reads `step.nextLabel` («Reintentar») and calls `next()`, which replays the exercise from the same state; there is no second retry button.
- `step.hidePreview`: a blurred plate ("Se revela al contestar") covers `data-tutorial="preview"` and every preview node, also one mounted later, gets `aria-hidden`. Both go away as soon as the player answers, even if the director stays on the step to explain the answer; the director does not need to switch `hidePreview` off.
- State per visit: every arrival at a step (A, B, then A again is three visits) starts with no answer, no nudge, no notice, no exit confirmation and the bar collapsed.
- Focus: the bubble takes focus on every visit; after a prediction, focus goes to Siguiente. Escape opens the exit confirmation from anywhere (a second Escape closes it) unless a `<dialog>` is open or a popover already handled the key. While the tutorial is active the coach remembers the last game element focused; when the session ends (exit, last lesson or unmount) it gives focus back to it one frame later, only if focus was left on `<body>` and the element is still on the page. A restore scheduled by a cleanup that is immediately undone (StrictMode, quick re-entry) is cancelled.
- Reduced motion relies on the global `prefers-reduced-motion` rule in `src/index.css`.
- The Escape handlers of `src/board/BoardControls.jsx` and `src/components/race/RaceDetails.jsx` call `preventDefault()`, so closing a popover never also opens the exit confirmation.

**Announcements.** The step copy needs no live region: the bubble is a non-modal `role="dialog"` with `aria-describedby` on its text and takes focus on every visit, so screen readers read it on arrival. Only notices go through `onAnnounce`, into the existing `RaceAnnouncer` (still the single `aria-live` region). Foreman wiring:

```jsx
// App.jsx
const [coachMessage, setCoachMessage] = useState(null);
<RaceAnnouncer key={race.raceId} race={race} message={coachMessage} />
<Coach director={tutorial} onAnnounce={setCoachMessage} />

// RaceAnnouncer.jsx, inside its existing <div aria-live="polite" className="sr-only">
{message && <p key={message.id}>{message.text}</p>}
```

The `key` remounts the paragraph for every new id, which is what makes a repeated text announced again.

**Director contract assumed by the coach** (from the Codex cross-reviews; outside section 3 until the Foreman confirms each one against the real `useTutorial`):

1. `lesson.id` and `step.id` are stable and unique within the tutorial; the pair names a step.
2. While `active` is true, `lesson` is a non-null object with `id`, `title` and optionally `recap`, and `step` is the current step object.
3. `lessonIndex` and `stepIndex` are 0-based; `lessonCount` and `stepCount` are totals.
4. `text` and `question` are already resolved strings (lesson functions are called by the director); `text` may use `**n**` for bold.
5. `options` (on `predict`) are primitives, not null, with distinct `String(option)` labels; the label is shown and used as the key, and `null` means "not answered".
6. Every action (`next`, `back`, `skipLesson`, `restartLesson`, `exit`, `answer`, `openLesson`) works when called bare, detached from the object, with only its own arguments.
7. `allow` null means nothing is locked; `[]` keeps the overlay open but the race disables every game control; ids in `allow` and `target` are anchor ids of section 3.
8. Open dialogs are always exempt from the lock (rules, exit), and the director does not depend on them being blocked.
9. `answer(option)` either moves on or stays on the step; after an answer `next()` must move on.
10. `next()` also works on `watch` and `feedback` steps, on a `do` step without the awaited play ("Saltar paso"), and from the last step of a lesson into the next lesson.
11. `back()` stays inside a lesson: «Atrás» shows only from the second step of a lesson.
12. The last step of a lesson shows `lesson.recap` in a "Recuerda" card and offers "Repetir lección" (`restartLesson()`); its forward button reads `step.nextLabel` when the script sets one («Jugar una carrera real» on the practice summary), otherwise "Siguiente lección" or "Terminar".
13. `step.retry` true: the forward button shows `step.nextLabel` and calls `next()`; the director replays the exercise from the same state.
14. `step.hidePreview` true on a `predict` step hides the preview until the player answers; the director need not switch it off.
15. Exactly one copy of `data-tutorial="preview"` is visible at a time (others hidden by CSS); all copies get `aria-hidden` while masked.
16. `progress` is `{ [lessonId]: 'done' }`; "Continuar donde me quedé" calls `start()` without an id and resumes the saved step; the menu marks the first lesson not `'done'` as next.
17. Progress copy counts lessons by position: "Lección 1 de 12" is Bienvenida (number 0 in the script); `progressText` in `coachLayout.js` is the one place to change it.

### TutorialMenu

```jsx
import TutorialMenu from '../components/tutorial/TutorialMenu.jsx';

<TutorialMenu lessons={LESSONS} progress={tutorial.progress} onOpenLesson={startLesson} />
```

- `lessons`: `[{ id, title, recap }]` in order, from `src/tutorial/lessons.js`.
- `progress`: `{ [lessonId]: 'done' }` (defaults to `{}`).
- `onOpenLesson(id)`: start that lesson (switch to the tutorial game and call `director.openLesson(id)`).
- It is a `panel` section with its own `<h2>`: place it on the home screen below the entry card, or inside the house `Modal` opened from `TutorialEntry`. Empty `lessons` shows "No hay lecciones disponibles por ahora."

### TutorialEntry

```jsx
import TutorialEntry from '../components/tutorial/TutorialEntry.jsx';
import { countDone } from '../components/tutorial/coachLayout.js';

<TutorialEntry onStart={openTutorial} doneCount={countDone(LESSONS, progress)} lessonCount={LESSONS.length} />
```

- Place it in `HomeScreen.jsx` between `<GridStrip>` and the `<form>`, so a first-time player sees it before the race settings.
- `onStart()`: open the tutorial (the menu, or resume directly). The button reads "Empezar tutorial", "Continuar tutorial" or "Repasar lecciones" from the counts.
- The first-visit suggestion shows while nothing is done and it was not dismissed; dismissing it or pressing the button stores `motor-rojo-tutorial-hint-v3` in `localStorage` (same namespace as `src/lib/storage.js`). When `storage.js` exports a generic helper, move the two small functions there.

### Cableado en el juego

- `useSession` crea el director con `useTutorialGame()`; mientras `tutorial.active` y no haya sala, la pantalla es la carrera de práctica; si llega una sala, el tutorial se cierra y la sala manda.
- `App` envuelve todo en `TutorialProvider`, monta `<Coach>` sobre la carrera y pasa sus avisos a `RaceAnnouncer` con la prop `message`.
- `RaceScreen` pasa `allowed`, `tutorialInput` y `hidePreview` a `Cockpit`, el ancla `standings`, llama `finishPractice()` al terminar y no muestra resultados durante el tutorial.
- La portada muestra `TutorialEntry`; con progreso abre `TutorialMenu` para elegir lección.
- El botón «Salir» del encabezado sale sin confirmar (el progreso se guarda en cada paso) y el bloqueo nunca lo detiene (`data-coach-pass`). La X de la burbuja y Escape piden confirmación; si la burbuja estaba compacta, se expande para mostrarla.
- Una sala gana siempre: si llegan credenciales de sala (unión tardía, invitación), el tutorial se cierra solo. La portada no abre el tutorial mientras `room.busy`.
- «Atrás» solo aparece dentro de una lección (paso > 0). Las preguntas de repaso con `step.optional` muestran `step.skipLabel` («Omitir repaso»).
- «Continuar donde me quedé» llama `start()` sin id para reanudar el paso guardado.
- Pendiente conocido: «Saltar paso» (sin control alcanzable) deja que el director ejecute la jugada esperada; las pistas cambiantes de la carrera de prueba no se anuncian por la región viva.
