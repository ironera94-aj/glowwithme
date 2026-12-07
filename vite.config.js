import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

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
        const cleanUrl = (req.url || '/').split('?')[0];
        const filePath = path.join(dataDir, cleanUrl.replace(/^\/+/, ''));
        if (filePath.startsWith(dataDir) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          fs.createReadStream(filePath).pipe(res);
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), serveWorkspaceDataPlugin()],
});
