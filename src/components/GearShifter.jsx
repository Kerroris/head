import { useEffect, useRef } from 'react';
import { GEARS, gearOption } from '../lib/gears.js';

function isGearKeyIgnored(event) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return true;
  const target = event.target;
  if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable]')) return true;
  return Boolean(document.querySelector('dialog[open], [aria-modal="true"]'));
}

export default function GearShifter({ currentGear, chosenGear, engineHeat, interactive, onSelect }) {
  const group = useRef(null);
  const latest = useRef(null);
  latest.current = { currentGear, chosenGear, engineHeat, onSelect };

  useEffect(() => {
    if (!interactive) return undefined;
    const handleKey = (event) => {
      const gear = Number(event.key);
      if (!group.current?.getClientRects().length || !GEARS.includes(gear) || isGearKeyIgnored(event)) return;
      const { currentGear: from, chosenGear: chosen, engineHeat: heat, onSelect: select } = latest.current;
      if (gear === chosen || gearOption(from, gear, heat).disabled) return;
      select(gear);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [interactive]);

  if (!interactive) return <p className="text-sm font-bold">Marcha actual {currentGear}</p>;

  return (
    <div ref={group} role="group" aria-label="Selector de marcha" className="grid grid-cols-4 gap-1">
      {GEARS.map((gear) => {
        const option = gearOption(currentGear, gear, engineHeat);
        const chosen = gear === chosenGear;
        return (
          <button
            key={gear}
            type="button"
            disabled={option.disabled}
            aria-pressed={chosen}
            aria-label={'Marcha ' + gear + ', ' + option.label + (option.reason ? '. ' + option.reason : '')}
            aria-keyshortcuts={String(gear)}
            title={option.reason || undefined}
            onClick={() => { if (!chosen) onSelect(gear); }}
            className={'grid min-h-12 min-w-0 place-content-center rounded border px-1 py-0.5 text-center '
              + (chosen ? 'border-brass-light bg-rosso-deep text-ivory' : 'border-rivet bg-gunmetal text-steel')}
          >
            <span className={'display text-2xl leading-none ' + (chosen ? 'text-brass-light' : '')}>{gear}</span>
            <span className={'text-xs font-bold leading-4 ' + (option.cost && !option.disabled ? 'text-ember-glow' : '')}>
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
