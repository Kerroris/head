'use strict';
// Room logic shared by the local server and the Vercel functions.
// Store contract (see store-memory.js / store-upstash.js):
//   read(code)                     -> { room }                  (fresh copy or null)
//   create(code, room, ttlSec)     -> true | false (code taken)
//   cas(code, expectedRev, room, ttlSec) -> true | false (stale) | null (missing)
//   hit(key, windowSec)            -> { count, ttl }             (atomic counter)
const crypto = require('crypto');
const { isIPv6 } = require('node:net');
const M = require('../engine');
const { HttpError, fail } = require('./errors');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const TOKEN_PATTERN = /^[a-f0-9]{64}$/;
const TTL = { active: 6 * 3600, finished: 2 * 3600 };
const LIMITS = { create: [10, 600], join: [30, 600], fail: [20, 600], room: [Number(process.env.RATE_ROOM_PER_MIN) || 2400, 60] };
const MAX_RETRIES = 12;
const NAME_MAX = 24;
const UNSAFE_CHARS = /[\p{Cc}\u061C\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/gu;
const ACTIONS = new Set(['coolGear', 'coolAdrenaline', 'adrenaline', 'boost', 'finishReact', 'slip', 'discard']);
const STALE = 'La ronda cambió. Se actualizará la pantalla; vuelve a elegir.';
const CARDS_ERROR = 'Selección de cartas no válida.';

const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');
const newToken = () => crypto.randomBytes(32).toString('hex');
// 256 is a multiple of 32, so masking a random byte keeps every letter equally likely.
const newCode = () => Array.from(crypto.randomBytes(6), byte => CODE_ALPHABET[byte & 31]).join('');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const ttlFor = room => (room.state && room.state.phase === 'finished' ? TTL.finished : TTL.active);

function asObject(value) {
  if (!isObject(value)) fail(400, 'Datos no válidos.');
  return value;
}

function int(value, min, max, message) {
  if (!Number.isInteger(value) || value < min || value > max) fail(400, message);
  return value;
}

const parseTeam = value => int(value, 0, M.colors.length - 1, 'Color no válido.');
const seatTeam = seat => seat.team ?? seat.id;

function chooseTeam(seats, requested) {
  const taken = new Set(seats.map(seatTeam));
  if (taken.has(requested)) fail(409, 'Ese color ya está ocupado.', { 'X-Taken-Teams': [...taken].join(',') });
  return requested ?? M.colors.findIndex((_, team) => !taken.has(team));
}

// Config fields may come from form selects as digit strings.
function intLike(value, min, max, message) {
  return int(typeof value === 'string' && /^\d{1,3}$/.test(value) ? Number(value) : value, min, max, message);
}

// Game mode id; an omitted field means the classic rules. Anything that is not a known id is a 400.
function modeId(value) {
  if (value === undefined) return 'clasico';
  if (typeof value !== 'string' || !M.modes.some(mode => mode.id === value)) fail(400, 'Modo de juego no válido.');
  return value;
}

function cleanName(value, fallback) {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'string') fail(400, 'Nombre no válido.');
  const name = value.replace(/\s+/g, ' ').replace(UNSAFE_CHARS, '').replace(/ {2,}/g, ' ').trim();
  return Array.from(name).slice(0, NAME_MAX).join('').trim() || fallback;
}

function parseCode(value) {
  const code = typeof value === 'string' ? value.trim().toUpperCase() : '';
  if (!CODE_PATTERN.test(code)) fail(400, 'Código de sala no válido.');
  return code;
}

function indexList(value, maxLength) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > maxLength) fail(400, CARDS_ERROR);
  return value.map(index => int(index, 0, 31, CARDS_ERROR));
}

function parsePlan(plan) {
  if (!isObject(plan)) fail(400, 'Jugada no válida.');
  return { gear: int(plan.gear, 1, 4, 'Marcha no válida.'), cards: indexList(plan.cards, 8) };
}

function parseAction(action) {
  if (!isObject(action) || !ACTIONS.has(action.type)) fail(400, 'Acción no válida.');
  if (action.type === 'slip') {
    if (typeof action.use !== 'boolean') fail(400, 'Indica si usas el rebufo.');
    return { type: 'slip', use: action.use };
  }
  if (action.type === 'discard') return { type: 'discard', cards: indexList(action.cards, 32) };
  return { type: action.type };
}

