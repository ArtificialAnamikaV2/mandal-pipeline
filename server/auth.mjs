// Ek hi password: delete aur settings ke liye. Koi staff login nahi hai.
import crypto from 'node:crypto';
import { ApiError } from './contactsApi.mjs';

export const MIN_PASSWORD = 4;
const TOKEN_TTL_MS = 30 * 60 * 1000;
const MAX_FAILS = 5;

const scrypt = (password, salt) =>
  new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 32, (err, key) => (err ? reject(err) : resolve(key)));
  });

function sameHex(a, b) {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  return left.length > 0 && left.length === right.length && crypto.timingSafeEqual(left, right);
}

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = (await scrypt(password, salt)).toString('hex');
  return { alg: 'scrypt', salt, hash, setAt: new Date().toISOString() };
}

export async function checkPassword(password, record) {
  if (!record || typeof password !== 'string' || !password || password.length > 200) return false;
  if (record.alg === 'scrypt') {
    return sameHex((await scrypt(password, record.salt)).toString('hex'), record.hash);
  }
  // Purane version ka format: sha256("salt:password")
  if (record.pwHash && record.salt) {
    const digest = crypto.createHash('sha256').update(`${record.salt}:${password}`).digest('hex');
    return sameHex(digest, record.pwHash);
  }
  return false;
}

export function assertNewPassword(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD || password.length > 200) {
    throw new ApiError(400, 'weak_password', `Password kam se kam ${MIN_PASSWORD} akshar ka hona chahiye.`);
  }
}

/**
 * Galat password par lock. `steps` = har agle lock ka samay; chhote PIN ke liye lock lamba hota jata hai,
 * taaki saare 10,000 PIN try karna mumkin na ho.
 */
export function createLimiter({ steps = [60], what = 'password' } = {}) {
  const fails = new Map();
  return {
    assertAllowed(key) {
      const left = (fails.get(key)?.until ?? 0) - Date.now();
      if (left <= 0) return;
      const secs = Math.ceil(left / 1000);
      const wait = secs > 90 ? `${Math.ceil(secs / 60)} minute` : `${secs} second`;
      throw new ApiError(429, 'too_many_tries', `Bahut baar galat ${what}. ${wait} baad try karo.`);
    },
    // Check se pehle hi try gin lete hain, taaki ek saath bheji requests limit se na bachein.
    attempt(key) {
      this.assertAllowed(key);
      if (fails.size > 5000) fails.clear();
      const entry = fails.get(key) ?? { count: 0, until: 0, level: 0 };
      // Ek hi step ho to lock ke baad phir 5 mauke. Kai steps ho to lock ke baad har galti agla, lamba lock lagati hai.
      if (entry.until && steps.length === 1) entry.count = 0;
      entry.until = 0;
      entry.count += 1;
      if (entry.count >= MAX_FAILS) {
        entry.until = Date.now() + steps[Math.min(entry.level, steps.length - 1)] * 1000;
        entry.level += 1;
      }
      fails.set(key, entry);
    },
    success(key) {
      fails.delete(key);
    },
  };
}

export function assertPin(pin) {
  if (typeof pin !== 'string' || !/^\d{4,6}$/.test(pin)) {
    throw new ApiError(400, 'bad_pin', 'PIN 4 se 6 number ka hona chahiye.');
  }
}

const COOKIE = 'mandal_staff';
const SESSION_DAYS = 30;
const sign = (secret, text) => crypto.createHmac('sha256', secret).update(text).digest('hex');

/** Signed cookie: server restart ya update ke baad staff ko dobara PIN nahi daalna padta. */
export function staffCookie(req, session) {
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  const base = `Path=/; HttpOnly; SameSite=Strict${secure}`;
  if (!session) return `${COOKIE}=; ${base}; Max-Age=0`;
  const text = Buffer.from(
    JSON.stringify({ id: session.id, pin: session.pinId, exp: Date.now() + SESSION_DAYS * 86_400_000 }),
  ).toString('base64url');
  return `${COOKIE}=${text}.${sign(session.secret, text)}; ${base}; Max-Age=${SESSION_DAYS * 86_400}`;
}

export function readStaffCookie(req, secret) {
  const match = /(?:^|;\s*)mandal_staff=([\w-]+)\.([0-9a-f]{64})(?:;|$)/.exec(req.headers.cookie ?? '');
  if (!match || !sameHex(sign(secret, match[1]), match[2])) return null;
  try {
    const data = JSON.parse(Buffer.from(match[1], 'base64url').toString('utf8'));
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

export function createTokens() {
  const tokens = new Map();
  return {
    issue() {
      for (const [key, expires] of tokens) if (expires < Date.now()) tokens.delete(key);
      const token = crypto.randomBytes(24).toString('hex');
      tokens.set(token, Date.now() + TOKEN_TTL_MS);
      return token;
    },
    valid(token) {
      const expires = typeof token === 'string' ? tokens.get(token) : undefined;
      if (!expires || expires < Date.now()) return false;
      tokens.set(token, Date.now() + TOKEN_TTL_MS);
      return true;
    },
    clear: () => tokens.clear(),
  };
}
