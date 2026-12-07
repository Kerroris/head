import { cardGlyph, cardLabel } from '../lib/cards.js';

const CHIP = 'inline-grid h-7 min-w-7 place-items-center border-2 border-ink px-1 text-sm font-black ';
const TONES = {
  speed: 'bg-forest-deep text-white',
  stress: 'bg-racing text-white',
  heat: 'bg-ink text-brass-light',
};

/** Small card chip with a readable label for screen readers. */
export default function MiniCard({ card }) {
  return (
    <span
      role="img"
      aria-label={cardLabel(card)}
      title={cardLabel(card)}
      className={CHIP + TONES[card.type]}
    >
      {cardGlyph(card)}
    </span>
  );
}
