// Team colours, indexed by team. They mirror the 10 `Motor.colors` in engine.js.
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

// "Resistencia 1966" colours as hex, because SVG attributes set from JS cannot read the CSS tokens.
// They mirror `--color-*` in index.css (contract C2, section 2).
export const OIL = '#0d0c0b';
export const IVORY = '#efe7d6';
export const ROSSO = '#a8141c';
export const BRASS = '#c99a3e';
export const EMBER = '#ff7a1a';
export const EMBER_GLOW = '#ffb347';
export const ASPHALT = '#26282d';
export const ASPHALT_SHEEN = '#4a4d57';

// Dusk ground colour of each drawn theme; the engine's `land` is a daylight colour.
const NIGHT_LAND = {
  desert: '#2d2518',
  fields: '#1d281d',
  airfield: '#1c2625',
  forest: '#15231a',
  hills: '#1a2419',
  coast: '#14242b',
  street: '#22232a',
};
const FALLBACK_LAND = '#1b2420';

// Board silhouette of each team, echoing its car portrait (see CarBody SHAPES); same order as TEAM_COLORS.
const TEAM_SHAPES = [
  'prototype', // red: V12 prototype
  'longnose', // blue: V8 endurance coupé
  'prototype', // yellow: mid-engine GT
  'barchetta', // green: open sports racer
  'longtail', // purple: long-tail coupé
  'barchetta', // orange: big-engine open sports racer
  'short', // silver: small rear-engine coupé
  'longnose', // black: GT berlinetta
];

/** Silhouette name for a team; teams without a dedicated silhouette use the prototype. */
export const carShape = (team) => TEAM_SHAPES[team] || 'prototype';

/** Colour of a team; wraps when there are more teams than colours in the supplied palette. */
export function teamColor(team, palette = TEAM_COLORS) {
  return palette[((team % palette.length) + palette.length) % palette.length];
}

/** Dark ground colour under the scenery of this track. */
export function nightLand(track) {
  return NIGHT_LAND[track.theme] || FALLBACK_LAND;
}

// WCAG 2 relative luminance of a #rrggbb colour.
function luminance(hex) {
  const linear = (start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(1) + 0.7152 * linear(3) + 0.0722 * linear(5);
}

/** WCAG 2 contrast ratio between two #rrggbb colours (1 to 21). */
export function contrastRatio(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Oil or ivory, whichever has the higher WCAG contrast on the given #rrggbb background. */
export function readableInk(hex) {
  return contrastRatio(OIL, hex) >= contrastRatio(IVORY, hex) ? OIL : IVORY;
}
