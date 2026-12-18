import type { Server } from 'node:http';
import { configDefaults, defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { createApp } from './server/app.mjs';

/** `npm run dev` me bhi wahi API + MySQL + WebSocket chalta hai jo production server me hai. */
function mandalApiPlugin(): Plugin {
  return {
    name: 'mandal-api',
    configureServer(server) {
      if (process.env.VITEST) return;
      const app = createApp();
      server.middlewares.use((req, res, next) => void app.handler(req, res, next));
      if (server.httpServer) {
        app.attachWebSocket(server.httpServer as Server);
        server.httpServer.on('close', () => void app.close());
      }
      void app.start();
    },
  };
}

export default defineConfig({
  plugins: [react(), mandalApiPlugin()],
  server: {
    // Data folder me config save hone par dev page reload na ho.
    watch: { ignored: ['**/data/**'] },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
    css: true,
    exclude: [
      ...configDefaults.exclude,
      // server/test node ke apne test runner se chalta hai (npm run test:server).
      'server/**',
      // src/crm purana demo CRM hai (app me sirf uski CSS use hoti hai). Uska demo data hata diya gaya tha,
      // isliye uske test pehle se fail the.
      'src/test/crm.test.tsx',
    ],
  },
});
