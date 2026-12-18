import fs from 'node:fs';
import mysql from 'mysql2/promise';
import { ApiError } from './contactsApi.mjs';

const DOCKER_HINT = fs.existsSync('/.dockerenv')
  ? ' App Docker me chal raha hai, isliye "localhost" ki jagah MySQL container ka naam ya host.docker.internal likho.'
  : '';

export function explainDbError(err) {
  switch (err?.code) {
    case 'ECONNREFUSED':
      return `MySQL is host/port par nahi chal raha. MySQL start karo aur host/port check karo.${DOCKER_HINT}`;
    case 'ENOTFOUND':
    case 'EAI_AGAIN':
      return `MySQL host nahi mila. Host ka naam check karo.${DOCKER_HINT}`;
    case 'ETIMEDOUT':
    case 'EHOSTUNREACH':
      return 'MySQL se jawab nahi aaya. Host, port aur firewall check karo.';
    case 'ER_ACCESS_DENIED_ERROR':
      return 'MySQL username ya password galat hai.';
    case 'HANDSHAKE_NO_SSL_SUPPORT':
      return 'Internet wale MySQL server par SSL/TLS chalu hona zaroori hai.';
    case 'ER_HOST_NOT_PRIVILEGED':
    case 'ER_HOST_IS_BLOCKED':
      return 'MySQL is computer/server se connection allow nahi karta.';
    case 'ER_DBACCESS_DENIED_ERROR':
      return 'Is MySQL user ko is database ki permission nahi hai.';
    case 'ER_BAD_DB_ERROR':
      return 'Ye database maujood nahi hai.';
    case 'ER_TABLEACCESS_DENIED_ERROR':
      return 'MySQL user ke paas table banane/badalne ki permission nahi hai.';
    default:
      return `Database error: ${err?.code || err?.message || 'unknown'}`;
  }
}

const CONNECTION_CODES = new Set([
  'ECONNREFUSED', 'ECONNRESET', 'EPIPE', 'ENOTFOUND', 'EAI_AGAIN', 'ETIMEDOUT', 'EHOSTUNREACH',
  'PROTOCOL_CONNECTION_LOST', 'ER_ACCESS_DENIED_ERROR', 'ER_DBACCESS_DENIED_ERROR', 'ER_BAD_DB_ERROR',
  'ER_SERVER_SHUTDOWN', 'ER_CON_COUNT_ERROR', 'POOL_CLOSED',
]);
export const isConnectionError = (err) =>
  CONNECTION_CODES.has(err?.code) || /closed state|Pool is closed/i.test(err?.message ?? '');

// Isi machine, Docker network ya office LAN ka address.
function isLocalHost(host) {
  return (
    !/[.:]/.test(host) ||
    /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) ||
    host === '::1' ||
    host === 'host.docker.internal'
  );
}

function driverOptions(config) {
  return {
    ...config,
    charset: 'utf8mb4',
    connectTimeout: 8000,
    // MySQL 8 ka default login bina TLS ke server ki public key maangta hai: local network par theek hai.
    // Internet par ho to poora connection encrypt karte hain.
    ...(isLocalHost(config.host)
      ? { allowPublicKeyRetrieval: true }
      : { ssl: { rejectUnauthorized: false } }),
  };
}

