'use strict';
const crypto = require('node:crypto');
const { ipPrefix } = require('./client-network');
const makeRoomService = require('./room-service');
const { createRoomService: createService, joinableRoom, cleanName, TTL, LIMITS: DEFAULT_LIMITS, HttpError } =
  makeRoomService(require('../engine'), require('./errors'), require('./race-clock'));

const LIMITS = { ...DEFAULT_LIMITS, room: [Number(process.env.RATE_ROOM_PER_MIN) || 2400, 60] };
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');

function equalKeys(stored, given) {
  const a = Buffer.from(String(stored), 'hex');
  const b = Buffer.from(given, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function createRoomService(store, options) {
  return createService(store, {
    ...options, limits: LIMITS, randomBytes: crypto.randomBytes,
    seatKey: sha256, equalKeys, clientKey: ip => sha256(ipPrefix(ip)).slice(0, 32),
  });
}

module.exports = { createRoomService, joinableRoom, cleanName, TTL, LIMITS, HttpError };
