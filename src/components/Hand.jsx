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

// Phones: one row that scrolls sideways, cards snap into place. Wider screens: a grid.
const ROW = '-mx-1 flex snap-x snap-mandatory gap-2 overflow-x-auto px-1 pb-2 pt-4 '
  + 'sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0 lg:grid-cols-4 xl:grid-cols-5';
const SLOT = 'w-[74px] shrink-0 snap-start sm:w-auto';

/**
 * The viewer's hand. `canPick(card, index)` says whether a card can be toggled and
 * `blockedReason` explains why not. Cards are dealt in with a stagger; indexes in `leaving` fly out.
 */
export default function Hand({ hand, selected, leaving = [], canPick, blockedReason, onToggle }) {
  if (!hand.length) {
    return <p className="py-6 text-center text-sm font-semibold text-paper">Sin cartas en la mano.</p>;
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
