import fs from 'node:fs';
import { createChatServer } from './app.js';

if (fs.existsSync('.env') && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile('.env');
}

const PORT = Number(process.env.PORT || process.env.CHAT_SERVER_PORT || 8787);
const HOST = process.env.CHAT_SERVER_HOST || '0.0.0.0';
const { server } = createChatServer();

server.listen(PORT, HOST, () => {
  console.log(`GlowWithMe Dual Chat server listening on http://${HOST}:${PORT}`);
});
