import { useEffect, useRef, useState } from 'react';
import { armSound, playSound, setGameSound, stopSounds } from '../lib/sound.js';
import { loadSoundEnabled } from '../lib/storage.js';

export default function useGameSound(race, curtain) {
  const [enabled, setEnabled] = useState(loadSoundEnabled);
  const raceId = race?.raceId;
  const arrivals = race?.state.results.length ?? 0;
  const finished = race?.state.phase === 'finished';
  const heard = useRef({ raceId, arrivals, finished, pendingStart: false });

  useEffect(() => {
    const unlock = (event) => { if (event.isTrusted) armSound(); };
    const onVisibility = () => { if (document.hidden) stopSounds(); };
    window.addEventListener('click', unlock, true);
    window.addEventListener('keydown', unlock, true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', stopSoundsOnExit);
    return () => {
      window.removeEventListener('click', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', stopSoundsOnExit);
      stopSounds();
    };
  }, []);

  useEffect(() => {
    const previous = heard.current;
    const changed = previous.raceId !== raceId;
    if (changed || curtain) stopSounds('race');
    if (!raceId || curtain) stopSounds('board');
    const pendingStart = Boolean(raceId && !finished && (changed || previous.pendingStart));
    heard.current = { raceId, arrivals, finished, pendingStart: pendingStart && curtain };
    if (!raceId || curtain) return;
    if (pendingStart) {
      playSound('start', { volume: 0.69, channel: 'race' });
    } else if (!changed && finished && !previous.finished) {
      playSound('finish', { volume: 0.79, channel: 'race' });
    } else if (!changed && arrivals > previous.arrivals) {
      playSound('finishLine', { volume: previous.arrivals === 0 ? 0.66 : 0.43, channel: 'race' });
    }
  }, [raceId, arrivals, finished, curtain]);

  const toggle = () => {
    const next = !enabled;
    setGameSound(next);
    setEnabled(next);
    if (next) playSound('card');
  };

  return { enabled, toggle };
}

function stopSoundsOnExit() {
  stopSounds();
}
