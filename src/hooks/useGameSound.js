import { useEffect, useRef, useState } from 'react';
import { armSound, playSound, setGameSound, setSoundLevels, stopSounds } from '../lib/sound.js';
import { deckWasShuffled } from '../lib/soundLogic.js';
import { loadSoundEnabled, loadSoundLevels } from '../lib/storage.js';
import useRaceAudio from './useRaceAudio.js';

export default function useGameSound(race, curtain) {
  const [enabled, setEnabled] = useState(loadSoundEnabled);
  const [levels, setLevels] = useState(loadSoundLevels);
  const raceId = race?.raceId;
  const arrivals = race?.state.results.length ?? 0;
  const finished = race?.state.phase === 'finished';
  const meId = race?.meId;
  const viewer = race?.state.players[meId];
  const deckCount = viewer?.deckCount;
  const discardCount = viewer?.discardCount;
  const heard = useRef({ raceId, arrivals, finished, meId, deckCount, discardCount });
  const raceAudio = useRaceAudio(race, curtain, enabled);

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
    const counts = { deckCount, discardCount };
    heard.current = { raceId, arrivals, finished, meId, ...counts, pendingStart: pendingStart && curtain };
    if (!raceId || curtain) return;
    if (pendingStart) {
      playSound('start', { volume: 0.69, channel: 'race' });
      playSound('shuffle', { volume: 0.52, delayMs: 160, channel: 'race' });
    } else if (!changed && finished && !previous.finished) {
      playSound('finish', { volume: 0.79, channel: 'race' });
    } else if (!changed && arrivals > previous.arrivals) {
      playSound('finishLine', { volume: previous.arrivals === 0 ? 0.66 : 0.43, channel: 'race' });
    }
    if (!pendingStart && !changed && previous.meId === meId && deckWasShuffled(previous, counts)) {
      playSound('shuffle', { volume: 0.52, channel: 'race' });
    }
  }, [raceId, arrivals, finished, curtain, meId, deckCount, discardCount]);

  const toggle = () => {
    const next = !enabled;
    setGameSound(next);
    setEnabled(next);
    if (next) playSound('card');
  };

  const changeLevel = (name, value) => {
    const next = { ...levels, [name]: value };
    setSoundLevels(next);
    setLevels(next);
  };

  return { enabled, toggle, levels, changeLevel, raceAudio };
}

function stopSoundsOnExit() {
  stopSounds();
}
