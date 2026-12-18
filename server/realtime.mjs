// Live updates: ek jagah save hua to sab khule browsers ko turant bhejta hai.
import { WebSocket, WebSocketServer } from 'ws';

const HEARTBEAT_MS = 25_000;

export function createRealtime() {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });

  const broadcast = (message) => {
    const text = JSON.stringify(message);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) client.send(text);
    }
  };
  const presence = () => {
    let count = 0;
    for (const client of wss.clients) if (client.readyState === WebSocket.OPEN) count += 1;
    broadcast({ type: 'presence', count });
  };

  wss.on('connection', (socket) => {
    socket.isAlive = true;
    socket.on('pong', () => {
      socket.isAlive = true;
    });
    socket.on('error', () => socket.terminate());
    socket.on('close', presence);
    presence();
  });

  const timer = setInterval(() => {
    for (const client of wss.clients) {
      if (!client.isAlive) {
        client.terminate();
        continue;
      }
      client.isAlive = false;
      client.ping();
    }
    broadcast({ type: 'ping' });
  }, HEARTBEAT_MS);
  timer.unref();

  function sameOrigin(req) {
    if (!req.headers.origin) return true;
    try {
      return new URL(req.headers.origin).host === req.headers.host;
    } catch {
      return false;
    }
  }

  return {
    broadcast,
    attach(server) {
      server.on('upgrade', (req, socket, head) => {
        // Vite ka apna websocket bhi isi server par hota hai, use nahi chhedte.
        if ((req.url || '').split('?')[0] !== '/ws') return;
        if (!sameOrigin(req)) {
          socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
          return;
        }
        wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
      });
    },
    close() {
      clearInterval(timer);
      for (const client of wss.clients) client.terminate();
      wss.close();
    },
  };
}
