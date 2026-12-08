import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from '../lib/api.js';
import { isLanMode } from '../lib/invite.js';
import { loadCredentials, saveCredentials } from '../lib/storage.js';
import usePolling from './usePolling.js';

const POLL_MS = 1200;
const DEFAULT_RETRY_SECONDS = 5;
const SEAT_LOST_MESSAGE = 'Tu asiento en la sala ya no está activo. Vuelve a entrar con el código.';
const HOST_TRANSFERRED_MESSAGE = 'Transferiste el anfitrión y saliste de la sala.';

function receivedView(next, previous) {
  const clock = next.clock;
  let deadline = null;
  if (clock && Number.isFinite(next.serverNow)) {
    const unchanged = clock.key === previous?.clock?.key && clock.deadline === previous?.clock?.deadline;
    deadline = unchanged ? previous.deadline : Date.now() + Math.max(0, clock.deadline - next.serverNow);
  }
  return { ...next, deadline };
}

// A different invitation takes precedence over a previously saved seat.
function loadInitialCredentials(invite) {
  const saved = loadCredentials();
  const mode = isLanMode(saved?.mode) ? 'lan' : 'online';
  if (saved && invite && (mode !== invite.mode || (invite.code && saved.code !== invite.code))) return null;
  return saved;
}

/**
 * LAN or online room session: seat credentials, the latest view, polling and every room action.
 * Returns { credentials, view, busy, error, notice, connection, ...actions }. `view` is null until
 * the first answer. Actions resolve to true when the server accepted them. Latest request wins:
 * answers older than the newest request are ignored, and polling skips ticks while an action runs.
 */
export default function useRoom(invite, dismissInvite) {
  const [credentials, setCredentials] = useState(() => loadInitialCredentials(invite));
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

  const forgetSeat = useCallback((message, keepHosting = false) => {
    latestRequest.current += 1;
    void api.closeRoom(credentials, keepHosting);
    saveCredentials(null);
    setCredentials(null);
    setView(null);
    setNotice(message);
  }, [credentials]);

  const enterRoom = useCallback((data, mode) => {
    const { token, ...nextView } = data;
    const seat = { code: nextView.code, token, mode };
    saveCredentials(seat);
    dismissInvite();
    setCredentials(seat);
    setView(receivedView(nextView));
    setError('');
    setNotice('');
    setConnection('ok');
    pausedUntil.current = 0;
  }, [dismissInvite]);

  const loadRoom = useCallback(async () => {
    if (!credentials) return;
    latestRequest.current += 1;
    const ticket = latestRequest.current;
    try {
      const next = await api.getRoom(credentials);
      if (ticket !== latestRequest.current) return;
      setConnection('ok');
      setView((current) => (current && current.revision === next.revision ? current : receivedView(next, current)));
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
      if (ticket === latestRequest.current) setView((current) => receivedView(next, current));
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

  const enter = useCallback(async (mode, call) => {
    if (isBusy.current) return false;
    isBusy.current = true;
    setBusy(true);
    setError('');
    try {
      enterRoom(await call(), mode);
      return true;
    } catch (failure) {
      if (!noteRateLimit(failure)) setError(failure.message);
      return false;
    } finally {
      isBusy.current = false;
      setBusy(false);
    }
  }, [enterRoom, noteRateLimit]);

  const create = useCallback((mode, config) => enter(mode, () => api.createRoom(mode, config)), [enter]);
  const join = useCallback((mode, form) => enter(mode, async () => {
    setJoinConflict(null);
    try {
      return await api.joinRoom(mode, form);
    } catch (failure) {
      if (failure.takenTeams) setJoinConflict({ mode, code: form.code, teams: failure.takenTeams });
      throw failure;
    }
  }), [enter]);

  const start = useCallback(() => runAction(() => api.startRace(credentials)), [runAction, credentials]);
  const setReady = useCallback((ready) => runAction(() => api.setReady(credentials, ready)), [runAction, credentials]);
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

  const leave = useCallback(async () => {
    if (isBusy.current) return;
    dismissInvite();
    if (!credentials || !view) {
      forgetSeat('');
      return;
    }
    isBusy.current = true;
    setBusy(true);
    setError('');
    latestRequest.current += 1;
    try {
      await api.leaveRoom(credentials);
      forgetSeat('', true);
    } catch (failure) {
      if (failure.status === 401 || failure.status === 404) forgetSeat('', true);
      else if (!noteRateLimit(failure)) setError(failure.message);
    } finally {
      isBusy.current = false;
      setBusy(false);
    }
  }, [credentials, view, dismissInvite, forgetSeat, noteRateLimit]);
  const dismissError = useCallback(() => {
    setError('');
    setJoinConflict(null);
  }, []);
  const dismissNotice = useCallback(() => setNotice(''), []);

  return {
    credentials, view, busy, error, notice, connection, joinConflict,
    create, join, start, setReady, changeTeam, transferHost, submitPlan, submitAction, leave, dismissError, dismissNotice,
  };
}
