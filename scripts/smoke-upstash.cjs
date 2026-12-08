'use strict';

const assert = require('node:assert/strict');
const { createHash, randomBytes } = require('node:crypto');
const { Redis } = require('@upstash/redis');
const M = require('../engine');
const { createRoomService, TTL } = require('../lib/rooms');
const { createUpstashStore } = require('../lib/store-upstash');

const ip = '192.0.2.1';
const sha1 = source => createHash('sha1').update(source).digest('hex');

// Emulate the REST commands used by this smoke test. The SDK still runs its
// normal command encoding, pipelining and script-cache fallback.
function fakeFetch() {
  const keys = new Map(), scripts = new Map();
  function read(key) {
    const entry = keys.get(key);
    if (entry && entry.expires > Date.now()) return entry;
    keys.delete(key);
    return null;
  }
  function write(key, value, seconds) {
    assert(Number(seconds) > 0);
    keys.set(key, { value, expires: Date.now() + Number(seconds) * 1000 });
  }
  function ttl(key) {
    const entry = read(key);
    return entry ? Math.round((entry.expires - Date.now()) / 1000) : -2;
  }
  function run(command) {
    const [name, key, value, ...args] = command;
    switch (name.toLowerCase()) {
      case 'get': return { result: read(key)?.value ?? null };
      case 'ttl': return { result: ttl(key) };
      case 'del': return { result: Number(keys.delete(key)) };
      case 'set': {
        const options = args.map(option => String(option).toLowerCase());
        if (options.includes('nx') && read(key)) return { result: null };
        assert(options.includes('ex'));
        write(key, value, args[options.indexOf('ex') + 1]);
        return { result: 'OK' };
      }
      case 'eval':
      case 'evalsha': {
        const source = name.toLowerCase() === 'eval' ? key : scripts.get(key);
        if (!source) return { error: 'NOSCRIPT No matching script' };
        scripts.set(sha1(source), source);
        if (Number(value) === 0) {
          assert.match(source, /return 1$/);
          return { result: 1 };
        }
        const [target, expected, json, seconds] = args;
        const entry = read(target);
        if (source.includes("'INCR'")) {
          assert(source.includes("'EXPIRE'"));
          const count = Number(entry?.value ?? 0) + 1;
          if (entry) entry.value = String(count);
          else write(target, String(count), expected);
          return { result: [count, Math.ceil((read(target).expires - Date.now()) / 1000)] };
        }
        assert(source.includes("'EX'"));
        if (!entry) return { result: -1 };
        if (String(JSON.parse(entry.value).revision) !== expected) return { result: 0 };
        write(target, json, seconds);
        return { result: 1 };
      }
      default: throw new Error('Comando sin simular.');
    }
  }
  return async (_url, { body }) => {
    await new Promise(resolve => setImmediate(resolve));
    const commands = JSON.parse(body);
    const result = Array.isArray(commands[0]) ? commands.map(run) : run(commands);
    return new Response(JSON.stringify(result));
  };
}

function credentials(fake) {
  if (fake) return { url: 'https://redis.invalid', token: 'fake' };
  const env = process.env;
  const pairs = [
    [env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN],
    [env.KV_REST_API_URL, env.KV_REST_API_TOKEN],
  ];
  const pair = pairs.find(([url, token]) => url?.trim() && token?.trim());
  if (pair) return { url: pair[0].trim(), token: pair[1].trim() };
  console.log('FAIL | Faltan credenciales. Define UPSTASH_REDIS_REST_URL y UPSTASH_REDIS_REST_TOKEN, o KV_REST_API_URL y KV_REST_API_TOKEN.');
  process.exitCode = 1;
  return null;
}

function assertTtl(ttl, maximum) {
  assert(Number.isInteger(ttl) && ttl > 0 && ttl <= maximum);
}

async function addSeats(service, host, count) {
  const seats = [host];
  for (let i = 1; i < count; i++) seats.push(await service.join(ip, { code: host.code }));
  return seats;
}

async function finishRace(service, store) {
  const host = await service.create(ip, { track: 0, laps: 1, count: 2 });
  const seats = await addSeats(service, host, 2);
  await service.act(ip, host.code, host.token, { type: 'start' });
  const { room } = await store.read(host.code);

  // Start the last round one space before the line to keep the smoke test short.
  for (const player of room.state.players) {
    player.pos = M.tracks[room.state.track].length - 1;
    player.lane = player.id;
    player.hand[0] = { type: 'speed', value: 1, upgrade: false };
  }
  const revision = room.revision++;
  assert.equal(await store.cas(host.code, revision, room, TTL.active), true);
  let state;
  for (const seat of seats) {
    ({ state } = await service.act(ip, host.code, seat.token, {
      type: 'plan', round: room.state.round, plan: { gear: 1, cards: [0] },
    }));
  }
  for (let i = 0; i < 4; i++) {
    assert(['react', 'discard'].includes(state.phase));
    const action = state.phase === 'react' ? { type: 'finishReact' } : { type: 'discard', cards: [] };
    ({ state } = await service.act(ip, host.code, seats[state.active].token, {
      type: 'action', revision: state.revision, action,
    }));
  }
  assert.equal(state.phase, 'finished');
  return host.code;
}

