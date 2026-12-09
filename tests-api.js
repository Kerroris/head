// API tests without a server: lib/rooms with the memory store and with the Upstash store
// driven by a fake Redis client that interleaves calls and forces CAS conflicts.
const assert = require('assert'), { Readable } = require('stream'), M = require('./engine');
const { createRoomService, cleanName, TTL, LIMITS } = require('./lib/rooms');
const { createMemoryStore } = require('./lib/store-memory');
const { createUpstashStore } = require('./lib/store-upstash');
const { selectStore } = require('./lib/store');
const { createApi } = require('./lib/http');
const { createSignalService } = require('./lib/lan-signal');
const { TIME_EXPIRED } = require('./lib/race-clock');
const { createServer, listLanOrigins } = require('./server');

const tests = []; let passed = 0;
const test = (name, fn) => tests.push([name, fn]);
const tick = () => new Promise(resolve => setImmediate(resolve));
const PRIVATE_KEYS = /"(hash|token|deck|discard|plans)":/;

function fakeRedis(redisStats, now = Date.now) {
  return class FakeRedis {
    constructor(options) { assert.equal(options.automaticDeserialization, false); this.data = new Map(); }
    value(key) { const entry = this.data.get(key); if (!entry || entry.expires <= now()) return null; return entry.value; }
    write(key, value, ttl, expires = now() + ttl * 1000) {
      assert(Number.isInteger(ttl) && ttl > 0, 'Redis requiere un TTL entero y positivo en cada escritura');
      this.data.set(key, { value, expires });
    }
    async get(key) { await tick(); return this.value(key); }
    async set(key, value, { nx, ex }) { await tick(); if (nx && this.value(key) !== null) return null; this.write(key, value, ex); return 'OK'; }
    createScript(source) {
      const counter = source.includes('INCR');
      assert(counter ? source.includes("'EXPIRE'") : source.includes("'EX'"));
      const run = counter ? this.hit : this.cas;
      return { exec: async (keys, args) => { await tick(); return run.call(this, keys, args); } };
    }
    cas([key], [expected, json, ttl]) {
      const current = this.value(key);
      if (current === null) return -1;
      if (redisStats.forced > 0 || String(JSON.parse(current).revision) !== expected) { redisStats.forced = Math.max(0, redisStats.forced - 1); redisStats.conflicts++; return 0; }
      this.write(key, json, Number(ttl));
      return 1;
    }
    hit([key], [windowSec]) {
      const time = now(), entry = this.data.get(key);
      const active = entry && entry.expires > time;
      const count = active ? Number(entry.value) + 1 : 1;
      const expires = active ? entry.expires : time + Number(windowSec) * 1000;
      const ttl = Math.ceil((expires - time) / 1000);
      this.write(key, String(count), ttl, expires);
      return [count, ttl];
    }
  };
}

// Counts every store call and records the TTL of every write.
function counted(store) {
  const stats = { calls: 0, ttls: [] }, wrapped = { stats };
  for (const name of ['read', 'create', 'cas', 'hit']) wrapped[name] = async (...args) => {
    stats.calls++;
    if (name === 'create') stats.ttls.push(args[2]);
    if (name === 'cas') stats.ttls.push(args[3]);
    return store[name](...args);
  };
  return wrapped;
}

const STORES = {
  memoria: (_forced, now) => ({ store: counted(createMemoryStore({ now })), redis: null }),
  'Upstash simulado': (forced = 0, now) => {
    const redis = { forced, conflicts: 0 };
    return { store: counted(createUpstashStore({ url: 'https://redis.invalid', token: 'test', Redis: fakeRedis(redis, now) })), redis };
  },
};

async function status(promise, expected) {
  try { await promise; } catch (error) { assert.equal(error.status, expected, error.message); return error; }
  return assert.fail('Se esperaba el estado ' + expected);
}

async function room(service, ip, count = 8, laps = 1) {
  const host = await service.create(ip, { name: 'Anfitrión', track: 0, laps, count });
  const seats = [host];
  for (let i = 1; i < count; i++) seats.push(await service.join(ip, { code: host.code, name: 'Piloto ' + (i + 1) }));
  return seats;
}

async function eightPlans(service, ip) {
  const seats = await room(service, ip), code = seats[0].code;
  await service.act(ip, code, seats[0].token, { type: 'start' });
  const views = await Promise.all(seats.map(s => service.view(ip, code, s.token)));
  const before = views[0].revision;
  await Promise.all(views.map((v, i) => service.act(ip, code, seats[i].token, { type: 'plan', round: v.state.round, plan: M.aiPlan(v.state, v.state.players[i]) })));
  const after = await service.view(ip, code, seats[0].token);
  assert.equal(after.revision, before + 8, 'cada plan escribe exactamente una vez');
  assert.notEqual(after.state.phase, 'planning', 'los ocho planes llegaron y la ronda se resolvió');
}

async function playToFinish(service, ip, seats) {
  const code = seats[0].code;
  let state = (await service.act(ip, code, seats[0].token, { type: 'start' })).state, guard = 0;
  while (state.phase !== 'finished' && guard++ < 4000) {
    if (state.phase === 'planning') {
      for (const seat of seats) {
        const s = (await service.view(ip, code, seat.token)).state, p = s.players[seat.me];
        if (p.finish === null && !s.ready.includes(seat.me)) state = (await service.act(ip, code, seat.token, { type: 'plan', round: s.round, plan: M.aiPlan(s, p) })).state;
      }
      continue;
    }
    const seat = seats[state.active], s = (await service.view(ip, code, seat.token)).state;
    const act = s.phase === 'react' ? { type: 'finishReact' } : s.phase === 'slip' ? { type: 'slip', use: false } : { type: 'discard', cards: [] };
    state = (await service.act(ip, code, seat.token, { type: 'action', action: act, revision: s.revision })).state;
  }
  return state;
}

function fakeRes() {
  return { statusCode: 0, headers: {}, body: '', setHeader(name, value) { this.headers[name.toLowerCase()] = value; }, end(body) { this.body = body || ''; } };
}

