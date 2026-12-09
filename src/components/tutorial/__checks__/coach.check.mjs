// Plain-node self-check for the coach's pure view logic.
// Run: node src/components/tutorial/__checks__/coach.check.mjs
import assert from 'node:assert/strict';
import {
  BUBBLE_WIDTH,
  COMPACT_HEIGHT,
  SKIPPED_FEEDBACK,
  actionAnchors,
  doPromptMode,
  isPassKey,
  LANDSCAPE_BUBBLE_WIDTH,
  MIN_BUBBLE_HEIGHT,
  TARGET_GAP,
  VIEWPORT_MARGIN,
  countDone,
  layoutKind,
  nextLabel,
  parseBold,
  placeBubble,
  progressText,
  resumeLessonId,
  stepCopy,
  spotlightRect,
  unionRect,
  placeBelow,
} from '../coachLayout.js';
import { MOCK_LESSONS, createMockDirector } from '../mockDirector.js';

const PHONE = { width: 390, height: 844 };
const PHONE_LANDSCAPE = { width: 844, height: 390 };
const DESKTOP = { width: 1440, height: 900 };
const box = (left, top, width, height) => ({ left, top, width, height });
let passed = 0;

function check(name, fn) {
  fn();
  passed += 1;
  console.log('OK ' + name);
}

function assertInside(place, viewport, label) {
  assert.ok(place.top >= VIEWPORT_MARGIN, `${label}: top ${place.top}`);
  assert.ok(place.left >= VIEWPORT_MARGIN, `${label}: left ${place.left}`);
  assert.ok(place.left + place.width <= viewport.width - VIEWPORT_MARGIN, `${label}: right edge`);
  assert.ok(place.maxHeight <= viewport.height - 2 * VIEWPORT_MARGIN, `${label}: max height`);
}

const overlaps = (a, b) => a.left < b.left + b.width && b.left < a.left + a.width
  && a.top < b.top + b.height && b.top < a.top + a.height;

// The bubble as drawn: its measured height, capped by maxHeight.
function assertClear(place, bubbleHeight, target, label) {
  const drawn = { ...place, height: Math.min(bubbleHeight, place.maxHeight) };
  assert.ok(!overlaps(drawn, target), `${label}: the bubble covers the target`);
}

check('layoutKind follows the race layout breakpoints', () => {
  assert.equal(layoutKind(PHONE), 'portrait-phone');
  assert.equal(layoutKind(PHONE_LANDSCAPE), 'landscape-phone');
  assert.equal(layoutKind({ width: 767, height: 1024 }), 'portrait-phone');
  assert.equal(layoutKind({ width: 768, height: 1024 }), 'desktop');
  assert.equal(layoutKind({ width: 1024, height: 480 }), 'desktop');
  assert.equal(layoutKind(DESKTOP), 'desktop');
});

check('spotlightRect pads, clips to the viewport and drops off-screen targets', () => {
  assert.deepEqual(spotlightRect(box(100, 100, 40, 20), DESKTOP), box(94, 94, 52, 32));
  assert.deepEqual(spotlightRect(box(-20, 2, 40, 20), DESKTOP), box(0, 0, 26, 28));
  assert.equal(spotlightRect(box(2000, 100, 40, 20), DESKTOP), null);
  assert.equal(spotlightRect(box(-10, 100, 8, 20), DESKTOP), null, 'the padding must not reach on screen');
  assert.equal(spotlightRect(box(100, 903, 40, 20), DESKTOP), null, 'just below the viewport');
  assert.equal(spotlightRect(null, DESKTOP), null);
});

check('no target: the bubble centres', () => {
  const place = placeBubble({ spot: null, viewport: DESKTOP, bubbleHeight: 200 });
  assert.equal(place.placement, 'center');
  assert.equal(place.left, (DESKTOP.width - BUBBLE_WIDTH) / 2);
  assert.equal(place.top, (DESKTOP.height - 200) / 2);
  assertInside(place, DESKTOP, 'centre');
});

