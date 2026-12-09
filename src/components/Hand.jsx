import { motion } from 'framer-motion';
import { permitsCard } from '../tutorial/controls.js';
import PlayingCard from './PlayingCard.jsx';

const LIST = { hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: 0.05 } } };
const ITEM = {
  hidden: { opacity: 0, y: 56, x: -24, rotate: -8, scale: 0.86 },
  show: {
    opacity: 1, y: 0, x: 0, rotate: 0, scale: 1,
    transition: { type: 'spring', stiffness: 260, damping: 22 },
  },
};

// One row that scrolls sideways at every size; cards snap into place and take their width from the
// --card-w variable of the tray (76 px by default). The row keeps room for a lifted card's focus outline
// (lift 12 px + outline 5 px) on every side: padding all around plus an ::after spacer, because some
// engines drop the end padding of a scrolling flex row.
const ROW = 'flex snap-x snap-mandatory scroll-px-2 gap-2 overflow-x-auto overscroll-x-contain px-2 pb-1.5 pt-[18px] '
  + "after:w-px after:shrink-0 after:content-['']";
const SLOT = 'w-[var(--card-w,76px)] shrink-0 snap-start';

/**
 * The viewer's hand. `canPick(card, index)` says whether a card can be toggled and
 * `blockedReason` explains why not. Cards are dealt in with a stagger; indexes in `leaving` fly out.
 */
export default function Hand({ hand, selected, leaving = [], canPick, blockedReason, onToggle, tutorial, allowed }) {
  if (!hand.length) {
    return <p className="py-3 text-center text-sm font-semibold text-steel">Sin cartas en la mano.</p>;
  }
  return (
    <motion.ul aria-label="Tu mano" variants={LIST} initial="hidden" animate="show" className={ROW}>
      {hand.map((card, index) => (
        <motion.li key={index + '-' + card.type + '-' + card.value} variants={ITEM} className={SLOT}>
          <PlayingCard
            data-tutorial={tutorial ? 'card-' + index : undefined}
            card={card}
            selected={selected.includes(index)}
            leaving={leaving.includes(index)}
            disabled={!canPick(card, index)}
            blockedReason={permitsCard(allowed, index) ? blockedReason : 'Sigue la indicación de la guía.'}
            onToggle={() => onToggle(index)}
          />
        </motion.li>
      ))}
    </motion.ul>
  );
}