function streamReq(text, headers = {}) {
  return Object.assign(Readable.from([Buffer.from(text)]), { method: 'POST', url: '/api/create', headers: { 'content-type': 'application/json', ...headers }, socket: { remoteAddress: '10.0.0.9' } });
}

async function serverRequest(server, url, body, token) {
  const headers = token ? { authorization: 'Bearer ' + token } : {};
  const req = streamReq(JSON.stringify(body ?? {}), headers);
  req.url = url;
  req.method = body === undefined ? 'GET' : 'POST';
  const res = fakeRes();
  const [handleRequest] = server.listeners('request');
  await handleRequest(req, res);
  return { status: res.statusCode, headers: res.headers, data: JSON.parse(res.body) };
}

for (const [label, make] of Object.entries(STORES)) {
  test(label + ': ocho planes simultáneos, ninguno perdido ni duplicado', async () => {
    const { store, redis } = make(3);
    await eightPlans(createRoomService(store), '10.0.0.1');
    if (redis) assert(redis.conflicts >= 3, 'hubo conflictos de CAS y se reintentó');
  });

  test(label + ': TTL de 6 h por escritura y 2 h al terminar la carrera', async () => {
    const { store } = make();
    const service = createRoomService(store), seats = await room(service, '10.0.0.2', 2);
    assert.deepEqual(store.stats.ttls, [TTL.active, TTL.active]);
    assert.equal(TTL.active, 21600); assert.equal(TTL.finished, 7200);
    const state = await playToFinish(service, '10.0.0.2', seats);
    assert.equal(state.phase, 'finished');
    await status(service.join('10.0.0.2', { code: seats[0].code }), 409);
    assert.equal(store.stats.ttls[store.stats.ttls.length - 1], TTL.finished);
    assert(store.stats.ttls.slice(0, -1).every(ttl => ttl === TTL.active));
  });

  test(label + ': los pilotos marcan y quitan Listo sin alterar el permiso de inicio', async () => {
    const service = createRoomService(make().store), ip = '10.0.0.19';
    const host = await service.create(ip, { track: 0, laps: 1, count: 3 });
    const { code } = host;
    const guest = await service.join(ip, { code });
    assert.deepEqual(guest.seats.map((seat) => seat.ready), [false, false]);
    await status(service.act(ip, code, '', { type: 'ready', ready: true }), 401);
    await status(service.act(ip, code, guest.token, { type: 'ready', ready: 'true' }), 400);
    await Promise.all([host, guest].map(({ token }) => service.act(ip, code, token, { type: 'ready', ready: true })));
    const waiting = await service.view(ip, code, host.token);
    assert.deepEqual(waiting.seats.map((seat) => seat.ready), [true, true]);
    const untoggled = await service.act(ip, code, guest.token, { type: 'ready', ready: false });
    assert.deepEqual(untoggled.seats.map((seat) => seat.ready), [true, false]);
    await status(service.act(ip, code, guest.token, { type: 'start' }), 403);
    assert.equal((await service.act(ip, code, host.token, { type: 'start' })).status, 'racing');
    await status(service.act(ip, code, guest.token, { type: 'ready', ready: true }), 409);
  });

  test(label + ': límites por IP (crear, unirse, búsquedas fallidas) con Retry-After', async () => {
    let time = 0;
    const service = createRoomService(make(0, () => time).store), config = { name: 'A', track: 0, laps: 1, count: 8 };
    for (let i = 0; i < 10; i++) await service.create('1.1.1.1', config);
    const limited = await status(service.create('1.1.1.1', config), 429);
    assert(Number(limited.headers['Retry-After']) > 0);
    const host = await service.create('2.2.2.2', { ...config, count: 2 }), missing = host.code === 'ZZZZZZ' ? 'YYYYYY' : 'ZZZZZZ';
    for (let i = 0; i < 20; i++) await status(service.join('3.3.3.3', { code: missing }), 404);
    time += 123500;
    const missingLimit = await status(service.join('3.3.3.3', { code: missing }), 429);
    assert.equal(missingLimit.headers['Retry-After'], '477');
    time += 476499;
    const finalSecond = await status(service.join('3.3.3.3', { code: missing }), 429);
    assert.equal(finalSecond.headers['Retry-After'], '1');
    time += 1;
    await status(service.join('3.3.3.3', { code: missing }), 404);
    for (let i = 0; i < 21; i++) await status(service.view('5.5.5.5', host.code, 'a'.repeat(64)), 401);
    assert.equal((await service.view('5.5.5.5', host.code, host.token)).code, host.code);
    assert.equal((await service.view('6.6.6.6', host.code, host.token)).code, host.code);
    assert.equal((await service.join('7.7.7.7', { code: host.code })).me, 1);
    for (let i = 1; i < 30; i++) await status(service.join('7.7.7.7', { code: host.code }), 409);
    await status(service.join('7.7.7.7', { code: host.code }), 429);
  });

  test(label + ': código con formato inválido da 400 sin tocar el almacén', async () => {
    const { store } = make(), service = createRoomService(store);
    const host = await service.create('8.8.8.8', { name: 'A', track: 0, laps: 1, count: 2 }), calls = store.stats.calls;
    for (const code of ['abc', 'ABCDE1', 'ABCDEO', 'ABCDEFG', 123, null]) {
      await status(service.join('8.8.8.8', { code }), 400);
      await status(service.view('8.8.8.8', code, host.token), 400);
      await status(service.act('8.8.8.8', code, host.token, { type: 'start' }), 400);
    }
    assert.equal(store.stats.calls, calls);
    assert.equal((await service.view('8.8.8.8', host.code.toLowerCase(), host.token)).code, host.code);
  });

  test(label + ': token ausente o incorrecto 401, no anfitrión 403, conflictos 409', async () => {
    const service = createRoomService(make().store), seats = await room(service, '9.9.9.9', 3), code = seats[0].code;
    await status(service.view('9.9.9.9', code, null), 401);
    await status(service.view('9.9.9.9', code, 'b'.repeat(64)), 401);
    await status(service.view('9.9.9.9', code, 'no-es-hex'), 401);
    await status(service.act('9.9.9.9', code, seats[1].token, { type: 'start' }), 403);
    await status(service.act('9.9.9.9', code, seats[1].token, { type: 'transferHost', targetId: 2 }), 403);
    await status(service.join('9.9.9.9', { code }), 409);
    await status(service.act('9.9.9.9', code, seats[0].token, { type: 'plan', round: 1, plan: { gear: 1, cards: [0] } }), 409);
    await status(service.act('9.9.9.9', code, seats[0].token, { type: 'nada' }), 400);
    const started = await service.act('9.9.9.9', code, seats[0].token, { type: 'start' });
    await status(service.act('9.9.9.9', code, seats[0].token, { type: 'start' }), 409);
    await status(service.act('9.9.9.9', code, seats[0].token, { type: 'plan', round: started.state.round + 1, plan: { gear: 1, cards: [0] } }), 409);
    await status(service.act('9.9.9.9', code, seats[0].token, { type: 'action', action: { type: 'boost' }, revision: -1 }), 409);
    await status(service.act('9.9.9.9', code, seats[0].token, { type: 'plan', round: started.state.round, plan: { gear: 9, cards: [0] } }), 400);
    await status(service.act('9.9.9.9', code, seats[0].token, { type: 'plan', round: started.state.round, plan: { gear: 1, cards: ['0'] } }), 400);
    await status(service.act('9.9.9.9', code, seats[0].token, { type: 'plan', round: started.state.round, plan: { gear: 3, cards: [0] } }), 400);
  });

  test(label + ': transferir anfitrión en el lobby', async () => {
    const service = createRoomService(make().store), seats = await room(service, '11.0.0.1', 3), code = seats[0].code;
    assert.deepEqual(await service.act('11.0.0.1', code, seats[0].token, { type: 'transferHost', targetId: 2 }), { ok: true, code, host: 'Piloto 3' });
    const next = await service.view('11.0.0.1', code, seats[2].token);
    assert.equal(next.host, true); assert.equal(next.me, 0);
    assert.deepEqual(next.seats.map(s => s.team), [2, 1]);
    await status(service.view('11.0.0.1', code, seats[0].token), 401);
  });

  test(label + ': ninguna vista expone tokens, hashes, manos ajenas, mazos ni planes', async () => {
    const { store } = make(), service = createRoomService(store), seats = await room(service, '12.0.0.1', 4), code = seats[0].code;
    const { room: stored } = await store.read(code);
    const secrets = [...seats.map(s => s.token), ...stored.seats.map(s => s.hash)];
    assert(stored.seats.every(s => !('token' in s) && /^[a-f0-9]{64}$/.test(s.hash)), 'solo se guarda el hash');
    await service.act('12.0.0.1', code, seats[0].token, { type: 'start' });
    for (const seat of seats) {
      const v = await service.view('12.0.0.1', code, seat.token), text = JSON.stringify(v);
      for (const secret of secrets) assert(!text.includes(secret));
      assert(!PRIVATE_KEYS.test(text));
      v.state.players.forEach(p => assert.equal('hand' in p, p.id === seat.me));
    }
  });
}

