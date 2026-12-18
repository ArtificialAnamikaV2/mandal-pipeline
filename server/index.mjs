import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.mjs';
import { loadDotEnv } from './config.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
loadDotEnv(ROOT);
const DIST_DIR = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 3000);
const app = createApp({ dataDir: process.env.DATA_DIR || path.join(ROOT, 'data') });

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function resolveFile(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const file = path.join(DIST_DIR, decoded);
  if (!file.startsWith(DIST_DIR + path.sep) || file.includes('\0')) return null;
  try {
    return fs.statSync(file).isFile() ? file : null;
  } catch {
    return null;
  }
}

function serveStatic(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.end();
    return;
  }
  const reqPath = (req.url || '/').split('?')[0];
  const isAsset = reqPath.startsWith('/assets/');
  const file = resolveFile(reqPath) ?? (isAsset ? null : resolveFile('/index.html'));
  if (!file) {
    res.statusCode = 404;
    res.end(isAsset ? 'Not found' : 'Not found. Run "npm run build" first.');
    return;
  }
  res.setHeader('Content-Type', MIME_TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
  // Asset ke naam me hash hota hai, isliye hamesha cache ho sakta hai; HTML hamesha taaza.
  res.setHeader('Cache-Control', isAsset ? 'public, max-age=31536000, immutable' : 'no-cache');
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(file)
    .on('error', () => res.destroy())
    .pipe(res);
}

let stopping = false;
const server = http.createServer((req, res) => {
  if (stopping) res.setHeader('Connection', 'close');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'same-origin');
  app.handler(req, res, () => serveStatic(req, res)).catch((err) => {
    console.error('[server]', err);
    res.destroy();
  });
});
app.attachWebSocket(server);

server.on('error', (err) => {
  console.error(
    err.code === 'EADDRINUSE'
      ? `Port ${PORT} pehle se use ho raha hai. Doosra program band karo ya PORT badlo.`
      : err,
  );
  process.exit(1);
});
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Mandal WorkForce Pipeline: http://localhost:${PORT}`);
  app.start();
});

async function shutdown() {
  if (stopping) return;
  stopping = true;
  setTimeout(() => process.exit(0), 5000).unref();
  // Pehle naye connection band, taaki restart ke dauran browser seedha naye server se jude.
  server.close(() => process.exit(0));
  server.closeIdleConnections();
  await app.close();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
