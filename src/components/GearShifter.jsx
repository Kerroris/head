import { useEffect, useId, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { GEARS, gearOption } from '../lib/gears.js';

// Layout of the H-gate in a 220x200 box: gears 1 and 2 on the left column, 3 and 4 on the right.
const BOX = { width: 220, height: 200 };
const NODES = { 1: [55, 40], 2: [55, 140], 3: [165, 40], 4: [165, 140] };
const MID_Y = 90;
const GATE_PATH = 'M 55 40 V 140 M 165 40 V 140 M 55 90 H 165';
const TRAVEL_PER_SECOND = 620;

const KNOB = 'absolute grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center '
  + 'rounded-full text-2xl font-black text-ink disabled:text-ink/50';
const LABEL = 'absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] font-extrabold '
  + 'uppercase tracking-wide ';

const percent = (value, total) => (value / total * 100) + '%';

/** Waypoints the lever follows: along its column, across the middle bar, then along the new column. */
function leverTravel(from, to) {
  const [fromX, fromY] = NODES[from];
  const [toX, toY] = NODES[to];
  const points = fromX === toX
    ? [[fromX, fromY], [toX, toY]]
    : [[fromX, fromY], [fromX, MID_Y], [toX, MID_Y], [toX, toY]];
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let covered = 0;
  const times = [0, ...lengths.map((length) => {
    covered += length;
    return total ? covered / total : 1;
  })];
  const seconds = Math.max(0.12, total / TRAVEL_PER_SECOND);
  return { x: points.map((p) => p[0]), y: points.map((p) => p[1]), times, seconds };
}

function GearButton({ gear, option, isChosen, interactive, onSelect }) {
  const [x, y] = NODES[gear];
  const isTop = y < BOX.height / 2;
  const description = 'Marcha ' + gear + ', ' + option.label + (option.reason ? '. ' + option.reason : '');
  return (
    <button
      type="button"
      disabled={!interactive || option.disabled}
      aria-pressed={isChosen}
      aria-label={description}
      title={option.reason || undefined}
      onClick={() => onSelect(gear)}
      style={{ left: percent(x, BOX.width), top: percent(y, BOX.height) }}
      className={KNOB}
    >
      {gear}
      {interactive && (
        <span
          aria-hidden="true"
          className={
            LABEL + (isTop ? 'bottom-full' : 'top-full')
            + (option.disabled ? ' text-racing-deep' : ' text-ink-soft')
          }
        >
          {option.label}
        </span>
      )}
    </button>
  );
}

/**
 * Interactive H-gate. `currentGear` is where the car is, `chosenGear` the gear in the plan; the red
 * lever travels through the gate between them. Gears at most two away are enabled; two away costs
 * 1 heat and needs `engineHeat` > 0. With `interactive` false it only shows the current gear.
 */
export default function GearShifter({ currentGear, chosenGear, engineHeat, interactive, onSelect }) {
  const leverId = useId();
  const previous = useRef(chosenGear);
  const travel = useMemo(() => leverTravel(previous.current, chosenGear), [chosenGear]);
  useEffect(() => {
    previous.current = chosenGear;
  }, [chosenGear]);

  return (
    <div
      role="group"
      aria-label="Selector de marcha"
      className="relative mx-auto aspect-[220/200] w-full max-w-[170px] sm:max-w-[220px]"
    >
      <svg
        viewBox={'0 0 ' + BOX.width + ' ' + BOX.height}
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <radialGradient id={leverId} cx="38%" cy="32%" r="70%">
            <stop offset="0%" stopColor="#fff3c9" />
            <stop offset="45%" stopColor="#e6bd5c" />
            <stop offset="100%" stopColor="#8d6420" />
          </radialGradient>
        </defs>
        <path d={GATE_PATH} stroke="#19150f" strokeWidth="18" strokeLinecap="round" fill="none" />
        <path d={GATE_PATH} stroke="#4a4132" strokeWidth="10" strokeLinecap="round" fill="none" />
        <path d={GATE_PATH} stroke="#19150f" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.7" />
        {GEARS.map((gear) => (
          <circle
            key={gear}
            cx={NODES[gear][0]}
            cy={NODES[gear][1]}
            r="24"
            fill="#f4ecd6"
            stroke="#19150f"
            strokeWidth="3"
          />
        ))}
        <motion.g
          initial={false}
          animate={{ x: travel.x, y: travel.y }}
          transition={{ duration: travel.seconds, times: travel.times, ease: 'easeInOut' }}
        >
          <circle r="29" fill="none" stroke="#c4271d" strokeWidth="6" />
          <circle r="14" fill={'url(#' + leverId + ')'} stroke="#19150f" strokeWidth="2" />
        </motion.g>
      </svg>
      {GEARS.map((gear) => (
        <GearButton
          key={gear}
          gear={gear}
          option={gearOption(currentGear, gear, engineHeat)}
          isChosen={gear === chosenGear}
          interactive={interactive}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