test('Nombres saneados: espacios, control, bidi, máximo 24 y respaldo Piloto N', async () => {
  assert.equal(cleanName('  Ana\u202E\u0000  María\t\nLópez  ', 'x'), 'Ana María López');
  assert.equal(cleanName('x'.repeat(40), 'x').length, 24);
  assert.equal(cleanName('\u200F\u0007 \u2066 ', 'Piloto 3'), 'Piloto 3');
  assert.equal(Array.from(cleanName('🏎'.repeat(30), 'x')).length, 24);
  await status(Promise.resolve().then(() => cleanName(42, 'x')), 400);
  const service = createRoomService(createMemoryStore());
  const host = await service.create('13.0.0.1', { name: '   ', track: '0', laps: '1', count: 3 });
  assert.equal(host.seats[0].name, 'Piloto 1');
  const guest = await service.join('13.0.0.1', { code: host.code, name: '\u202E' });
  assert.equal(guest.seats[1].name, 'Piloto 2');
  await status(service.create('13.0.0.1', { track: 99, laps: 1, count: 2 }), 400);
  await status(service.create('13.0.0.1', { track: 0, laps: 5, count: 2 }), 400);
  await status(service.create('13.0.0.1', { track: 0, laps: 1, count: 11 }), 400);
  await status(service.create('13.0.0.1', { track: 0, laps: 1.5, count: 2 }), 400);
});

test('Diez coches y modos de juego: validación, sala llena y carrera', async () => {
  const service = createRoomService(createMemoryStore()), ip = '15.0.0.1';
  const seats = await room(service, ip, 10);
  assert.equal(seats.length, 10);
  assert.equal(seats[0].count, 10);
  await status(service.join(ip, { code: seats[0].code, name: 'Sobra' }), 409);
  await service.act(ip, seats[0].code, seats[0].token, { type: 'start' });
  const raced = await service.view(ip, seats[0].code, seats[0].token);
  assert.equal(raced.state.players.length, 10);
  assert.equal(raced.state.mode, 'clasico', 'sin modo, Clásico');
  assert.equal(seats[0].mode, 'clasico', 'la sala sin modo muestra Clásico');
  for (const mode of M.modes.map(m => m.id)) {
    const host = await service.create(ip, { name: 'A', track: 0, laps: 1, count: 2, mode });
    assert.equal(host.mode, mode, 'la sala en espera ya muestra el modo');
    await service.join(ip, { code: host.code, name: 'B' });
    await service.act(ip, host.code, host.token, { type: 'start' });
    assert.equal((await service.view(ip, host.code, host.token)).state.mode, mode);
  }
  await status(service.create(ip, { track: 0, laps: 1, count: 2, mode: 'nada' }), 400);
  await status(service.create(ip, { track: 0, laps: 1, count: 2, mode: 7 }), 400);
  await status(service.create(ip, { track: 0, laps: 1, count: 2, mode: null }), 400);
  await status(service.create(ip, { track: 0, laps: 1, count: 2, mode: '' }), 400);
});

