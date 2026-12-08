import fs from 'node:fs';
import { createChatServer } from './app.js';

if (fs.existsSync('.env') && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile('.env');
}

const PORT = Number(process.env.CHAT_SERVER_PORT || 8787);
const { server } = createChatServer();

server.listen(PORT, '127.0.0.1', () => {
  console.log(`GlowWithMe Dual Chat server listening on http://127.0.0.1:${PORT}`);
});
