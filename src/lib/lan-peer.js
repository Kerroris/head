import '../../engine.js';
import '../../lib/errors.js';
import '../../lib/race-clock.js';
import '../../lib/memory-store.js';
import '../../lib/room-service.js';
import { ApiError, request } from './api.js';
import { connectChannel, describe, lanError, localSdp, newPeer, serveChannel, waitForChannel } from './lan-channel.js';

const { Motor, KillEngineErrors, KillEngineClock, KillEngineMemoryStore, KillEngineRoomService } = globalThis;
const { createRoomService, joinableRoom, TTL } = KillEngineRoomService(Motor, KillEngineErrors, KillEngineClock);
const createMemoryStore = KillEngineMemoryStore(KillEngineErrors.fail);

const HOST_KEY = 'kill-engine-lan-host';
const PAUSE = 1250;
const ADVERTISE_EVERY = 10_000;
const CHANNEL = 'kill-engine';
const HOST_CLIENT = 'host';
const randomBytes = (count) => crypto.getRandomValues(new Uint8Array(count));
const hex = (bytes) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
const sha256 = async (text) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
function signal(type, body, cancel) {
  const timeout = AbortSignal.timeout?.(6000);
  const stop = cancel && timeout ? AbortSignal.any?.([cancel, timeout]) ?? cancel : cancel ?? timeout;
  return request('/api/lan-signal', { method: 'POST', body: { type, ...body }, signal: stop });
}
const wait = (delay) => new Promise((resolve) => setTimeout(resolve, delay));

const hostedRooms = new Map();
let guest;
let restoring;

