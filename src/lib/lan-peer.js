import '../../engine.js';
import '../../lib/errors.js';
import '../../lib/memory-store.js';
import '../../lib/room-service.js';
import { ApiError, request } from './api.js';
import { connectChannel, describe, lanError, localSdp, newPeer, serveChannel, waitForChannel } from './lan-channel.js';

const { Motor, KillEngineErrors, KillEngineMemoryStore, KillEngineRoomService } = globalThis;
const { createRoomService, TTL } = KillEngineRoomService(Motor, KillEngineErrors);
const createMemoryStore = KillEngineMemoryStore(KillEngineErrors.fail);

const HOST_KEY = 'kill-engine-lan-host';
const PAUSE = 1250;
const CHANNEL = 'kill-engine';
const HOST_CLIENT = 'host';
const randomBytes = (count) => crypto.getRandomValues(new Uint8Array(count));
const hex = (bytes) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
const sha256 = async (text) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
const signal = (type, body) => request('/api/lan-signal', {
  method: 'POST', body: { type, ...body }, signal: AbortSignal.timeout?.(6000),
});
const wait = (delay) => new Promise((resolve) => setTimeout(resolve, delay));

let host;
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
  const session = { secret, code: '', room: null, peers: new Set(), timer: null, active: false };
  const service = createRoomService({
    ...store,
    async cas(code, revision, room, ttl) {
      const result = await store.cas(code, revision, room, ttl);
      if (result) {
        session.room = room;
        saveHost({ secret, room });
      }
      return result;
    },
  }, { randomBytes, seatKey: sha256, equalKeys: (a, b) => a === b, clientKey: (value) => value });
  return Object.assign(session, { store, service });
}

function dispatch(session, client, { type, token, body }) {
  const { service, code } = session;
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
  const poll = async () => {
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
  await signal('register', { code, secret: session.secret });
  const { room } = await session.store.read(code);
  Object.assign(session, { code, room });
  host = session;
  saveHost({ secret: session.secret, room });
  listen(session);
  return view;
}

async function restoreHost(code, token) {
  const saved = readHost();
  if (saved?.room?.code !== code || typeof saved.secret !== 'string') return null;
  const session = createHost(saved.secret);
  session.code = code;
  session.room = saved.room;
  await session.store.create(code, saved.room, TTL.active);
  try {
    const view = await session.service.view(HOST_CLIENT, code, token);
    if (!view.host) return null;
  } catch {
    return null;
  }
  if (!readHost()) return null;
  host = session;
  listen(session);
  return session;
}

function disconnectGuest() {
  if (!guest) return;
  const session = guest;
  guest = null;
  session.peer.close();
}

async function connectGuest(code, session) {
  const { peer, channel } = session;
  const guestId = hex(randomBytes(32));
  const sdp = await describe(peer, 'offer');
  const keys = { code, guest: guestId };
  await signal('offer', { ...keys, sdp });
  const deadline = Date.now() + 14_000;
  while (guest === session && Date.now() < deadline) {
    const answer = await signal('receive', keys);
    if (answer.sdp) {
      await peer.setRemoteDescription({ type: 'answer', sdp: localSdp(answer.sdp) });
      await waitForChannel(channel);
      return connectChannel(channel, () => { if (guest === session) disconnectGuest(); });
    }
    await wait(750);
  }
  throw lanError();
}

function guestRequest(code, message) {
  if (guest?.code !== code || guest.channel.readyState === 'closed' || guest.peer.connectionState === 'failed') {
    disconnectGuest();
    const peer = newPeer();
    const session = { code, peer, channel: peer.createDataChannel(CHANNEL) };
    guest = session;
    session.connection = connectGuest(code, session).catch((error) => {
      if (guest === session) disconnectGuest();
      throw error instanceof ApiError ? error : lanError();
    });
  }
  return guest.connection.then((send) => send(message));
}

export const joinPeerRoom = (body) => guestRequest(body.code, { type: 'join', body });

export async function peerRoomRequest({ code, token }, type, body) {
  if (!host && readHost()?.room?.code === code) {
    restoring ??= restoreHost(code, token).finally(() => { restoring = null; });
    await restoring;
  }
  const message = { type, token, body };
  if (host?.code === code) return dispatch(host, HOST_CLIENT, message);
  return guestRequest(code, message);
}

export function closePeerRoom(code) {
  if (host?.code === code) {
    const session = host;
    host = null;
    session.active = false;
    clearTimeout(session.timer);
    for (const peer of session.peers) peer.close();
  }
  if (readHost()?.room?.code === code) saveHost(null);
  if (guest?.code === code) disconnectGuest();
}
