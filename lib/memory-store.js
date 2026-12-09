(function () {
'use strict';

function KillEngineMemoryStore(fail) {
  // In-memory store for local development and tests. Rooms are kept as JSON strings
  // so every read returns a fresh copy, like Redis does.

  const MAX_COUNTERS = 10000;

  function createMemoryStore({ maxRooms = 500, now = Date.now } = {}) {
    const rooms = new Map();
    const counters = new Map();

    function alive(map, key) {
      const entry = map.get(key);
      if (!entry) return null;
      if (entry.expires > now()) return entry;
      map.delete(key);
      return null;
    }

    function sweep(map) {
      for (const key of map.keys()) alive(map, key);
    }

    function put(code, room, ttl) {
      rooms.set(code, { json: JSON.stringify(room), revision: room.revision, expires: now() + ttl * 1000 });
    }

    async function read(code) {
      const room = alive(rooms, code);
      return { room: room ? JSON.parse(room.json) : null };
    }

    function list() {
      sweep(rooms);
      return Array.from(rooms.values(), ({ json }) => JSON.parse(json));
    }

    async function create(code, room, ttl) {
      if (alive(rooms, code)) return false;
      if (rooms.size >= maxRooms) sweep(rooms);
      if (rooms.size >= maxRooms) fail(503, 'Hay demasiadas salas abiertas. Intenta más tarde.');
      put(code, room, ttl);
      return true;
    }

    async function cas(code, expected, room, ttl) {
      const current = alive(rooms, code);
      if (!current) return null;
      if (current.revision !== expected) return false;
      put(code, room, ttl);
      return true;
    }

    async function hit(key, windowSec) {
      let counter = alive(counters, key);
      if (!counter) {
        if (counters.size >= MAX_COUNTERS) sweep(counters);
        if (counters.size >= MAX_COUNTERS) counters.delete(counters.keys().next().value);
        counter = { count: 0, expires: now() + windowSec * 1000 };
        counters.set(key, counter);
      }
      counter.count++;
      return { count: counter.count, ttl: Math.ceil((counter.expires - now()) / 1000) };
    }

    return { read, list, create, cas, hit };
  }

  return createMemoryStore;
}

if (typeof module !== 'undefined' && module.exports) module.exports = KillEngineMemoryStore;
globalThis.KillEngineMemoryStore = KillEngineMemoryStore;
})();
