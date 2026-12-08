(function () {
'use strict';

function KillEngineRoomService(M, { HttpError, fail }, {
  DEFAULT_TIME_MODE, TIME_EXPIRED, findTimeMode, nextClock, playExpired, logRaceEvent,
}) {
  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
  const TOKEN_PATTERN = /^[a-f0-9]{64}$/;
  const TTL = { active: 6 * 3600, finished: 2 * 3600 };
  const LIMITS = { create: [10, 600], join: [30, 600], fail: [20, 600], room: [2400, 60] };
  const MAX_RETRIES = 12;
  const NAME_MAX = 24;
  const UNSAFE_CHARS = /[\p{Cc}\u061C\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/gu;
  const ACTIONS = new Set(['coolGear', 'coolAdrenaline', 'adrenaline', 'boost', 'finishReact', 'slip', 'discard']);
  const STALE = 'La ronda cambió. Se actualizará la pantalla; vuelve a elegir.';
  const CLOCK_FAILED = 'No se pudo aplicar el vencimiento. El reloj se detuvo.';
  const CARDS_ERROR = 'Selección de cartas no válida.';
  const NO_CHANGE = Symbol('no change');
  const EXPIRED = Symbol('expired');
  const EXPIRY_FAILED = Symbol('expiry failed');
  const RELIEF_DISABLED = 'El anfitrión desactivó los relevos durante la carrera.';

  // 256 is a multiple of 32, so masking a random byte keeps every letter equally likely.
  const roomCode = bytes => Array.from(bytes, byte => CODE_ALPHABET[byte & 31]).join('');
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const ttlFor = room => room.seats.length && room.state?.phase !== 'finished' ? TTL.active : TTL.finished;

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

  function paceId(value = DEFAULT_TIME_MODE) {
    if (!findTimeMode(value)) fail(400, 'Tiempo de partida no válido.');
    return value;
  }

  function reliefOption(value) {
    if (typeof value !== 'boolean') fail(400, 'Indica si se permiten relevos durante la carrera.');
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
      case 'leave': return { type: 'leave' };
      case 'allowRelief': return { type: 'allowRelief', allowRelief: reliefOption(body.allowRelief) };
      case 'ready': {
        if (typeof body.ready !== 'boolean') fail(400, 'Indica si estás listo.');
        return { type: 'ready', ready: body.ready };
      }
      case 'team': return { type: 'team', team: parseTeam(body.team) };
      case 'transferHost': return { type: 'transferHost', targetId: intLike(body.targetId, 0, 7, 'Jugador no encontrado.') };
      case 'plan': return { type: 'plan', round: version('round'), plan: parsePlan(body.plan) };
      case 'action': return { type: 'action', revision: version('revision'), action: parseAction(body.action) };
      default: return fail(400, 'Acción no válida.');
    }
  }

  const isHost = (room, seat) => seat.id === room.seats[0]?.id;

  function view(room, seat, now) {
    return {
      code: room.code,
      status: room.state ? 'racing' : 'lobby',
      host: isHost(room, seat),
      me: seat.id,
      count: room.config.count,
      mode: room.config.mode || 'clasico',
      pace: room.config.pace ?? DEFAULT_TIME_MODE,
      allowRelief: room.config.allowRelief !== false,
      clock: room.clock ?? null,
      serverNow: now,
      seats: room.seats.map(s => ({ id: s.id, name: s.name, team: seatTeam(s), ready: s.ready === true })),
      state: room.state ? M.publicState(room.state, seat.id) : null,
      revision: room.revision,
    };
  }

  function updateClock(room, time) {
    room.clock = room.seats.length ? nextClock(room.state, room.config.pace, room.clock, time) : null;
  }

  function expired(room, time) {
    return room.clock && room.clock.deadline <= time;
  }

  function expireTurn(room, time) {
    if (!expired(room, time)) return false;
    try {
      const state = structuredClone(room.state);
      playExpired(M, state);
      room.clock = nextClock(state, room.config.pace, room.clock, time);
      room.state = state;
      return EXPIRED;
    } catch (error) {
      console.error('expireTurn', room.code, error);
      room.clock = null;
      if (room.state) logRaceEvent(room.state, CLOCK_FAILED);
      return EXPIRY_FAILED;
    }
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
    if (!isHost(room, seat)) fail(403, 'Solo el anfitrión puede iniciar la carrera.');
    if (room.state) fail(409, 'La carrera ya comenzó.');
    const names = room.seats.map(s => s.name);
    const teams = room.seats.map(seatTeam);
    room.state = engine(() => M.auto(M.create({ ...room.config, humans: room.seats.length, names, teams })));
  }

  function team(room, seat, command) {
    if (room.state) fail(409, 'La carrera ya comenzó.');
    seat.team = chooseTeam(room.seats.filter(s => s !== seat), command.team);
  }

  function ready(room, seat, command) {
    if (room.state) fail(409, 'La carrera ya comenzó.');
    if ((seat.ready === true) === command.ready) return NO_CHANGE;
    seat.ready = command.ready;
  }

  function allowRelief(room, seat, command) {
    if (!isHost(room, seat)) fail(403, 'Solo el anfitrión puede configurar los relevos.');
    if (room.state) fail(409, 'La carrera ya comenzó.');
    room.config.allowRelief = command.allowRelief;
  }

  function reseatLobby(room) {
    room.seats.forEach((s, index) => { s.team = seatTeam(s); s.id = index; });
  }

  function leave(room, seat) {
    room.seats = room.seats.filter((candidate) => candidate !== seat);
    if (!room.state) reseatLobby(room);
    else if (room.state.phase !== 'finished') {
      const pilot = room.state.players[seat.id];
      pilot.human = false;
      if (room.seats.length) engine(() => M.auto(room.state));
    }
    return { ok: true };
  }

  // Same behaviour as before: the old host hands over control and leaves the room.
  function transferHost(room, seat, { targetId }) {
    if (!isHost(room, seat)) fail(403, 'Solo el anfitrión puede transferir el control.');
    if (room.state) fail(409, 'Solo se puede transferir antes de empezar.');
    const target = room.seats.find(s => s.id === targetId && s !== seat);
    if (!target) fail(400, 'Jugador no encontrado.');
    room.seats = [target, ...room.seats.filter(s => s !== seat && s !== target)];
    reseatLobby(room);
    return { ok: true, code: room.code, host: target.name };
  }

  function plan(room, seat, command) {
    if (!room.state) fail(409, 'La carrera aún no ha comenzado.');
    if (command.round !== room.state.round || (room.clock && room.state.phase !== 'planning')) fail(409, STALE);
    engine(() => M.auto(M.submit(room.state, seat.id, command.plan)));
  }

  function action(room, seat, command) {
    if (!room.state) fail(409, 'La carrera aún no ha comenzado.');
    if (command.revision !== room.state.revision) fail(409, STALE);
    engine(() => M.auto(M.action(room.state, seat.id, command.action)));
  }

  const COMMANDS = { start, team, ready, allowRelief, transferHost, plan, action, leave };

  function availableCars(room) {
    if (room.state.phase === 'finished') return [];
    const occupied = new Set(room.seats.map((seat) => seat.id));
    return room.state.players.filter((pilot) => !pilot.human && pilot.finish === null && !occupied.has(pilot.id));
  }

  function takeCar(room, requestedTeam) {
    if (room.state.phase === 'finished') fail(409, 'La carrera ya terminó.');
    if (room.config.allowRelief === false) fail(409, RELIEF_DISABLED);
    const available = availableCars(room);
    if (!available.length) fail(409, 'No quedan coches de la IA disponibles.');
    if (requestedTeam === undefined) return available[0];
    const car = available.find((pilot) => seatTeam(pilot) === requestedTeam);
    if (car) return car;
    const colors = new Set(available.map(seatTeam));
    const unavailable = M.colors.map((_, team) => team).filter((team) => !colors.has(team));
    return fail(409, 'Ese color no está disponible en esta carrera.', { 'X-Taken-Teams': unavailable.join(',') });
  }

  function createRoomService(store, {
    randomBytes, seatKey, equalKeys, clientKey, limits = LIMITS,
    retries = MAX_RETRIES, jitter = () => 5 + Math.random() * 25, now = Date.now,
  }) {
    const newToken = () => Array.from(randomBytes(32), byte => byte.toString(16).padStart(2, '0')).join('');
    const limitKey = (bucket, client) => bucket + ':' + clientKey(client);
    const tooMany = seconds => fail(429, 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.', { 'Retry-After': String(seconds) });

    async function limit(bucket, ip) {
      const [max, windowSec] = limits[bucket];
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
      if (!room?.seats.length) await missingRoom(ip);
      if (token === null) return { room, seat: null };
      const key = typeof token === 'string' && TOKEN_PATTERN.test(token) ? await seatKey(token) : null;
      const seat = key && room.seats.find(candidate => equalKeys(candidate.hash, key));
      if (!seat) fail(401, 'Acceso de jugador no válido.');
      return { room, seat };
    }

    // read -> apply on a deep copy -> compare-and-set; re-read and re-apply on conflict.
    async function mutate(code, ip, token, apply, countRequest = true) {
      for (let attempt = 0; attempt < retries; attempt++) {
        const { room, seat } = await load(code, ip, token);
        if (countRequest && seat && attempt === 0) await limit('room', ip);
        const draft = structuredClone(room);
        draft.revision = room.revision + 1;
        const result = apply(draft, seat && draft.seats[room.seats.indexOf(seat)]);
        if (result === NO_CHANGE) return view(room, seat, now());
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
        pace: paceId(data.pace),
        allowRelief: reliefOption(data.allowRelief === undefined ? true : data.allowRelief),
      };
      const name = cleanName(data.name, 'Piloto 1');
      const team = data.team === undefined ? 0 : parseTeam(data.team);
      await limit('create', ip);
      const token = newToken();
      const hash = await seatKey(token);
      for (let attempt = 0; attempt < 8; attempt++) {
        const room = { code: roomCode(randomBytes(6)), config, seats: [{ id: 0, name, team, hash }], revision: 0, state: null };
        if (await store.create(room.code, room, TTL.active)) return { token, ...view(room, room.seats[0], now()) };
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
      const hash = await seatKey(token);
      const joined = await mutate(code, ip, null, room => {
        let car;
        const time = now();
        if (room.state) {
          expireTurn(room, time);
          car = takeCar(room, requestedTeam);
        } else if (room.seats.length >= room.config.count) fail(409, 'La sala está llena.');
        const id = car?.id ?? room.seats.length;
        const team = car ? seatTeam(car) : chooseTeam(room.seats, requestedTeam);
        const name = requested || 'Piloto ' + (id + 1);
        const seat = { id, name, team, hash };
        if (car) {
          // Keep the position, hand, wear and any move the AI already committed.
          car.name = name;
          car.human = true;
          logRaceEvent(room.state, name + ' releva a la IA en el coche ' + (id + 1));
        }
        room.seats.push(seat);
        return { token, ...view(room, seat, time) };
      });
      return { ...joined, serverNow: now() };
    }

    async function look(ip, codeValue, token) {
      const code = parseCode(codeValue);
      requireToken(token);
      const { room, seat } = await load(code, ip, token);
      await limit('room', ip);
      if (!expired(room, now())) return view(room, seat, now());
      const updated = await mutate(code, ip, token, (draft, currentSeat) => {
        const time = now();
        return expireTurn(draft, time) ? view(draft, currentSeat, time) : NO_CHANGE;
      }, false);
      return { ...updated, serverNow: now() };
    }

    async function act(ip, codeValue, token, body) {
      const code = parseCode(codeValue);
      requireToken(token);
      const result = await mutate(code, ip, token, (room, seat) => {
        const command = parseCommand(asObject(body));
        const time = now();
        const expiry = expireTurn(room, time);
        if (expiry && (command.type === 'plan' || command.type === 'action')) return expiry;
        const response = COMMANDS[command.type](room, seat, command);
        if (expiry !== EXPIRY_FAILED) updateClock(room, time);
        return response ?? view(room, seat, time);
      });
      if (result === EXPIRED) fail(409, TIME_EXPIRED);
      if (result === EXPIRY_FAILED) fail(409, CLOCK_FAILED);
      return result.ok ? result : { ...result, serverNow: now() };
    }

    return { create, join, view: look, act };
  }

  function joinableRoom(room) {
    if (!room?.seats.length) return null;
    if (room.state && room.config.allowRelief === false) return null;
    const capacity = room.config.count;
    const seats = room.seats.length;
    const status = room.state ? 'racing' : 'lobby';
    const available = room.state ? availableCars(room).length : capacity - seats;
    return available > 0 ? { code: room.code, host: room.seats[0].name, seats, capacity, status, available } : null;
  }

  return { createRoomService, joinableRoom, cleanName, TTL, LIMITS, HttpError };
}

if (typeof module !== 'undefined' && module.exports) module.exports = KillEngineRoomService;
globalThis.KillEngineRoomService = KillEngineRoomService;
})();
