// Pure logic of the tutorial coach: spotlight box, bubble placement, **bold** markup, progress copy,
// the `do` prompt and the keys the lock lets through. No DOM access, so __checks__/coach.check.mjs
// runs it in plain Node.

export const VIEWPORT_MARGIN = 8;
export const TARGET_GAP = 12;
export const SPOTLIGHT_PADDING = 6;
export const BUBBLE_WIDTH = 360;
export const LANDSCAPE_BUBBLE_WIDTH = 440;
// Below this height the bubble scrolls inside; it only overlaps a target that leaves less room.
export const MIN_BUBBLE_HEIGHT = 120;
// The collapsed bar (progress, one line of copy, expand button): mirrors .coach-bubble[data-compact].
export const COMPACT_HEIGHT = 64;

// Mirrors the phone breakpoints of src/index.css and LANDSCAPE_QUERY in src/components/Cockpit.jsx.
const PHONE_MAX_WIDTH = 767;
const LANDSCAPE_PHONE_MAX_HEIGHT = 500;
const LANDSCAPE_PHONE_MAX_WIDTH = 1023;

// Preferred sides on desktop, in order; the first one where the whole bubble fits wins.
const FLOAT_SIDES = ['top', 'bottom', 'right', 'left'];
const BOLD_MARK = '**';
// Keys that never act on a game control: moving focus, leaving, modifiers, function keys and page
// scrolling (a locked panel may still be read).
const PASS_KEYS = new Set([
  'Tab', 'Escape', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'PageUp', 'PageDown', 'Home', 'End',
]);
const FUNCTION_KEY = /^F\d+$/;

const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));

/** 'portrait-phone' | 'landscape-phone' | 'desktop', with the same limits as the race layout CSS. */
export function layoutKind({ width, height }) {
  const isLandscapePhone = width > height
    && height <= LANDSCAPE_PHONE_MAX_HEIGHT
    && width <= LANDSCAPE_PHONE_MAX_WIDTH;
  if (isLandscapePhone) return 'landscape-phone';
  return width <= PHONE_MAX_WIDTH ? 'portrait-phone' : 'desktop';
}

function clipToViewport(box, viewport) {
  const left = Math.max(0, box.left);
  const top = Math.max(0, box.top);
  const right = Math.min(viewport.width, box.left + box.width);
  const bottom = Math.min(viewport.height, box.top + box.height);
  if (right <= left || bottom <= top) return null;
  return { left, top, width: right - left, height: bottom - top };
}

/** The smallest box holding both spots; either may be null. */
export function unionRect(a, b) {
  if (!a || !b) return a ?? b ?? null;
  const left = Math.min(a.left, b.left);
  const top = Math.min(a.top, b.top);
  const right = Math.max(a.left + a.width, b.left + b.width);
  const bottom = Math.max(a.top + a.height, b.top + b.height);
  return { left, top, width: right - left, height: bottom - top };
}

/**
 * The cut-out around a target: the part of its rect on screen, grown by `padding`, clipped again.
 * Null when there is no target or none of it is on screen (the padding never lights an off-screen
 * target), so the coach treats it as missing.
 */
export function spotlightRect(rect, viewport, padding = SPOTLIGHT_PADDING) {
  const visible = rect ? clipToViewport(rect, viewport) : null;
  if (!visible) return null;
  const grown = {
    left: visible.left - padding,
    top: visible.top - padding,
    width: visible.width + 2 * padding,
    height: visible.height + 2 * padding,
  };
  return clipToViewport(grown, viewport);
}

function centred(viewport, bubbleHeight) {
  const width = Math.min(BUBBLE_WIDTH, viewport.width - 2 * VIEWPORT_MARGIN);
  const maxHeight = viewport.height - 2 * VIEWPORT_MARGIN;
  const height = Math.min(bubbleHeight, maxHeight);
  return {
    placement: 'center',
    top: Math.max(VIEWPORT_MARGIN, (viewport.height - height) / 2),
    left: Math.max(VIEWPORT_MARGIN, (viewport.width - width) / 2),
    width,
    maxHeight,
    isCompact: false,
    isCramped: false,
  };
}

const centredLeft = (spot, viewport, width) => clamp(
  spot.left + spot.width / 2 - width / 2,
  VIEWPORT_MARGIN,
  viewport.width - VIEWPORT_MARGIN - width,
);

