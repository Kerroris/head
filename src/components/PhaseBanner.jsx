import { AnimatePresence, motion } from 'framer-motion';
import { phaseCopy } from '../content/phaseCopy.js';
import { gameMode } from '../lib/gameModes.js';
import { PHASE_NAMES } from '../lib/race.js';

/**
 * Animated banner with the phase name, what to do and why. It is not a live region: RaceScreen has
 * the one persistent region that announces phase and turn. `context` is the argument of phaseCopy. A new text slides in from the
 * left while a light stripe sweeps across.
 */
export default function PhaseBanner({ state, mode, context }) {
  const copy = phaseCopy(mode, context);
  const key = mode + (context.active ? context.active.id : '');
  return (
    <div className="panel-raised relative overflow-hidden border-l-4 border-l-rosso-bright px-4 py-3">
      <p className="eyebrow text-brass-light">{PHASE_NAMES[state.phase]} · ronda {state.round}</p>
      <p className="eyebrow text-steel">Modo {gameMode(state.mode).name}</p>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={key}
          initial={{ opacity: 0, x: -48 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 48 }}
          transition={{ duration: 0.24, ease: 'easeOut' }}
        >
          <h2 className="display text-2xl leading-tight text-ivory">{copy.title}</h2>
          <p className="mt-1 text-sm text-ivory/85">{copy.text}</p>
        </motion.div>
      </AnimatePresence>
      <motion.span
        key={'sweep-' + key}
        aria-hidden="true"
        initial={{ x: '-120%', opacity: 0.7 }}
        animate={{ x: '320%', opacity: 0 }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        className="pointer-events-none absolute inset-y-0 left-0 w-1/4 skew-x-[-18deg] bg-brass-light/15"
      />
    </div>
  );
}
