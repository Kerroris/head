import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from '../lib/api.js';
import { clearInviteFromUrl, readInviteCode } from '../lib/invite.js';
import { loadCredentials, saveCredentials } from '../lib/storage.js';
import usePolling from './usePolling.js';

const POLL_MS = 1200;
const DEFAULT_RETRY_SECONDS = 5;
const SEAT_LOST_MESSAGE = 'Tu asiento en la sala ya no está activo. Vuelve a entrar con el código.';
const HOST_TRANSFERRED_MESSAGE = 'Transferiste el anfitrión y saliste de la sala.';

// A different invite link means the person wants another room: the old seat is forgotten.
function loadInitialCredentials() {
  const saved = loadCredentials();
  const invite = readInviteCode();
  if (saved && invite && saved.code !== invite) {
    saveCredentials(null);
    return null;
  }
  return saved;
}

/**
 * Online room session: seat credentials, the latest room view, polling and every room action.
 * Returns { credentials, view, busy, error, notice, connection, ...actions }. `view` is null until
 * the first answer. Actions resolve to true when the server accepted them. Latest request wins:
 * answers older than the newest request are ignored, and polling skips ticks while an action runs.
 */
export default function useRoom() {
  const [credentials, setCredentials] = useState(loadInitialCredentials);
  const [view, setView] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [joinConflict, setJoinConflict] = useState(null);
  const [connection, setConnection] = useState('ok');
  const latestRequest = useRef(0);
  const isBusy = useRef(false);
  // After a 429 the server says how long to wait (Retry-After); polling stays quiet until then.
  const pausedUntil = useRef(0);

  const noteRateLimit = useCallback((failure) => {
    if (failure.status !== 429) return false;
    const seconds = failure.retryAfter || DEFAULT_RETRY_SECONDS;
    pausedUntil.current = Date.now() + seconds * 1000;
    setError('Demasiadas solicitudes. Intenta de nuevo en ' + seconds + ' s.');
    return true;
  }, []);

  useEffect(() => () => {
    latestRequest.current += 1;
  }, []);

  const forgetSeat = useCallback((message) => {
    latestRequest.current += 1;
    saveCredentials(null);
    setCredentials(null);
    setView(null);
    setNotice(message);
  }, []);

  const enterRoom = useCallback((data) => {
    const { token, ...nextView } = data;
    const seat = { code: nextView.code, token };
    saveCredentials(seat);
    clearInviteFromUrl();
    setCredentials(seat);
    setView(nextView);
    setError('');
    setNotice('');
    setConnection('ok');
  }, []);

  const loadRoom = useCallback(async () => {
    if (!credentials) return;
    latestRequest.current += 1;
    const ticket = latestRequest.current;
    try {
      const next = await api.getRoom(credentials);
      if (ticket !== latestRequest.current) return;
      setConnection('ok');
      setView((current) => (current && current.revision === next.revision ? current : next));
    } catch (failure) {
      if (ticket !== latestRequest.current) return;
      if (failure.status === 401 || failure.status === 404) forgetSeat(SEAT_LOST_MESSAGE);
      else if (!noteRateLimit(failure)) setConnection('retrying');
    }
  }, [credentials, forgetSeat, noteRateLimit]);

  const poll = useCallback(() => {
    if (!isBusy.current && Date.now() >= pausedUntil.current) loadRoom();
  }, [loadRoom]);

  usePolling(poll, { enabled: Boolean(credentials), intervalMs: POLL_MS });

  // Runs one server call that answers with a room view; a 409 refetches so the person can choose again.
  const runAction = useCallback(async (call) => {
    if (isBusy.current) return false;
    isBusy.current = true;
    setBusy(true);
    setError('');
    latestRequest.current += 1;
    const ticket = latestRequest.current;
    let accepted = false;
    try {
      const next = await call();
      if (ticket === latestRequest.current) setView(next);
      accepted = true;
    } catch (failure) {
      if (!noteRateLimit(failure)) setError(failure.message);
      if (failure.status === 409) await loadRoom();
    } finally {
      isBusy.current = false;
      setBusy(false);
    }
    return accepted;
  }, [loadRoom, noteRateLimit]);

  const enter = useCallback(async (call) => {
    if (isBusy.current) return false;
    isBusy.current = true;
    setBusy(true);
    setError('');
    try {
      enterRoom(await call());
      return true;
    } catch (failure) {
      if (!noteRateLimit(failure)) setError(failure.message);
      return false;
    } finally {
      isBusy.current = false;
      setBusy(false);
    }
  }, [enterRoom, noteRateLimit]);

  const create = useCallback((config) => enter(() => api.createRoom(config)), [enter]);
  const join = useCallback((form) => enter(async () => {
    setJoinConflict(null);
    try {
      return await api.joinRoom(form);
    } catch (failure) {
      if (failure.takenTeams) setJoinConflict({ code: form.code, teams: failure.takenTeams });
      throw failure;
    }
  }), [enter]);

  const start = useCallback(() => runAction(() => api.startRace(credentials)), [runAction, credentials]);
  const changeTeam = useCallback((team) => runAction(() => api.changeTeam(credentials, team)), [runAction, credentials]);

  // The server removes the previous host's seat on transfer, so the room is left instead of refetched.
  const transferHost = useCallback(async (targetId) => {
    if (isBusy.current) return;
    isBusy.current = true;
    setBusy(true);
    setError('');
    try {
      await api.transferHost(credentials, targetId);
      forgetSeat(HOST_TRANSFERRED_MESSAGE);
    } catch (failure) {
      if (!noteRateLimit(failure)) setError(failure.message);
    } finally {
      isBusy.current = false;
      setBusy(false);
    }
  }, [credentials, forgetSeat, noteRateLimit]);

  const submitPlan = useCallback((plan) => runAction(
    () => api.sendPlan(credentials, plan, view.state.round),
  ), [runAction, credentials, view]);

  const submitAction = useCallback((action) => runAction(
    () => api.sendAction(credentials, action, view.state.revision),
  ), [runAction, credentials, view]);

  const leave = useCallback(() => forgetSeat(''), [forgetSeat]);
  const dismissError = useCallback(() => {
    setError('');
    setJoinConflict(null);
  }, []);
  const dismissNotice = useCallback(() => setNotice(''), []);

  return {
    credentials, view, busy, error, notice, connection, joinConflict,
    create, join, start, changeTeam, transferHost, submitPlan, submitAction, leave, dismissError, dismissNotice,
  };
}
