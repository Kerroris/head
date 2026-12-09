import { useCallback, useEffect, useState } from 'react';
import { clearInviteFromUrl, readInvite } from '../lib/invite.js';
import useLocalGame from './useLocalGame.js';
import useTutorialGame from './useTutorialGame.js';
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
    leaveOptions: { busy: room.busy, lastHuman: view.seats.length === 1, lanHosting: view.lanHosting === true },
    roomCode: view.code,
    raceId: room.credentials.mode + '-' + view.code,
    isReconnecting: room.connection === 'retrying',
    expiryKey: view.expiryKey,
    expiryNotice: room.expiryNotice,
    dismissExpiryNotice: room.dismissExpiryNotice,
    isHotSeat: false,
    deadline: view.deadline ?? null,
  };
}

function localRace(local, room) {
  return {
    state: local.state,
    meId: local.actorId,
    busy: false,
    error: local.error,
    dismissError: local.dismissError,
    submitPlan: local.submitPlan,
    submitAction: local.submitAction,
    exit: local.quit,
    leaveOptions: { busy: false, lastHuman: false, lanHosting: false },
    roomCode: '',
    raceId: 'local-' + local.raceId,
    isReconnecting: false,
    exitNotice: room.notice,
    dismissExitNotice: room.dismissNotice,
    expiryKey: local.expiryKey,
    expiryNotice: local.expiryNotice,
    dismissExpiryNotice: local.dismissExpiryNotice,
    deadline: local.deadline,
    isHotSeat: local.isHotSeat,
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
  const { tutorial, race: tutorialRace, start: startTutorial } = useTutorialGame();
  // A room that arrives (a late join, an invite) always wins: the practice closes, its progress is saved.
  const { active: tutorialActive, exit: exitTutorial } = tutorial;
  const hasRoom = Boolean(room.credentials);
  useEffect(() => {
    if (hasRoom && tutorialActive) exitTutorial();
  }, [hasRoom, tutorialActive, exitTutorial]);
  // The tutorial is opened from the home screen and covers it until the player leaves it.
  if (tutorialRace && !hasRoom) {
    return { screen: SCREENS.RACE, room, local, race: tutorialRace, invite, tutorial, startTutorial };
  }
  const screen = pickScreen(room, local, invite);
  let race = null;
  if (screen === SCREENS.RACE || screen === SCREENS.CURTAIN) {
    race = room.credentials ? roomRace(room) : localRace(local, room);
  }
  return { screen, room, local, race, invite, tutorial, startTutorial };
}
