import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Motor from '../lib/motor.js';
import { DEFAULT_TIME_MODE, nextClock, playExpired, timeExpiredMessage } from '../lib/raceClock.js';
import { loadLocalGame, saveLocalGame } from '../lib/storage.js';

// The human who must act on this device: the first human still planning, else the active human.
function pickActor(game) {
  const humans = game.players.filter((player) => player.human);
  if (game.phase === 'planning') {
    const planned = Object.keys(game.plans).map(Number);
    const pending = Motor.order(game).find((player) => player.human && !planned.includes(player.id));
    if (pending) return pending.id;
  }
  const active = game.players[game.active];
  if (active && active.human) return active.id;
  return humans.length ? humans[0].id : 0;
}

function isHotSeat(game) {
  return game.players.filter((pilot) => pilot.human).length > 1;
}

function requiresCurtain(game, actor, unlockedActor) {
  return game.phase !== 'finished' && unlockedActor !== actor && isHotSeat(game);
}

function deviceClock(game, unlockedActor, time) {
  const actor = pickActor(game);
  if (requiresCurtain(game, actor, unlockedActor)) return null;
  return nextClock(game, game.pace, game.clock, time, actor);
}

let raceCounter = 0;

/**
 * One-device game: the engine runs in the browser and the full state is saved after every move.
 * Returns { game, state, actorId, needsCurtain, error, start, submitPlan, submitAction, unlock,
 * quit, dismissError }. `state` is the public view for the acting human, so screens cannot read
 * another hand. `needsCurtain` is true while the device must be handed to `actorId` first.
 */
export default function useLocalGame(active = true) {
  const [game, setGame] = useState(loadLocalGame);
  const gameRef = useRef(game);
  // Identifies this race for the screens (a new race, or a saved one reopened, gets a new id).
  const [raceId, setRaceId] = useState(() => (raceCounter += 1));
  const [unlockedActor, setUnlockedActor] = useState(null);
  const [error, setError] = useState('');
  const [expiredClock, setExpiredClock] = useState(null);

  useEffect(() => {
    saveLocalGame(game);
  }, [game]);

  const actorId = game ? pickActor(game) : null;
  const state = useMemo(() => (game ? Motor.publicState(game, actorId) : null), [game, actorId]);
  const needsCurtain = Boolean(game && requiresCurtain(game, actorId, unlockedActor));
  const clock = active ? game?.clock : null;

  const commit = useCallback((next) => {
    gameRef.current = next;
    setGame(next);
  }, []);

  const start = useCallback((config) => {
    try {
      const next = Motor.create(config);
      Motor.auto(next);
      next.pace = config.pace ?? DEFAULT_TIME_MODE;
      next.clock = deviceClock(next, null, Date.now());
      commit(next);
      setRaceId((raceCounter += 1));
      setUnlockedActor(null);
      setError('');
      setExpiredClock(null);
      return true;
    } catch (failure) {
      setError(failure.message);
      return false;
    }
  }, [commit]);

  const apply = useCallback((change, scheduledClock) => {
    try {
      const current = gameRef.current;
      if (!current || (scheduledClock && current.clock !== scheduledClock)) return false;
      const actor = pickActor(current);
      if (!scheduledClock && requiresCurtain(current, actor, unlockedActor)) return false;
      const time = Date.now();
      const expired = current.clock?.deadline <= time;
      if (scheduledClock && !expired) return false;
      const next = structuredClone(current);
      if (expired) playExpired(Motor, next, actor);
      else {
        change(next, actor);
        Motor.auto(next);
      }
      next.clock = deviceClock(next, unlockedActor, time);
      commit(next);
      setError('');
      if (expired) {
        const pilotName = isHotSeat(current) ? current.players[actor].name : undefined;
        setExpiredClock({ key: current.clock.key, notice: timeExpiredMessage(pilotName) });
      }
      return !expired;
    } catch (failure) {
      setError(failure.message);
      return false;
    }
  }, [commit, unlockedActor]);

  useEffect(() => {
    if (!clock || game.phase === 'finished') return undefined;
    let timer;
    function expire() {
      const remaining = clock.deadline - Date.now();
      if (remaining > 0) timer = window.setTimeout(expire, remaining);
      else apply(null, clock);
    }
    timer = window.setTimeout(expire, Math.max(0, clock.deadline - Date.now()));
    return () => window.clearTimeout(timer);
  }, [apply, clock, game?.phase]);

  const submitPlan = useCallback(
    (plan) => apply((next, actor) => Motor.submit(next, actor, plan)),
    [apply],
  );
  const submitAction = useCallback(
    (action) => apply((next, actor) => Motor.action(next, actor, action)),
    [apply],
  );
  const unlock = useCallback(() => {
    const current = gameRef.current;
    if (!current) return;
    const actor = pickActor(current);
    setUnlockedActor(actor);
    commit({ ...current, clock: deviceClock(current, actor, Date.now()) });
  }, [commit]);
  const quit = useCallback(() => {
    setExpiredClock(null);
    commit(null);
  }, [commit]);
  const dismissError = useCallback(() => setError(''), []);
  const dismissExpiryNotice = useCallback(() => setExpiredClock(null), []);

  return {
    game, raceId, state, actorId, needsCurtain, error, deadline: needsCurtain ? null : clock?.deadline ?? null,
    isHotSeat: Boolean(game && isHotSeat(game)),
    expiryKey: expiredClock?.key ?? null, expiryNotice: expiredClock?.notice ?? '', dismissExpiryNotice,
    start, submitPlan, submitAction, unlock, quit, dismissError,
  };
}
