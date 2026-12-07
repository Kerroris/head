// Pure helpers that describe a card: label, atlas frame and short value.
// Card shape (engine): { type: 'speed' | 'stress' | 'heat', value, upgrade }.

const ATLAS_COLUMNS = 3;
const STRESS_FRAME = 4;
const HEAT_FRAME = 5;

export function cardLabel(card) {
  if (card.type === 'stress') return 'Estrés: revela una carta básica';
  if (card.type === 'heat') return 'Calor: motor forzado';
  return (card.upgrade ? 'Mejora ' : 'Velocidad ') + card.value;
}

export function cardGlyph(card) {
  if (card.type === 'stress') return '+';
  if (card.type === 'heat') return '♨';
  return String(card.value);
}

export function cardKind(card) {
  if (card.type === 'stress') return 'Estrés';
  if (card.type === 'heat') return 'Calor';
  return card.upgrade ? 'Mejora' : 'Velocidad';
}

// Atlas `/assets/card-art.webp` is a 3x2 grid: four speed frames, then stress, then heat.
export function cardArtPosition(card) {
  let frame = Math.max(0, Math.min(3, (card.value || 1) - 1));
  if (card.type === 'stress') frame = STRESS_FRAME;
  if (card.type === 'heat') frame = HEAT_FRAME;
  const column = frame % ATLAS_COLUMNS;
  const row = frame >= ATLAS_COLUMNS ? 100 : 0;
  return (column * 50) + '% ' + row + '%';
}
