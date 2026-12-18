// Ek hi password: delete aur settings ke liye. Koi staff login nahi hai.
import crypto from 'node:crypto';
import { ApiError } from './contactsApi.mjs';

export const MIN_PASSWORD = 4;
const TOKEN_TTL_MS = 30 * 60 * 1000;
const MAX_FAILS = 5;
const LOCK_MS = 60 * 1000;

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

/** Galat password baar-baar daalne par 1 minute ka lock (har IP ke liye alag). */
export function createLimiter() {
  const fails = new Map();
  return {
    assertAllowed(ip) {
      const entry = fails.get(ip);
      if (!entry) return;
      if (entry.until > Date.now()) {
        const secs = Math.ceil((entry.until - Date.now()) / 1000);
        throw new ApiError(429, 'too_many_tries', `Bahut baar galat password. ${secs} second baad try karo.`);
      }
      if (entry.until) fails.delete(ip);
    },
    // Password check se pehle hi try gin lete hain, taaki ek saath bheji requests limit se na bachein.
    attempt(ip) {
      this.assertAllowed(ip);
      if (fails.size > 5000) fails.clear();
      const entry = fails.get(ip) ?? { count: 0, until: 0 };
      entry.count += 1;
      if (entry.count >= MAX_FAILS) entry.until = Date.now() + LOCK_MS;
      fails.set(ip, entry);
    },
    success(ip) {
      fails.delete(ip);
    },
  };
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
