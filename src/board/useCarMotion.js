import { useCallback, useContext, useEffect, useLayoutEffect, useRef } from 'react';
import { animate } from 'framer-motion';
import { lanePoint, spacePoint, trackMetrics } from './geometry';
import { loggedSlipstreams, newFinisherIds, newTurnMessages, readTurnEvents } from './fxPlan';
import { newLogLines, planMoves, readCars, spinningIds } from './moves';
import { teamColor } from './palette';
import { carCues, MOVE_EASE, screenPan, slideTiming, slipstreamPass, turnCues } from './soundPlan.js';
import { RaceAudioContext } from '../hooks/useRaceAudio.js';
import { loopBaseGear, playSound, stopSounds } from '../lib/sound.js';
import { gearToRate, rankCarSounds } from '../lib/soundLogic.js';
import { teamOf } from '../lib/team.js';

const mix = (from, to, t) => from + (to - from) * t;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const turnBetween = (from, to) => ((to - from + 540) % 360) - 180;

const LONG_MOVE_SPACES = 8;
const SHAKE_UNITS = 0.45;
const ROLL_LIMIT = 10;
const PUFF_GAP = 20;
const TAIL = 24;
const REAR_WHEELS = [[-13, -8.9], [-13, 8.9]];
const SMOKE_EVERY_MS = 38;
const WIND_EVERY_MS = 34;
const SHADOW = 'translate(3.2 4.6) ';
const CONFETTI_STAGGER_MS = 260;

/** Position (not wrapped) of the last crossing of corner `at` at or before `pos`. */
const cornerBelow = (pos, at, length) => Math.floor((pos - at) / length) * length + at;

/**
 * Drives the car nodes of the board without re-rendering on every frame.
 * Pass `bind(id)` to a `Car` (`{ groupRef, bodyRef, shadowRef }`); when `state` changes, cars whose slot
 * changed glide through every space with one ease over the whole move, one after another in
 * `state.order`. While they move: exhaust puffs, a little body roll in corners, a shake at high speed,
 * wind in the slipstream, smoke and skid marks in a spin, sparks where heat was paid in a corner and
 * confetti for new finishers, all through `fx` (see useParticles); `camera` (see useBoardView) follows
 * the moving car and goes back afterwards. First paint, a new track and reduced motion place the cars
 * directly.
 * shortcut: a state that arrives mid-animation restarts from the previous target, not from the
 * point on screen; upgrade by reading the displayed position before stopping.
 */
