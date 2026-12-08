import { useCallback, useState } from 'react';
import { clearInviteFromUrl, readInvite } from '../lib/invite.js';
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
    raceId: room.credentials.mode + '-' + view.code,
    isReconnecting: room.connection === 'retrying',
    isHotSeat: false,
    deadline: view.deadline ?? null,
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
    raceId: 'local-' + local.raceId,
    isReconnecting: false,
    deadline: local.deadline,
    // Several people share this device, so "tú" would be wrong for everyone but the one holding it.
    isHotSeat: local.game.players.filter((player) => player.human).length > 1,
  };
}

function pickScreen(room, local, invite) {
  if (room.credentials) {
    if (!room.view) return SCREENS.CONNECTING;
    return room.view.status === 'lobby' ? SCREENS.LOBBY : SCREENS.RACE;
  }
  if (invite || !local.game) return SCREENS.HOME;
  return local.needsCurtain ? SCREENS.CURTAIN : SCREENS.RACE;
}

/**
 * Joins the network room and the one-device game into one session for the app shell. Returns
 * { screen, room, local, race }, where `race` has the same shape for both modes (state, meId, busy,
 * error, actions, exit) so the race screens never know which mode they are in.
 */
export default function useSession() {
  const [invite, setInvite] = useState(readInvite);
  const dismissInvite = useCallback(() => {
    clearInviteFromUrl();
    setInvite(null);
  }, []);
  const room = useRoom(invite, dismissInvite);
  const local = useLocalGame(!room.credentials && !invite);
  const screen = pickScreen(room, local, invite);
  let race = null;
  if (screen === SCREENS.RACE || screen === SCREENS.CURTAIN) {
    race = room.credentials ? roomRace(room) : localRace(local);
  }
  return { screen, room, local, race, invite };
}
