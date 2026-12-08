import { useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion.js';
import { GEARS, gearOption } from '../lib/gears.js';

const POSITIONS = { 1: ['25%', '25%'], 2: ['25%', '75%'], 3: ['75%', '25%'], 4: ['75%', '75%'] };
const ARROWS = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 };

function leverTravel(from, to, reducedMotion) {
  const [left, top] = POSITIONS[to];
  const [startLeft, startTop] = POSITIONS[from];
  if (reducedMotion || from === to) {
    return { animate: { left, top }, transition: { duration: 0 } };
  }
  if (startLeft === left) {
    return { animate: { left, top: [startTop, top] }, transition: { duration: 0.14 } };
  }
  return {
    animate: { left: [startLeft, startLeft, left, left], top: [startTop, '50%', '50%', top] },
    transition: { duration: 0.32, times: [0, 0.24, 0.76, 1], ease: 'easeInOut' },
  };
}

function isGearKeyIgnored(event) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return true;
  const target = event.target;
  if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable]')) return true;
  return Boolean(document.querySelector('dialog[open], [aria-modal="true"]'));
}

export default function GearShifter({ currentGear, chosenGear, engineHeat, interactive, onSelect, allowed, 'data-tutorial': tutorialAnchor }) {
  const group = useRef(null);
  const previous = useRef(chosenGear);
  const reducedMotion = usePrefersReducedMotion();
  const allowedToShift = !allowed || allowed.has('gear');
  const travel = useMemo(() => leverTravel(previous.current, chosenGear, reducedMotion), [chosenGear, reducedMotion]);
  useEffect(() => {
    previous.current = chosenGear;
  }, [chosenGear]);

  const latest = useRef(null);
  latest.current = { currentGear, chosenGear, engineHeat, onSelect };

  useEffect(() => {
    if (!interactive || !allowedToShift) return undefined;
    const handleKey = (event) => {
      const gear = Number(event.key);
      if (!group.current?.getClientRects().length || !GEARS.includes(gear) || isGearKeyIgnored(event)) return;
      const { currentGear: from, chosenGear: chosen, engineHeat: heat, onSelect: select } = latest.current;
      if (gear === chosen || gearOption(from, gear, heat).disabled) return;
      event.preventDefault();
      if (group.current.contains(document.activeElement)) {
        group.current.querySelector('[data-gear="' + gear + '"]')?.focus();
      }
      select(gear);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [interactive, allowedToShift]);

  if (!interactive) return <p data-tutorial={tutorialAnchor} className="text-sm font-bold">Marcha actual {currentGear}</p>;

  const options = GEARS.map((gear) => gearOption(currentGear, gear, engineHeat));
  const handleArrow = (event) => {
    const direction = ARROWS[event.key];
    if (!allowedToShift || !direction || isGearKeyIgnored(event)) return;
    event.preventDefault();
    const enabled = GEARS.filter((_, index) => !options[index].disabled);
    const index = enabled.indexOf(chosenGear);
    const next = enabled[(index + direction + enabled.length) % enabled.length];
    group.current.querySelector('[data-gear="' + next + '"]')?.focus();
    if (next !== chosenGear) onSelect(next);
  };

  return (
    <div ref={group} data-tutorial={tutorialAnchor} role="radiogroup" aria-label="Selector de marcha"
      onKeyDown={handleArrow} className="gear-plate rivets">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full">
        <path className="gear-slot" d="M25 25V75 M75 25V75 M25 50H75" vectorEffect="non-scaling-stroke" />
      </svg>
      <motion.span aria-hidden="true" initial={false} {...travel} className="gear-knob" />
      {GEARS.map((gear, index) => {
        const option = options[index];
        const chosen = gear === chosenGear;
        const [left, top] = POSITIONS[gear];
        return (
          <button
            key={gear}
            type="button"
            disabled={!allowedToShift || option.disabled}
            role="radio"
            aria-checked={chosen}
            tabIndex={chosen ? 0 : -1}
            data-gear={gear}
            aria-label={'Marcha ' + gear + ', ' + option.label + (option.reason ? '. ' + option.reason : '')}
            aria-keyshortcuts={String(gear)}
            title={option.reason || undefined}
            onClick={() => { if (!chosen) onSelect(gear); }}
            style={{ left, top }}
            className="gear-position"
          >
            <span className="gear-number display">{gear}</span>
            <span className={'gear-cost ' + (option.cost && !option.disabled ? 'text-ember-glow' : '')}>
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