function parseCommand(body) {
  const version = field => int(body[field], Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, 'Versión de la sala no válida.');
  switch (body.type) {
    case 'start': return { type: 'start' };
    case 'team': return { type: 'team', team: parseTeam(body.team) };
    case 'transferHost': return { type: 'transferHost', targetId: intLike(body.targetId, 0, 7, 'Jugador no encontrado.') };
    case 'plan': return { type: 'plan', round: version('round'), plan: parsePlan(body.plan) };
    case 'action': return { type: 'action', revision: version('revision'), action: parseAction(body.action) };
    default: return fail(400, 'Acción no válida.');
  }
}

function findSeat(room, token) {
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return null;
  const given = Buffer.from(sha256(token), 'hex');
  let found = null;
  for (const seat of room.seats) {
    const stored = Buffer.from(String(seat.hash), 'hex');
    if (stored.length === given.length && crypto.timingSafeEqual(stored, given)) found = seat;
  }
  return found;
}

function view(room, seat) {
  return {
    code: room.code,
    status: room.state ? 'racing' : 'lobby',
    host: seat.id === 0,
    me: seat.id,
    count: room.config.count,
    mode: room.config.mode || 'clasico',
    seats: room.seats.map(s => ({ id: s.id, name: s.name, team: seatTeam(s) })),
    state: room.state ? M.publicState(room.state, seat.id) : null,
    revision: room.revision,
  };
}

// Engine rule violations throw plain Error with Spanish text; anything else is a bug.
function engine(run) {
  try {
    return run();
  } catch (error) {
    if (error.constructor !== Error) throw error;
    return fail(400, error.message);
  }
}

function start(room, seat) {
  if (seat.id !== 0) fail(403, 'Solo el anfitrión puede iniciar la carrera.');
  if (room.state) fail(409, 'La carrera ya comenzó.');
  const names = room.seats.map(s => s.name);
  const teams = room.seats.map(seatTeam);
  room.state = engine(() => M.auto(M.create({ ...room.config, humans: room.seats.length, names, teams })));
  return view(room, seat);
}

function team(room, seat, command) {
  if (room.state) fail(409, 'La carrera ya comenzó.');
  seat.team = chooseTeam(room.seats.filter(s => s !== seat), command.team);
  return view(room, seat);
}

// Same behaviour as before: the old host hands over control and leaves the room.
function transferHost(room, seat, { targetId }) {
  if (seat.id !== 0) fail(403, 'Solo el anfitrión puede transferir el control.');
  if (room.state) fail(409, 'Solo se puede transferir antes de empezar.');
  const target = room.seats.find(s => s.id === targetId && s !== seat);
  if (!target) fail(400, 'Jugador no encontrado.');
  room.seats = [target, ...room.seats.filter(s => s !== seat && s !== target)];
  room.seats.forEach((s, index) => { s.team = seatTeam(s); s.id = index; });
  return { ok: true, code: room.code, host: target.name };
}

function plan(room, seat, command) {
  if (!room.state) fail(409, 'La carrera aún no ha comenzado.');
  if (command.round !== room.state.round) fail(409, STALE);
  engine(() => M.auto(M.submit(room.state, seat.id, command.plan)));
  return view(room, seat);
}

function action(room, seat, command) {
  if (!room.state) fail(409, 'La carrera aún no ha comenzado.');
  if (command.revision !== room.state.revision) fail(409, STALE);
  engine(() => M.auto(M.action(room.state, seat.id, command.action)));
  return view(room, seat);
}

const COMMANDS = { start, team, transferHost, plan, action };

function ipPrefix(ip) {
  const address = String(ip).split('%')[0];
  if (!isIPv6(address)) return address;
  const canonical = new URL('http://[' + address + ']').hostname.slice(1, -1);
  const mapped = /^::ffff:([a-f0-9]+):([a-f0-9]+)$/.exec(canonical);
  if (mapped) {
    const high = parseInt(mapped[1], 16), low = parseInt(mapped[2], 16);
    return [high >> 8, high & 255, low >> 8, low & 255].join('.');
  }
  const [head, tail] = canonical.split('::');
  const groups = head ? head.split(':') : [];
  if (tail !== undefined) {
    const end = tail ? tail.split(':') : [];
    groups.push(...Array(8 - groups.length - end.length).fill('0'), ...end);
  }
  return groups.slice(0, 4).join(':') + '::/64';
}

