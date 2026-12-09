import { useEffect, useState } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion.js';
import { cardLabel } from '../lib/cards.js';
import { hasRevealed, markRevealed } from '../lib/reveals.js';
import CardBack from './CardBack.jsx';
import CardFace from './CardFace.jsx';

const FLIP_MS = 550;
const STAGGER_MS = 140;

/**
 * A revealed card that flips from its back to its face (3D). `index` staggers the flip and `revealKey`
 * identifies the reveal: a card shown before does not flip again. The face and the back are swapped at
 * the half turn with opacity (no backface-visibility, which WebKit renders badly inside nested boxes).
 * With reduced motion the card just shows its face.
 */
export default function RevealCard({ card, revealKey, index = 0 }) {
  const reducedMotion = usePrefersReducedMotion();
  const [alreadyShown] = useState(() => hasRevealed(revealKey));
  const turn = useMotionValue(reducedMotion || alreadyShown ? 0 : 180);
  const faceOpacity = useTransform(turn, [89, 90], [1, 0]);
  const backOpacity = useTransform(turn, [90, 91], [0, 1]);

  useEffect(() => {
    markRevealed(revealKey);
    if (reducedMotion || alreadyShown) {
      turn.set(0);
      return undefined;
    }
    const controls = animate(turn, 0, {
      delay: (80 + index * STAGGER_MS) / 1000,
      duration: FLIP_MS / 1000,
      ease: [0.2, 0.7, 0.2, 1],
    });
    return () => controls.stop();
  }, [turn, index, reducedMotion, alreadyShown, revealKey]);

  return (
    <span role="img" aria-label={cardLabel(card)} title={cardLabel(card)} className="inline-block w-16">
      <motion.span
        style={{ rotateY: turn, transformPerspective: 520 }}
        className="relative block aspect-[2/3]"
      >
        <motion.span className="absolute inset-0" style={{ opacity: faceOpacity }}>
          <span className="block overflow-hidden rounded-[5px] border border-rivet shadow-[0_4px_10px_rgb(0_0_0/0.5)]">
            <CardFace card={card} compact />
          </span>
        </motion.span>
        <motion.span className="absolute inset-0 -scale-x-100" style={{ opacity: backOpacity }}>
          <CardBack />
        </motion.span>
      </motion.span>
    </span>
  );
}
