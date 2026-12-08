'use strict';
// Upstash Redis store for Vercel. Every write is atomic: rooms are created with
// SET NX and updated through a compare-and-set Lua script that also sets the TTL.
const { HttpError } = require('./errors');

const ROOM_PREFIX = 'motor:room:';
const LIMIT_PREFIX = 'motor:limit:';

// KEYS[1] room key · ARGV[1] expected revision · ARGV[2] room JSON · ARGV[3] TTL seconds.
// Returns 1 written, 0 stale revision, -1 missing room.
const CAS_SCRIPT = `
local current = redis.call('GET', KEYS[1])
if not current then return -1 end
if tostring(cjson.decode(current)['revision']) ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'EX', tonumber(ARGV[3]))
return 1`;

// KEYS[1] counter key · ARGV[1] window seconds. Returns { count, ttl }.
const HIT_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
local ttl = redis.call('PTTL', KEYS[1])
if ttl < 0 then
  redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1]))
  ttl = tonumber(ARGV[1]) * 1000
end
return { count, math.ceil(ttl / 1000) }`;

// Network or auth failures become a 503 without leaking details to the client.
function guard(operation, redact) {
  return async (...args) => {
    try {
      return await operation(...args);
    } catch (error) {
      if (error instanceof HttpError) throw error;
      console.error('[store] Upstash:', redact(error?.name), redact(error?.message));
      throw new HttpError(503, 'La base de datos no está disponible. Intenta más tarde.');
    }
  };
}

// `Redis` can be injected by tests; by default the real client is loaded lazily.
function createUpstashStore({ url, token, prefix = '', Redis = require('@upstash/redis').Redis }) {
  const redis = new Redis({ url, token, automaticDeserialization: false });
  const casScript = redis.createScript(CAS_SCRIPT);
  const hitScript = redis.createScript(HIT_SCRIPT);

  function redact(value) {
    if (typeof value !== 'string') return undefined;
    const message = value.replace(/, command was:[\s\S]*$/i, '')
      .replace(/\b[a-z][a-z\d+.-]*:\/\/[^\s"'<>]+/gi, '[URL]')
      .replace(/\bBearer\s+[^\s"',]+/gi, 'Bearer [redacted]')
      .replace(/[a-f\d]{64}/gi, '[redacted]');
    return token ? message.replaceAll(token, '[redacted]') : message;
  }

  async function read(code) {
    const room = await redis.get(prefix + ROOM_PREFIX + code);
    return { room: room ? JSON.parse(room) : null };
  }

  async function create(code, room, ttl) {
    return (await redis.set(prefix + ROOM_PREFIX + code, JSON.stringify(room), { nx: true, ex: ttl })) === 'OK';
  }

  async function cas(code, expected, room, ttl) {
    const result = Number(await casScript.exec([prefix + ROOM_PREFIX + code], [String(expected), JSON.stringify(room), String(ttl)]));
    return result === 1 ? true : result === 0 ? false : null;
  }

  async function hit(key, windowSec) {
    const [count, ttl] = await hitScript.exec([prefix + LIMIT_PREFIX + key], [String(windowSec)]);
    return { count: Number(count), ttl: Number(ttl) };
  }

  return { read: guard(read, redact), create: guard(create, redact), cas: guard(cas, redact), hit: guard(hit, redact) };
}

module.exports = { createUpstashStore };