// Above or below the target, on the roomier side, no taller than that room. Under the readable
// minimum a step whose target must stay usable (`keepClear`) is cramped: it collapses to a compact bar
// unless the player expanded it; any other step may overlap its target. `isDocked` pins the bubble
// to the screen edge instead of the target.
function aboveOrBelow(spot, viewport, bubbleHeight, { width, left, isDocked, keepClear, isExpanded }) {
  const bottom = spot.top + spot.height;
  const roomAbove = spot.top - TARGET_GAP - VIEWPORT_MARGIN;
  const roomBelow = viewport.height - bottom - TARGET_GAP - VIEWPORT_MARGIN;
  const isAbove = roomAbove >= roomBelow;
  const room = Math.max(roomAbove, roomBelow);
  const isCramped = keepClear && room < MIN_BUBBLE_HEIGHT;
  const isCompact = isCramped && !isExpanded;
  const fullHeight = viewport.height - 2 * VIEWPORT_MARGIN;
  const maxHeight = isCompact ? COMPACT_HEIGHT : clamp(room, MIN_BUBBLE_HEIGHT, fullHeight);
  const height = Math.min(bubbleHeight, maxHeight);
  const lowestTop = viewport.height - VIEWPORT_MARGIN - height;
  const edgeTop = isAbove ? VIEWPORT_MARGIN : lowestTop;
  const besideTop = isAbove ? spot.top - TARGET_GAP - height : bottom + TARGET_GAP;
  return {
    placement: (isDocked ? 'dock-' : '') + (isAbove ? 'top' : 'bottom'),
    top: clamp(isDocked ? edgeTop : besideTop, VIEWPORT_MARGIN, lowestTop),
    left,
    width,
    maxHeight,
    isCompact,
    isCramped,
  };
}

// Each side with its position and the room it leaves (gap to the target and screen margin taken).
function sideCandidate(side, spot, viewport, size) {
  const right = spot.left + spot.width;
  const bottom = spot.top + spot.height;
  const centreX = spot.left + spot.width / 2 - size.width / 2;
  const centreY = spot.top + spot.height / 2 - size.height / 2;
  const fullHeight = viewport.height - 2 * VIEWPORT_MARGIN;
  const candidates = {
    top: { top: spot.top - TARGET_GAP - size.height, left: centreX, room: spot.top, vertical: true },
    bottom: { top: bottom + TARGET_GAP, left: centreX, room: viewport.height - bottom, vertical: true },
    right: { top: centreY, left: right + TARGET_GAP, room: viewport.width - right, vertical: false },
    left: { top: centreY, left: spot.left - TARGET_GAP - size.width, room: spot.left, vertical: false },
  };
  const { room, vertical, ...position } = candidates[side];
  const free = room - TARGET_GAP - VIEWPORT_MARGIN;
  // Above and below, the bubble may never grow taller than the room on its own side.
  const maxHeight = vertical ? Math.min(free, fullHeight) : fullHeight;
  return { side, ...position, maxHeight, fits: free >= (vertical ? size.height : size.width) };
}

// Desktop: the first side where the whole bubble fits; otherwise above or below, shortened.
function floatNextTo(spot, viewport, bubbleHeight, clearance) {
  const width = Math.min(BUBBLE_WIDTH, viewport.width - 2 * VIEWPORT_MARGIN);
  const size = { width, height: Math.min(bubbleHeight, viewport.height - 2 * VIEWPORT_MARGIN) };
  const fitting = FLOAT_SIDES.map((side) => sideCandidate(side, spot, viewport, size))
    .find((candidate) => candidate.fits);
  if (!fitting) {
    const left = centredLeft(spot, viewport, width);
    return aboveOrBelow(spot, viewport, bubbleHeight, { width, left, isDocked: false, ...clearance });
  }
  return {
    placement: fitting.side,
    top: clamp(fitting.top, VIEWPORT_MARGIN, viewport.height - VIEWPORT_MARGIN - size.height),
    left: clamp(fitting.left, VIEWPORT_MARGIN, viewport.width - VIEWPORT_MARGIN - width),
    width,
    maxHeight: fitting.maxHeight,
    isCompact: false,
    isCramped: false,
  };
}

/**
 * Where the bubble goes: `{ placement, top, left, width, maxHeight, isCompact, isCramped }` in pixels.
 * `spot` is the box to keep clear, the actionable control on `do` steps (null centres the bubble);
 * `bubbleHeight` is the bubble's natural height, never the height its maxHeight clipped, so the
 * result cannot feed back into itself. With `keepClear` (the control must stay usable) and no room the
 * bubble is cramped and collapses to a bar, unless the player expanded it (`isExpanded`). Phones dock
 * it to the edge away from the target; it always stays inside the viewport, so no page scroll.
 */
