// Shapes printed on the road, computed once per track from the geometry (needs a DOM for
// path-based tracks). Coordinates are in the track's own viewBox units.
import { lanePoint, offsetPoint, spacePoint, trackMetrics } from './geometry';

const LABEL_EVERY = 5;
const GRID_ROWS = 5;
const CHEQUER_COLUMNS = 8;

const fmt = (n) => n.toFixed(1);

/** One `d` string with a thin cross line at every space boundary. */
export function spaceTicks(track) {
  const reach = trackMetrics(track).width * 0.46;
  const segments = [];
  for (let i = 0; i < track.length; i += 1) {
    const centre = spacePoint(track, i - 0.5);
    const a = offsetPoint(centre, -reach);
    const b = offsetPoint(centre, reach);
    segments.push(`M${fmt(a.x)} ${fmt(a.y)}L${fmt(b.x)} ${fmt(b.y)}`);
  }
  return segments.join('');
}

/** Space numbers every 5 spaces, outside the road on the right-hand side of travel. */
export function spaceLabels(track) {
  const gap = trackMetrics(track).width * 0.78;
  const labels = [];
  for (let i = 0; i < track.length; i += LABEL_EVERY) {
    const spot = offsetPoint(spacePoint(track, i), gap);
    labels.push({ index: i, x: spot.x, y: spot.y });
  }
  return labels;
}

/** Painted grid boxes: rows at spaces 0 to -4, two cars per row (up to 10 cars). */
export function gridSlots(track) {
  const slots = [];
  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let lane = 0; lane < 2; lane += 1) {
      const point = lanePoint(track, -row, lane);
      slots.push({ key: `${row}-${lane}`, x: point.x, y: point.y, angle: point.angle });
    }
  }
  return slots;
}

/** Chequered start/finish line, half a space before space 0, as small squares. */
export function startLine(track) {
  const { width } = trackMetrics(track);
  const cell = width / CHEQUER_COLUMNS;
  const centre = spacePoint(track, -0.5);
  const radians = (centre.angle * Math.PI) / 180;
  const cells = [];
  for (let column = 0; column < CHEQUER_COLUMNS; column += 1) {
    for (let row = 0; row < 2; row += 1) {
      const across = (column - (CHEQUER_COLUMNS - 1) / 2) * cell;
      const along = (row - 0.5) * cell;
      cells.push({
        key: `${column}-${row}`,
        x: centre.x + centre.nx * across + Math.cos(radians) * along,
        y: centre.y + centre.ny * across + Math.sin(radians) * along,
        isDark: (column + row) % 2 === 0,
      });
    }
  }
  return { cells, cell, angle: centre.angle, label: offsetPoint(centre, width * 1.3) };
}
