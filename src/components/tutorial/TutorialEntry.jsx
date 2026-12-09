import { useId, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import Notice from '../Notice.jsx';

// Same namespace as src/lib/storage.js. shortcut: its readJson/writeJson are private, so this key is
// read here; move it there once storage.js exports a generic helper.
const HINT_KEY = 'motor-rojo-tutorial-hint-v3';

// Failures are logged, not thrown: private mode must never break the home screen.
function loadHintDismissed() {
  try {
    return JSON.parse(window.localStorage.getItem(HINT_KEY)) === true;
  } catch (error) {
    console.warn('kill-engine: could not read ' + HINT_KEY, error);
    return false;
  }
}

function saveHintDismissed() {
  try {
    window.localStorage.setItem(HINT_KEY, JSON.stringify(true));
  } catch (error) {
    console.warn('kill-engine: could not write ' + HINT_KEY, error);
  }
}

function startLabel(doneCount, lessonCount) {
  if (doneCount === 0) return 'Empezar tutorial';
  return doneCount >= lessonCount ? 'Repasar lecciones' : 'Continuar tutorial';
}

/**
 * "Aprende a jugar" card for the home screen. On a first visit (nothing done, hint not dismissed) it
 * also shows a gentle suggestion; dismissing it or starting is remembered on this device.
 * `onStart()` opens the tutorial; `doneCount` and `lessonCount` only change the copy.
 */
export default function TutorialEntry({ onStart, doneCount = 0, lessonCount = 0 }) {
  const headingId = useId();
  const [isHintDismissed, setHintDismissed] = useState(loadHintDismissed);
  const showHint = !isHintDismissed && doneCount === 0;
  const isStarted = doneCount > 0 && lessonCount > 0;

  const dismissHint = () => {
    setHintDismissed(true);
    saveHintDismissed();
  };
  const handleStart = () => {
    if (showHint) dismissHint();
    onStart();
  };

  return (
    <section aria-labelledby={headingId} className="panel rivets space-y-4 p-5 sm:p-6">
      {showHint && (
        <Notice onDismiss={dismissHint}>
          ¿Primera vez en la pista? Aprende jugando: una carrera de prueba te guía paso a paso.
        </Notice>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <GraduationCap aria-hidden="true" className="mt-1 h-7 w-7 shrink-0 text-brass-light" />
          <div>
            <h2 id={headingId} className="display text-2xl text-ivory">Aprende a jugar</h2>
            <p className="mt-1 max-w-xl text-sm text-steel">
              Marcha, calor, curvas y rebufo, uno a la vez: haces la jugada y el instructor te
              explica qué pasó.
            </p>
            {isStarted && (
              <p className="mt-1 text-sm text-brass-light">Llevas {doneCount} de {lessonCount} lecciones.</p>
            )}
          </div>
        </div>
        <button type="button" onClick={handleStart} className="btn btn-primary shrink-0 sm:px-6">
          {startLabel(doneCount, lessonCount)}
        </button>
      </div>
    </section>
  );
}
