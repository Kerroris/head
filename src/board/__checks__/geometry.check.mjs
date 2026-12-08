// Plain-node self-check for the pure board maths: node src/board/__checks__/geometry.check.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lanePoint, spacePoint, wrapSpace, lerpAngle, trackMetrics } from '../geometry.js';
import { planMoves } from '../moves.js';

const near = (a, b, label) => assert.ok(Math.abs(a - b) < 1e-6, `${label}: ${a} !== ${b}`);

const square = {
  id: 'square',
  length: 4,
  viewBox: '0 0 1360 760',
  spaces: [[0, 0, 0], [100, 0, 90], [100, 100, 180], [0, 100, 270]],
};

assert.equal(wrapSpace(-1, 4), 3);
assert.equal(wrapSpace(-4, 4), 0);
assert.equal(wrapSpace(9, 4), 1);
near(lerpAngle(350, 10, 0.5), 360, 'angle across 0');
near(lerpAngle(10, 350, 0.5), 0, 'angle back across 0');

assert.deepEqual(
  [spacePoint(square, 4).x, spacePoint(square, 4).y],
  [spacePoint(square, 0).x, spacePoint(square, 0).y],
);
assert.equal(spacePoint(square, -1).y, 100);
near(spacePoint(square, 0.5).x, 50, 'midpoint x');
near(spacePoint(square, -0.5).y, 50, 'wrapped midpoint y');

const road = trackMetrics(square).width;
near(lanePoint(square, 0, 0).y, -0.28 * road, 'lane 0 offset');
near(lanePoint(square, 0, 1).y, 0.28 * road, 'lane 1 offset');
near(lanePoint(square, 0, 0.5).y, 0, 'lane blend');

const before = new Map([[0, { pos: 5, lane: 0 }], [1, { pos: 3, lane: 0 }], [2, { pos: 7, lane: 1 }]]);
const after = new Map([[0, { pos: 9, lane: 0 }], [1, { pos: 8, lane: 1 }], [2, { pos: 4, lane: 0 }]]);
const moves = planMoves(before, after, [1, 0, 2], []);
assert.deepEqual(moves.map((m) => m.id), [1, 0, 2], 'moves follow state.order');
assert.equal(moves[0].delayMs, 0);
assert.equal(moves[1].delayMs, moves[0].totalMs);
assert.equal(moves[2].spin, 'before', 'a car that goes back spins first');
assert.equal(planMoves(before, before, [], []).length, 0, 'no change, no move');
const spun = planMoves(before, before, [], [1]);
assert.equal(spun.length, 1, 'a spin on the spot is still planned');
assert.equal(spun[0].moveMs, 0, 'and only the spin is animated');
assert.equal(spun[0].spin, 'after');

// Community boards: one centre per space, no repeated or runaway gaps, a car that fits its space.
const Motor = createRequire(import.meta.url)('../../../engine.js');
for (const track of Motor.tracks.filter((t) => t.spaces)) {
  assert.equal(track.spaces.length, track.length, `${track.id}: one entry per space`);
  const gaps = track.spaces.map(([x, y], i) => {
    const [nx, ny] = track.spaces[(i + 1) % track.length];
    return Math.hypot(x - nx, y - ny);
  });
  assert.ok(Math.min(...gaps) > 20, `${track.id}: spaces too close (${Math.min(...gaps).toFixed(1)})`);
  assert.ok(Math.max(...gaps) < 110, `${track.id}: gap too wide (${Math.max(...gaps).toFixed(1)})`);
  const { carScale, width } = trackMetrics(track);
  assert.ok(carScale >= 0.5 && carScale <= 1.3, `${track.id}: car scale ${carScale}`);
  assert.ok(width > 30 && width < 90, `${track.id}: road width ${width}`);
  const last = lanePoint(track, track.length - 1, 0);
  const first = lanePoint(track, track.length, 0);
  assert.ok(Math.hypot(last.x - first.x, last.y - first.y) < 110, `${track.id}: lap wraps smoothly`);
}

console.log('geometry.check: ok');