export default function useCarMotion({ state, track, meId, reducedMotion, fx, camera, palette }) {
  const playMotorMotion = useContext(RaceAudioContext)?.playMotorMotion;
  const nodes = useRef(new Map());
  const binders = useRef(new Map());
  const running = useRef(new Map());
  const shown = useRef({ trackId: null, cars: new Map(), state: null });
  // Where each car is drawn right now (updated every frame), so a new plan can start from there.
  const visible = useRef(new Map());

  const bind = useCallback((id) => {
    if (!binders.current.has(id)) {
      const setNode = (key) => (element) => {
        const entry = nodes.current.get(id) || {};
        nodes.current.set(id, { ...entry, [key]: element });
      };
      binders.current.set(id, {
        groupRef: setNode('group'),
        bodyRef: setNode('body'),
        shadowRef: setNode('shadow'),
      });
    }
    return binders.current.get(id);
  }, []);

  useLayoutEffect(() => {
    const { carScale } = trackMetrics(track);

    // Stops every running animation except those of the cars in `keep`.
    const stopExcept = (keep) => {
      const hadRunning = running.current.size > 0;
      running.current.forEach((entry, id) => {
        if (keep.has(id)) return;
        entry.controls.stop();
        entry.stopAudio();
        running.current.delete(id);
        nodes.current.get(id)?.group?.classList.remove('is-moving');
      });
      if (hadRunning && running.current.size === 0) camera.release();
    };

    // Writes one frame of a car: its point, heading (plus spin, roll) and its shadow.
    const draw = (id, point, { spin = 0, roll = 0, shake = 0 } = {}) => {
      const entry = nodes.current.get(id);
      if (!entry?.group || !entry.body) return;
      const angle = (point.angle + spin + roll).toFixed(1);
      entry.group.setAttribute('transform', `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)})`);
      entry.body.setAttribute('transform', `rotate(${angle}) translate(0 ${shake.toFixed(2)})`);
      entry.shadow?.setAttribute('transform', `${SHADOW}rotate(${angle})`);
    };

    const place = (id, pos, lane) => {
      visible.current.set(id, { pos, lane });
      draw(id, lanePoint(track, pos, lane));
    };

    const setMoving = (id, isMoving) => nodes.current.get(id)?.group?.classList.toggle('is-moving', isMoving);

    const behind = (point, distance, side = 0) => {
      const radians = (point.angle * Math.PI) / 180;
      return {
        x: point.x - Math.cos(radians) * distance + point.nx * side,
        y: point.y - Math.sin(radians) * distance + point.ny * side,
      };
    };

    // Rear wheel centres of a body turned `degrees`, in board coordinates.
    const wheelsAt = (point, degrees) => {
      const radians = (degrees * Math.PI) / 180;
      return REAR_WHEELS.map(([lx, ly]) => [
        point.x + (Math.cos(radians) * lx - Math.sin(radians) * ly) * carScale,
        point.y + (Math.sin(radians) * lx + Math.cos(radians) * ly) * carScale,
      ]);
    };

    // Per-move state for the effects of one car.
    const makeEffects = (move, isSlipstream) => {
      const memory = { angle: null, roll: 0, puff: null, wheels: null, smokeAt: 0, windAt: 0 };
      const steps = Math.abs(move.to - move.from);

      const skid = (point, degrees) => {
        const wheels = wheelsAt(point, degrees);
        if (memory.wheels) {
          wheels.forEach((now, i) => fx.skid(memory.wheels[i][0], memory.wheels[i][1], now[0], now[1]));
        }
        memory.wheels = wheels;
      };

      return {
        // While sliding along the track.
        slide(point, progress) {
          let roll = 0;
          if (memory.angle !== null) {
            const target = clamp(turnBetween(memory.angle, point.angle) * 1.1, -ROLL_LIMIT, ROLL_LIMIT);
            memory.roll += (target - memory.roll) * 0.3;
            roll = memory.roll;
          }
          memory.angle = point.angle;
          const now = performance.now();
          const shake = steps >= LONG_MOVE_SPACES
            ? SHAKE_UNITS * Math.sin(Math.PI * progress) * Math.sin(now * 0.09)
            : 0;
          const last = memory.puff;
          if (!last || Math.hypot(point.x - last.x, point.y - last.y) >= PUFF_GAP * carScale) {
            [-2.6, 2.6].forEach((side) => {
              const pipe = behind(point, TAIL * carScale, side * carScale);
              fx.puff(pipe.x, pipe.y, point.angle);
            });
            memory.puff = point;
          }
          if (isSlipstream && now - memory.windAt > WIND_EVERY_MS) {
            memory.windAt = now;
            const side = (Math.random() * 2 - 1) * 15 * carScale;
            const start = behind(point, -Math.random() * 14 * carScale, side);
            fx.wind(start.x, start.y, point.angle);
          }
          if (move.spin === 'before') skid(point, point.angle);
          return { roll, shake };
        },
        // While spinning in place.
        spin(point, degrees) {
          const now = performance.now();
          if (now - memory.smokeAt > SMOKE_EVERY_MS) {
            memory.smokeAt = now;
            fx.smoke(point.x, point.y, { count: 2, light: true });
          }
          skid(point, point.angle + degrees);
        },
      };
    };

    const run = (move, isSlipstream, stopAudio, followAudio) => {
      const effects = makeEffects(move, isSlipstream);
      const finish = () => {
        running.current.delete(move.id);
        setMoving(move.id, false);
        if (running.current.size === 0) camera.release();
      };
      const endsAt = performance.now() + move.delayMs + move.totalMs;
      const remember = (controls) => running.current.set(move.id, { controls, move, endsAt, stopAudio });

      const slide = (delayMs, onDone) => {
        setMoving(move.id, true);
        return animate(0, 1, {
          duration: move.moveMs / 1000,
          delay: delayMs / 1000,
          ease: MOVE_EASE,
          onUpdate: (progress) => {
            const pos = mix(move.from, move.to, progress);
            const lane = mix(move.laneFrom, move.laneTo, progress);
            visible.current.set(move.id, { pos, lane });
            const point = lanePoint(track, pos, lane);
            draw(move.id, point, effects.slide(point, progress));
            camera.follow(point);
            followAudio(screenPan(camera.screenX(point)));
          },
          onComplete: () => {
            setMoving(move.id, false);
            onDone();
          },
        });
      };

      const spin = (atPos, atLane, delayMs, onDone) =>
        animate(0, 360, {
          duration: move.spinMs / 1000,
          delay: delayMs / 1000,
          ease: 'easeOut',
          onUpdate: (degrees) => {
            visible.current.set(move.id, { pos: atPos, lane: atLane });
            const point = lanePoint(track, atPos, atLane);
            draw(move.id, point, { spin: degrees });
            effects.spin(point, degrees);
            camera.follow(point);
          },
          onComplete: () => {
            place(move.id, atPos, atLane);
            onDone();
          },
        });

      if (move.spin === 'before') {
        remember(spin(move.from, move.laneFrom, move.delayMs, () => remember(slide(0, finish))));
      } else if (move.spin === 'after') {
        remember(slide(move.delayMs, () => remember(spin(move.to, move.laneTo, 0, finish))));
      } else {
        remember(slide(move.delayMs, finish));
      }
    };

    // Effects that belong to the turn as a whole rather than to one car's movement.
    const playTurnEffects = (previous, moves, events) => {
      const car = state.active === null ? null : state.players[state.active];
      const activeMove = moves.find((move) => move.id === state.active);
      const delay = activeMove ? activeMove.delayMs + activeMove.moveMs * 0.5 : 0;
      if (car) {
        events.heat.forEach(({ at }) => {
          const point = lanePoint(track, cornerBelow(car.pos, at, track.length) - 0.5, car.lane);
          fx.later(delay, () => {
            fx.sparks(point.x, point.y, point.angle);
            fx.smoke(point.x, point.y, { count: 4 });
          });
        });
      }
      const line = spacePoint(track, -0.5);
      newFinisherIds(previous, state).forEach((id, index) => {
        fx.burst(line.x, line.y, [teamColor(teamOf(state.players[id]), palette)], 26, index * CONFETTI_STAGGER_MS);
      });
    };

    const previousState = shown.current.state;
    const next = readCars(state);
    const sameTrack = shown.current.trackId === track.id;
    const isSameState = sameTrack && previousState === state && !reducedMotion;
    const newState = sameTrack && previousState !== state;
    const canAnimate = newState && !reducedMotion;
    const spins = newState ? spinningIds(state, previousState, track) : [];

    // Animations whose target did not change keep running; the others restart from where the car is drawn.
    const keep = new Set();
    running.current.forEach((entry, id) => {
      const slot = next.get(id);
      const sameTarget = slot && slot.pos === entry.move.to && slot.lane === entry.move.laneTo;
      if (isSameState || (canAnimate && sameTarget && !spins.includes(id))) keep.add(id);
    });
    const remaining = Math.max(0, ...[...keep].map((id) => running.current.get(id).endsAt - performance.now()));
    stopExcept(keep);

    const base = new Map();
    next.forEach((slot, id) => {
      const drawn = keep.has(id) ? slot : visible.current.get(id) || shown.current.cars.get(id);
      if (drawn) base.set(id, drawn);
    });
    const moves = newState
      ? planMoves(reducedMotion ? shown.current.cars : base, next, state.order || [], spins)
      : [];
    let shortDelay = 0;
    moves.forEach((move) => {
      if (reducedMotion) {
        move.delayMs = shortDelay;
        shortDelay += clamp(move.totalMs * 0.45, 135, 330);
      } else {
        move.delayMs += remaining;
      }
    });
    const messages = newState ? newTurnMessages(previousState, state) : [];
    const events = readTurnEvents(messages);
    const playCue = ([name, options]) => playSound(name, { ...options, channel: 'board' });
    const viewerPos = base.get(meId)?.pos ?? state.players[meId]?.pos;
    const engineOrder = rankCarSounds(moves, meId, viewerPos, track.length);
    if (newState) turnCues(previousState, state, moves, events, meId, reducedMotion).forEach(playCue);
    if (canAnimate) playTurnEffects(previousState, moves, events);
    const moving = new Set(canAnimate ? moves.map((move) => move.id) : []);

    next.forEach((slot, id) => {
      if (keep.has(id)) return;
      const from = base.get(id);
      if (moving.has(id) && from) place(id, from.pos, from.lane);
      else place(id, slot.pos, slot.lane);
    });
    const slips = moves.length
      ? loggedSlipstreams(newLogLines(previousState, state), state.players, track.length)
      : new Map();
    const draftCars = new Map(shown.current.cars);
    const sameTurn = previousState?.active === state.active && previousState?.round === state.round
      && previousState?.turn?.from === state.turn?.from && previousState?.turn?.speed === state.turn?.speed;
    moves.forEach((move) => {
      const active = move.id === state.active;
      const spinLoss = active && state.turn?.spin ? state.turn.from + state.turn.speed - move.to : 0;
      const player = state.players[move.id];
      const slipstream = (active && events.slipstream) || slips.get(move.id) || 0;
      const draftFrom = active && sameTurn ? draftCars.get(move.id)?.pos : undefined;
      const pass = slipstream
        ? slipstreamPass(move, slipstream, draftFrom, draftCars, meId, track.length)
        : null;
      draftCars.set(move.id, next.get(move.id));
      const action = { slipstream, pass, boost: active && events.boost, spinLoss, idleRate: gearToRate(player.gear, loopBaseGear('engineIdle')) };
      const screenX = (progress) => camera.screenX(lanePoint(
        track, mix(move.from, move.to, progress), mix(move.laneFrom, move.laneTo, progress),
      ));
      const livePan = [];
      const stops = carCues(move, player, meId, action, reducedMotion, engineOrder.indexOf(move.id), screenX)
        .map(([name, { followPan, ...options }]) => {
          const stop = playCue([name, options]);
          if (followPan && stop.setPan) livePan.push(stop.setPan);
          return stop;
        });
      if (playMotorMotion && move.moveMs > 0) {
        // Dip the steady idle while the scheduled rev layer takes over, then bring it back.
        const { delayMs, durationMs } = slideTiming(move, reducedMotion);
        stops.push(playMotorMotion(delayMs, durationMs));
      }
      if (canAnimate) run(
        move, action.slipstream,
        () => stops.forEach((stop) => stop()),
        (pan) => livePan.forEach((update) => update(pan)),
      );
    });
    shown.current = { trackId: track.id, cars: next, state };
  }, [state, track, meId, reducedMotion, fx, camera, palette, playMotorMotion]);

  useEffect(() => () => {
    running.current.forEach((entry) => {
      entry.controls.stop();
      entry.stopAudio();
    });
    running.current.clear();
    stopSounds('board');
  }, []);

  return bind;
}
