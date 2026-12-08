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
- En Board pasa `tutorial={Boolean(race.tutorialInput)}`, `allowed={race.allowed}` y `onTutorialLocate={race.onTutorialLocate}`. En la clasificación de escritorio pasa `data-tutorial={race.tutorialInput ? 'standings' : undefined}`. RaceAnnouncer recibe la misma `race` y anuncia su `tutorialAnnouncement`. Para palanca, calor y clasificación, usa el ancla visible del diseño activo.
- El tablero usa la casilla de cada curva del motor para formar su ancla. «Curvas y calor» apunta a `corner-15` (límite 4), y «Trompo» apunta a `corner-23` (límite 5). El repaso de la carrera calcula el calor de la curva 36 (límite 2) con el motor.
- `tutorial.next()` avanza o, cuando `step.skipLabel` dice «Omitir repaso», salta las preguntas restantes. `tutorial.back()` restaura el último paso visitado. `tutorial.restartLesson()` vuelve al primer paso con el escenario inicial. En la explicación del trompo, «Reintentar» usa `tutorial.next()` para abrir el intento seguro con el escenario reconstruido.
- En RaceScreen, cuando `tutorial.active` y `race.state.phase === 'finished'`, llama a `tutorial.finishPractice()` desde un efecto. La llamada es idempotente y la transición del motor ya la aplica al cerrar la última ronda. Aplaza `ResultsScreen` mientras el tutorial esté activo en ese cierre. Conserva el tablero y Coach para mostrar `step.id === 'resumen'` con `step.summary` (`position`, `heatUsed`, `slipstreams`, `spins`). «Jugar una carrera real» llama a `tutorial.next()`, que cierra el tutorial. Si el flujo abre los resultados después del resumen, conserva el estado final de la carrera para esa pantalla.
- El paso y el estado necesarios para reanudar y volver se guardan en `motor-rojo-tutorial-v1` al cambiar de paso, terminar una ronda u ocultar la página. Las partidas guardadas antes del ajuste de curvas reinician «Curvas y calor», «Rebufo», «Trompo» o «Saltar dos marchas» si estabas en una de ellas, y conservan las marcas de progreso. `npm run test:tutorial` verifica los escenarios, la navegación y la frecuencia de escritura con el motor real y almacenamiento simulado.
