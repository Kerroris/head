import useLocalGame from './useLocalGame.js';
import useRoom from './useRoom.js';

export const SCREENS = {
  HOME: 'home',
  CONNECTING: 'connecting',
  LOBBY: 'lobby',
  CURTAIN: 'curtain',
  RACE: 'race',
};

function roomRace(room) {
  const { view } = room;
  return {
    state: view.state,
    meId: view.me,
    busy: room.busy,
    error: room.error,
    dismissError: room.dismissError,
    submitPlan: room.submitPlan,
    submitAction: room.submitAction,
    exit: room.leave,
    roomCode: view.code,
    isReconnecting: room.connection === 'retrying',
  };
}

function localRace(local) {
  return {
    state: local.state,
    meId: local.actorId,
    busy: false,
    error: local.error,
    dismissError: local.dismissError,
    submitPlan: local.submitPlan,
    submitAction: local.submitAction,
    exit: local.quit,
    roomCode: '',
    isReconnecting: false,
  };
}

function pickScreen(room, local) {
  if (room.credentials) {
    if (!room.view) return SCREENS.CONNECTING;
    return room.view.status === 'lobby' ? SCREENS.LOBBY : SCREENS.RACE;
  }
  if (!local.game) return SCREENS.HOME;
  return local.needsCurtain ? SCREENS.CURTAIN : SCREENS.RACE;
}

/**
 * Joins the online room and the local game into one session for the app shell. Returns
 * { screen, room, local, race }, where `race` has the same shape for both modes (state, meId, busy,
 * error, actions, exit) so the race screens never know which mode they are in.
 */
export default function useSession() {
  const room = useRoom();
  const local = useLocalGame();
  const screen = pickScreen(room, local);
  let race = null;
  if (screen === SCREENS.RACE || screen === SCREENS.CURTAIN) {
    race = room.credentials ? roomRace(room) : localRace(local);
  }
  return { screen, room, local, race };
}
