import { createContext, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { isLoopReady, loopBaseGear, onSoundReady, startLoop } from '../lib/sound.js';
import { gearToRate } from '../lib/soundLogic.js';

export const RaceAudioContext = createContext(null);
const BASE_GEAR = loopBaseGear('engineIdle');
const IDLE = 0.23;

export default function useRaceAudio(race, curtain, enabled) {
  const { raceId, meId, state } = race ?? {};
  const gear = state?.players[meId]?.gear ?? BASE_GEAR;
  const active = state?.active;
  const round = state?.round;
  const phase = state?.phase;
  const audio = useRef({ motions: new Set() });

  const syncMotor = useCallback(() => {
    const { engine, selectedGear, remoteTurn, motions } = audio.current;
    if (!engine) return;
    const moving = [...motions].filter((motion) => motion.playing);
    const revving = moving.some((motion) => motion.local);
    const remoteMove = moving.length > 0 && !revving;
    engine.setRate(gearToRate(selectedGear, BASE_GEAR) * (revving ? 1.13 : 1));
    engine.setVolume(revving ? 0.42 : (remoteTurn || remoteMove ? 0.11 : IDLE));
  }, []);

  const stop = useCallback((finishing = false) => {
    const mix = audio.current;
    mix.engine?.stop(finishing ? 0.18 : undefined);
    mix.ambience?.stop(finishing ? 0.45 : undefined);
    mix.engine = null;
    mix.ambience = null;
    mix.motions.forEach((motion) => motion.stop());
  }, []);

  const refresh = useCallback(() => {
    const mix = audio.current;
    if (!mix.onScreen || !mix.enabled || mix.finished || document.hidden) {
      stop(mix.finished && !document.hidden);
      return;
    }
    if (!mix.engine?.alive() && isLoopReady('engineIdle')) {
      mix.engine = startLoop('engineIdle', { volume: IDLE, rate: gearToRate(mix.selectedGear, BASE_GEAR) });
    }
    if (!mix.ambience?.alive() && isLoopReady('ambience')) {
      mix.ambience = startLoop('ambience', { volume: 0.09 });
    }
    syncMotor();
  }, [stop, syncMotor]);

  useLayoutEffect(() => {
    const mix = audio.current;
    if (mix.raceId !== raceId || mix.meId !== meId) stop();
    // Round, phase and active car changes reset the cockpit's draft gear.
    Object.assign(mix, { raceId, meId, selectedGear: gear });
    mix.remoteTurn = active != null && active !== meId;
  }, [raceId, meId, gear, round, phase, active, stop]);

  useLayoutEffect(() => {
    Object.assign(audio.current, { onScreen: Boolean(raceId && !curtain), enabled, finished: phase === 'finished' });
    refresh();
  }, [raceId, meId, gear, round, phase, active, curtain, enabled, refresh]);

  useEffect(() => {
    const unsubscribe = onSoundReady(refresh);
    const stopOnExit = () => stop();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    window.addEventListener('pagehide', stopOnExit);
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('pagehide', stopOnExit);
      stop();
    };
  }, [refresh, stop]);

  const chooseGear = useCallback((next) => {
    audio.current.selectedGear = next;
    syncMotor();
  }, [syncMotor]);

  const playMotorMotion = useCallback((local, delayMs, durationMs) => {
    if (document.hidden) return () => {};
    const { motions } = audio.current;
    const motion = { local, playing: false, stop: end };
    const length = local ? Math.min(580, Math.max(220, durationMs)) : durationMs;
    let endTimer;
    const startTimer = window.setTimeout(() => {
      const mix = audio.current;
      if (!mix.onScreen || !mix.enabled || mix.finished || document.hidden) {
        end();
        return;
      }
      motion.playing = true;
      syncMotor();
      endTimer = window.setTimeout(end, length);
    }, delayMs);
    motions.add(motion);

    function end() {
      window.clearTimeout(startTimer);
      window.clearTimeout(endTimer);
      if (motions.delete(motion) && motion.playing) syncMotor();
    }
    return end;
  }, [syncMotor]);

  return useMemo(() => ({ chooseGear, playMotorMotion }), [chooseGear, playMotorMotion]);
}
