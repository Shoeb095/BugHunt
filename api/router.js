// Vercel serverless entry for every /api/* route.
//
// vercel.json rewrites /api/:path* to /api/router?__path=:path*. A single file with an explicit
// rewrite is used because Vercel's `api/[...path].js` catch-all only matched ONE path segment on
// this project (/api/health worked, /api/auth/register returned Vercel's own 404). This handler
// puts the original path back on req.url so server/api.js sees exactly what it sees locally.
//
// With TURSO_DATABASE_URL and TURSO_AUTH_TOKEN set in the Vercel project, all data lives in Turso
// and survives deployments and cold starts.
import { handleApiRoute, SECURITY_HEADERS } from '../server/api.js';

/** Rebuild the original /api/... URL from the rewrite's `__path` query parameter. */
function restoreOriginalUrl(req) {
  const url = new URL(req.url || '/', 'http://localhost');
  let p = url.searchParams.get('__path');
  if (p === null && req.query && req.query.__path !== undefined) {
    p = Array.isArray(req.query.__path) ? req.query.__path.join('/') : String(req.query.__path);
  }
  if (p === null) return true; // not rewritten: req.url is already the real URL

  url.searchParams.delete('__path');
  const segments = String(p).split('/').filter(Boolean);
  if (segments.some(s => s === '.' || s === '..')) return false;
  req.url = `/api/${segments.join('/')}${url.search}`;
  return true;
}

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...SECURITY_HEADERS });
  res.end(JSON.stringify(body));
}

export default async function handler(req, res) {
  try {
    if (!restoreOriginalUrl(req)) {
      sendJson(res, 400, { success: false, message: 'Bad request path.' });
      return;
    }
    const handled = await handleApiRoute(req, res);
    if (!handled && !res.headersSent) {
      sendJson(res, 404, { success: false, message: 'API endpoint not found.' });
    }
  } catch (err) {
    console.error('[HUNT API Function Error]:', err);
    if (!res.headersSent) {
      sendJson(res, 500, { success: false, message: 'Internal server error.', detail: safeDetail(err) });
    }
  }
}

function safeDetail(err) {
  return String((err && err.message) || err)
    .replace(/(libsql|https?|wss?):\/\/\S+/gi, '<url>')
    .replace(/eyJ[\w-]{10,}\.[\w-]+\.[\w-]+/g, '<token>')
    .slice(0, 200);
}
