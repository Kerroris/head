import { useCallback, useEffect, useMemo, useState } from 'react';
import Motor from '../lib/motor.js';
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

let raceCounter = 0;

/**
 * One-device game: the engine runs in the browser and the full state is saved after every move.
 * Returns { game, state, actorId, needsCurtain, error, start, submitPlan, submitAction, unlock,
 * quit, dismissError }. `state` is the public view for the acting human, so screens cannot read
 * another hand. `needsCurtain` is true while the device must be handed to `actorId` first.
 */
export default function useLocalGame() {
  const [game, setGame] = useState(loadLocalGame);
  // Identifies this race for the screens (a new race, or a saved one reopened, gets a new id).
  const [raceId, setRaceId] = useState(() => (raceCounter += 1));
  const [unlockedActor, setUnlockedActor] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    saveLocalGame(game);
  }, [game]);

  const actorId = game ? pickActor(game) : null;
  const state = useMemo(() => (game ? Motor.publicState(game, actorId) : null), [game, actorId]);
  const humanCount = game ? game.players.filter((player) => player.human).length : 0;
  const needsCurtain = Boolean(game)
    && humanCount > 1
    && game.phase !== 'finished'
    && unlockedActor !== actorId;

  const start = useCallback((config) => {
    try {
      const next = Motor.create(config);
      Motor.auto(next);
      setGame(next);
      setRaceId((raceCounter += 1));
      setUnlockedActor(null);
      setError('');
      return true;
    } catch (failure) {
      setError(failure.message);
      return false;
    }
  }, []);

  const apply = useCallback((change) => {
    try {
      const next = structuredClone(game);
      change(next);
      Motor.auto(next);
      setGame(next);
      setError('');
      return true;
    } catch (failure) {
      setError(failure.message);
      return false;
    }
  }, [game]);

  const submitPlan = useCallback(
    (plan) => apply((next) => Motor.submit(next, actorId, plan)),
    [apply, actorId],
  );
  const submitAction = useCallback(
    (action) => apply((next) => Motor.action(next, actorId, action)),
    [apply, actorId],
  );
  const unlock = useCallback(() => setUnlockedActor(actorId), [actorId]);
  const quit = useCallback(() => setGame(null), []);
  const dismissError = useCallback(() => setError(''), []);

  return {
    game, raceId, state, actorId, needsCurtain, error,
    start, submitPlan, submitAction, unlock, quit, dismissError,
  };
}
