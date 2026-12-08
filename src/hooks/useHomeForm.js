import { useState } from 'react';
import { DEFAULT_MODE, modeLaps } from '../lib/gameModes.js';
import Motor from '../lib/motor.js';
import { ROOM_CODE_LENGTH, isValidCode, normalizeCode } from '../lib/invite.js';

const DEFAULT_COUNT = 6;
const MAX_NAME_LENGTH = 24;

const cleanName = (value) => value.trim().slice(0, MAX_NAME_LENGTH);

/**
 * State of the home form and the payloads it sends. `invitedCode` (from ?room=) opens the join
 * form with the code already filled in.
 */
export default function useHomeForm(invitedCode) {
  const [mode, setMode] = useState(invitedCode ? 'online' : 'local');
  const [onlineAction, setOnlineAction] = useState(invitedCode ? 'join' : 'create');
  const [track, setTrack] = useState(0);
  const [laps, setLaps] = useState(Motor.tracks[0].laps);
  const [count, setCount] = useState(DEFAULT_COUNT);
  const [humans, setHumans] = useState(1);
  const [gameMode, setGameMode] = useState(DEFAULT_MODE);
  const [names, setNames] = useState([]);
  const [teams, setTeams] = useState(() => Motor.colors.map((_, team) => team));
  const [onlineTeam, setOnlineTeam] = useState();
  const [code, setCode] = useState(invitedCode);

  const selectTrack = (index) => {
    setTrack(index);
    setLaps(Motor.tracks[index].laps);
  };
  const selectCount = (next) => {
    setCount(next);
    setHumans((current) => Math.min(current, next));
  };
  const setHumanName = (index, value) => {
    setNames((current) => {
      const next = [...current];
      next[index] = value;
      return next;
    });
  };
  const setHumanTeam = (index, team) => {
    setTeams((current) => {
      const previousSeat = current.indexOf(team);
      if (previousSeat < humans && previousSeat !== index) return current;
      const next = [...current];
      next[previousSeat] = current[index];
      next[index] = team;
      return next;
    });
  };

  // The first name field is "your name" in every mode; hot-seat adds one field per extra human.
  const name = names[0] || '';
  const isJoining = mode === 'online' && onlineAction === 'join';
  // Sprint and Resistencia set the laps themselves; the engine applies the same rule.
  const fixedLaps = modeLaps(gameMode, Motor.tracks[track]);
  const raceLaps = fixedLaps ?? laps;
  const joinProblem = isValidCode(code)
    ? ''
    : 'El código tiene ' + ROOM_CODE_LENGTH + ' caracteres, sin 0, 1, I ni O.';

  const localConfig = () => ({
    track,
    laps: raceLaps,
    count,
    mode: gameMode,
    humans,
    teams: teams.slice(0, humans),
    names: Array.from({ length: humans }, (_, index) => cleanName(names[index] || '')),
  });
  const createPayload = () => ({ name: cleanName(name), track, laps: raceLaps, count, mode: gameMode, team: onlineTeam });
  const joinPayload = () => ({ code: normalizeCode(code), name: cleanName(name), team: onlineTeam });

  return {
    mode, setMode, onlineAction, setOnlineAction, track, selectTrack, laps, setLaps,
    count, selectCount, humans, setHumans, names, setHumanName, name, gameMode, setGameMode, fixedLaps,
    code, setCode: (value) => setCode(normalizeCode(value).slice(0, ROOM_CODE_LENGTH)),
    isJoining, joinProblem, localConfig, createPayload, joinPayload,
    teams, setHumanTeam, onlineTeam, setOnlineTeam,
  };
}
