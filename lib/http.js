'use strict';
// HTTP glue shared by the Vercel functions and the local server.
const { HttpError } = require('./errors');
const { createRoomService } = require('./rooms');
const { createSignalService } = require('./lan-signal');
const { getStore } = require('./store');

const MAX_BODY = 32 * 1024;
const TOO_LARGE = 'La petición es demasiado grande.';
const BAD_DATA = 'Datos no válidos.';

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function send(res, status, data, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
  res.end(JSON.stringify(data));
}

function clientIp(req, trustProxy) {
  if (trustProxy) {
    const headers = req.headers || {};
    const forwarded = String(headers['x-forwarded-for'] || '').split(',')[0].trim();
    const real = String(headers['x-real-ip'] || '').trim();
    if (forwarded || real) return (forwarded || real).slice(0, 64);
  }
  return req.socket?.remoteAddress || 'unknown';
}

function bearer(req) {
  const match = /^Bearer\s+(\S+)\s*$/i.exec(String((req.headers || {}).authorization || ''));
  return match ? match[1] : null;
}

function roomCode(req) {
  if (req.query && typeof req.query.code === 'string') return req.query.code;
  return String(req.url || '').split('?')[0].split('/').pop();
}

function parseJson(text) {
  if (Buffer.byteLength(text) > MAX_BODY) throw new HttpError(413, TOO_LARGE);
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, BAD_DATA);
  }
}

function readStream(req) {
  if (req.readableEnded) return Promise.resolve('');
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    const onData = chunk => {
      size += chunk.length;
      if (size <= MAX_BODY) return chunks.push(chunk);
      req.off('data', onData);
      return reject(new HttpError(413, TOO_LARGE));
    };
    req.on('data', onData);
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

// Vercel may hand over an already parsed body (object, string or Buffer).
async function fromParsed(req) {
  let body;
  try {
    body = req.body;
  } catch {
    throw new HttpError(400, BAD_DATA);
  }
  if (body === undefined) return parseJson(await readStream(req));
  if (Buffer.isBuffer(body)) {
    if (body.length > MAX_BODY) throw new HttpError(413, TOO_LARGE);
    return parseJson(body.toString('utf8'));
  }
  if (typeof body === 'string') return parseJson(body);
  if (Buffer.byteLength(JSON.stringify(body)) > MAX_BODY) throw new HttpError(413, TOO_LARGE);
  return body;
}

async function readBody(req) {
  if (Number((req.headers || {})['content-length']) > MAX_BODY) throw new HttpError(413, TOO_LARGE);
  const data = 'body' in req ? await fromParsed(req) : parseJson(await readStream(req));
  if (!isObject(data)) throw new HttpError(400, BAD_DATA);
  return data;
}

function endpoint(methods) {
  return async (req, res, code) => {
    if (!Object.hasOwn(methods, req.method)) return send(res, 405, { error: 'Método no permitido.' }, { Allow: Object.keys(methods).join(', ') });
    try {
      return send(res, 200, await methods[req.method](req, code === undefined ? roomCode(req) : code));
    } catch (error) {
      if (error instanceof HttpError) return send(res, error.status, { error: error.message }, error.headers);
      console.error(error);
      return send(res, 500, { error: 'Error interno del servidor.' });
    }
  };
}

function createApi(service, {
  trustProxy = Boolean(process.env.VERCEL),
  health = () => ({ ok: true }),
  discover,
} = {}) {
  const ip = req => clientIp(req, trustProxy);
  return {
    health: endpoint({ GET: health }),
    discovery: discover && endpoint({ GET: discover }),
    create: endpoint({ POST: async req => service.create(ip(req), await readBody(req)) }),
    join: endpoint({ POST: async req => service.join(ip(req), await readBody(req)) }),
    room: endpoint({
      GET: async (req, code) => service.view(ip(req), code, bearer(req)),
      POST: async (req, code) => service.act(ip(req), code, bearer(req), await readBody(req)),
    }),
  };
}

let api = null;
const defaultApi = () => api || (api = createApi(createRoomService(getStore())));

let signalApi = null;
function defaultSignalApi() {
  if (!signalApi) {
    const signal = createSignalService(getStore());
    signalApi = endpoint({
      POST: async req => {
        const ip = process.env.VERCEL && String(req.headers?.['x-vercel-forwarded-for'] || '').split(',')[0].trim();
        return signal(ip || clientIp(req, Boolean(process.env.VERCEL)), await readBody(req));
      },
    });
  }
  return signalApi;
}

module.exports = { createApi, defaultApi, defaultSignalApi, send, MAX_BODY };
