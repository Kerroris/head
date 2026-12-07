// Room codes and invite links.

export const ROOM_CODE_PATTERN = '[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}';
export const ROOM_CODE_LENGTH = 6;

const ROOM_CODE_REGEX = new RegExp('^' + ROOM_CODE_PATTERN + '$');

export const normalizeCode = (value) => String(value).trim().toUpperCase();

export const isValidCode = (value) => ROOM_CODE_REGEX.test(normalizeCode(value));

export const buildInviteUrl = (code) => window.location.origin + '/?room=' + code;

// The code from `?room=CODE`, or '' when absent or malformed.
export function readInviteCode() {
  const raw = new URLSearchParams(window.location.search).get('room') || '';
  return isValidCode(raw) ? normalizeCode(raw) : '';
}

export function clearInviteFromUrl() {
  if (window.location.search) window.history.replaceState(null, '', window.location.pathname);
}
