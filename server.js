'use strict';
// Serves the built frontend and separate in-memory APIs for development and LAN play.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createApi, send } = require('./lib/http');
const { createRoomService, joinableRoom } = require('./lib/rooms');
const { createMemoryStore } = require('./lib/store-memory');

const dist = path.join(__dirname, 'dist');
const LAN_PREFIX = '/api/lan';
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8',
};
const STATIC_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
};

function routeApi(api, pathname, req, res) {
  if (pathname === '/health') return api.health(req, res);
  if (pathname === '/discovery' && api.discovery) return api.discovery(req, res);
  if (pathname === '/create') return api.create(req, res);
  if (pathname === '/join') return api.join(req, res);
  const room = /^\/room\/([^/]+)$/.exec(pathname);
  if (room) return api.room(req, res, room[1]);
  return send(res, 404, { error: 'Ruta no encontrada.' });
}

// Resolves a URL path inside dist/ (never outside it); paths without an extension fall back to index.html.
function staticFile(pathname) {
  const file = path.resolve(dist, '.' + path.posix.normalize('/' + pathname));
  if (file !== dist && !file.startsWith(dist + path.sep)) return null;
  try {
    const root = fs.realpathSync(dist);
    let target = file;
    if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
      if (path.extname(file)) return null;
      target = path.join(dist, 'index.html');
    }
    const resolved = fs.realpathSync(target);
    const relative = path.relative(root, resolved);
    if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) return null;
    return fs.statSync(resolved).isFile() ? resolved : null;
  } catch {
    return null;
  }
}

function serveStatic(pathname, req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    return res.end();
  }
  const file = pathname.includes('\0') ? null : staticFile(pathname);
  if (!file) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', ...STATIC_HEADERS });
    return res.end('No encontrado');
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ...STATIC_HEADERS });
  if (req.method === 'HEAD') return res.end();
  return fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
}

// Lists shareable IPv4 origins that match the server's bound address.
function listLanOrigins(listener, interfaces = os.networkInterfaces()) {
  if (!listener) return [];
  const isWildcard = listener.address === '0.0.0.0' || listener.address === '::';
  const addresses = Object.values(interfaces).flat()
    .filter(info => !info.internal && info.family === 'IPv4')
    .map(info => info.address)
    .filter(address => isWildcard || address === listener.address);
  return [...new Set(addresses)].map(address => 'http://' + address + ':' + listener.port);
}

// Creates the server without binding a port, with one store per API namespace.
function createServer({ lan = false, trustProxy = false } = {}) {
  const api = createApi(createRoomService(createMemoryStore()), { trustProxy });
  const lanStore = lan ? createMemoryStore() : null;
  const lanApi = lanStore ? createApi(createRoomService(lanStore), {
    trustProxy: false,
    health: () => ({ ok: true, origins: listLanOrigins(server.address()) }),
    discover: () => ({ rooms: lanStore.list().map(joinableRoom).filter(Boolean) }),
  }) : null;

  const server = http.createServer((req, res) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://local').pathname);
    } catch {
      return send(res, 400, { error: 'Ruta no válida.' });
    }
    if (lanApi && (pathname === LAN_PREFIX || pathname.startsWith(LAN_PREFIX + '/'))) {
      return routeApi(lanApi, pathname.slice(LAN_PREFIX.length), req, res);
    }
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      return routeApi(api, pathname.slice('/api'.length), req, res);
    }
    return serveStatic(pathname, req, res);
  });
  return server;
}

if (require.main === module) {
  const lan = process.argv.includes('--lan');
  const hasUi = fs.existsSync(path.join(dist, 'index.html'));
  if (lan && !hasUi) {
    console.error('Ejecuta npm run build antes de iniciar el modo red local.');
    process.exit(1);
  }

  const port = Number(process.env.PORT || 4317);
  const host = process.env.HOST || (lan ? '0.0.0.0' : '127.0.0.1');
  const server = createServer({ lan, trustProxy: process.env.TRUST_PROXY === '1' });
  server.on('error', error => {
    console.error(error.message);
    process.exit(1);
  });
  server.listen(port, host, () => {
    const listener = server.address();
    if (!lan) {
      const ui = hasUi ? 'sirviendo dist/' : 'sin dist/ (usa npm run dev o npm run build)';
      console.log('Kill Engine · API local en http://' + host + ':' + listener.port + ' · ' + ui);
      return;
    }
    const origins = listLanOrigins(listener);
    console.log('Kill Engine · Red local');
    if (!origins.length) console.log('No se detectó una dirección IPv4 accesible en la red local.');
    for (const origin of origins) console.log('  ' + origin + '/?lan');
  });
}

module.exports = { createServer, listLanOrigins };
