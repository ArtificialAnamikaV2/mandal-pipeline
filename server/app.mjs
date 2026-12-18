import path from 'node:path';
import zlib from 'node:zlib';
import {
  assertNewPassword,
  assertPin,
  checkPassword,
  createLimiter,
  createTokens,
  readStaffCookie,
  staffCookie,
} from './auth.mjs';
import { cleanDbConfig, createConfigStore } from './config.mjs';
import { ApiError } from './contactsApi.mjs';
import { explainDbError, isConnectionError, openDatabase, testDatabase } from './db.mjs';
import { createRealtime } from './realtime.mjs';
import { createStore } from './store.mjs';

const RETRY_MS = 5000;
const BODY_LIMIT = 1_000_000;
const IMPORT_LIMIT = 30_000_000;

/** staff.<domain> par sirf staff ka kaam chalta hai: delete, settings, import aur setup wahan se band. */
const isStaffHost = (req) => /^staff\./i.test(req.headers.host ?? '');
/** Main domain ke /staff page ki requests par bhi wahi niyam. */
const isStaffRequest = (req) => isStaffHost(req) || req.headers['x-staff-app'] === '1';
const STAFF_PUBLIC = /^(GET \/api\/(status|staff\/names)|POST \/api\/staff\/(login|logout))$/;
const STAFF_ROUTES = [
  /^GET \/api\/staff\/me$/,
  /^GET \/api\/(status|state|activity)$/,
  /^PATCH \/api\/candidates\/[^/]+$/,
  /^POST \/api\/candidates\/[^/]+\/handover$/,
];

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size <= limit) chunks.push(chunk);
    });
    req.on('end', () => {
      if (size > limit) {
        reject(new ApiError(413, 'too_large', 'Data bahut bada hai.'));
        return;
      }
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      try {
        const body = raw ? JSON.parse(raw) : {};
        if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('not an object');
        resolve(body);
      } catch {
        reject(new ApiError(400, 'bad_json', 'Request ka JSON sahi nahi hai.'));
      }
    });
    req.on('error', reject);
  });
}

