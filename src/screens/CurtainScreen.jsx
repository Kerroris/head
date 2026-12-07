import { motion } from 'framer-motion';
import PilotBadge from '../components/PilotBadge.jsx';

/**
 * Full-screen privacy curtain for hot-seat play: it hides every hand until the next human says it
 * is them. Nothing about the race is rendered behind it.
 */
export default function CurtainScreen({ pilot, onContinue }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="on-dark fixed inset-0 z-50 grid place-items-center bg-ink p-6 text-center text-paper"
    >
      <div className="max-w-md space-y-5">
        <div className="flex justify-center"><PilotBadge id={pilot.id} size={72} /></div>
        <p className="eyebrow text-brass-light">Turno privado</p>
        <h1 className="display text-4xl sm:text-5xl">Pasa el dispositivo a {pilot.name}</h1>
        <p className="text-sm">Nadie más debe mirar la pantalla. Tu mano aparece al continuar.</p>
        <button type="button" autoFocus onClick={onContinue} className="btn btn-primary">
          Soy {pilot.name}, mostrar mi mano
        </button>
      </div>
    </motion.div>
  );
}