test('Manejador HTTP: 413 sobre 32 KB (flujo, content-length y cuerpo ya parseado), 405 y cuerpo de Vercel', async () => {
  const api = createApi(createRoomService(createMemoryStore())), big = JSON.stringify({ name: 'x'.repeat(33 * 1024) });
  for (const req of [streamReq(big), streamReq('{}', { 'content-length': String(40000) }), { method: 'POST', headers: {}, body: JSON.parse(big) }, { method: 'POST', headers: {}, body: big }]) {
    const res = fakeRes();
    await api.create(req, res);
    assert.equal(res.statusCode, 413);
    assert.equal(JSON.parse(res.body).error, 'La petición es demasiado grande.');
  }
  let res = fakeRes();
  await api.create({ method: 'GET', headers: {} }, res);
  assert.equal(res.statusCode, 405); assert.equal(res.headers.allow, 'POST');
  res = fakeRes();
  await api.create({ method: 'constructor', headers: {} }, res);
  assert.equal(res.statusCode, 405);
  res = fakeRes();
  await api.create({ method: 'POST', headers: {}, body: null }, res);
  assert.equal(res.statusCode, 400);
  res = fakeRes();
  await api.create(streamReq('{nope'), res);
  assert.equal(res.statusCode, 400);
  res = fakeRes();
  await api.create({ method: 'POST', headers: { 'x-forwarded-for': '14.0.0.1, 10.0.0.1' }, body: { name: 'Vercel', track: 0, laps: 2, count: 4 } }, res);
  assert.equal(res.statusCode, 200); assert.equal(res.headers['cache-control'], 'no-store');
  const created = JSON.parse(res.body);
  res = fakeRes();
  await api.room({ method: 'GET', headers: { authorization: 'Bearer ' + created.token }, query: { code: created.code } }, res);
  assert.equal(res.statusCode, 200); assert.equal(JSON.parse(res.body).seats[0].name, 'Vercel');
  res = fakeRes();
  await api.health({ method: 'GET', headers: {} }, res);
  assert.deepEqual(JSON.parse(res.body), { ok: true });
});

test('Red local se habilita explícitamente y no recibe salas de En línea', async () => {
  const disabled = createServer();
  assert.equal((await serverRequest(disabled, '/api/lan/health')).status, 404);
  const config = { name: 'Anfitrión', track: 0, laps: 1, count: 2 };
  assert.equal((await serverRequest(disabled, '/api/lan/create', config)).status, 404);

  const enabled = createServer({ lan: true });
  assert.deepEqual((await serverRequest(enabled, '/api/health')).data, { ok: true });
  assert.deepEqual((await serverRequest(enabled, '/api/lan/health')).data, { ok: true, origins: [] });
  const invalidMethod = await serverRequest(enabled, '/api/lan/health', {});
  assert.equal(invalidMethod.status, 405);
  assert.equal(invalidMethod.headers.allow, 'GET');
  const online = await serverRequest(enabled, '/api/create', config);
  assert.equal(online.status, 200);
  const join = await serverRequest(enabled, '/api/lan/join', { code: online.data.code });
  assert.equal(join.status, 404);
});

test('Red local comparte la carrera, conserva manos privadas y acepta el token al reconectar', async () => {
  const server = createServer({ lan: true });
  const created = await serverRequest(server, '/api/lan/create', { name: 'Anfitrión', track: 0, laps: 1, count: 2 });
  assert.equal(created.status, 200);
  const host = created.data;
  const roomPath = '/api/lan/room/' + host.code;
  assert.equal((await serverRequest(server, '/api/join', { code: host.code })).status, 404);

  const joined = await serverRequest(server, '/api/lan/join', { code: host.code, name: 'Piloto LAN' });
  assert.equal(joined.status, 200);
  const guest = joined.data;
  assert.equal(guest.seats[1].name, 'Piloto LAN');
  const start = { type: 'start' };
  assert.equal((await serverRequest(server, roomPath, start, guest.token)).status, 403);
  assert.equal((await serverRequest(server, roomPath, start, host.token)).status, 200);
  assert.equal((await serverRequest(server, roomPath)).status, 401);
  const reconnected = await serverRequest(server, roomPath, undefined, guest.token);
  assert.equal(reconnected.status, 200);
  assert.equal(reconnected.data.state.phase, 'planning');
  assert.ok(reconnected.data.state.players[guest.me].hand.length > 0);
  assert.equal(reconnected.data.state.players[host.me].hand, undefined);
  assert.doesNotMatch(JSON.stringify(reconnected.data), PRIVATE_KEYS);
});

test('Red local anuncia IPv4 externas únicas y conserva el puerto del servidor', () => {
  const sameAddress = { address: '192.168.1.40', family: 'IPv4', internal: false };
  const interfaces = {
    loopback: [{ address: '127.0.0.1', family: 'IPv4', internal: true }],
    wifi: [sameAddress, { address: 'fe80::40', family: 'IPv6', internal: false }],
    ethernet: [sameAddress, { address: '10.0.0.40', family: 'IPv4', internal: false }],
  };
  assert.deepEqual(listLanOrigins({ address: '0.0.0.0', port: 4567 }, interfaces), [
    'http://192.168.1.40:4567', 'http://10.0.0.40:4567',
  ]);
  assert.deepEqual(listLanOrigins({ address: '10.0.0.40', port: 4567 }, interfaces), ['http://10.0.0.40:4567']);
});

