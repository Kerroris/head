import { AnimatePresence, motion } from 'framer-motion';
import { phaseCopy } from '../content/phaseCopy.js';
import { PHASE_NAMES } from '../lib/race.js';

/**
 * Animated banner with the phase name, what to do and why. It is a polite live region, so each
 * change of phase is announced. `context` is the argument of phaseCopy.
 */
export default function PhaseBanner({ state, mode, context }) {
  const copy = phaseCopy(mode, context);
  return (
    <div aria-live="polite" className="border-2 border-ink bg-brass-light px-4 py-3">
      <p className="eyebrow">{PHASE_NAMES[state.phase]} · ronda {state.round}</p>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={mode + (context.active ? context.active.id : '')}
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 12 }}
          transition={{ duration: 0.18 }}
        >
          <h2 className="display text-2xl leading-tight">{copy.title}</h2>
          <p className="mt-1 text-sm font-medium">{copy.text}</p>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
