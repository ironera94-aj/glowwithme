import crypto from 'node:crypto';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function encodeWsFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function decodeWsFrames(buffer) {
  const messages = [];
  let offset = 0;
  while (offset + 2 <= buffer.length) {
    const firstByte = buffer[offset];
    const secondByte = buffer[offset + 1];
    const opcode = firstByte & 0x0f;
    const masked = (secondByte & 0x80) !== 0;
    let payloadLen = secondByte & 0x7f;
    let cursor = offset + 2;

    if (payloadLen === 126) {
      if (cursor + 2 > buffer.length) break;
      payloadLen = buffer.readUInt16BE(cursor);
      cursor += 2;
    } else if (payloadLen === 127) {
      if (cursor + 8 > buffer.length) break;
      payloadLen = Number(buffer.readBigUInt64BE(cursor));
      cursor += 8;
    }

    const maskOffset = masked ? 4 : 0;
    if (cursor + maskOffset + payloadLen > buffer.length) break;

    let payload = buffer.subarray(cursor + maskOffset, cursor + maskOffset + payloadLen);
    if (masked) {
      const mask = buffer.subarray(cursor, cursor + 4);
      const unmasked = Buffer.alloc(payloadLen);
      for (let i = 0; i < payloadLen; i += 1) {
        unmasked[i] = payload[i] ^ mask[i % 4];
      }
      payload = unmasked;
    }

    offset = cursor + maskOffset + payloadLen;
    if (opcode === 0x8) {
      messages.push({ type: 'close' });
      break;
    }
    if (opcode === 0x9) {
      messages.push({ type: 'ping', payload });
    } else if (opcode === 0x1) {
      messages.push({ type: 'text', text: payload.toString('utf8') });
    }
  }
  return { messages, remaining: buffer.subarray(offset) };
}

/**
 * Lightweight authenticated WebSocket hub for real-time human support chat.
 */
export class ChatWebSocketHub {
  constructor(db, authenticateFn) {
    this.db = db;
    this.authenticateFn = authenticateFn;
    this.clients = new Set();
  }

  handleUpgrade(req, socket) {
    const url = new URL(req.url || '/', 'http://localhost');
    if (url.pathname !== '/ws/chat') {
      socket.destroy();
      return;
    }

    const token = url.searchParams.get('token');
    const session = this.authenticateFn(this.db, token);
    if (!session) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    const key = req.headers['sec-websocket-key'];
    if (!key) {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      socket.destroy();
      return;
    }

    const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
    socket.write(
      [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${accept}`,
        '\r\n',
      ].join('\r\n')
    );

    const client = {
      socket,
      userId: session.userId,
      role: session.role,
      subscribedConvIds: new Set(),
      buffer: Buffer.alloc(0),
    };
    this.clients.add(client);

    this.sendToClient(client, { type: 'connected', role: client.role });

    socket.on('data', (chunk) => {
      client.buffer = Buffer.concat([client.buffer, chunk]);
      if (client.buffer.length > 128 * 1024) {
        socket.destroy();
        return;
      }
      const { messages, remaining } = decodeWsFrames(client.buffer);
      client.buffer = remaining;

      for (const msg of messages) {
        if (msg.type === 'close') {
          socket.end();
          return;
        }
        if (msg.type === 'ping') {
          socket.write(Buffer.from([0x8a, 0x00]));
          continue;
        }
        if (msg.type === 'text') {
          this.handleClientMessage(client, msg.text);
        }
      }
    });

    socket.on('close', () => {
      this.clients.delete(client);
    });
    socket.on('error', () => {
      this.clients.delete(client);
    });
  }

  handleClientMessage(client, rawText) {
    let data;
    try {
      data = JSON.parse(rawText);
    } catch {
      return;
    }

    if (data.type === 'subscribe' && typeof data.conversationId === 'string') {
      const conv = this.db
        .prepare('SELECT id, user_id FROM support_conversations WHERE id = ?')
        .get(data.conversationId);
      if (!conv) return;
      if (client.role !== 'admin' && conv.user_id !== client.userId) {
        this.sendToClient(client, { type: 'error', code: 'FORBIDDEN' });
        return;
      }
      client.subscribedConvIds.add(conv.id);
      return;
    }

    if (data.type === 'typing' && typeof data.conversationId === 'string') {
      const conv = this.db
        .prepare('SELECT id, user_id FROM support_conversations WHERE id = ?')
        .get(data.conversationId);
      if (!conv) return;
      if (client.role !== 'admin' && conv.user_id !== client.userId) return;

      this.broadcastToConversation(
        conv.id,
        {
          type: 'typing',
          conversationId: conv.id,
          senderRole: client.role,
          isTyping: Boolean(data.isTyping),
        },
        client
      );
    }
  }

  sendToClient(client, payload) {
    if (client.socket.destroyed) return;
    try {
      client.socket.write(encodeWsFrame(JSON.stringify(payload)));
    } catch {
      this.clients.delete(client);
    }
  }

  broadcastToConversation(conversationId, payload, excludeClient = null) {
    const conv = this.db
      .prepare('SELECT user_id FROM support_conversations WHERE id = ?')
      .get(conversationId);
    if (!conv) return;

    for (const client of this.clients) {
      if (client === excludeClient) continue;
      if (client.role === 'admin' || client.userId === conv.user_id) {
        this.sendToClient(client, payload);
      }
    }
  }

  broadcastAdmins(payload) {
    for (const client of this.clients) {
      if (client.role === 'admin') {
        this.sendToClient(client, payload);
      }
    }
  }

  broadcastAll(payload) {
    for (const client of this.clients) {
      this.sendToClient(client, payload);
    }
  }
}
