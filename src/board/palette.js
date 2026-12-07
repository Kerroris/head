// Team colours, indexed by player id. The first 8 mirror `Motor.colors` in engine.js.
export const TEAM_COLORS = [
  '#df4537', // red
  '#397fca', // blue
  '#e4b53b', // yellow
  '#45935b', // green
  '#8359aa', // purple
  '#ed853d', // orange
  '#d2d9dc', // silver
  '#20272d', // black
  '#2a9d9f', // teal
  '#d9709f', // pink
];

const INK = '#20272d';
const PAPER = '#f7f0dc';

/** Colour of the car with this id; wraps when there are more ids than colours. */
export function teamColor(id, palette = TEAM_COLORS) {
  return palette[((id % palette.length) + palette.length) % palette.length];
}

/** Ink or paper colour, whichever reads better on top of the given #rrggbb background. */
export function readableInk(hex) {
  const channel = (start) => parseInt(hex.slice(start, start + 2), 16);
  const luminance = 0.299 * channel(1) + 0.587 * channel(3) + 0.114 * channel(5);
  return luminance > 150 ? INK : PAPER;
}
