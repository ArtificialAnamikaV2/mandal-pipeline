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
    disconnect(matches) {
      for (const client of wss.clients) if (matches(client)) client.close(4001, 'login');
    },
    /** `authorize(req)` -> { allowed, staff }: staff domain par bina PIN live data nahi milta. */
    attach(server, authorize) {
      server.on('upgrade', (req, socket, head) => {
        // Vite ka apna websocket bhi isi server par hota hai, use nahi chhedte.
        if ((req.url || '').split('?')[0] !== '/ws') return;
        const drop = () => socket.destroy();
        const refuse = (status) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
        socket.on('error', drop);
        if (!sameOrigin(req)) {
          refuse('403 Forbidden');
          return;
        }
        authorize(req).then(
          ({ allowed, staff }) => {
            if (socket.destroyed) return;
            if (!allowed) {
              refuse('401 Unauthorized');
              return;
            }
            socket.off('error', drop);
            wss.handleUpgrade(req, socket, head, (ws) => {
              ws.staff = staff;
              wss.emit('connection', ws, req);
            });
          },
          () => refuse('503 Service Unavailable'),
        );
      });
    },
    close() {
      clearInterval(timer);
      for (const client of wss.clients) client.terminate();
      wss.close();
    },
  };
}