export function placeBubble({
  spot, viewport, bubbleHeight, keepClear = false, isExpanded = false, kind = layoutKind(viewport),
}) {
  if (!spot) return centred(viewport, bubbleHeight);
  const clearance = { keepClear, isExpanded };
  if (kind === 'desktop') return floatNextTo(spot, viewport, bubbleHeight, clearance);
  const width = kind === 'portrait-phone'
    ? viewport.width - 2 * VIEWPORT_MARGIN
    : Math.min(LANDSCAPE_BUBBLE_WIDTH, viewport.width - 2 * VIEWPORT_MARGIN);
  const left = centredLeft(spot, viewport, width);
  return aboveOrBelow(spot, viewport, bubbleHeight, { width, left, isDocked: true, ...clearance });
}

/**
 * placeBubble below a top band of `inset` px (the app header with «Salir»): the bubble never covers it.
 */
export function placeBelow(inset, { spot, viewport, ...options }) {
  if (!(inset > 0)) return placeBubble({ spot, viewport, ...options });
  const area = { width: viewport.width, height: Math.max(0, viewport.height - inset) };
  const shifted = spot && { ...spot, top: spot.top - inset };
  // The layout follows the whole screen, as the race CSS does; only the free area is smaller.
  const place = placeBubble({ spot: shifted, viewport: area, kind: layoutKind(viewport), ...options });
  return { ...place, top: place.top + inset };
}

/**
 * Splits lesson copy on `**` into `[{ text, bold }]` for React to render as <strong>. An unmatched
 * marker stays as literal text, so a typo in a lesson never swallows the rest of the sentence.
 */
export function parseBold(text) {
  const parts = String(text ?? '').split(BOLD_MARK);
  const hasUnmatchedMark = parts.length % 2 === 0;
  if (hasUnmatchedMark) parts.push(parts.splice(-2).join(BOLD_MARK));
  return parts
    .map((part, index) => ({ text: part, bold: index % 2 === 1 }))
    .filter((segment) => segment.text !== '');
}

/**
 * "Lección 4 de 12 · Paso 2 de 4" from the director's 0-based indexes. Lessons are counted by
 * position, so Bienvenida (number 0 in the script) is lesson 1.
 */
export function progressText({ lessonIndex, lessonCount, stepIndex, stepCount }) {
  const lesson = `Lección ${lessonIndex + 1} de ${lessonCount}`;
  return stepCount > 0 ? `${lesson} · Paso ${stepIndex + 1} de ${stepCount}` : lesson;
}

export const isLastStep = ({ stepIndex, stepCount }) => stepIndex >= stepCount - 1;

export const SKIPPED_FEEDBACK = 'Saltaste este paso; aquí tienes la idea clave.';

/**
 * Whether a step reached through "Saltar paso" must replace its copy: a `feedback` step explains a
 * play that never happened, so its numbers (`ctx`) may be missing.
 */
export const needsSkipFallback = ({ kind }, wasSkipped) => wasSkipped && kind === 'feedback';

/** The copy of a step: the director's text, or after a skipped play the lesson's key idea. */
export function stepCopy(director, wasSkipped) {
  if (!needsSkipFallback(director, wasSkipped)) return director.text;
  const recap = director.lesson?.recap;
  return recap ? `${SKIPPED_FEEDBACK} ${recap}` : SKIPPED_FEEDBACK;
}

/**
 * Anchors where a `do` step's action can happen, the target first when it is one of them. Without
 * `allow` nothing is locked, so the target alone.
 */
/** Whether the lock lets `key` (a KeyboardEvent.key) through wherever focus is. */
export const isPassKey = (key) => PASS_KEYS.has(key) || FUNCTION_KEY.test(key);

/**
 * What a `do` step offers: 'reach' ("Ir al control"), 'skip' ("Saltar paso": the lock leaves no
 * control to use) or 'wait' (no lock and no control to point at: the whole game is usable).
 */
export function doPromptMode({ canReach, isLocked }) {
  if (canReach) return 'reach';
  return isLocked ? 'skip' : 'wait';
}

export function actionAnchors({ allow, target }) {
  if (!allow?.length) return target ? [target] : [];
  return allow.includes(target) ? [target, ...allow.filter((id) => id !== target)] : [...allow];
}

/** Label of the forward button: the last step of a lesson moves to the next one. */
export function nextLabel(director) {
  if (director.step?.nextLabel) return director.step.nextLabel;
  if (!isLastStep(director)) return 'Siguiente';
  return director.lessonIndex >= director.lessonCount - 1 ? 'Terminar' : 'Siguiente lección';
}

export const isLessonDone = (progress, lessonId) => progress?.[lessonId] === 'done';

export const countDone = (lessons, progress) => lessons.filter(({ id }) => isLessonDone(progress, id)).length;

/** The first lesson not done yet, or null when every lesson is done. */
export function resumeLessonId(lessons, progress) {
  return lessons.find(({ id }) => !isLessonDone(progress, id))?.id ?? null;
}
