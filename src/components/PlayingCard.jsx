import { motion } from 'framer-motion';
import { Ban, Check } from 'lucide-react';
import { cardArtPosition, cardGlyph, cardKind, cardLabel } from '../lib/cards.js';

const LIFT_HOVER = -4;
const LIFT_SELECTED = -12;
const ART_URL = '/assets/card-art.webp';

const ROUNDEL = 'absolute left-1 top-1 grid h-7 min-w-7 place-items-center rounded-full border-2 '
  + 'border-ink bg-paper px-1 text-base font-black text-ink';
const CHECK = 'absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full border-2 '
  + 'border-ink bg-brass-light text-ink';
const BAR = 'absolute inset-x-0 bottom-0 px-1 py-0.5 text-center text-[10px] font-extrabold '
  + 'uppercase tracking-wider ';

const BAR_TONES = {
  speed: 'bg-forest-deep text-white',
  stress: 'bg-racing text-white',
  heat: 'bg-ink text-brass-light',
};

/**
 * One hand card. The art comes from the atlas, the value is drawn here. `disabled` cards cannot be
 * toggled; `blockedReason` (short Spanish text) is announced for them.
 */
export default function PlayingCard({ card, selected, disabled, blockedReason, onToggle }) {
  const label = cardLabel(card) + (disabled && blockedReason ? '. ' + blockedReason : '');
  return (
    <motion.button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      aria-label={label}
      title={label}
      onClick={onToggle}
      animate={{ y: selected ? -10 : 0 }}
      whileHover={disabled ? undefined : { y: selected ? LIFT_SELECTED : LIFT_HOVER }}
      whileTap={disabled ? undefined : { scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      className={
        'relative block aspect-[5/7] w-full overflow-hidden border-2 border-ink text-left '
        + (selected ? 'ring-4 ring-brass-light' : '')
        + (disabled ? ' opacity-60 grayscale-[40%]' : '')
      }
    >
      <span
        aria-hidden="true"
        style={{
          backgroundImage: 'url(' + ART_URL + ')',
          backgroundSize: '300% 200%',
          backgroundPosition: cardArtPosition(card),
        }}
        className="absolute inset-0"
      />
      <span aria-hidden="true" className={ROUNDEL}>{cardGlyph(card)}</span>
      {selected && (
        <span aria-hidden="true" className={CHECK}><Check className="h-4 w-4" /></span>
      )}
      {disabled && blockedReason && (
        <Ban aria-hidden="true" className="absolute inset-0 m-auto h-10 w-10 text-paper" />
      )}
      <span aria-hidden="true" className={BAR + BAR_TONES[card.type]}>{cardKind(card)}</span>
    </motion.button>
  );
}
