// Room codes and invite links.

export const ROOM_CODE_PATTERN = '[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}';
export const ROOM_CODE_LENGTH = 6;

const ROOM_CODE_REGEX = new RegExp('^' + ROOM_CODE_PATTERN + '$');

export const normalizeCode = (value) => String(value).trim().toUpperCase();

export const isValidCode = (value) => ROOM_CODE_REGEX.test(normalizeCode(value));

export const isLanMode = (mode) => mode === 'lan' || mode === 'peer';

export const buildInviteUrl = (code, mode, origin = window.location.origin) =>
  origin + '/?' + (isLanMode(mode) ? 'lan' : 'room') + '=' + normalizeCode(code);

// `?lan` also opens the LAN setup form when the host follows the server's startup URL.
export function readInvite(search = window.location.search) {
  const params = new URLSearchParams(search);
  const lan = params.get('lan');
  const online = params.get('room');
  if (isValidCode(lan)) return { mode: 'lan', code: normalizeCode(lan) };
  if (isValidCode(online)) return { mode: 'online', code: normalizeCode(online) };
  return lan === '' ? { mode: 'lan', code: '' } : null;
}

export function clearInviteFromUrl() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('room') && !url.searchParams.has('lan')) return;
  url.searchParams.delete('room');
  url.searchParams.delete('lan');
  window.history.replaceState(null, '', url);
}