test('La búsqueda en el servidor LAN incluye carreras en curso con coches de IA disponibles', async () => {
  const enabled = createServer({ lan: true });
  const config = { track: 0, laps: 1, count: 2 };
  await serverRequest(enabled, '/api/create', config);
  const open = (await serverRequest(enabled, '/api/lan/create', { ...config, name: 'Sala libre' })).data;
  const full = (await serverRequest(enabled, '/api/lan/create', config)).data;
  const racing = (await serverRequest(enabled, '/api/lan/create', { ...config, name: 'Carrera abierta' })).data;
  const closed = (await serverRequest(enabled, '/api/lan/create', { ...config, allowRelief: false })).data;
  await serverRequest(enabled, '/api/lan/join', { code: full.code });
  await serverRequest(enabled, '/api/lan/room/' + racing.code, { type: 'start' }, racing.token);
  await serverRequest(enabled, '/api/lan/room/' + closed.code, { type: 'start' }, closed.token);
  const denied = await serverRequest(enabled, '/api/lan/join', { code: closed.code });
  assert.equal(denied.status, 409);
  assert.match(denied.data.error, /desactivó los relevos/);
  assert.deepEqual((await serverRequest(enabled, '/api/lan/discovery')).data, {
    rooms: [
      { code: open.code, host: 'Sala libre', seats: 1, capacity: 2, status: 'lobby', available: 1 },
      { code: racing.code, host: 'Carrera abierta', seats: 1, capacity: 2, status: 'racing', available: 1 },
    ],
  });
  const joined = await serverRequest(enabled, '/api/lan/join', { code: racing.code, name: 'Relevo' });
  assert.equal(joined.data.status, 'racing');
  assert.equal(joined.data.state.log[0].text, 'Relevo releva a la IA en el coche 2');
  const remaining = await serverRequest(enabled, '/api/lan/discovery');
  assert.deepEqual(remaining.data.rooms.map((listed) => listed.code), [open.code]);
  assert.equal((await serverRequest(enabled, '/api/discovery')).status, 404);
});

test('Dos ingresos no pueden tomar el mismo coche de IA en una carrera en curso', async () => {
  const store = createMemoryStore(), service = createRoomService(store), ip = '192.168.5.6';
  const host = await service.create(ip, { track: 0, laps: 1, count: 2, pace: 'mediano' });
  const { code } = host;
  const start = await service.act(ip, code, host.token, { type: 'start' });
  let { state } = await service.act(ip, code, host.token, {
    type: 'plan', round: start.state.round, plan: M.aiPlan(start.state, start.state.players[0]),
  });
  while (state.phase !== 'planning') {
    const action = state.phase === 'react' ? { type: 'finishReact' }
      : state.phase === 'slip' ? { type: 'slip', use: false } : { type: 'discard', cards: [] };
    ({ state } = await service.act(ip, code, host.token, { type: 'action', action, revision: state.revision }));
  }
  const { room: before } = await store.read(code);
  const car = before.state.players[1];
  assert(state.ready.includes(car.id));
  const wrongColor = await status(service.join(ip, { code, team: 0 }), 409);
  assert(wrongColor.headers['X-Taken-Teams'].split(',').includes('0'));
  const racers = await Promise.allSettled(['Piloto A', 'Piloto B'].map((name) => service.join(ip, { code, name, team: car.team })));
  const added = racers.filter((result) => result.status === 'fulfilled');
  assert.equal(added.length, 1);
  assert.equal(racers.find((result) => result.status === 'rejected').reason.status, 409);
  const racer = added[0].value;
  assert.equal(racer.status, 'racing');
  assert.equal(racer.allowRelief, true);
  assert.equal(racer.me, car.id);
  assert.equal(racer.state.players[car.id].human, true);
  assert.deepEqual(racer.state.players[car.id].hand, car.hand);
  assert.equal(racer.state.players[0].hand, undefined);
  assert.deepEqual(racer.clock, before.clock);
  const { room: after } = await store.read(code);
  assert.deepEqual(after.state.players[car.id], { ...car, human: true, name: racer.seats[1].name });
  assert.deepEqual(after.state.plans, before.state.plans);
  assert.equal((await service.view(ip, code, racer.token)).me, car.id);
});

test('El anfitrión controla los relevos con una opción booleana en el vestíbulo', async () => {
  const server = createServer();
  const config = { track: 0, laps: 1, count: 3 };
  for (const allowRelief of ['false', 0, null, {}]) {
    assert.equal((await serverRequest(server, '/api/create', { ...config, allowRelief })).status, 400);
  }
  const { data: host } = await serverRequest(server, '/api/create', config);
  const { data: guest } = await serverRequest(server, '/api/join', { code: host.code });
  const path = '/api/room/' + host.code;
  assert.equal(host.allowRelief, true);
  const setRelief = (allowRelief, token) => serverRequest(server, path, { type: 'allowRelief', allowRelief }, token);
  assert.equal((await setRelief(false, guest.token)).status, 403);
  assert.equal((await setRelief('false', host.token)).status, 400);
  assert.equal((await setRelief(false, host.token)).data.allowRelief, false);
  assert.equal((await serverRequest(server, path, undefined, guest.token)).data.allowRelief, false);
  assert.equal((await serverRequest(server, path, { type: 'start' }, host.token)).data.allowRelief, false);
  assert.equal((await setRelief(true, host.token)).status, 409);
  const denied = await serverRequest(server, '/api/join', { code: host.code });
  assert.equal(denied.status, 409);
  assert.match(denied.data.error, /desactivó los relevos/);
});

test('Salir de una carrera cede el coche a la IA y conserva los identificadores de los demás', async () => {
  const service = createRoomService(createMemoryStore()), ip = '192.168.5.2';
  const [host, guest] = await room(service, ip, 2, 1);
  await service.act(ip, host.code, host.token, { type: 'start' });
  assert.deepEqual(await service.act(ip, host.code, host.token, { type: 'leave' }), { ok: true });
  await status(service.view(ip, host.code, host.token), 401);
  const view = await service.view(ip, host.code, guest.token);
  assert.equal(view.me, 1);
  assert.equal(view.host, true);
  assert.equal(view.state.players[0].human, false);
  assert.equal(view.state.players[0].name, 'Anfitrión');
  assert(view.state.ready.includes(0));
  await service.act(ip, host.code, guest.token, {
    type: 'plan', round: view.state.round, plan: M.aiPlan(view.state, view.state.players[1]),
  });
  assert.deepEqual(await service.act(ip, host.code, guest.token, { type: 'leave' }), { ok: true });
  await status(service.view(ip, host.code, guest.token), 404);
});

