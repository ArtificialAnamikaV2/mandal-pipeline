import type { IncomingMessage, Server, ServerResponse } from 'node:http';

export function createApp(options?: { dataDir?: string }): {
  handler: (req: IncomingMessage, res: ServerResponse, next?: () => void) => Promise<void>;
  start: () => Promise<void>;
  attachWebSocket: (server: Pick<Server, 'on'>) => void;
  close: () => Promise<void>;
};
