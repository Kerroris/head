'use strict';
// Local development server: the same API as the Vercel functions (in-memory store)
// plus the built frontend from dist/ when it exists.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { createApi, send } = require('./lib/http');
const { createRoomService } = require('./lib/rooms');
const { createMemoryStore } = require('./lib/store-memory');

const port = Number(process.env.PORT || 4317);
const host = process.env.HOST || '127.0.0.1';
const dist = path.join(__dirname, 'dist');
const api = createApi(createRoomService(createMemoryStore()), { trustProxy: process.env.TRUST_PROXY === '1' });
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};
const STATIC_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
};

function routeApi(pathname, req, res) {
  if (pathname === '/api/health') return api.health(req, res);
  if (pathname === '/api/create') return api.create(req, res);
  if (pathname === '/api/join') return api.join(req, res);
  const room = /^\/api\/room\/([^/]+)$/.exec(pathname);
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

const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://local').pathname);
  } catch {
    return send(res, 400, { error: 'Ruta no válida.' });
  }
  if (pathname === '/api' || pathname.startsWith('/api/')) return routeApi(pathname, req, res);
  return serveStatic(pathname, req, res);
});

server.listen(port, host, () => {
  const ui = fs.existsSync(path.join(dist, 'index.html')) ? 'sirviendo dist/' : 'sin dist/ (usa npm run dev o npm run build)';
  console.log('Kill Engine · API local en http://' + host + ':' + port + ' · ' + ui);
});
server.on('error', error => {
  console.error(error.message);
  process.exit(1);
});
