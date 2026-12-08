'use strict';
const { isIPv6 } = require('node:net');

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

module.exports = { ipPrefix };
