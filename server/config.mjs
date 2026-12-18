// MySQL ki details: pehle DATA_DIR/db-config.json (setup screen se), warna environment variables.
import fs from 'node:fs';
import path from 'node:path';
import { ApiError } from './contactsApi.mjs';

/** Folder me .env ho to padh leta hai. Docker me values docker-compose.yml se aati hain. */
export function loadDotEnv(root) {
  const file = path.join(root, '.env');
  if (fs.existsSync(file) && typeof process.loadEnvFile === 'function') process.loadEnvFile(file);
}

export function cleanDbConfig(input) {
  const config = {
    host: String(input?.host ?? '').trim(),
    port: Number(input?.port || 3306),
    user: String(input?.user ?? '').trim(),
    password: String(input?.password ?? ''),
    database: String(input?.database ?? '').trim(),
  };
  const fail = (message) => {
    throw new ApiError(400, 'bad_config', message);
  };
  if (!/^[\w.:-]{1,255}$/.test(config.host)) fail('MySQL host sahi nahi hai.');
  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
    fail('Port 1 se 65535 ke beech hona chahiye.');
  }
  if (!config.user || config.user.length > 80) fail('MySQL username zaroori hai.');
  if (!/^[\w$-]{1,64}$/.test(config.database)) {
    fail('Database naam me sirf letters, numbers, _ aur - chalenge.');
  }
  return config;
}

export function createConfigStore(dataDir) {
  const file = path.join(dataDir, 'db-config.json');

  function read() {
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      if (err.code !== 'ENOENT') console.error(`[config] ${file} padhi nahi gayi:`, err.message);
      return {};
    }
  }

  function write(patch) {
    const next = { ...read(), ...patch };
    const tmp = `${file}.tmp`;
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      // Pehle alag file me likhte hain: beech me band hone par purani config safe rehti hai.
      fs.writeFileSync(tmp, JSON.stringify(next, null, 2), { mode: 0o600 });
      fs.renameSync(tmp, file);
    } catch (err) {
      throw new ApiError(
        500,
        'config_write_failed',
        `Settings file save nahi hui (${err.code}). Server ko "${dataDir}" folder me likhne ki permission do.`,
      );
    }
  }

  return {
    load() {
      const saved = read().db;
      if (saved) return { db: cleanDbConfig(saved), source: 'file' };
      const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env;
      if (DB_HOST && DB_USER && DB_NAME) {
        return {
          db: cleanDbConfig({
            host: DB_HOST,
            port: DB_PORT,
            user: DB_USER,
            password: DB_PASSWORD,
            database: DB_NAME,
          }),
          source: 'env',
        };
      }
      return null;
    },
    saveDb: (db) => write({ db }),
    // Password hash ki copy: MySQL band ho tab bhi koi anjaan aadmi connection na badal sake.
    loadAuth: () => read().auth ?? null,
    saveAuth: (auth) => write({ auth }),
  };
}