check('portrait phone docks to the edge away from the target', () => {
  const gear = box(10, 700, 200, 100);
  const low = placeBubble({ spot: gear, viewport: PHONE, bubbleHeight: 220 });
  assert.equal(low.placement, 'dock-top');
  assert.equal(low.width, PHONE.width - 2 * VIEWPORT_MARGIN);
  assert.equal(low.maxHeight, gear.top - TARGET_GAP - VIEWPORT_MARGIN);
  assertClear(low, 220, gear, 'dock-top');

  const locate = box(340, 60, 44, 44);
  const high = placeBubble({ spot: locate, viewport: PHONE, bubbleHeight: 220 });
  assert.equal(high.placement, 'dock-bottom');
  assert.equal(high.top, PHONE.height - VIEWPORT_MARGIN - 220);
  assertClear(high, 220, locate, 'dock-bottom');
  assertInside(high, PHONE, 'dock-bottom');
});

check('portrait phone keeps a readable bubble when the target fills the screen', () => {
  const board = box(0, 40, 390, 760);
  const place = placeBubble({ spot: board, viewport: PHONE, bubbleHeight: 400 });
  assert.equal(place.maxHeight, MIN_BUBBLE_HEIGHT);
  assertInside(place, PHONE, 'tall target');
});

check('landscape phone docks above or below, never over the control', () => {
  const gear = box(600, 100, 200, 80);
  const below = placeBubble({ spot: gear, viewport: PHONE_LANDSCAPE, bubbleHeight: 300 });
  assert.equal(below.placement, 'dock-bottom');
  assert.equal(below.width, LANDSCAPE_BUBBLE_WIDTH);
  assert.equal(below.maxHeight, PHONE_LANDSCAPE.height - 180 - TARGET_GAP - VIEWPORT_MARGIN);
  assertClear(below, 300, gear, 'landscape gear');
  assertInside(below, PHONE_LANDSCAPE, 'landscape gear');

  const confirm = box(300, 260, 160, 44);
  const above = placeBubble({ spot: confirm, viewport: PHONE_LANDSCAPE, bubbleHeight: 300 });
  assert.equal(above.placement, 'dock-top');
  assertClear(above, 300, confirm, 'landscape confirm');

  const middle = box(300, 140, 100, 110);
  const tight = placeBubble({ spot: middle, viewport: PHONE_LANDSCAPE, bubbleHeight: 300 });
  assert.equal(tight.maxHeight, MIN_BUBBLE_HEIGHT);
  assertClear(tight, 300, middle, 'landscape middle');
});

check('portrait phone never covers a control in the middle of the screen', () => {
  const hand = box(8, 380, 374, 130);
  const place = placeBubble({ spot: hand, viewport: PHONE, bubbleHeight: 500 });
  assertClear(place, 500, hand, 'portrait hand');
  assertInside(place, PHONE, 'portrait hand');
});

check('desktop floats beside the target without covering it', () => {
  const hand = box(300, 760, 600, 120);
  const above = placeBubble({ spot: hand, viewport: DESKTOP, bubbleHeight: 220 });
  assert.equal(above.placement, 'top');
  assert.equal(above.top, hand.top - TARGET_GAP - 220);
  assert.ok(!overlaps({ ...above, height: 220 }, hand));

  const locate = box(1380, 10, 44, 44);
  const below = placeBubble({ spot: locate, viewport: DESKTOP, bubbleHeight: 220 });
  assert.equal(below.placement, 'bottom');
  assert.equal(below.left, DESKTOP.width - VIEWPORT_MARGIN - BUBBLE_WIDTH, 'clamped to the right edge');
  assert.ok(!overlaps({ ...below, height: 220 }, locate));

  const standings = box(1100, 40, 320, 820);
  const beside = placeBubble({ spot: standings, viewport: DESKTOP, bubbleHeight: 220 });
  assert.equal(beside.placement, 'left');
  assert.ok(!overlaps({ ...beside, height: 220 }, standings));

  const corner = box(700, 420, 40, 40);
  const preferred = placeBubble({ spot: corner, viewport: DESKTOP, bubbleHeight: 220 });
  assert.equal(preferred.placement, 'top', 'with room on every side, above comes first');
  assert.equal(preferred.left, corner.left + corner.width / 2 - BUBBLE_WIDTH / 2, 'centred on the target');
});

