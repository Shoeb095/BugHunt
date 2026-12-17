// server/index.js — Standalone production server for HUNT
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApiRoute, SECURITY_HEADERS } from './api.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const PORT = process.env.PORT || 3001;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2'
};

function sendText(res, status, text) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', ...SECURITY_HEADERS });
  res.end(text);
}

const server = http.createServer(async (req, res) => {
  let url;
  try {
    url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  } catch (e) {
    return sendText(res, 400, 'Bad Request');
  }

  // 1. API routes
  if (url.pathname.startsWith('/api/')) {
    const handled = await handleApiRoute(req, res);
    if (handled) return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendText(res, 405, 'Method Not Allowed');
  }

  // 2. Static files — only ever from dist/. The project root holds the database and source.
  if (!fs.existsSync(distDir)) {
    return sendText(res, 503, 'The app has not been built yet. Run "npm run build" first.');
  }

  let decoded;
  try {
    decoded = decodeURIComponent(url.pathname);
  } catch (e) {
    return sendText(res, 400, 'Bad Request');
  }
  if (decoded.includes('\0')) return sendText(res, 400, 'Bad Request');

  let filePath = path.resolve(distDir, '.' + path.sep + (decoded === '/' ? 'index.html' : decoded.replace(/^[/\\]+/, '')));
  const insideDist = filePath === distDir || filePath.startsWith(distDir + path.sep);
  if (!insideDist) return sendText(res, 403, 'Forbidden');

  // SPA fallback: only for page-like paths. A missing file with an extension (a stale asset,
  // /data/hunt.db, ...) is a real 404, not the app shell.
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    if (path.extname(decoded)) return sendText(res, 404, 'Not Found');
    filePath = path.join(distDir, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  try {
    const content = fs.readFileSync(filePath);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
      ...SECURITY_HEADERS
    });
    res.end(req.method === 'HEAD' ? undefined : content);
  } catch (err) {
    sendText(res, 404, 'File Not Found');
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[HUNT Server]: Production server running at http://0.0.0.0:${PORT}`);
});
