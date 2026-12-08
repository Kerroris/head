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

async function request(path, { method = 'GET', token, body } = {}) {
  let response;
  try {
    response = await fetch(path, buildOptions(method, token, body));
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
  const data = await request('/api/lan/health');
  if (data?.ok !== true || !Array.isArray(data.origins)) throw new ApiError(FALLBACK_MESSAGE, 0);
  return data.origins;
}

export const createRoom = (roomMode, { name, track, laps, count, mode, team }) =>
  request(apiRoot(roomMode) + '/create', { method: 'POST', body: { name, track, laps, count, mode, team } });

export const joinRoom = (roomMode, { code, name, team }) =>
  request(apiRoot(roomMode) + '/join', { method: 'POST', body: { code, name, team } });

export const getRoom = ({ code, token, mode }) => request(roomPath(code, mode), { token });

const postToRoom = ({ code, token, mode }, message) =>
  request(roomPath(code, mode), { method: 'POST', token, body: message });

export const startRace = (credentials) => postToRoom(credentials, { type: 'start' });

export const changeTeam = (credentials, team) => postToRoom(credentials, { type: 'team', team });

export const transferHost = (credentials, targetId) =>
  postToRoom(credentials, { type: 'transferHost', targetId });

export const sendPlan = (credentials, plan, round) =>
  postToRoom(credentials, { type: 'plan', plan, round });

export const sendAction = (credentials, action, revision) =>
  postToRoom(credentials, { type: 'action', action, revision });