check('desktop falls back to the roomier of above and below, shortened to fit', () => {
  const board = box(10, 10, 1420, 700);
  const place = placeBubble({ spot: board, viewport: DESKTOP, bubbleHeight: 260 });
  assert.equal(place.placement, 'bottom');
  assert.equal(place.top, 700 + 10 + TARGET_GAP);
  assert.equal(place.maxHeight, DESKTOP.height - 710 - TARGET_GAP - VIEWPORT_MARGIN);
  assertClear(place, 260, board, 'fallback');
  assertInside(place, DESKTOP, 'fallback');
});

// The coach re-places the bubble on every measure; `measure(place)` is what it reads back.
function settle(spot, viewport, measure, rounds = 6) {
  let height = measure(null);
  const seen = [];
  for (let round = 0; round < rounds; round += 1) {
    const place = placeBubble({ spot, viewport, bubbleHeight: height });
    seen.push(`${place.placement}/${place.maxHeight}/${place.top}`);
    height = measure(place);
  }
  return seen;
}

check('desktop placement converges instead of flipping between 164 and 884 px', () => {
  const NATURAL = 400;
  const wide = box(10, 200, 1420, 520);
  // Old measure: the height the bubble's maxHeight clipped. It flipped "top 180" <-> "top 884".
  const clippedHeight = (place) => (place ? Math.min(NATURAL, place.maxHeight) : NATURAL);
  const clipped = settle(wide, DESKTOP, clippedHeight);
  assert.equal(new Set(clipped.slice(1)).size, 1, `clipped measure oscillates: ${clipped.join(' ')}`);
  // Current measure: the natural height, so placeBubble sees the same input every frame.
  const natural = settle(wide, DESKTOP, () => NATURAL);
  assert.equal(new Set(natural).size, 1, `natural measure oscillates: ${natural.join(' ')}`);
  const place = placeBubble({ spot: wide, viewport: DESKTOP, bubbleHeight: NATURAL });
  assert.equal(place.maxHeight, wide.top - TARGET_GAP - VIEWPORT_MARGIN, 'capped by the room above');
  assertClear(place, NATURAL, wide, 'wide target');
});

check('a do step collapses to a bar instead of covering a large control', () => {
  const hand = box(0, 40, 390, 760);
  const bar = placeBubble({ spot: hand, viewport: PHONE, bubbleHeight: 300, keepClear: true });
  assert.equal(bar.isCompact, true);
  assert.equal(bar.isCramped, true);
  assert.equal(bar.maxHeight, COMPACT_HEIGHT);
  const expanded = placeBubble({
    spot: hand, viewport: PHONE, bubbleHeight: 300, keepClear: true, isExpanded: true,
  });
  assert.equal(expanded.isCompact, false, 'the player asked to read it in full');
  assert.equal(expanded.isCramped, true, 'it can be collapsed again');
  assert.equal(expanded.maxHeight, MIN_BUBBLE_HEIGHT);
  const roomy = box(10, 700, 200, 100);
  const readable = placeBubble({ spot: roomy, viewport: PHONE, bubbleHeight: 300, keepClear: true });
  assert.equal(readable.isCompact, false);
  const wideDesk = box(10, 60, 1420, 780);
  const deskBar = placeBubble({ spot: wideDesk, viewport: DESKTOP, bubbleHeight: 300, keepClear: true });
  assert.equal(deskBar.isCompact, true);
});

check('a skipped play shows the key idea instead of numbers that never happened', () => {
  const director = createMockDirector({ kind: 'feedback', text: 'Pagaste **undefined** de calor.' });
  assert.equal(stepCopy(director, true), `${SKIPPED_FEEDBACK} ${director.lesson.recap}`);
  assert.equal(stepCopy(director, false), director.text);
  const watch = { ...director, kind: 'watch' };
  assert.equal(stepCopy(watch, true), director.text, 'only feedback explains a play');
  assert.equal(stepCopy({ ...director, lesson: { title: 'x' } }, true), SKIPPED_FEEDBACK);
});

check('parseBold turns **markers** into bold segments', () => {
  assert.deepEqual(parseBold('Avanzaste **5**: **2** + 3.'), [
    { text: 'Avanzaste ', bold: false },
    { text: '5', bold: true },
    { text: ': ', bold: false },
    { text: '2', bold: true },
    { text: ' + 3.', bold: false },
  ]);
  assert.deepEqual(parseBold('**9**'), [{ text: '9', bold: true }]);
  assert.deepEqual(parseBold('Sin marcas'), [{ text: 'Sin marcas', bold: false }]);
  assert.deepEqual(parseBold(''), []);
  assert.deepEqual(parseBold(undefined), []);
});

