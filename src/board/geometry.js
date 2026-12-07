// Board geometry: where every space of a track is drawn.
// Positions come from `track.spaces` when present, otherwise from sampling `track.path`.
// Pure maths first, DOM sampling (an offscreen SVGPathElement) only for path-based tracks.

const SVG_NS = 'http://www.w3.org/2000/svg';
const DEFAULT_VIEWBOX = '0 0 1360 760';
const REFERENCE_WIDTH = 1360;
const REFERENCE_ROAD = 56;
const LANE_RATIO = 0.28;
const ORIGIN = Object.freeze({ x: 0, y: 0, angle: 0, nx: 0, ny: 1 });

/** Space index in [0, length) for any absolute position (negative grid slots, later laps). */
export function wrapSpace(pos, length) {
  return ((pos % length) + length) % length;
}

/** Interpolates two angles in degrees along the shortest turn. */
export function lerpAngle(from, to, t) {
  const turn = wrapSpace(to - from + 180, 360) - 180;
  return from + turn * t;
}

/** Point with its direction in degrees and the unit normal (to the right of travel on screen). */
export function makePoint(x, y, angle) {
  const radians = (angle * Math.PI) / 180;
  return { x, y, angle, nx: -Math.sin(radians), ny: Math.cos(radians) };
}

export function lerpPoint(a, b, t) {
  return makePoint(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, lerpAngle(a.angle, b.angle, t));
}

/** Moves a point along its normal; negative distances go to the other side. */
export function offsetPoint(point, distance) {
  return { x: point.x + point.nx * distance, y: point.y + point.ny * distance };
}

/** `{ x, y, w, h }` of the track coordinate space. */
export function parseViewBox(track) {
  const parts = (track.viewBox || DEFAULT_VIEWBOX).trim().split(/\s+/).map(Number);
  const isValid = parts.length === 4 && parts.every(Number.isFinite) && parts[2] > 0 && parts[3] > 0;
  const [x, y, w, h] = isValid ? parts : DEFAULT_VIEWBOX.split(' ').map(Number);
  return { x, y, w, h };
}

/** Road width and a drawing unit, both scaled from the 1360-wide reference boards. */
export function trackMetrics(track) {
  const unit = parseViewBox(track).w / REFERENCE_WIDTH;
  return { unit, width: REFERENCE_ROAD * unit };
}

function samplerFromSpaces(spaces) {
  const points = spaces.map(([x, y, angle]) => makePoint(x, y, angle));
  return (n) => {
    const index = Math.floor(n);
    const next = points[(index + 1) % points.length];
    return lerpPoint(points[index % points.length], next, n - index);
  };
}

function samplerFromPath(track) {
  if (typeof document === 'undefined') return () => ORIGIN;
  const element = document.createElementNS(SVG_NS, 'path');
  element.setAttribute('d', track.path);
  const total = element.getTotalLength();
  return (n) => {
    const distance = (n / track.length) * total;
    const here = element.getPointAtLength(distance);
    const before = element.getPointAtLength((distance - 1 + total) % total);
    const after = element.getPointAtLength((distance + 1) % total);
    const angle = (Math.atan2(after.y - before.y, after.x - before.x) * 180) / Math.PI;
    return makePoint(here.x, here.y, angle);
  };
}

const samplers = new WeakMap();

function samplerFor(track) {
  if (!samplers.has(track)) {
    const hasSpaces = Array.isArray(track.spaces) && track.spaces.length > 0;
    samplers.set(track, hasSpaces ? samplerFromSpaces(track.spaces) : samplerFromPath(track));
  }
  return samplers.get(track);
}

/** Centre of a space (fractions are allowed: -0.5 is the start line). Wraps around the lap. */
export function spacePoint(track, pos) {
  const n = wrapSpace(pos, track.length);
  const space = track.spaces && track.spaces.length > 0 ? track.spaces.length : track.length;
  return samplerFor(track)((n / track.length) * space);
}

/** Centre of a slot: lane 0 and 1 sit on either side of the centre line (floats blend them). */
export function lanePoint(track, pos, lane) {
  const point = spacePoint(track, pos);
  const side = (lane * 2 - 1) * LANE_RATIO * trackMetrics(track).width;
  const moved = offsetPoint(point, side);
  return makePoint(moved.x, moved.y, point.angle);
}

/** Corner lines: `at` is the first space past the line, so the line sits half a space before it. */
export function cornerMarks(track) {
  return (track.corners || []).map(([at, limit]) => ({
    at,
    limit,
    point: spacePoint(track, at - 0.5),
  }));
}