test('Salir del vestíbulo libera el asiento y pasa el control al siguiente piloto', async () => {
  const service = createRoomService(createMemoryStore()), ip = '192.168.5.3';
  const [host, guest] = await room(service, ip, 2, 1);
  await service.act(ip, host.code, host.token, { type: 'leave' });
  const lobby = await service.view(ip, host.code, guest.token);
  assert.equal(lobby.host, true);
  assert.equal(lobby.me, 0);
  const replacement = await service.join(ip, { code: host.code, name: 'Relevo' });
  assert.equal(replacement.me, 1);
  assert.equal((await service.act(ip, host.code, guest.token, { type: 'start' })).status, 'racing');
});

for (const [label, make] of Object.entries(STORES)) {
  test(label + ': la salida de un piloto inactivo conserva la revisión de una reacción válida', async () => {
    const { store } = make();
    const service = createRoomService(store), ip = '192.168.5.7';
    const seats = await room(service, ip, 2);
    const { code } = seats[0];
    await service.act(ip, code, seats[0].token, { type: 'start' });
    for (const seat of seats) {
      const { state } = await service.view(ip, code, seat.token);
      await service.act(ip, code, seat.token, {
        type: 'plan', round: state.round, plan: M.aiPlan(state, state.players[seat.me]),
      });
    }
    const { state, revision } = await service.view(ip, code, seats[0].token);
    await service.act(ip, code, seats[1 - state.active].token, { type: 'leave' });
    const result = await service.act(ip, code, seats[state.active].token, {
      type: 'action', revision: state.revision, action: { type: 'finishReact' },
    });
    assert.equal(result.revision, revision + 2);
    assert(result.state.revision > state.revision);
  });

  test(label + ': Corto avanza una sola vez por vencimiento y conserva el mismo plazo dentro del turno', async () => {
    let time = 100_000;
    const now = () => time;
    const { store } = make(0, now);
    const service = createRoomService(store, { now }), ip = '192.168.5.4';
    const host = await service.create(ip, { track: 0, laps: 1, count: 2, pace: 'corto' });
    const guest = await service.join(ip, { code: host.code });
    const seats = [host, guest];
    const read = (id) => service.view(ip, host.code, seats[id].token);
    const send = (id, action) => service.act(ip, host.code, seats[id].token, action);
    const start = await send(0, { type: 'start' });
    assert.equal(start.clock.deadline - start.serverNow, 30_000);
    time += 5000;
    const planned = await send(0, {
      type: 'plan', round: start.state.round, plan: M.aiPlan(start.state, start.state.players[0]),
    });
    assert.deepEqual(planned.clock, start.clock);
    const count = store.stats.ttls.length;
    time = start.clock.deadline - 1;
    assert.deepEqual((await read(1)).state.ready, [0]);
    assert.equal(store.stats.ttls.length, count);
    time += 1;
    const views = await Promise.all([read(0), read(1)]);
    assert.equal(views[0].revision, planned.revision + 1);
    assert.equal(views[0].revision, views[1].revision);
    assert(views[0].state.log.some((entry) => entry.expiredPhase === 'planning' && entry.expiredPilot === 1));
    const acting = views[0].state.active;
    const turn = views[acting];
    assert.equal(turn.clock.deadline - turn.serverNow, 15_000);
    assert(turn.state.players.every((pilot) => pilot.human));
    time += 3000;
    const reacted = await send(acting, { type: 'action', action: { type: 'finishReact' }, revision: turn.state.revision });
    assert.deepEqual(reacted.clock, turn.clock);
    time = turn.clock.deadline;
    const late = await status(send(acting, { type: 'action', action: { type: 'discard' }, revision: reacted.state.revision }), 409);
    assert.equal(late.message, TIME_EXPIRED);
    const { room: persisted } = await store.read(host.code);
    assert.equal(persisted.revision, reacted.revision + 1);
    assert.equal(persisted.state.active, 1 - acting);
    assert.equal(persisted.clock.deadline, time + 15_000);
    assert(persisted.state.log.some((entry) => entry.expiredPilot === acting && entry.expiredPhase === reacted.state.phase));
    const after = await read(1 - acting);
    assert.equal(after.state.active, 1 - acting);
    assert.equal(after.clock.deadline - after.serverNow, 15_000);
    assert(after.state.players.every((pilot) => pilot.human));
  });
}

test('Una falla al vencer el turno detiene el reloj y conserva el estado jugable', async () => {
  let time = 100_000;
  const now = () => time;
  const store = createMemoryStore({ now });
  const service = createRoomService(store, { now }), ip = '192.168.5.8';
  const host = await service.create(ip, { track: 0, laps: 1, count: 2, pace: 'corto' });
  const start = await service.act(ip, host.code, host.token, { type: 'start' });
  const { room: before } = await store.read(host.code);
  const { aiPlan, auto } = M;
  time = start.clock.deadline;
  let recovered;
  try {
    // Fail after submitting the timed-out pilot's plan, with changes already made to the draft.
    M.auto = () => { throw new Error('Falla deliberada'); };
    recovered = await service.view(ip, host.code, host.token);
    assert.equal(recovered.clock, null);
    assert.match(recovered.state.log[0].text, /El reloj se detuvo/);
    assert.deepEqual(recovered.state.ready, start.state.ready);
    assert.equal(recovered.state.revision, before.state.revision);
    assert.equal((await service.view(ip, host.code, host.token)).revision, recovered.revision);
  } finally {
    M.auto = auto;
  }
  const result = await service.act(ip, host.code, host.token, {
    type: 'plan', round: recovered.state.round, plan: aiPlan(recovered.state, recovered.state.players[0]),
  });
  assert.notEqual(result.state.phase, 'planning');
});