check('parseBold keeps an unmatched marker as text', () => {
  assert.deepEqual(parseBold('Pagaste **2 de calor'), [{ text: 'Pagaste **2 de calor', bold: false }]);
  assert.deepEqual(parseBold('**1** y **2'), [
    { text: '1', bold: true },
    { text: ' y **2', bold: false },
  ]);
  assert.deepEqual(parseBold('<b>x</b> **1**'), [
    { text: '<b>x</b> ', bold: false },
    { text: '1', bold: true },
  ], 'markup stays text, never HTML');
});

check('progress text and button labels follow the director', () => {
  const director = createMockDirector();
  assert.equal(progressText(director), 'Lección 4 de 12 · Paso 2 de 4');
  assert.equal(progressText({ ...director, stepCount: 0 }), 'Lección 4 de 12');
  assert.equal(nextLabel(director), 'Siguiente');
  assert.equal(nextLabel({ ...director, stepIndex: 3 }), 'Siguiente lección');
  assert.equal(nextLabel({ ...director, stepIndex: 3, lessonIndex: 11 }), 'Terminar');
  assert.equal(nextLabel({ ...director, step: { ...director.step, nextLabel: 'Reintentar' } }), 'Reintentar');
});

check('unionRect holds both spots and passes a single one through', () => {
  const a = { left: 10, top: 10, width: 20, height: 20 };
  const b = { left: 40, top: 5, width: 10, height: 10 };
  assert.deepEqual(unionRect(a, b), { left: 10, top: 5, width: 40, height: 25 });
  assert.equal(unionRect(a, null), a);
  assert.equal(unionRect(null, null), null);
});

check('placeBelow keeps the header band free and matches placeBubble without it', () => {
  const viewport = { width: 390, height: 844 };
  const spot = { left: 8, top: 600, width: 374, height: 200 };
  const options = { spot, viewport, bubbleHeight: 300, keepClear: true };
  assert.deepEqual(placeBelow(0, options), placeBubble(options));
  const place = placeBelow(56, options);
  assert(place.top >= 56, 'bubble starts below the header');
  assert(place.top + place.maxHeight <= spot.top, 'and still clears the control');
});

check('actionAnchors lists where a do step can act, target first', () => {
  assert.deepEqual(actionAnchors({ allow: ['hand', 'gear'], target: 'gear' }), ['gear', 'hand']);
  assert.deepEqual(actionAnchors({ allow: ['confirm'], target: 'preview' }), ['confirm']);
  assert.deepEqual(actionAnchors({ allow: null, target: 'locate' }), ['locate']);
  assert.deepEqual(actionAnchors({ allow: [], target: null }), []);
});

check('do prompt: reach the control, skip only under a lock, otherwise wait', () => {
  assert.equal(doPromptMode({ canReach: true, isLocked: true }), 'reach');
  assert.equal(doPromptMode({ canReach: true, isLocked: false }), 'reach');
  assert.equal(doPromptMode({ canReach: false, isLocked: true }), 'skip');
  assert.equal(doPromptMode({ canReach: false, isLocked: false }), 'wait', 'spotlight-only step');
});

check('the lock lets navigation, function and page keys through', () => {
  for (const key of ['Tab', 'Escape', 'F5', 'F12', 'PageUp', 'PageDown', 'Home', 'End', 'Shift']) {
    assert.ok(isPassKey(key), key);
  }
  for (const key of ['+', '-', '0', '3', 'Enter', ' ', 'ArrowLeft', 'F', 'Fx', 'f5']) {
    assert.ok(!isPassKey(key), key);
  }
});

check('lesson progress: done count and where to resume', () => {
  const { progress } = createMockDirector();
  assert.equal(countDone(MOCK_LESSONS, progress), 3);
  assert.equal(resumeLessonId(MOCK_LESSONS, progress), 'curvas');
  assert.equal(resumeLessonId(MOCK_LESSONS, {}), 'bienvenida');
  const allDone = Object.fromEntries(MOCK_LESSONS.map(({ id }) => [id, 'done']));
  assert.equal(resumeLessonId(MOCK_LESSONS, allDone), null);
});

console.log(`${passed} coach checks passed`);
