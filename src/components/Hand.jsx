import { motion } from 'framer-motion';
import PlayingCard from './PlayingCard.jsx';

const LIST = { hidden: {}, show: { transition: { staggerChildren: 0.04 } } };
const ITEM = { hidden: { opacity: 0, y: 28, rotate: -3 }, show: { opacity: 1, y: 0, rotate: 0 } };

/**
 * The viewer's hand. `canPick(card, index)` says whether a card can be toggled and
 * `blockedReason` explains why not. Cards deal in with a stagger.
 */
export default function Hand({ hand, selected, canPick, blockedReason, onToggle }) {
  if (!hand.length) {
    return <p className="py-6 text-center text-sm font-semibold text-paper">Sin cartas en la mano.</p>;
  }
  return (
    <motion.ul
      aria-label="Tu mano"
      variants={LIST}
      initial="hidden"
      animate="show"
      className="grid grid-cols-4 gap-2 pt-3 sm:grid-cols-5 lg:grid-cols-4 xl:grid-cols-5"
    >
      {hand.map((card, index) => (
        <motion.li key={index + '-' + card.type + '-' + card.value} variants={ITEM}>
          <PlayingCard
            card={card}
            selected={selected.includes(index)}
            disabled={!canPick(card, index)}
            blockedReason={blockedReason}
            onToggle={() => onToggle(index)}
          />
        </motion.li>
      ))}
    </motion.ul>
  );
}
