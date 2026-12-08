import { motion } from 'framer-motion';
import { Ban, Check } from 'lucide-react';
import { cardLabel } from '../lib/cards.js';
import CardFace from './CardFace.jsx';

const LIFT_HOVER = -4;
const LIFT_SELECTED = -12;
const CHECK = 'absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full border-2 '
  + 'border-ink bg-brass-light text-ink';

/**
 * One hand card. The face is drawn by CardFace; `disabled` cards cannot be toggled and `blockedReason`
 * (short Spanish text) is announced for them. `leaving` makes the card fly out (discard).
 */
export default function PlayingCard({ card, selected, disabled, blockedReason, leaving, onToggle }) {
  const label = cardLabel(card) + (disabled && blockedReason ? '. ' + blockedReason : '');
  const lift = selected ? -10 : 0;
  return (
    <motion.button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      aria-label={label}
      title={label}
      onClick={onToggle}
      animate={leaving ? { y: -120, x: 80, rotate: 22, opacity: 0, scale: 0.7 } : { y: lift, x: 0, rotate: 0, opacity: 1, scale: 1 }}
      whileHover={disabled || leaving ? undefined : { y: selected ? LIFT_SELECTED : LIFT_HOVER }}
      whileTap={disabled || leaving ? undefined : { scale: 0.96 }}
      transition={leaving
        ? { duration: 0.28, ease: 'easeIn' }
        : { type: 'spring', stiffness: 420, damping: 28 }}
      className={
        'relative block w-full overflow-hidden rounded-[6px] border-2 border-ink text-left shadow-[0_3px_0_rgb(0_0_0/0.35)] '
        + (selected ? 'ring-4 ring-brass-light' : '')
        + (disabled ? ' opacity-60 grayscale-[40%]' : '')
      }
    >
      <CardFace card={card} />
      {selected && (
        <span aria-hidden="true" className={CHECK}><Check className="h-4 w-4" /></span>
      )}
      {disabled && blockedReason && (
        <Ban aria-hidden="true" className="absolute inset-0 m-auto h-10 w-10 text-paper drop-shadow" />
      )}
    </motion.button>
  );
}