function createRoomService(store, { retries = MAX_RETRIES, jitter = () => 5 + Math.random() * 25 } = {}) {
  const limitKey = (bucket, ip) => bucket + ':' + sha256(ipPrefix(ip)).slice(0, 32);
  const tooMany = seconds => fail(429, 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.', { 'Retry-After': String(seconds) });

  async function limit(bucket, ip) {
    const [max, windowSec] = LIMITS[bucket];
    const { count, ttl } = await store.hit(limitKey(bucket, ip), windowSec);
    if (count > max) tooMany(Math.max(1, ttl));
  }

  async function missingRoom(ip) {
    await limit('fail', ip);
    fail(404, 'Sala no encontrada.');
  }

  // token === null means "no seat needed" (joining).
  async function load(code, ip, token) {
    const { room } = await store.read(code);
    if (!room) await missingRoom(ip);
    if (token === null) return { room, seat: null };
    const seat = findSeat(room, token);
    if (!seat) fail(401, 'Acceso de jugador no válido.');
    return { room, seat };
  }

  // read -> apply on a deep copy -> compare-and-set; re-read and re-apply on conflict.
  async function mutate(code, ip, token, apply) {
    for (let attempt = 0; attempt < retries; attempt++) {
      const { room, seat } = await load(code, ip, token);
      if (seat && attempt === 0) await limit('room', ip);
      const draft = structuredClone(room);
      draft.revision = room.revision + 1;
      const result = apply(draft, seat && draft.seats[room.seats.indexOf(seat)]);
      const written = await store.cas(code, room.revision, draft, ttlFor(draft));
      if (written === null) await missingRoom(ip);
      if (written) return result;
      await sleep(jitter());
    }
    return fail(409, 'Hubo demasiados cambios a la vez. Vuelve a intentarlo.');
  }

  function requireToken(token) {
    if (!token) fail(401, 'Falta tu acceso de jugador.');
  }

  async function create(ip, body) {
    const data = asObject(body);
    const config = {
      track: intLike(data.track, 0, M.tracks.length - 1, 'Pista no válida.'),
      laps: intLike(data.laps, 1, 4, 'Elige de 1 a 4 vueltas.'),
      count: intLike(data.count, 2, 10, 'Elige de 2 a 10 coches.'),
      mode: modeId(data.mode),
    };
    const name = cleanName(data.name, 'Piloto 1');
    const team = data.team === undefined ? 0 : parseTeam(data.team);
    await limit('create', ip);
    const token = newToken();
    for (let attempt = 0; attempt < 8; attempt++) {
      const room = { code: newCode(), config, seats: [{ id: 0, name, team, hash: sha256(token) }], revision: 0, state: null };
      if (await store.create(room.code, room, TTL.active)) return { token, ...view(room, room.seats[0]) };
    }
    return fail(503, 'No se pudo crear la sala. Intenta de nuevo.');
  }

  async function join(ip, body) {
    const data = asObject(body);
    const code = parseCode(data.code);
    const requested = cleanName(data.name, '');
    const requestedTeam = data.team === undefined ? undefined : parseTeam(data.team);
    await limit('join', ip);
    const token = newToken();
    return mutate(code, ip, null, room => {
      if (room.state) fail(409, 'La carrera ya comenzó.');
      if (room.seats.length >= room.config.count) fail(409, 'La sala está llena.');
      const team = chooseTeam(room.seats, requestedTeam);
      const seat = { id: room.seats.length, name: requested || 'Piloto ' + (room.seats.length + 1), team, hash: sha256(token) };
      room.seats.push(seat);
      return { token, ...view(room, seat) };
    });
  }

  async function look(ip, codeValue, token) {
    const code = parseCode(codeValue);
    requireToken(token);
    const { room, seat } = await load(code, ip, token);
    await limit('room', ip);
    return view(room, seat);
  }

  async function act(ip, codeValue, token, body) {
    const code = parseCode(codeValue);
    requireToken(token);
    return mutate(code, ip, token, (room, seat) => {
      const command = parseCommand(asObject(body));
      return COMMANDS[command.type](room, seat, command);
    });
  }

  return { create, join, view: look, act };
}

module.exports = { createRoomService, cleanName, TTL, LIMITS, HttpError };