export function createApp({ dataDir = process.env.DATA_DIR || path.resolve('data') } = {}) {
  const configStore = createConfigStore(dataDir);
  const realtime = createRealtime();
  const limiter = createLimiter();
  const pinLimiter = createLimiter({ steps: [60, 300, 900, 3600], what: 'PIN' });
  const tokens = createTokens();

  let store = null;
  let phase = 'setup'; // setup | db_error | ready
  let dbError = '';
  let retryTimer = null;
  let closed = false;
  let switching = false;

  async function connect(config) {
    const pool = await openDatabase(config);
    try {
      return await createStore(pool);
    } catch (err) {
      await pool.end().catch(() => {});
      throw err;
    }
  }

  async function activate(nextStore) {
    const previous = store;
    const cached = configStore.loadAuth();
    let auth = await nextStore.getAuth();
    if (!auth && cached) {
      await nextStore.adoptAuth(cached);
      auth = cached;
    }
    if (auth) configStore.saveAuth(auth);
    store = nextStore;
    phase = 'ready';
    dbError = '';
    if (previous) setTimeout(() => previous.close().catch(() => {}), 3000).unref();
    realtime.broadcast({ type: 'reset' });
  }

  async function start() {
    clearTimeout(retryTimer);
    if (closed || store || switching) return;
    let config = null;
    try {
      config = configStore.load();
      if (!config) {
        phase = 'setup';
        console.log('[db] MySQL set nahi hai. Browser me app kholo aur setup form bharo.');
        return;
      }
      const opened = await connect(config.db);
      if (closed || store || switching) {
        await opened.close();
        return;
      }
      await activate(opened);
      console.log(`[db] MySQL connected: ${config.db.host}:${config.db.port}/${config.db.database}`);
    } catch (err) {
      phase = 'db_error';
      dbError = err instanceof ApiError ? err.message : explainDbError(err);
      console.error(`[db] ${dbError} (${RETRY_MS / 1000}s me dobara try)`);
      retryTimer = setTimeout(start, RETRY_MS);
      retryTimer.unref();
    }
  }

  function clientIp(req) {
    // Traefik ke peeche asli IP X-Forwarded-For ke aakhir me hota hai. Seedhe chalne par header par bharosa nahi.
    if (process.env.TRUST_PROXY === '1') {
      const last = String(req.headers['x-forwarded-for'] ?? '').split(',').pop().trim();
      if (last) return last;
    }
    return req.socket.remoteAddress || 'unknown';
  }

  async function verifyPassword(req, password, record, message = 'Password galat hai') {
    const ip = clientIp(req);
    limiter.attempt(ip);
    if (!(await checkPassword(password, record))) throw new ApiError(403, 'wrong_password', message);
    limiter.success(ip);
  }

  const hasToken = (req) => tokens.valid(req.headers['x-settings-token']);
  function requireToken(req) {
    if (!hasToken(req)) {
      throw new ApiError(401, 'locked', 'Settings lock ho gayi hai. Password daal kar dobara kholo.');
    }
  }

  function requireStore() {
    if (!store) {
      throw new ApiError(
        503,
        phase === 'setup' ? 'setup_needed' : 'db_error',
        phase === 'setup' ? 'Pehle MySQL setup karo.' : dbError,
      );
    }
    return store;
  }

  /** Pehla setup khula hai; ek baar password ban jaye to database badalne ke liye wahi password chahiye. */
  async function authorizeDbChange(req, body) {
    if (hasToken(req)) return;
    const record = (store && (await store.getAuth())) || configStore.loadAuth();
    if (record) {
      await verifyPassword(req, body.password, record);
    } else if (store) {
      throw new ApiError(403, 'set_password_first', 'Pehle password set karo.');
    }
  }

  /** Cookie wala staff, agar wo abhi bhi list me hai aur uska PIN badla nahi. */
  async function staffSession(req) {
    const { secret, staff } = await requireStore().getStaffAuth();
    const data = secret ? readStaffCookie(req, secret) : null;
    const member = data && staff.find((s) => s.id === data.id);
    return member?.pin && member.pin.id === data.pin ? member.name : null;
  }

  async function changeStaffAccess(name, work) {
    const result = sendSettings(await work);
    // PIN badla ya staff hata: uski khuli screens turant band.
    realtime.disconnect((ws) => ws.staff?.toLowerCase() === String(name).trim().toLowerCase());
    return result;
  }

  const sendCandidate = (candidate) => {
    realtime.broadcast({ type: 'candidate', candidate });
    return { candidate };
  };
  const sendSettings = ({ settings }) => {
    realtime.broadcast({ type: 'settings', settings });
    return { settings };
  };

  const routes = {
    'GET /api/status': async () => {
      let hasPassword = Boolean(configStore.loadAuth());
      if (store) {
        try {
          hasPassword = await store.hasPassword();
        } catch (err) {
          if (!isConnectionError(err)) throw err;
          return { phase: 'db_error', error: explainDbError(err), hasPassword };
        }
      }
      return { phase, error: dbError, hasPassword };
    },

    'POST /api/setup/test': async (req, body) => {
      await authorizeDbChange(req, body);
      return testDatabase(cleanDbConfig(withSavedPassword(req, body)));
    },

    'POST /api/setup/save': async (req, body) => {
      await authorizeDbChange(req, body);
      if (switching) throw new ApiError(409, 'busy', 'Setup pehle se chal raha hai.');
      const config = cleanDbConfig(withSavedPassword(req, body));
      switching = true;
      try {
        let nextStore;
        try {
          nextStore = await connect(config);
        } catch (err) {
          throw new ApiError(400, 'db_connect_failed', explainDbError(err));
        }
        try {
          configStore.saveDb(config);
        } catch (err) {
          await nextStore.close().catch(() => {});
          throw err;
        }
        await activate(nextStore);
        tokens.clear();
        return { hasPassword: await store.hasPassword() };
      } finally {
        switching = false;
        if (!store) start();
      }
    },

    'GET /api/db-config': async (req) => {
      requireToken(req);
      const current = configStore.load();
      if (!current) return { config: null };
      const { password, ...config } = current.db;
      return { config: { ...config, hasPassword: Boolean(password) } };
    },

    'POST /api/auth/unlock': async (req, body) => {
      const record = await requireStore().getAuth();
      if (!record) throw new ApiError(409, 'no_password', 'Pehle password set karo.');
      await verifyPassword(req, body.password, record);
      return { token: tokens.issue() };
    },

    'POST /api/auth/password': async (req, body) => {
      assertNewPassword(body.newPassword);
      const { record, settings } = await requireStore().setPassword(body.newPassword, (existing) =>
        verifyPassword(req, body.oldPassword, existing, 'Purana password galat hai.'),
      );
      tokens.clear();
      configStore.saveAuth(record);
      return sendSettings({ settings });
    },

    'GET /api/activity': async (req) => {
      const days = new URL(req.url, 'http://localhost').searchParams.get('days');
      return { activity: await requireStore().getActivity(days) };
    },

    'GET /api/state': () => requireStore().getState(),

    'POST /api/candidates': async (_req, body) => sendCandidate(await requireStore().addCandidate(body)),

    'POST /api/staff': async (_req, body) => sendSettings(await requireStore().addStaff(body.name)),

    'POST /api/staff/remove': async (req, body) => {
      requireToken(req);
      return changeStaffAccess(body.name, requireStore().removeStaff(body.name));
    },

    'POST /api/staff/pin': async (req, body) => {
      requireToken(req);
      if (body.pin !== null) assertPin(body.pin);
      return changeStaffAccess(body.name, requireStore().setStaffPin(body.name, body.pin));
    },

    'GET /api/staff/names': async () => {
      const { staff } = await requireStore().getStaffAuth();
      return { names: staff.map((s) => ({ name: s.name, hasPin: Boolean(s.pin) })) };
    },

    'GET /api/staff/me': async (req) => ({ name: await staffSession(req) }),

    'POST /api/staff/login': async (req, body, res) => {
      assertPin(body.pin);
      const { secret, staff } = await requireStore().getStaffAuth();
      const member = staff.find((s) => s.name === body.name);
      if (!member?.pin) {
        throw new ApiError(403, 'no_pin', 'Aapka PIN abhi nahi bana hai. Office se banwao.');
      }
      pinLimiter.attempt(member.id);
      if (!(await checkPassword(body.pin, member.pin))) {
        throw new ApiError(403, 'wrong_pin', 'PIN galat hai.');
      }
      pinLimiter.success(member.id);
      res.setHeader('Set-Cookie', staffCookie(req, { id: member.id, pinId: member.pin.id, secret }));
      return { name: member.name };
    },

    'POST /api/staff/logout': async (req, _body, res) => {
      res.setHeader('Set-Cookie', staffCookie(req, null));
      return {};
    },

    'POST /api/settings/list': async (req, body) => {
      requireToken(req);
      return sendSettings(await requireStore().changeList(body.list, body.action, body.value));
    },

    'POST /api/settings/auto-refresh': async (req, body) => {
      requireToken(req);
      return sendSettings(await requireStore().setAutoRefresh(body.minutes));
    },

    'POST /api/import': async (req, body) => {
      const result = await requireStore().importBackup(body, hasToken(req));
      realtime.broadcast({ type: 'reload' });
      return result;
    },
  };

  /** Settings se connection badalte waqt password khaali chhoda ho to purana hi chalega (sirf usi server ke liye). */
  function withSavedPassword(req, body) {
    const input = body.config ?? {};
    if (!input.keepPassword) return input;
    const saved = configStore.load()?.db;
    if (!hasToken(req) || !saved || saved.host !== String(input.host).trim() || saved.user !== String(input.user).trim()) {
      throw new ApiError(400, 'password_needed', 'Host ya user badla hai, MySQL password dobara daalo.');
    }
    return { ...input, password: saved.password };
  }

  async function candidateRoute(req, id, action, body, staffName) {
    const db = requireStore();
    if (req.method === 'PATCH' && !action) {
      return sendCandidate(await db.patchCandidate(id, body.patch, body.by, staffName));
    }
    if (req.method !== 'POST') throw new ApiError(405, 'method', 'Method not allowed');
    switch (action) {
      case 'handover':
        return sendCandidate(await db.handover(id, body));
      case 'archive':
        return sendCandidate(await db.archive(id, body.by));
      case 'unarchive':
        return sendCandidate(await db.unarchive(id, body.by));
      case 'restore':
        return sendCandidate(await db.restore(id, body.by));
      case 'delete': {
        const record = await db.getAuth();
        if (!record) throw new ApiError(409, 'no_password', 'Pehle delete password set karo.');
        await verifyPassword(req, body.password, record);
        return sendCandidate(await db.softDelete(id, body.staffName));
      }
      default:
        throw new ApiError(404, 'not_found', 'Ye API maujood nahi hai.');
    }
  }

  function send(req, res, status, payload) {
    let data = Buffer.from(JSON.stringify(payload));
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    if (data.length > 2048 && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
      data = zlib.gzipSync(data);
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
    }
    res.setHeader('Content-Length', data.length);
    res.end(req.method === 'HEAD' ? undefined : data);
  }

  async function dispatch(req, res, pathname) {
    const routeKey = `${req.method} ${pathname}`;
    let staffName = '';
    if (isStaffRequest(req) && !STAFF_PUBLIC.test(routeKey)) {
      if (!STAFF_ROUTES.some((r) => r.test(routeKey))) {
        throw new ApiError(403, 'staff_only', 'Ye kaam staff dashboard se nahi hota. Main pipeline kholo.');
      }
      staffName = await staffSession(req);
      if (!staffName) throw new ApiError(401, 'staff_login', 'PIN daal kar dobara login karo.');
    }
    const isWebhook = pathname === '/api/contacts' || pathname === '/api/new-contact';
    if (isWebhook && req.method === 'GET') {
      return [200, { contacts: (await requireStore().getState()).candidates }];
    }

    let body = {};
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      // JSON header zaroori hone se koi doosri website chupke se request nahi bhej sakti.
      if (!isWebhook && !/^application\/json\b/i.test(req.headers['content-type'] ?? '')) {
        throw new ApiError(415, 'json_only', 'Content-Type application/json chahiye.');
      }
      body = await readBody(req, pathname === '/api/import' ? IMPORT_LIMIT : BODY_LIMIT);
    }

    if (staffName) {
      // Naam hamesha login se aata hai, browser ke bheje naam par bharosa nahi.
      body.by = staffName;
      body.expectedOwner = staffName;
      if (body.patch && typeof body.patch === 'object') delete body.patch.currentOwner;
    }

    if (isWebhook && req.method === 'POST') {
      const result = await requireStore().addFromWebhook(body);
      if (result.changed) sendCandidate(result.candidate);
      return [
        result.created ? 201 : 200,
        {
          duplicate: !result.created,
          message: result.created ? 'Naya contact add ho gaya' : 'Ye contact pehle se maujood hai',
          candidate: result.candidate,
        },
      ];
    }

    const route = routes[routeKey];
    if (route) return [200, await route(req, body, res)];

    const match = /^\/api\/candidates\/([^/]+)(?:\/([a-z]+))?$/.exec(pathname);
    if (match) return [200, await candidateRoute(req, match[1], match[2], body, staffName)];
    throw new ApiError(404, 'not_found', 'Ye API maujood nahi hai.');
  }

  async function handler(req, res, next) {
    const pathname = (req.url || '/').split('?')[0];

    if (pathname === '/health') {
      send(req, res, 200, { ok: true, service: 'mandal-workforce-pipeline', database: phase });
      return;
    }
    if (!pathname.startsWith('/api/')) {
      next?.();
      return;
    }
    if (pathname === '/api/contacts' || pathname === '/api/new-contact') {
      // Kisi doosri website ke form se contact bhejna allowed hai, list padhna nahi.
      if (req.method === 'POST' || req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      }
      if (req.method === 'OPTIONS') {
        res.statusCode = 204;
        res.end();
        return;
      }
    }

    try {
      const [status, payload] = await dispatch(req, res, pathname);
      send(req, res, status, { ok: true, ...payload });
    } catch (err) {
      if (res.headersSent) {
        res.destroy();
      } else if (err instanceof ApiError) {
        send(req, res, err.status, { ok: false, code: err.code, error: err.message });
      } else if (isConnectionError(err)) {
        console.error('[db]', err.code || err.message);
        send(req, res, 503, { ok: false, code: 'db_error', error: explainDbError(err) });
      } else {
        console.error(`[api] ${req.method} ${pathname}`, err);
        send(req, res, 500, { ok: false, code: 'server_error', error: 'Server me error aaya. Dobara try karo.' });
      }
    }
  }

  return {
    handler,
    start,
    attachWebSocket: (server) =>
      realtime.attach(server, async (req) => {
        if (!isStaffHost(req)) return { allowed: true, staff: '' };
        const staff = await staffSession(req);
        return { allowed: Boolean(staff), staff };
      }),
    async close() {
      closed = true;
      clearTimeout(retryTimer);
      realtime.close();
      await store?.close().catch(() => {});
    },
  };
}
