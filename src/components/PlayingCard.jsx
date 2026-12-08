import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { cardLabel } from '../lib/cards.js';
import CardFace from './CardFace.jsx';
import { LockGlyph } from './CardIcons.jsx';

const LIFT_HOVER = -6;
const LIFT_SELECTED = -12;
const BADGE = 'absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full border ';
const BASE = 'relative block w-full rounded-[7px] text-left outline-offset-2 transition-[filter,box-shadow] '
  + 'shadow-[0_6px_14px_rgb(0_0_0/0.5)] ';
const STATES = {
  selectable: 'cursor-pointer ring-1 ring-brass/60 hover:ring-2 hover:ring-brass-light',
  selected: 'cursor-pointer ring-[3px] ring-rosso-bright shadow-[0_10px_22px_rgb(0_0_0/0.6)]',
  disabled: 'grayscale-[60%] ring-1 ring-rivet',
};

const stateOf = (selected, disabled) => {
  if (disabled) return 'disabled';
  return selected ? 'selected' : 'selectable';
};

/**
 * One hand card. The face is drawn by CardFace; `disabled` cards cannot be toggled and `blockedReason`
 * (short Spanish text) is announced for them and marked with a small lock. `leaving` makes the card fly
 * out (discard). Every state is in the accessible name or in aria-pressed, never in colour only.
 */
export default function PlayingCard({ card, selected, disabled, blockedReason, leaving, onToggle, 'data-tutorial': tutorialAnchor }) {
  const isLocked = disabled && Boolean(blockedReason);
  const label = cardLabel(card) + (isLocked ? '. Bloqueada: ' + blockedReason : '');
  const state = stateOf(selected, disabled);
  return (
    <motion.button
      type="button"
      data-tutorial={tutorialAnchor}
      disabled={disabled}
      aria-pressed={selected}
      aria-label={label}
      title={label}
      onClick={onToggle}
      animate={leaving
        ? { y: -120, x: 80, rotate: 22, opacity: 0, scale: 0.7 }
        : { y: selected ? LIFT_SELECTED : 0, x: 0, rotate: 0, opacity: 1, scale: 1 }}
      whileHover={disabled || leaving ? undefined : { y: selected ? LIFT_SELECTED : LIFT_HOVER }}
      whileTap={disabled || leaving ? undefined : { scale: 0.96 }}
      transition={leaving
        ? { duration: 0.28, ease: 'easeIn' }
        : { type: 'spring', stiffness: 420, damping: 28 }}
      className={BASE + STATES[state]}
    >
      <span className="block overflow-hidden rounded-[7px]"><CardFace card={card} compact /></span>
      {selected && (
        <span aria-hidden="true" className={BADGE + 'border-ivory/70 bg-rosso text-ivory'}>
          <Check className="h-4 w-4" strokeWidth={3} />
        </span>
      )}
      {isLocked && (
        <span aria-hidden="true" className={BADGE + 'border-steel/60 bg-oil/85 text-ivory'}>
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5"><LockGlyph /></svg>
        </span>
      )}
    </motion.button>
  );
}