/** Login check karta hai aur database na ho to bana deta hai. */
async function ensureDatabase(config) {
  const { database, ...base } = driverOptions(config);
  try {
    await (await mysql.createConnection({ ...base, database })).end();
  } catch (err) {
    if (err.code !== 'ER_BAD_DB_ERROR') throw err;
    const conn = await mysql.createConnection(base);
    try {
      await conn.query(
        `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      );
    } finally {
      await conn.end();
    }
  }
}

const TABLE_OPTS = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';

async function migrate(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS mandal_contacts (
      id VARCHAR(64) PRIMARY KEY,
      phone VARCHAR(32) NULL,
      name VARCHAR(255) NOT NULL,
      trade VARCHAR(128),
      recruiter VARCHAR(128),
      current_owner VARCHAR(128),
      stage VARCHAR(64),
      client_company VARCHAR(128),
      rate VARCHAR(64),
      notes TEXT,
      data_json JSON,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ${TABLE_OPTS}`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS mandal_settings (
      id VARCHAR(64) PRIMARY KEY,
      settings_json JSON
    ) ${TABLE_OPTS}`);

  // Handover card ki apni history me hota hai; yahan baaki kaam: edit, documents, follow-up, archive, delete.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS mandal_activity (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      at_ms BIGINT NOT NULL,
      staff VARCHAR(128) NOT NULL,
      action VARCHAR(32) NOT NULL,
      candidate_id VARCHAR(64) NOT NULL,
      candidate_name VARCHAR(255) NOT NULL,
      detail TEXT,
      KEY idx_activity_at (at_ms)
    ) ${TABLE_OPTS}`);

  for (const table of ['mandal_contacts', 'mandal_settings']) {
    const [[info]] = await pool.query(
      `SELECT TABLE_COLLATION AS c FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
      [table],
    );
    if (info?.c && !info.c.startsWith('utf8mb4')) {
      await pool.query(`ALTER TABLE ${table} CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    }
  }

  const [cols] = await pool.query(
    `SELECT COLUMN_NAME AS n FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'mandal_contacts'`,
  );
  const have = new Set(cols.map((c) => c.n));
  const wanted = {
    client_company: 'VARCHAR(128) NULL',
    rate: 'VARCHAR(64) NULL',
    notes: 'TEXT NULL',
    data_json: 'JSON NULL',
    rev: 'BIGINT NOT NULL DEFAULT 0',
    archived: 'TINYINT(1) NOT NULL DEFAULT 0',
    deleted: 'TINYINT(1) NOT NULL DEFAULT 0',
  };
  for (const [name, type] of Object.entries(wanted)) {
    if (!have.has(name)) await pool.query(`ALTER TABLE mandal_contacts ADD COLUMN ${name} ${type}`);
  }

  // Purane table me phone UNIQUE ho to ek number ke do candidate save nahi ho paate.
  const [unique] = await pool.query(
    `SELECT INDEX_NAME AS n FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'mandal_contacts' AND NON_UNIQUE = 0
     GROUP BY INDEX_NAME HAVING MAX(COLUMN_NAME) = 'phone' AND COUNT(*) = 1`,
  );
  for (const { n } of unique) {
    await pool.query(`ALTER TABLE mandal_contacts DROP INDEX \`${n}\``);
  }
}

export async function openDatabase(config) {
  await ensureDatabase(config);
  const pool = mysql.createPool({
    ...driverOptions(config),
    connectionLimit: 10,
    enableKeepAlive: true,
  });
  try {
    await migrate(pool);
  } catch (err) {
    await pool.end().catch(() => {});
    throw err;
  }
  return pool;
}

export async function testDatabase(config) {
  try {
    const pool = await openDatabase(config);
    try {
      const [[row]] = await pool.query('SELECT COUNT(*) AS n, VERSION() AS v FROM mandal_contacts');
      return { contacts: Number(row.n), version: row.v };
    } finally {
      await pool.end();
    }
  } catch (err) {
    throw new ApiError(400, 'db_connect_failed', explainDbError(err));
  }
}

export async function withTransaction(pool, work) {
  for (let attempt = 0; ; attempt += 1) {
    const conn = await pool.getConnection();
    let broken = false;
    try {
      await conn.beginTransaction();
      const result = await work(conn);
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback().catch(() => {
        broken = true;
      });
      // Do log ek hi pal me save karein to MySQL deadlock de sakta hai: dobara try karna sahi hai.
      const retry = err.code === 'ER_LOCK_DEADLOCK' || err.code === 'ER_LOCK_WAIT_TIMEOUT';
      if (!retry || attempt >= 4) throw err;
    } finally {
      if (broken) conn.destroy();
      else conn.release();
    }
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 60));
  }
}
