import { motion } from 'framer-motion';
import PlayingCard from './PlayingCard.jsx';

const LIST = { hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: 0.05 } } };
const ITEM = {
  hidden: { opacity: 0, y: 56, x: -24, rotate: -8, scale: 0.86 },
  show: {
    opacity: 1, y: 0, x: 0, rotate: 0, scale: 1,
    transition: { type: 'spring', stiffness: 260, damping: 22 },
  },
};

// Phones: one row that scrolls sideways, cards snap into place. Wider screens: a grid. The row keeps
// room for a lifted card's focus outline (lift 12 px + outline 3 px + offset 2 px) on every side; the
// ::after spacer keeps that room at the end of the row, where some engines drop the padding.
const ROW = '-mx-2 flex snap-x snap-mandatory scroll-px-2 gap-2 overflow-x-auto px-2 pb-2 pt-6 '
  + "after:w-1 after:shrink-0 after:content-[''] "
  + 'sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0 sm:after:hidden lg:grid-cols-4 xl:grid-cols-5';
const SLOT = 'w-[76px] shrink-0 snap-start sm:w-auto';

/**
 * The viewer's hand. `canPick(card, index)` says whether a card can be toggled and
 * `blockedReason` explains why not. Cards are dealt in with a stagger; indexes in `leaving` fly out.
 */
export default function Hand({ hand, selected, leaving = [], canPick, blockedReason, onToggle }) {
  if (!hand.length) {
    return <p className="py-6 text-center text-sm font-semibold text-steel">Sin cartas en la mano.</p>;
  }
  return (
    <motion.ul aria-label="Tu mano" variants={LIST} initial="hidden" animate="show" className={ROW}>
      {hand.map((card, index) => (
        <motion.li key={index + '-' + card.type + '-' + card.value} variants={ITEM} className={SLOT}>
          <PlayingCard
            card={card}
            selected={selected.includes(index)}
            leaving={leaving.includes(index)}
            disabled={!canPick(card, index)}
            blockedReason={blockedReason}
            onToggle={() => onToggle(index)}
          />
        </motion.li>
      ))}
    </motion.ul>
  );
}
