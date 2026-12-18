// Password bhool gaye? Server par chalao:  npm run reset-password -- NayaPassword
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertNewPassword, hashPassword } from './auth.mjs';
import { createConfigStore, loadDotEnv } from './config.mjs';
import { explainDbError, openDatabase } from './db.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
loadDotEnv(root);
const configStore = createConfigStore(process.env.DATA_DIR || path.join(root, 'data'));

try {
  const password = process.argv[2];
  assertNewPassword(password);
  const config = configStore.load();
  if (!config) throw new Error('MySQL abhi set nahi hai. Pehle app me setup karo.');
  const pool = await openDatabase(config.db);
  const record = await hashPassword(password);
  await pool.query(
    `INSERT INTO mandal_settings (id, settings_json) VALUES ('auth', ?)
     ON DUPLICATE KEY UPDATE settings_json = VALUES(settings_json)`,
    [JSON.stringify(record)],
  );
  await pool.end();
  configStore.saveAuth(record);
  console.log('Password badal gaya.');
} catch (err) {
  console.error(err.code && !err.status ? explainDbError(err) : err.message);
  process.exit(1);
}
