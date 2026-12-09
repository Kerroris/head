import { motion } from 'framer-motion';
import { teamOf } from '../lib/team.js';
import PilotBadge from '../components/PilotBadge.jsx';
import SoundButton from '../components/SoundButton.jsx';
import { playSound } from '../lib/sound.js';

const CURTAIN = 'on-dark fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-oil p-6 text-center '
  + 'text-ivory';
const BUTTON = 'btn btn-primary min-h-12 px-6 text-lg';

/**
 * Full-screen privacy curtain for hot-seat play: it hides every hand until the next human says it
 * is them. Nothing about the race is rendered behind it.
 */
export default function CurtainScreen({ pilot, onContinue, sound }) {
  const continueToHand = () => {
    playSound('reveal', { volume: 0.52 });
    onContinue();
  };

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
        <div className="flex justify-center"><PilotBadge id={pilot.id} team={teamOf(pilot)} size={72} /></div>
        <p className="eyebrow text-brass-light">Turno privado</p>
        <h1 id="curtain-title" className="display text-4xl sm:text-5xl">Pasa el dispositivo a {pilot.name}</h1>
        <p className="text-base text-ivory">Nadie más debe mirar la pantalla. Tu mano aparece al continuar.</p>
        <div className="flex flex-col items-center gap-2">
          <button type="button" autoFocus onClick={continueToHand} className={BUTTON}>
            Soy {pilot.name}, mostrar mi mano
          </button>
          <SoundButton sound={sound} className="btn btn-ghost px-3 text-sm" />
        </div>
      </div>
    </motion.div>
  );
}
