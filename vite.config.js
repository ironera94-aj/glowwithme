import path from 'node:path';
import fs from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { injectCsp } from './csp.js';
import { resolveDataFile } from './devData.js';

/**
 * Serves workspace `data/meal_plan_30day.json` at `/data/meal_plan_30day.json`
 * during dev/preview without duplicating the uploaded file.
 */
function serveWorkspaceDataPlugin() {
  const dataDir = path.resolve(process.cwd(), 'data');
  return {
    name: 'serve-workspace-data',
    configureServer(server) {
      server.middlewares.use('/data', (req, res, next) => {
        const filePath = resolveDataFile(dataDir, req.url);
        if (filePath) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          fs.createReadStream(filePath).pipe(res);
          return;
        }
        next();
      });
    },
  };
}

/** Adds a Content-Security-Policy <meta> to the production build only (the dev server needs inline HMR scripts). */
function contentSecurityPolicyPlugin() {
  return { name: 'inject-csp', apply: 'build', transformIndexHtml: { order: 'post', handler: injectCsp } };
}

export default defineConfig({
  base: './',
  plugins: [react(), serveWorkspaceDataPlugin(), contentSecurityPolicyPlugin()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://127.0.0.1:8787',
        ws: true,
      },
    },
  },
});
