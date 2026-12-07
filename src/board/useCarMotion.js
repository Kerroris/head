import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { animate } from 'framer-motion';
import { lanePoint } from './geometry';
import { planMoves, readCars, spinningIds } from './moves';

const mix = (from, to, t) => from + (to - from) * t;

/**
 * Drives the car nodes of the board without re-rendering on every frame.
 * Pass `bind(id)` to a `Car` (`{ groupRef, bodyRef }`); when `state` changes, cars whose slot
 * changed glide through every space, one after another in `state.order`. First paint, a new
 * track and reduced motion place the cars directly.
 * shortcut: a state that arrives mid-animation restarts from the previous target, not from the
 * point on screen; upgrade by reading the displayed position before stopping.
 */
export default function useCarMotion({ state, track, reducedMotion }) {
  const nodes = useRef(new Map());
  const binders = useRef(new Map());
  const running = useRef(new Map());
  const shown = useRef({ trackId: null, cars: new Map() });

  const bind = useCallback((id) => {
    if (!binders.current.has(id)) {
      const setNode = (key) => (element) => {
        const entry = nodes.current.get(id) || {};
        nodes.current.set(id, { ...entry, [key]: element });
      };
      binders.current.set(id, { groupRef: setNode('group'), bodyRef: setNode('body') });
    }
    return binders.current.get(id);
  }, []);

  useLayoutEffect(() => {
    const stopAll = () => {
      running.current.forEach((controls) => controls.stop());
      running.current.clear();
    };

    const place = (id, pos, lane, spin = 0) => {
      const entry = nodes.current.get(id);
      if (!entry?.group || !entry.body) return;
      const point = lanePoint(track, pos, lane);
      entry.group.setAttribute('transform', `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)})`);
      entry.body.setAttribute('transform', `rotate(${(point.angle + spin).toFixed(1)})`);
    };

    const remember = (id, controls) => running.current.set(id, controls);

    const slide = (move, delayMs, onDone) =>
      animate(0, 1, {
        duration: move.moveMs / 1000,
        delay: delayMs / 1000,
        ease: 'linear',
        onUpdate: (t) => place(move.id, mix(move.from, move.to, t), mix(move.laneFrom, move.laneTo, t)),
        onComplete: onDone,
      });

    const spin = (move, atPos, atLane, delayMs, onDone) =>
      animate(0, 360, {
        duration: move.spinMs / 1000,
        delay: delayMs / 1000,
        ease: 'easeOut',
        onUpdate: (degrees) => place(move.id, atPos, atLane, degrees),
        onComplete: () => {
          place(move.id, atPos, atLane);
          onDone();
        },
      });

    const run = (move) => {
      const done = () => running.current.delete(move.id);
      const start = move.delayMs;
      if (move.spin === 'before') {
        const afterSpin = () => remember(move.id, slide(move, 0, done));
        remember(move.id, spin(move, move.from, move.laneFrom, start, afterSpin));
      } else if (move.spin === 'after') {
        const afterSlide = () => remember(move.id, spin(move, move.to, move.laneTo, 0, done));
        remember(move.id, slide(move, start, afterSlide));
      } else {
        remember(move.id, slide(move, start, done));
      }
    };

    stopAll();
    const next = readCars(state);
    const sameTrack = shown.current.trackId === track.id;
    const moves = sameTrack && !reducedMotion
      ? planMoves(shown.current.cars, next, state.order || [], spinningIds(state))
      : [];
    const moving = new Map(moves.map((move) => [move.id, move]));
    const previous = shown.current.cars;

    next.forEach((slot, id) => {
      const move = moving.get(id);
      if (move) place(id, previous.get(id).pos, previous.get(id).lane);
      else place(id, slot.pos, slot.lane);
    });
    moves.forEach(run);
    shown.current = { trackId: track.id, cars: next };
  }, [state, track, reducedMotion]);

  useEffect(() => () => {
    running.current.forEach((controls) => controls.stop());
    running.current.clear();
  }, []);

  return bind;
}