test('Mediano concede más tiempo y Por turnos conserva la espera sin límite', async () => {
  let time = 200_000;
  const now = () => time;
  const service = createRoomService(createMemoryStore({ now }), { now }), ip = '192.168.5.5';
  const config = { track: 0, laps: 1, count: 2 };
  await status(service.create(ip, { ...config, pace: 'rapido' }), 400);
  const medium = await service.create(ip, { ...config, pace: 'mediano' });
  const mediumStart = await service.act(ip, medium.code, medium.token, { type: 'start' });
  assert.equal(mediumStart.clock.deadline - mediumStart.serverNow, 60_000);
  time = mediumStart.clock.deadline;
  const mediumTurn = await service.view(ip, medium.code, medium.token);
  assert.equal(mediumTurn.clock.deadline - mediumTurn.serverNow, 30_000);

  const untimed = await service.create(ip, config);
  const start = await service.act(ip, untimed.code, untimed.token, { type: 'start' });
  assert.equal(start.pace, 'turnos');
  assert.equal(start.clock, null);
  time += 600_000;
  const after = await service.view(ip, untimed.code, untimed.token);
  assert.equal(after.state.phase, 'planning');
  assert.deepEqual(after.state.ready, [1]);
  assert.equal(after.revision, start.revision);
});

test('La señalización LAN aísla las ofertas por sala y las respuestas por asiento', async () => {
  let time = Date.now();
  const signal = createSignalService(createMemoryStore({ now: () => time }), () => time);
  const code = 'ABC234', secret = 'a'.repeat(64), guest = 'b'.repeat(64), stranger = 'c'.repeat(64);
  const sdp = 'v=0\r\na=candidate:1 1 udp 123 192.168.1.2 4444 typ host\r\n';
  const call = (type, body) => signal('192.168.1.1', { type, code, ...body });
  await status(call('offer', { guest, sdp }), 404);
  await call('register', { secret });
  await status(call('register', { secret: stranger }), 403);
  await status(call('poll', { secret: stranger }), 403);
  await call('offer', { guest, sdp });
  await call('offer', { guest, sdp });
  const { offers: [offer, ...duplicates] } = await call('poll', { secret });
  assert.equal(duplicates.length, 0);
  assert.equal(offer.sdp, sdp);
  assert.notEqual(offer.id, guest);
  await call('answer', { secret, guest: offer.id, sdp });
  assert.deepEqual(await call('receive', { guest: stranger }), { sdp: null });
  assert.deepEqual(await call('receive', { guest }), { sdp });
  await call('consume', { guest });
  assert.deepEqual(await call('receive', { guest }), { sdp: null });
  await call('offer', { guest: stranger, sdp });
  time += 46_000;
  assert.deepEqual(await call('poll', { secret }), { offers: [] });
  assert.deepEqual(await call('receive', { guest }), { sdp: null });
});

test('El directorio anuncia una sala solo en su red y deja de devolver anuncios vencidos', async () => {
  let time = Date.now();
  const signal = createSignalService(createMemoryStore({ now: () => time }), () => time);
  const code = 'ABC234', secret = 'f'.repeat(64), ip = '2001:db8:23:4::1';
  await signal(ip, { type: 'register', code, secret, discoverable: true });
  const discover = (client) => signal(client, { type: 'discover' });
  assert.deepEqual(await discover('2001:db8:23:4::5'), { codes: [code] });
  assert.deepEqual(await discover('2001:db8:23:5::5'), { codes: [] });
  await status(signal(ip, { type: 'advertise', code, secret: 'a'.repeat(64) }), 403);
  const second = 'ABC235';
  await signal(ip, { type: 'register', code: second, secret });
  time += 20_000;
  await signal(ip, { type: 'advertise', code: second, secret });
  assert.deepEqual(await discover(ip), { codes: [second, code] });
  time += 16_000;
  assert.deepEqual(await discover(ip), { codes: [second] });
});

test('HTTP ignora encabezados de proxy si trustProxy es false', async () => {
  const api = createApi(createRoomService(createMemoryStore()), { trustProxy: false });
  const body = JSON.stringify({ track: 0, laps: 1, count: 2 });
  for (let i = 0; i <= 10; i++) {
    const res = fakeRes();
    await api.create(streamReq(body, { 'x-forwarded-for': '192.0.2.' + i, 'x-real-ip': '198.51.100.' + i }), res);
    assert.equal(res.statusCode, i < 10 ? 200 : 429);
    if (i === 10) assert(Number(res.headers['retry-after']) > 0);
  }
});

test('HTTP con proxy de confianza agrupa IPv6 por /64 y comparte el límite de GET y POST', async () => {
  let time = 0;
  const api = createApi(createRoomService(createMemoryStore({ now: () => time })), { trustProxy: true });
  const created = fakeRes();
  await api.create(streamReq(JSON.stringify({ track: 0, laps: 1, count: 2 })), created);
  assert.equal(created.statusCode, 200);
  const { code, token } = JSON.parse(created.body);
  async function request(method, forwarded) {
    const res = fakeRes();
    await api.room({
      method, query: { code }, body: { type: 'start' },
      headers: { authorization: 'Bearer ' + token, 'x-forwarded-for': forwarded },
    }, res);
    return res;
  }
  assert.equal((await request('POST', '2001:0DB8:0000:0001::1')).statusCode, 200);
  assert.equal((await request('POST', '2001:db8:0:1::2')).statusCode, 409);
  for (let i = 0; i < LIMITS.room[0] - 2; i++) {
    assert.equal((await request('GET', '2001:db8:0:1::' + (i + 3).toString(16))).statusCode, 200);
  }
  time = 45000;
  for (const method of ['GET', 'POST']) {
    const res = await request(method, '2001:db8:0:1::ffff');
    assert.equal(res.statusCode, 429);
    assert.equal(res.headers['retry-after'], '15');
  }
  assert.equal((await request('GET', '2001:db8:0:2::1')).statusCode, 200);
  time = 60000;
  assert.equal((await request('GET', '2001:db8:0:1::1')).statusCode, 200);
});