function saveHost(value) {
  try {
    if (value) sessionStorage.setItem(HOST_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(HOST_KEY);
  } catch (error) {
    console.warn('kill-engine: could not save the LAN room', error);
  }
}

function readHost() {
  try { return JSON.parse(sessionStorage.getItem(HOST_KEY)); }
  catch { return null; }
}

function createHost(secret) {
  const store = createMemoryStore();
  const session = { secret, code: '', room: null, peers: new Set(), timer: null, active: false, persist: true };
  const service = createRoomService({
    ...store,
    async cas(code, revision, room, ttl) {
      const result = await store.cas(code, revision, room, ttl);
      if (result) {
        session.room = room;
        if (session.persist) saveHost({ secret, room });
      }
      return result;
    },
  }, { randomBytes, seatKey: sha256, equalKeys: (a, b) => a === b, clientKey: (value) => value });
  return Object.assign(session, { store, service });
}

function dispatch(session, client, { type, token, body }) {
  const { service, code } = session;
  if (type === 'peek') return joinableRoom(session.room);
  if (type === 'join') return service.join(client, { ...body, code });
  if (type === 'view') return service.view(client, code, token ?? '');
  if (type === 'act' && body?.type !== 'transferHost') return service.act(client, code, token ?? '', body);
  throw new ApiError('Acción de red local no válida.', 400);
}

async function answerOffer(session, { id, sdp }) {
  if (!session.active || session.peers.size >= 14) return;
  const peer = newPeer();
  session.peers.add(peer);
  const close = () => {
    if (!session.peers.delete(peer)) return;
    clearTimeout(deadline);
    peer.close();
  };
  const deadline = setTimeout(() => { if (peer.connectionState !== 'connected') close(); }, 16_000);
  peer.addEventListener('connectionstatechange', () => {
    if (peer.connectionState === 'failed' || peer.connectionState === 'closed') close();
  });
  peer.addEventListener('datachannel', ({ channel }) => {
    if (channel.label !== CHANNEL) return channel.close();
    channel.addEventListener('close', close, { once: true });
    channel.addEventListener('open', () => clearTimeout(deadline), { once: true });
    serveChannel(channel, (message) => dispatch(session, id, message));
  }, { once: true });
  try {
    await peer.setRemoteDescription({ type: 'offer', sdp: localSdp(sdp) });
    const answer = await describe(peer, 'answer');
    if (session.active) await signal('answer', { code: session.code, secret: session.secret, guest: id, sdp: answer });
    else close();
  } catch {
    close();
  }
}

function listen(session) {
  session.active = true;
  const attempted = new Set();
  let nextAdvertisement = 0;
  const poll = async () => {
    if (!session.room.seats.length) return closePeerRoom(session.code);
    if (Date.now() >= nextAdvertisement && joinableRoom(session.room)) {
      nextAdvertisement = Date.now() + ADVERTISE_EVERY;
      void signal('advertise', { code: session.code, secret: session.secret }).catch((error) => {
        if (error.status && error.status !== 404) console.warn('kill-engine: LAN announcement failed', error);
      });
    }
    try {
      const { offers } = await signal('poll', { code: session.code, secret: session.secret });
      if (!session.active) return;
      const pending = new Set(offers.map(({ id }) => id));
      for (const id of attempted) if (!pending.has(id)) attempted.delete(id);
      for (const offer of offers) {
        if (attempted.has(offer.id)) continue;
        attempted.add(offer.id);
        void answerOffer(session, offer).catch((error) => console.warn('kill-engine: LAN connection failed', error));
      }
    } catch (error) {
      if (session.active && error.status === 404) {
        await signal('register', { code: session.code, secret: session.secret }).catch(() => {});
      }
    } finally {
      if (session.active) session.timer = setTimeout(poll, PAUSE);
    }
  };
  void poll();
}

export async function createPeerRoom(body) {
  const session = createHost(hex(randomBytes(32)));
  const view = await session.service.create(HOST_CLIENT, body);
  const { code } = view;
  await signal('register', { code, secret: session.secret, discoverable: true });
  const { room } = await session.store.read(code);
  Object.assign(session, { code, room });
  hostedRooms.set(code, session);
  saveHost({ secret: session.secret, room });
  listen(session);
  return { ...view, lanHosting: true };
}

async function restoreHost(code) {
  const saved = readHost();
  if (saved?.room?.code !== code || typeof saved.secret !== 'string' || !/^[0-9a-f]{64}$/.test(saved.secret) ||
      !Array.isArray(saved.room.seats) || !saved.room.seats.length) return null;
  const session = createHost(saved.secret);
  session.code = code;
  session.room = saved.room;
  await session.store.create(code, saved.room, TTL.active);
  if (readHost()?.secret !== saved.secret) return null;
  hostedRooms.set(code, session);
  listen(session);
  return session;
}

function disconnectGuest(session = guest) {
  if (!session || session.closed) return;
  if (guest === session) guest = null;
  session.closed = true;
  session.peer.close();
}

function guestSession(code) {
  const peer = newPeer();
  return { code, peer, channel: peer.createDataChannel(CHANNEL) };
}

async function connectGuest(session, { probe = false, cancel } = {}) {
  const { code, peer, channel } = session;
  const guestId = hex(randomBytes(32));
  const sdp = await describe(peer, 'offer');
  const keys = { code, guest: guestId };
  if (session.closed) throw lanError();
  await signal('offer', { ...keys, sdp }, cancel);
  try {
    const deadline = Date.now() + (probe ? 6500 : 14_000);
    while (!session.closed && Date.now() < deadline) {
      const answer = await signal('receive', keys, cancel);
      if (answer.sdp) {
        await peer.setRemoteDescription({ type: 'answer', sdp: localSdp(answer.sdp) });
        await waitForChannel(channel, probe ? 3500 : undefined);
        return connectChannel(channel, () => disconnectGuest(session));
      }
      await wait(750);
    }
    throw lanError();
  } finally {
    void signal('consume', keys).catch(() => {});
  }
}

function guestRequest(code, message) {
  if (guest?.code !== code || guest.channel.readyState === 'closed' || guest.peer.connectionState === 'failed') {
    disconnectGuest();
    const session = guestSession(code);
    guest = session;
    session.connection = connectGuest(session).catch((error) => {
      disconnectGuest(session);
      throw error instanceof ApiError ? error : lanError();
    });
  }
  return guest.connection.then((send) => send(message));
}

export async function discoverPeerRooms({ cancel, onRoom } = {}) {
  const { codes } = await signal('discover', {}, cancel);
  const results = await Promise.all(codes.map(async (code) => {
    if (cancel?.aborted) return null;
    const session = guestSession(code);
    const abort = () => disconnectGuest(session);
    cancel?.addEventListener('abort', abort, { once: true });
    try {
      const send = await connectGuest(session, { probe: true, cancel });
      const room = await send({ type: 'peek' });
      if (cancel?.aborted || room?.code !== code || typeof room.host !== 'string' || Array.from(room.host).length > 24 ||
          !Number.isInteger(room.capacity) || !Number.isInteger(room.seats) || room.seats >= room.capacity ||
          !['lobby', 'racing'].includes(room.status) || !Number.isInteger(room.available) ||
          room.available < 1 || room.available > room.capacity) return null;
      onRoom?.(room);
      return room;
    } catch {
      return null;
    } finally {
      cancel?.removeEventListener('abort', abort);
      disconnectGuest(session);
    }
  }));
  return results.filter(Boolean);
}

export async function joinPeerRoom(body) {
  const session = hostedRooms.get(body.code);
  const message = { type: 'join', body };
  if (!session) return guestRequest(body.code, message);
  const joined = await dispatch(session, HOST_CLIENT, message);
  session.persist = true;
  saveHost({ secret: session.secret, room: session.room });
  return { ...joined, lanHosting: true };
}

export async function peerRoomRequest({ code, token }, type, body) {
  if (!hostedRooms.has(code) && readHost()?.room?.code === code) {
    restoring ??= restoreHost(code).finally(() => { restoring = null; });
    await restoring;
  }
  const message = { type, token, body };
  const session = hostedRooms.get(code);
  if (session) {
    const response = await dispatch(session, HOST_CLIENT, message);
    return response.ok ? response : { ...response, lanHosting: true };
  }
  return guestRequest(code, message);
}

export function closePeerRoom(code, keepHosting = false) {
  const session = hostedRooms.get(code);
  if (session) {
    session.persist = false;
    if (!keepHosting || !session.room.seats.length) {
      hostedRooms.delete(code);
      session.active = false;
      clearTimeout(session.timer);
      for (const peer of session.peers) peer.close();
    }
  }
  if (readHost()?.room?.code === code) saveHost(null);
  if (guest?.code === code) disconnectGuest();
}
