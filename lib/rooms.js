'use strict';
const crypto = require('node:crypto');
const { isIPv6 } = require('node:net');
const makeRoomService = require('./room-service');
const { createRoomService: createService, cleanName, TTL, LIMITS: DEFAULT_LIMITS, HttpError } =
  makeRoomService(require('../engine'), require('./errors'));

const LIMITS = { ...DEFAULT_LIMITS, room: [Number(process.env.RATE_ROOM_PER_MIN) || 2400, 60] };
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');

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

module.exports = { createRoomService, cleanName, TTL, LIMITS, HttpError };
