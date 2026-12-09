import { cardGlyph, cardLabel } from '../lib/cards.js';
import { cardTone } from './CardFace.jsx';

const CHIP = 'display inline-grid h-7 min-w-6 place-items-center rounded-[4px] border border-black/40 px-1 '
  + 'text-sm leading-none ';
const TONES = {
  speed: 'bg-rosso text-ivory',
  upgrade: 'bg-brass text-oil',
  stress: 'bg-stress text-oil',
  heat: 'bg-ember text-oil',
};

/** Small card chip in the type colour, with a readable label for screen readers. */
export default function MiniCard({ card }) {
  return (
    <span
      role="img"
      aria-label={cardLabel(card)}
      title={cardLabel(card)}
      className={CHIP + TONES[cardTone(card)]}
    >
      {cardGlyph(card)}
    </span>
  );
}
