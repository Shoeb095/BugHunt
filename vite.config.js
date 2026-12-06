import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    {
      name: 'hunt-backend-api',
      configureServer(server) {
        // Loaded on first request so `vite build` (CI, Vercel) never opens or migrates a database.
        let apiModule = null;
        server.middlewares.use(async (req, res, next) => {
          if (req.url && req.url.startsWith('/api/')) {
            try {
              apiModule = apiModule || await import('./server/api.js');
              const handled = await apiModule.handleApiRoute(req, res);
              if (handled) return;
            } catch (err) {
              console.error('[HUNT Backend API Error]:', err);
              if (!res.headersSent) {
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: false, message: 'Internal server error' }));
              }
              return;
            }
          }
          next();
        });
      }
    }
  ],
  server: {
    host: '0.0.0.0',
    port: 5173,
    fs: {
      // The dev server serves the project root: never expose the database, backups, server
      // code, recovery scripts or env files over HTTP.
      deny: [
        '.env', '.env.*', '*.{crt,pem}', '**/.git/**',
        '**/data/**', '**/*.db', '**/*.db-wal', '**/*.db-shm',
        '**/server/**', '**/scripts/**', '**/node_modules/.vite/**'
      ]
    }
  }
});
