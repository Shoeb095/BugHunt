// Vercel serverless entry for every /api/* route.
//
// The same router (server/api.js) serves local dev (Vite middleware), `npm start`, and this
// function, so behaviour is identical everywhere. With TURSO_DATABASE_URL and TURSO_AUTH_TOKEN
// set in the Vercel project, all data lives in Turso and survives deployments and cold starts.
import { handleApiRoute, SECURITY_HEADERS } from '../server/api.js';

export default async function handler(req, res) {
  try {
    const handled = await handleApiRoute(req, res);
    if (!handled && !res.headersSent) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8', ...SECURITY_HEADERS });
      res.end(JSON.stringify({ success: false, message: 'API endpoint not found.' }));
    }
  } catch (err) {
    console.error('[HUNT API Function Error]:', err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8', ...SECURITY_HEADERS });
      res.end(JSON.stringify({ success: false, message: 'Internal server error.' }));
    }
  }
}
