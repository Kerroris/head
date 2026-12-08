// Client for the Kill Engine HTTP API. Every non-2xx answer becomes an ApiError carrying the
// server message (Spanish) and the status; status 0 means the server could not be reached.

const NETWORK_MESSAGE = 'No hay conexión con el servidor. Revisa tu red.';
const FALLBACK_MESSAGE = 'El servidor respondió con un error inesperado.';

export class ApiError extends Error {
  constructor(message, status, retryAfter = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

function buildOptions(method, token, body) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  return { method, headers, body: body === undefined ? undefined : JSON.stringify(body) };
}

export async function request(path, { method = 'GET', token, body, signal } = {}) {
  let response;
  try {
    response = await fetch(path, { ...buildOptions(method, token, body), signal });
  } catch {
    throw new ApiError(NETWORK_MESSAGE, 0);
  }
  // A body that is not JSON (proxy error page) is handled below with the fallback message.
  const payload = await response.json().catch(() => null);
  if (response.ok) return payload;
  const retryAfter = Number(response.headers.get('Retry-After')) || 0;
  const error = new ApiError((payload && payload.error) || FALLBACK_MESSAGE, response.status, retryAfter);
  const taken = response.headers.get('X-Taken-Teams');
  if (response.status === 409 && /^[0-9](,[0-9])*$/.test(taken || '')) error.takenTeams = taken.split(',').map(Number);
  throw error;
}

const apiRoot = (mode) => mode === 'lan' ? '/api/lan' : '/api';
const roomPath = (code, mode) => apiRoot(mode) + '/room/' + encodeURIComponent(code);

export async function getLanOrigins() {
  const data = await request('/api/lan/health', { signal: AbortSignal.timeout?.(3500) });
  if (data?.ok !== true || !Array.isArray(data.origins)) throw new ApiError(FALLBACK_MESSAGE, 0);
  return data.origins;
}

export async function discoverLanRooms(mode, { cancel, onRoom }) {
  if (mode === 'peer') return (await import('./lan-peer.js')).discoverPeerRooms({ cancel, onRoom });
  const { rooms } = await request('/api/lan/discovery', { signal: cancel });
  rooms.forEach(onRoom);
  return rooms;
}

export const createRoom = async (roomMode, body) => roomMode === 'peer'
  ? (await import('./lan-peer.js')).createPeerRoom(body)
  : request(apiRoot(roomMode) + '/create', { method: 'POST', body });

export const joinRoom = async (roomMode, body) => roomMode === 'peer'
  ? (await import('./lan-peer.js')).joinPeerRoom(body)
  : request(apiRoot(roomMode) + '/join', { method: 'POST', body });

export const getRoom = async (seat) => seat.mode === 'peer'
  ? (await import('./lan-peer.js')).peerRoomRequest(seat, 'view')
  : request(roomPath(seat.code, seat.mode), { token: seat.token, signal: AbortSignal.timeout?.(7000) });

const postToRoom = async (seat, message, signal) => seat.mode === 'peer'
  ? (await import('./lan-peer.js')).peerRoomRequest(seat, 'act', message)
  : request(roomPath(seat.code, seat.mode), { method: 'POST', token: seat.token, body: message, signal });

export async function closeRoom(seat, keepHosting) {
  if (seat?.mode === 'peer') (await import('./lan-peer.js')).closePeerRoom(seat.code, keepHosting);
}

export const startRace = (credentials) => postToRoom(credentials, { type: 'start' });
export const leaveRoom = (credentials) =>
  postToRoom(credentials, { type: 'leave' }, AbortSignal.timeout?.(7000));
export const setReady = (credentials, ready) => postToRoom(credentials, { type: 'ready', ready });
export const setAllowRelief = (credentials, allowRelief) =>
  postToRoom(credentials, { type: 'allowRelief', allowRelief });

export const changeTeam = (credentials, team) => postToRoom(credentials, { type: 'team', team });

export const transferHost = (credentials, targetId) =>
  postToRoom(credentials, { type: 'transferHost', targetId });

export const sendPlan = (credentials, plan, round) =>
  postToRoom(credentials, { type: 'plan', plan, round });

export const sendAction = (credentials, action, revision) =>
  postToRoom(credentials, { type: 'action', action, revision });