async function smoke(config, fake, prefix) {
  const keys = new Set();
  const roomKey = code => prefix + 'motor:room:' + code;
  const limitKey = key => prefix + 'motor:limit:' + key;
  let redis;
  function captureClient(options) {
    redis = new Redis(fake ? { ...options, responseEncoding: false } : options);
    return redis;
  }
  const store = createUpstashStore({ ...config, prefix, Redis: captureClient });
  const { create, cas, hit } = store;
  let conflicts = 0;
  store.create = (code, ...args) => {
    keys.add(roomKey(code));
    return create(code, ...args);
  };
  store.hit = (key, ...args) => {
    keys.add(limitKey(key));
    return hit(key, ...args);
  };
  store.cas = async (...args) => {
    const written = await cas(...args);
    if (written === false) conflicts++;
    return written;
  };
  const service = createRoomService(store);

  async function check(label, run) {
    try {
      await run();
      console.log('OK   | ' + label);
    } catch {
      console.log('FAIL | ' + label);
      process.exitCode = 1;
    }
  }

  let host;
  console.log('Estado | Prueba');
  try {
    await check('Creación con SET NX y TTL de hasta 6 h', async () => {
      host = await service.create(ip, { track: 0, laps: 1, count: 8 });
      const { room } = await store.read(host.code);
      assert.equal(room.revision, 0);
      assert.equal(await store.create(host.code, { ...room, revision: 99 }, TTL.active), false);
      assert.equal((await store.read(host.code)).room.revision, 0);
      assertTtl(await redis.ttl(roomKey(host.code)), 6 * 3600);
    });
    await check('Ocho planes concurrentes por CAS, una escritura por piloto', async () => {
      assert(host);
      const seats = await addSeats(service, host, 8);
      await service.act(ip, host.code, host.token, { type: 'start' });
      const { room } = await store.read(host.code);
      const before = conflicts;
      const plans = await Promise.allSettled(seats.map(async seat => service.act(ip, host.code, seat.token, {
        type: 'plan', round: room.state.round, plan: M.aiPlan(room.state, room.state.players[seat.me]),
      })));
      assert(plans.every(result => result.status === 'fulfilled'));
      assert(conflicts > before);
      const revisions = plans.map(result => result.value.revision).sort((a, b) => a - b);
      assert.deepEqual(revisions, seats.map((_, index) => room.revision + index + 1));
      const { room: after } = await store.read(host.code);
      assert.equal(after.revision, room.revision + 8);
      assert.notEqual(after.state.phase, 'planning');
    });
    await check('Cambio de EVALSHA a EVAL tras NOSCRIPT', async () => {
      const script = redis.createScript('-- ' + prefix + '\nreturn 1');
      await assert.rejects(script.evalsha([], []), /NOSCRIPT/i);
      assert.equal(await script.exec([], []), 1);
    });
    await check('Contador INCR + EXPIRE con TTL positivo', async () => {
      const key = 'contador';
      const first = await store.hit(key, 60);
      const second = await store.hit(key, 60);
      assert.equal(first.count, 1);
      assert.equal(second.count, 2);
      assertTtl(first.ttl, 60);
      assertTtl(second.ttl, first.ttl);
      assertTtl(await redis.ttl(limitKey(key)), 60);
    });
    await check('Carrera terminada con TTL de hasta 2 h', async () => {
      const code = await finishRace(service, store);
      assertTtl(await redis.ttl(roomKey(code)), 2 * 3600);
    });
  } finally {
    await check('Limpieza de llaves temporales', async () => {
      const results = await Promise.allSettled([...keys].map(async key => {
        await redis.del(key);
        assert.equal(await redis.ttl(key), -2);
      }));
      assert(results.every(result => result.status === 'fulfilled'));
    });
  }
}

async function main() {
  const fake = process.env.SMOKE_FAKE === '1';
  const config = credentials(fake);
  if (!config) return;
  const url = new URL(config.url);
  assert(url.protocol === 'https:' && !url.username && !url.password);
  console.log(fake ? 'Modo simulado' : 'Servidor Upstash · ' + url.host.replaceAll(config.token, '[oculto]'));

  // Only fixed smoke-test messages reach the console, even on SDK errors.
  const { warn, error } = console;
  const fetch = globalThis.fetch;
  console.warn = console.error = () => {};
  if (fake) globalThis.fetch = fakeFetch();
  try {
    await smoke(config, fake, 'smoke:' + randomBytes(16).toString('hex') + ':');
  } finally {
    console.warn = warn;
    console.error = error;
    globalThis.fetch = fetch;
  }
}

main().catch(() => {
  console.log('FAIL | No se pudo iniciar la prueba. Revisa la configuración de Upstash.');
  process.exitCode = 1;
});
