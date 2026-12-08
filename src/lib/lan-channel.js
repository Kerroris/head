import { ApiError } from './api.js';

const NETWORK = 'No se pudo conectar con el anfitrión. Comprueba que ambos estén en la misma red y que su pestaña siga abierta.';
const LIMIT = 32 * 1024;

export const lanError = () => new ApiError(NETWORK, 0);
export const newPeer = () => new RTCPeerConnection({ iceServers: [] });

function waitFor(target, event, isReady, timeout) {
  if (isReady()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const onChange = () => { if (isReady()) finish(resolve); };
    const timer = setTimeout(() => finish(reject, lanError()), timeout);
    function finish(done, value) {
      clearTimeout(timer);
      target.removeEventListener(event, onChange);
      done(value);
    }
    target.addEventListener(event, onChange);
  });
}

function lanCandidate(line) {
  const [, , , , address, , , type] = line.split(/\s+/);
  return type === 'host' && (
    /\.local\.?$/i.test(address) || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(address)
    || /^(f[cd][0-9a-f]{2}|fe[89ab][0-9a-f]):/i.test(address)
  );
}

export function localSdp(sdp) {
  const lines = sdp.split('\r\n');
  const local = lines.filter((line) => !line.startsWith('a=candidate:') || lanCandidate(line));
  if (!local.some((line) => line.startsWith('a=candidate:'))) throw lanError();
  return local.join('\r\n');
}

export async function describe(peer, type) {
  const description = type === 'offer' ? await peer.createOffer() : await peer.createAnswer();
  await peer.setLocalDescription(description);
  try {
    await waitFor(peer, 'icegatheringstatechange', () => peer.iceGatheringState === 'complete', 4000);
  } catch (error) {
    if (!peer.localDescription?.sdp) throw error;
  }
  return localSdp(peer.localDescription.sdp);
}

export const waitForChannel = (channel, timeout = 8000) =>
  waitFor(channel, 'open', () => channel.readyState === 'open', timeout);

export function serveChannel(channel, dispatch) {
  channel.addEventListener('message', async ({ data }) => {
    if (typeof data !== 'string' || data.length > LIMIT) return;
    let message;
    let reply;
    try {
      message = JSON.parse(data);
      if (!Number.isSafeInteger(message?.id)) return;
      reply = { value: await dispatch(message) };
    } catch (error) {
      if (!message) return;
      reply = { error: error.status ? error.message : 'Error de la sala de red local.', status: error.status || 500,
        headers: error.headers };
    }
    if (channel.readyState === 'open') {
      try { channel.send(JSON.stringify({ id: message.id, ...reply })); }
      catch { channel.close(); }
    }
  });
}

export function connectChannel(channel, onTimeout) {
  let sequence = 0;
  const pending = new Map();
  const finish = (id, resolve, value) => {
    const request = pending.get(id);
    if (!request) return;
    pending.delete(id);
    clearTimeout(request.timer);
    request[resolve](value);
  };
  channel.addEventListener('close', () => {
    for (const id of pending.keys()) finish(id, 'reject', lanError());
  });
  channel.addEventListener('message', ({ data }) => {
    let reply;
    try { reply = JSON.parse(data); } catch { return; }
    if (!reply || !pending.has(reply.id)) return;
    if (reply.status) {
      const error = new ApiError(reply.error, reply.status, Number(reply.headers?.['Retry-After']));
      const taken = reply.headers?.['X-Taken-Teams'];
      if (taken) error.takenTeams = taken.split(',').map(Number);
      finish(reply.id, 'reject', error);
    } else finish(reply.id, 'resolve', reply.value);
  });

  return (message) => new Promise((resolve, reject) => {
    if (channel.readyState !== 'open') return reject(lanError());
    const id = ++sequence;
    const timer = setTimeout(() => {
      finish(id, 'reject', lanError());
      onTimeout();
    }, 7000);
    pending.set(id, { timer, resolve, reject });
    try { channel.send(JSON.stringify({ ...message, id })); }
    catch { finish(id, 'reject', lanError()); }
  });
}
