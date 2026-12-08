import { motion } from 'framer-motion';
import PilotBadge from '../components/PilotBadge.jsx';

const CURTAIN = 'on-dark fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-oil p-6 text-center '
  + 'text-ivory';
const BUTTON = 'inline-flex min-h-12 items-center justify-center border-2 border-rosso-bright bg-rosso px-6 '
  + 'py-3 font-display text-lg font-extrabold uppercase tracking-wide text-ivory '
  + 'hover:bg-rosso-bright active:bg-rosso-deep';

/**
 * Full-screen privacy curtain for hot-seat play: it hides every hand until the next human says it
 * is them. Nothing about the race is rendered behind it.
 */
export default function CurtainScreen({ pilot, onContinue }) {
  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="curtain-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={CURTAIN}
    >
      <div className="max-w-md space-y-5 border border-rivet bg-carbon p-6 sm:p-8">
        <div className="flex justify-center"><PilotBadge id={pilot.id} size={72} /></div>
        <p className="eyebrow text-brass-light">Turno privado</p>
        <h1 id="curtain-title" className="display text-4xl sm:text-5xl">Pasa el dispositivo a {pilot.name}</h1>
        <p className="text-base text-ivory">Nadie más debe mirar la pantalla. Tu mano aparece al continuar.</p>
        <button type="button" autoFocus onClick={onContinue} className={BUTTON}>
          Soy {pilot.name}, mostrar mi mano
        </button>
      </div>
    </motion.div>
  );
}
