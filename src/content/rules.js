// Rules text in Spanish, written from how the engine behaves. Plain strings only (no links).
// Each section is { id, title, paragraphs: string[] }.

export const RULES = [
  {
    id: 'goal',
    title: 'Objetivo',
    paragraphs: [
      'Cruza la línea de meta de la última vuelta antes que los demás. Juegan de 2 a 10 coches; los lugares que ninguna persona ocupa los maneja un piloto automático que usa mazo y motor igual que tú.',
    ],
  },
  {
    id: 'setup',
    title: 'Preparación',
    paragraphs: [
      'Cada coche tiene un mazo de 18 cartas: tres copias de las velocidades 1, 2, 3 y 4, las mejoras iniciales 0 y 5, una carta de calor y tantas cartas de estrés como indique el circuito (normalmente 3). El motor empieza con 6 de calor y la carta de calor del mazo hace 7 en total. Todos empiezan con 7 cartas en la mano.',
      'Parrilla: dos coches por fila en las casillas 0, −1, −2, −3 y −4 detrás de la línea (cinco filas con 10 coches). El orden de salida se sortea.',
      'Hay una reserva de estrés compartida de 37 cartas en total, más 3 por cada coche arriba de 8 (40 con 9 coches, 43 con 10). Cada coche empieza con las del circuito y lo que queda forma la reserva global; si se vacía, un trompo ya no da estrés extra. El modo Resistencia suma 6 cartas a la reserva.',
    ],
  },
  {
    id: 'round',
    title: 'Cómo se juega una ronda',
    paragraphs: [
      '1. Planificación secreta. Todos eligen marcha y cartas a la vez. Nadie ve la jugada de otro hasta que todos confirmen.',
      '2. Revelado. Los coches juegan de adelante hacia atrás. Cada uno mueve tantas casillas como la suma de sus cartas.',
      '3. Reacción. Después de ver tu velocidad puedes enfriar, usar adrenalina o impulsarte, en el orden que quieras.',
      '4. Rebufo y curvas. Si aplica el rebufo decides si lo usas; después se revisan las curvas que cruzaste.',
      '5. Descarte y reposición. Descartas las velocidades que no quieras y robas hasta tener 7 cartas.',
    ],
  },
  {
    id: 'turn-order',
    title: 'Orden del turno',
    paragraphs: [
      'La ronda se resuelve coche por coche, desde el líder hasta el último. Los coches de atrás esperan mientras reaccionas y descartas. El último coche al empezar la ronda recibe adrenalina (los dos últimos si corren 5 o más).',
    ],
  },
  {
    id: 'modes',
    title: 'Modos de juego',
    paragraphs: [
      'Se elige al crear la carrera y se aplica a todos los coches.',
      'Clásico: las reglas de siempre, con las vueltas de la pista. Sprint: una sola vuelta. Resistencia: una vuelta más que la pista (máximo 4), el motor arranca con 1 calor extra y la reserva de estrés tiene 6 cartas más.',
      'Motor al límite: el motor arranca con 2 de calor menos (mínimo 3), así que cada curva duele. Lluvia: cada curva admite 1 de velocidad menos (mínimo 1) y el rebufo da 1 casilla extra.',
    ],
  },
  {
    id: 'gears',
    title: 'Marchas',
    paragraphs: [
      'La marcha (1 a 4) es el número de cartas que juegas. Mantenerla o cambiar una marcha es gratis; saltar dos marchas cuesta 1 calor del motor, que va al descarte. No puedes cambiar más de dos.',
      'Mano bloqueada: si tienes menos cartas jugables que tu marcha, juegas todas las jugables y completas con cartas de calor. Ese turno no avanzas y vuelves a primera.',
    ],
  },
  {
    id: 'stress',
    title: 'Estrés y calor',
    paragraphs: [
      'Una carta de estrés no tiene valor fijo: al revelarla se saca cartas del mazo hasta encontrar una velocidad básica (1 a 4) y se usa su valor. Las mejoras, el calor y otros estreses que salgan por el camino van al descarte.',
      'Las cartas de calor no se juegan. Entran a tu mano cuando pagas calor y salen al enfriar, devolviendo calor al motor.',
    ],
  },
  {
    id: 'react',
    title: 'Reacciones',
    paragraphs: [
      'Enfriar por marcha: en primera devuelves hasta 3 calor de tu mano al motor; en segunda, 1; en tercera y cuarta no se puede. Una vez por turno.',
      'Adrenalina: solo para el último coche al empezar la ronda (los dos últimos si corren 5 o más). Permite avanzar 1 casilla extra, que suma 1 de velocidad, y enfriar 1 calor. Quién la tiene se decide antes de que se mueva el primer coche.',
      'Impulso: pagas 1 calor del motor y revelas una carta básica extra; su valor se suma a tu velocidad. Una vez por turno.',
    ],
  },
  {
    id: 'slipstream',
    title: 'Rebufo',
    paragraphs: [
      'Si al terminar tu movimiento hay otro coche en tu misma casilla o en la casilla de adelante, puedes usar el rebufo: +2 casillas (+3 en el modo Lluvia). No suma velocidad, pero puede hacerte cruzar otra curva.',
      'El rebufo nunca se usa cerca de la meta final: solo si quedan hasta ella más casillas de las que da el rebufo (más de 2, o más de 3 en Lluvia). Así nadie gana la carrera con rebufo.',
    ],
  },
  {
    id: 'curves',
    title: 'Curvas',
    paragraphs: [
      'Cada curva tiene un límite de velocidad. Si cruzas una curva con más velocidad que su límite, pagas 1 calor por cada punto de diferencia.',
      'Si el motor no alcanza, hay trompo: gastas todo el calor que te quede, tu coche se queda justo antes de la curva, vuelves a primera y recibes cartas de estrés (1 si ibas en primera o segunda, 2 en tercera o cuarta) mientras la reserva compartida tenga.',
    ],
  },
  {
    id: 'spaces',
    title: 'Casillas y tráfico',
    paragraphs: [
      'En cada casilla caben dos coches. Puedes adelantar por casillas ocupadas, pero si ambos lugares de tu casilla final están tomados, retrocedes hasta la primera casilla con lugar. El lugar A desempata antes que el B.',
    ],
  },
  {
    id: 'finish',
    title: 'Llegada',
    paragraphs: [
      'Los coches que cruzan la meta final se clasifican al terminar la ronda: gana quien llegó más lejos y, en empate, quien tenga el lugar A. Los demás siguen hasta completar la clasificación.',
    ],
  },
  {
    id: 'online',
    title: 'Juego en línea',
    paragraphs: [
      'El anfitrión crea la sala y comparte el código o el enlace. Antes de iniciar puede transferir el anfitrión a otra persona, y al hacerlo sale de la sala. En la carrera solo ves tu propia mano. Tu asiento queda guardado en este navegador: una vez iniciada la carrera no se puede entrar desde otro dispositivo.',
    ],
  },
];
