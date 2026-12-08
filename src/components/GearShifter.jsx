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
  + 'rounded-full font-display text-3xl font-black text-oil disabled:text-oil/40';
const LABEL = 'absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-sm bg-oil px-1.5 py-px '
  + 'text-[11px] font-extrabold uppercase tracking-wide ';
const COST_TEXT = { actual: 'Sin cambio de marcha', gratis: 'Cambio gratis', '1 calor': 'Salto: cuesta 1 calor' };

// Keys 1-4 pick a gear while the plan is open, unless the person is typing or a dialog is on top.
function isGearKeyIgnored(event) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return true;
  const target = event.target;
  if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable]')) return true;
  return Boolean(document.querySelector('dialog[open], [aria-modal="true"]'));
}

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

function labelTone(option) {
  if (option.disabled) return ' text-steel/70';
  return option.cost ? ' text-ember-glow' : ' text-steel';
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
      aria-keyshortcuts={String(gear)}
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
            + labelTone(option)
          }
        >
          {option.label}
        </span>
      )}
    </button>
  );
}

/**
 * Interactive H-gate in brushed aluminium. `currentGear` is where the car is, `chosenGear` the gear in
 * the plan; the brass knob travels through the gate between them and a big number repeats the gear.
 * Keys 1 to 4 choose a gear. Gears at most two away are enabled; two away costs
 * 1 heat and needs `engineHeat` > 0. With `interactive` false it only shows the current gear.
 */
export default function GearShifter({ currentGear, chosenGear, engineHeat, interactive, onSelect }) {
  const leverId = useId();
  const plateId = useId();
  const previous = useRef(chosenGear);
  const travel = useMemo(() => leverTravel(previous.current, chosenGear), [chosenGear]);
  useEffect(() => {
    previous.current = chosenGear;
  }, [chosenGear]);

  // The listener reads the latest props through a ref, so it is not re-added on every render.
  const latest = useRef({});
  latest.current = { currentGear, chosenGear, engineHeat, onSelect };
  useEffect(() => {
    if (!interactive) return undefined;
    const handleKey = (event) => {
      const gear = Number(event.key);
      if (!GEARS.includes(gear) || isGearKeyIgnored(event)) return;
      const { currentGear: from, chosenGear: chosen, engineHeat: heat, onSelect: select } = latest.current;
      if (gear === chosen || gearOption(from, gear, heat).disabled) return;
      select(gear);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [interactive]);

  const choice = gearOption(currentGear, chosenGear, engineHeat);
  return (
    <div className="flex items-center justify-center gap-4">
      <div
        role="group"
        aria-label="Selector de marcha"
        className="relative aspect-[220/200] w-full max-w-[150px] shrink-0 sm:max-w-[170px]"
      >
        <svg
          viewBox={'0 0 ' + BOX.width + ' ' + BOX.height}
          aria-hidden="true"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <radialGradient id={leverId} cx="38%" cy="32%" r="70%">
              <stop offset="0%" stopColor="#fff3c9" />
              <stop offset="45%" stopColor="#e8c27a" />
              <stop offset="100%" stopColor="#8d6420" />
            </radialGradient>
            <linearGradient id={plateId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#c9ccd1" />
              <stop offset="35%" stopColor="#8d9299" />
              <stop offset="60%" stopColor="#b6babf" />
              <stop offset="100%" stopColor="#7a7f86" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="212" height="192" rx="10" fill={'url(#' + plateId + ')'} stroke="#3a3d44" strokeWidth="3" />
          {[[14, 14], [206, 14], [14, 186], [206, 186]].map(([x, y]) => (
            <circle key={x + '-' + y} cx={x} cy={y} r="3" fill="#6b7078" stroke="#3a3d44" strokeWidth="1" />
          ))}
          <path d={GATE_PATH} stroke="#0d0c0b" strokeWidth="18" strokeLinecap="round" fill="none" />
          <path d={GATE_PATH} stroke="#25272c" strokeWidth="10" strokeLinecap="round" fill="none" />
          {GEARS.map((gear) => (
            <circle
              key={gear}
              cx={NODES[gear][0]}
              cy={NODES[gear][1]}
              r="24"
              fill={'url(#' + plateId + ')'}
              stroke="#0d0c0b"
              strokeWidth="3"
            />
          ))}
          <motion.g
            initial={false}
            animate={{ x: travel.x, y: travel.y }}
            transition={{ duration: travel.seconds, times: travel.times, ease: 'easeInOut' }}
          >
            <circle r="29" fill="none" stroke="#d42a22" strokeWidth="6" />
            <circle r="16" fill={'url(#' + leverId + ')'} stroke="#0d0c0b" strokeWidth="2" />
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
      <div className="min-w-0 text-center" aria-hidden="true">
        <p className="eyebrow text-steel">{interactive ? 'Marcha elegida' : 'Marcha actual'}</p>
        <p className="display text-7xl leading-none text-brass-light">{chosenGear}</p>
        {interactive && <p className="mt-1 text-xs text-steel">{COST_TEXT[choice.label] || choice.label}</p>}
        {interactive && <p className="mt-1 hidden text-xs text-steel lg:block">Teclas 1 a 4</p>}
      </div>
    </div>
  );
}