test('Memoria: 500 salas, 503 al llenarse y espacio disponible al vencer', async () => {
  let time = 0;
  const store = createMemoryStore({ now: () => time });
  for (let i = 0; i < 500; i++) assert.equal(await store.create(String(i), { revision: 0 }, 60), true);
  time = 30000;
  assert.equal(await store.cas('0', 0, { revision: 1 }, 60), true);
  time = 59999;
  await status(store.create('500', { revision: 0 }, 60), 503);
  time = 60000;
  assert.equal((await store.read('1')).room, null);
  assert.equal((await store.read('0')).room.revision, 1);
  assert.equal(await store.create('500', { revision: 0 }, 60), true);
  time = 90000;
  assert.equal((await store.read('0')).room, null);
});

test('Upstash registra el error sin credenciales, tokens ni argumentos del comando', async () => {
  const credential = 'test-credential', playerToken = 'a'.repeat(64);
  const logs = [], original = console.error;
  class FailingRedis extends fakeRedis({}) {
    async get() {
      throw new TypeError('Falla de prueba ' + credential + ' https://user:password@redis.invalid ' + playerToken + ', command was: datos privados');
    }
  }
  const store = createUpstashStore({ url: 'https://redis.invalid', token: credential, Redis: FailingRedis });
  try {
    console.error = (...args) => logs.push(args);
    await status(store.read('ABCDEF'), 503);
  } finally {
    console.error = original;
  }
  assert.deepEqual(logs, [['[store] Upstash:', 'TypeError', 'Falla de prueba [redacted] [URL] [redacted]']]);
});

test('Selección de almacén: memoria en local y 503 en Vercel sin Redis', async () => {
  const local = selectStore({});
  assert.equal((await local.read('ABCDEF')).room, null);
  const error = await status(selectStore({ VERCEL: '1' }).read('ABCDEF'), 503);
  assert.equal(error.message, 'Servidor sin base de datos configurada.');
});

test('Colores de sala: crear, unirse, cambiar, consultar e iniciar', async () => {
  const service = createRoomService(createMemoryStore()), ip = '16.0.0.1';
  const config = { track: 0, laps: 1, count: 6 };
  await status(service.create(ip, { ...config, team: 10 }), 400);
  const host = await service.create(ip, { ...config, team: 9 }), { code } = host;
  assert.equal(host.seats[0].team, 9);
  await status(service.join(ip, { code, team: null }), 400);
  const conflict = await status(service.join(ip, { code, team: 9 }), 409);
  assert.equal(conflict.message, 'Ese color ya está ocupado.');
  assert.equal(conflict.headers['X-Taken-Teams'], '9');
  const guest = await service.join(ip, { code, team: 4 });
  const auto = await service.join(ip, { code });
  assert.deepEqual(auto.seats.map(s => s.team), [9, 4, 0]);
  await status(service.act(ip, code, guest.token, { type: 'team', team: 9 }), 409);
  await status(service.act(ip, code, guest.token, { type: 'team' }), 400);
  const changed = await service.act(ip, code, guest.token, { type: 'team', team: 7, targetId: 0 });
  assert.deepEqual(changed.seats.map(s => s.team), [9, 7, 0]);
  assert.deepEqual((await service.view(ip, code, host.token)).seats, changed.seats);
  const released = await service.join(ip, { code, team: 4 });
  assert.equal(released.seats[released.me].team, 4);
  const raced = await service.act(ip, code, host.token, { type: 'start' });
  assert.deepEqual(raced.state.players.map(p => p.team), [9, 7, 0, 4, 1, 2]);
  await status(service.act(ip, code, guest.token, { type: 'team', team: 6 }), 409);
});

test('Dos ingresos simultáneos no pueden tomar el mismo color', async () => {
  const service = createRoomService(createMemoryStore(), { jitter: () => 0 }), ip = '16.0.0.2';
  const host = await service.create(ip, { track: 0, laps: 1, count: 3 });
  assert.equal(host.seats[0].team, 0);
  const attempts = [service.join(ip, { code: host.code, team: 5 }), service.join(ip, { code: host.code, team: 5 })];
  const results = await Promise.allSettled(attempts);
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(results.find(result => result.status === 'rejected').reason.status, 409);
  assert.deepEqual((await service.view(ip, host.code, host.token)).seats.map(s => s.team), [0, 5]);
});

test('Dos cambios simultáneos en la sala no pueden tomar el mismo color', async () => {
  const service = createRoomService(createMemoryStore(), { jitter: () => 0 }), ip = '16.0.0.3';
  const host = await service.create(ip, { track: 0, laps: 1, count: 3 });
  const guest = await service.join(ip, { code: host.code });
  const results = await Promise.allSettled([host, guest].map(seat =>
    service.act(ip, host.code, seat.token, { type: 'team', team: 5 }),
  ));
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  const winner = results.findIndex(result => result.status === 'fulfilled');
  assert.equal(results[1 - winner].reason.status, 409);

  const view = await service.view(ip, host.code, host.token);
  assert.deepEqual(view.seats.map(seat => seat.team), winner === 0 ? [5, 1] : [0, 5]);
});

test('HTTP publica los colores ocupados al rechazar un ingreso', async () => {
  const api = createApi(createRoomService(createMemoryStore()));
  const created = fakeRes(), rejected = fakeRes();
  await api.create(streamReq(JSON.stringify({ track: 0, laps: 1, count: 2, team: 8 })), created);
  assert.equal(created.statusCode, 200);
  const { code } = JSON.parse(created.body);
  await api.join(streamReq(JSON.stringify({ code, team: 8 })), rejected);
  assert.equal(rejected.statusCode, 409);
  assert.equal(rejected.headers['x-taken-teams'], '8');
  assert.equal(JSON.parse(rejected.body).error, 'Ese color ya está ocupado.');
});

(async () => {
  for (const [name, fn] of tests) { await fn(); passed++; console.log('OK ' + name); }
  console.log(passed + ' pruebas de API aprobadas.');
})().catch(error => { console.error(error); process.exit(1); });
