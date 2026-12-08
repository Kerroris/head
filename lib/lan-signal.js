'use strict';
const { createHash } = require('node:crypto');
const { isIP } = require('node:net');
const { ipPrefix } = require('./client-network');
const { fail } = require('./errors');

const ROOM_SECONDS = 6 * 3600;
const OFFER_MS = 45_000;
const MAX_OFFERS = 12;
const DIRECTORY_SECONDS = 35;
const MAX_NEARBY = 8;
const CODE = /^[A-HJ-NP-Z2-9]{6}$/;
const SECRET = /^[0-9a-f]{64}$/;
const TYPES = new Set(['register', 'poll', 'offer', 'answer', 'receive', 'consume', 'discover', 'advertise']);
const digest = (value) => createHash('sha256').update(value).digest('hex');

function directoryKey(ip) {
  return isIP(ip.split('%')[0]) ? 'signal-network:' + digest(ipPrefix(ip)) : '';
}

async function announce(store, key, code, now) {
  if (!key) return;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const { room } = await store.read(key);
    const time = now();
    const recent = room?.entries.filter((entry) => entry.expires > time && entry.code !== code) ?? [];
    const entries = [{ code, expires: time + DIRECTORY_SECONDS * 1000 }, ...recent].slice(0, MAX_NEARBY);
    if (room) {
      if (await store.cas(key, room.revision, { entries, revision: room.revision + 1 }, DIRECTORY_SECONDS)) return;
    } else if (await store.create(key, { entries, revision: 0 }, DIRECTORY_SECONDS)) return;
  }
  fail(409, 'La lista de salas cambió. Intenta de nuevo.');
}

function createSignalService(store, now = Date.now) {
  return async (ip, { type, code, secret, guest, sdp, discoverable }) => {
    if (!TYPES.has(type) || (type !== 'discover' && (typeof code !== 'string' || !CODE.test(code)))) {
      fail(400, 'Sala de red local no válida.');
    }
    const hostAction = type === 'register' || type === 'poll' || type === 'answer' || type === 'advertise';
    const needsGuest = type === 'offer' || type === 'answer' || type === 'receive' || type === 'consume';
    if ((hostAction && (typeof secret !== 'string' || !SECRET.test(secret))) ||
        (needsGuest && (typeof guest !== 'string' || !SECRET.test(guest)))) fail(400, 'Acceso de red local no válido.');
    if ((type === 'offer' || type === 'answer') &&
        (typeof sdp !== 'string' || sdp.length > 12_000 || !sdp.startsWith('v=0\r\n'))) {
      fail(400, 'Conexión de red local no válida.');
    }

    const { count, ttl } = await store.hit('signal:' + digest(ip), 60);
    if (count > 1600) fail(429, 'Demasiados intentos. Espera un momento.', { 'Retry-After': String(ttl) });
    if (type === 'discover') {
      const network = directoryKey(ip);
      if (!network) return { codes: [] };
      const { room } = await store.read(network);
      return { codes: room?.entries.filter((entry) => entry.expires > now()).map((entry) => entry.code) ?? [] };
    }
    const key = 'signal:' + code;
    const host = hostAction ? digest(secret) : null;
    const guestKey = needsGuest ? digest(guest) : null;

    if (type === 'register') {
      const created = await store.create(key, { host, revision: 0, offers: [] }, ROOM_SECONDS);
      if (created) {
        if (discoverable === true) {
          await announce(store, directoryKey(ip), code, now).catch((error) => {
            console.warn('kill-engine: LAN directory announcement failed', error.status || 500);
          });
        }
        return { ok: true };
      }
    }

    for (let attempt = 0; attempt < 12; attempt += 1) {
      const { room } = await store.read(key);
      if (!room) fail(404, 'El anfitrión de esta sala no está disponible.');
      if (hostAction && room.host !== host) fail(403, 'El acceso del anfitrión no es válido.');
      if (type === 'advertise') {
        await announce(store, directoryKey(ip), code, now);
        return { ok: true };
      }
      const offers = room.offers.filter((item) => item.expires > now());
      const entry = offers.find((item) => item.key === guestKey);
      if (type === 'poll') {
        return { offers: offers.filter((item) => !item.answer).map(({ key: id, offer }) => ({ id, sdp: offer })) };
      }
      if (type === 'receive') return { sdp: entry?.answer ?? null };
      if (type === 'consume') {
        if (!entry) return { ok: true };
        offers.splice(offers.indexOf(entry), 1);
      }

      if (type === 'offer') {
        if (entry) return { ok: true };
        if (offers.length >= MAX_OFFERS) fail(409, 'Hay varias conexiones pendientes. Intenta de nuevo en un momento.');
        offers.push({ key: guestKey, offer: sdp, expires: now() + OFFER_MS });
      }
      if (type === 'answer') {
        // The host receives the hashed guest identifier. Only the guest can retrieve its answer.
        const target = offers.find((item) => item.key === guest);
        if (!target) fail(404, 'La solicitud de conexión ya venció.');
        target.answer = sdp;
      }
      const updated = { ...room, offers, revision: room.revision + 1 };
      if (await store.cas(key, room.revision, updated, ROOM_SECONDS)) return { ok: true };
    }
    return fail(409, 'Hay varias conexiones pendientes. Intenta de nuevo.');
  };
}

module.exports = { createSignalService };
