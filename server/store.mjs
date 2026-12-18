// Saara data MySQL me padhna/likhna. Har likhna transaction + row lock me hota hai.
import crypto from 'node:crypto';
import { checkPassword, hashPassword } from './auth.mjs';
import {
  ApiError,
  DEFAULT_OWNER,
  applyHandover,
  applyPatch,
  buildApiCandidate,
  cleanName,
  describeEdit,
  isValidId,
  normalizeCandidate,
  phoneKey,
} from './contactsApi.mjs';
import { withTransaction } from './db.mjs';

const LISTS = { clients: 'customClients', trades: 'customTrades', reasons: 'customReasons' };
const DEFAULT_SETTINGS = {
  rev: 1,
  staff: [],
  customClients: [],
  customTrades: [],
  customReasons: [],
  autoRefreshMinutes: 15,
};

const parseJson = (value) => (typeof value === 'string' ? JSON.parse(value) : value);
const sameText = (a, b) => a.toLowerCase() === b.toLowerCase();

export function todayInOffice() {
  const zone = process.env.APP_TZ || 'Asia/Kolkata';
  return new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date());
}

function rowToCandidate(row) {
  const data = parseJson(row.data_json) ?? {};
  const base = normalizeCandidate({
    ...data,
    id: row.id,
    name: data.name ?? row.name,
    phone: data.phone ?? row.phone,
    trade: data.trade ?? row.trade,
    recruiter: data.recruiter ?? row.recruiter,
    currentOwner: data.currentOwner ?? row.current_owner,
    stage: data.stage ?? row.stage,
    notes: data.notes ?? row.notes,
    createdAt: data.createdAt ?? (row.created_at ? new Date(row.created_at).toISOString() : undefined),
  });
  return { ...base, rev: Number(row.rev) };
}

async function readSetting(conn, id, lock = false) {
  const [rows] = await conn.query(
    `SELECT settings_json FROM mandal_settings WHERE id = ?${lock ? ' FOR UPDATE' : ''}`,
    [id],
  );
  return rows.length ? parseJson(rows[0].settings_json) : null;
}

async function writeSetting(conn, id, value) {
  const json = JSON.stringify(value);
  await conn.query(
    `INSERT INTO mandal_settings (id, settings_json) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE settings_json = VALUES(settings_json)`,
    [id, json],
  );
}

function columnsOf(c) {
  return {
    phone: c.phone || null,
    name: c.name,
    trade: c.trade,
    recruiter: c.recruiter,
    current_owner: c.currentOwner,
    stage: c.stage,
    client_company: c.clientCompany,
    rate: c.rate,
    notes: c.notes,
    data_json: JSON.stringify(c),
    rev: c.rev,
    archived: c.archived ? 1 : 0,
    deleted: c.deleted ? 1 : 0,
  };
}

async function insertCandidate(conn, candidate) {
  const saved = { ...candidate, rev: 1 };
  const cols = columnsOf(saved);
  const names = Object.keys(cols);
  await conn.query(
    `INSERT INTO mandal_contacts (id, created_at, ${names.join(', ')})
     VALUES (?, FROM_UNIXTIME(?), ${names.map(() => '?').join(', ')})`,
    [saved.id, Math.max(1, Math.floor(Date.parse(saved.createdAt) / 1000)), ...Object.values(cols)],
  );
  return saved;
}

async function updateRow(conn, candidate, rev) {
  const saved = { ...candidate, rev };
  const cols = columnsOf(saved);
  await conn.query(
    `UPDATE mandal_contacts SET ${Object.keys(cols).map((k) => `${k} = ?`).join(', ')} WHERE id = ?`,
    [...Object.values(cols), saved.id],
  );
  return saved;
}

async function lockRow(conn, id) {
  const [rows] = await conn.query('SELECT * FROM mandal_contacts WHERE id = ? FOR UPDATE', [id]);
  return rows.length ? rowToCandidate(rows[0]) : null;
}

export async function createStore(pool) {
  // Pehli baar: purani settings, purana password aur purane staff ke naam utha lete hain.
  const seeded = await withTransaction(pool, async (conn) => {
    let instance = await readSetting(conn, 'instance', true);
    if (!instance) {
      instance = { id: crypto.randomUUID() };
      await conn.query(
        'INSERT IGNORE INTO mandal_settings (id, settings_json) VALUES (?, ?)',
        ['instance', JSON.stringify(instance)],
      );
      instance = await readSetting(conn, 'instance', true);
    }
    const old = (await readSetting(conn, 'main', true)) ?? {};
    if (old.deletePassword && !(await readSetting(conn, 'auth', true))) {
      await writeSetting(conn, 'auth', old.deletePassword);
    }
    const main = { ...DEFAULT_SETTINGS };
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      const isList = Array.isArray(DEFAULT_SETTINGS[key]);
      if (isList ? Array.isArray(old[key]) : typeof old[key] === 'number') main[key] = old[key];
    }
    if (!Array.isArray(old.staff)) {
      const [tables] = await conn.query(
        `SELECT 1 FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'mandal_pipeline_staff'`,
      );
      const names = [DEFAULT_OWNER];
      if (tables.length) {
        const [rows] = await conn.query('SELECT name FROM mandal_pipeline_staff');
        names.push(...rows.map((r) => r.name));
      }
      main.staff = mergeNames([], names);
    }
    await writeSetting(conn, 'main', main);
    return instance.id;
  });

  function mergeNames(staff, names) {
    const next = [...staff];
    for (const raw of names) {
      const name = cleanName(raw);
      if (name && !next.some((s) => sameText(s.name, name))) {
        next.push({ id: `st-${crypto.randomUUID()}`, name, addedAt: new Date().toISOString() });
      }
    }
    return next;
  }

  async function publicSettings(conn, main) {
    const pins = (await readSetting(conn, 'staff_pins'))?.pins ?? {};
    return {
      ...main,
      hasPassword: Boolean(await readSetting(conn, 'auth')),
      pinStaff: main.staff.filter((s) => pins[s.id]).map((s) => s.name),
    };
  }

  function changeSettings(mutate) {
    return withTransaction(pool, async (conn) => {
      const main = await readSetting(conn, 'main', true);
      const changed = mutate(main);
      if (!changed) return { settings: await publicSettings(conn, main), changed: false };
      const next = { ...main, ...changed, rev: main.rev + 1 };
      await writeSetting(conn, 'main', next);
      return { settings: await publicSettings(conn, next), changed: true };
    });
  }

  /** `log(before, after)` -> { staff, action, detail }: badlaav aur uski history ek hi transaction me. */
  function changeCandidate(id, mutate, log) {
    return withTransaction(pool, async (conn) => {
      const current = isValidId(id) ? await lockRow(conn, id) : null;
      if (!current) throw new ApiError(404, 'not_found', 'Ye candidate database me nahi mila.');
      const next = mutate(current);
      if (next === current) return current;
      const saved = await updateRow(conn, next, current.rev + 1);
      const entry = log?.(current, saved);
      if (entry) {
        await conn.query(
          `INSERT INTO mandal_activity (at_ms, staff, action, candidate_id, candidate_name, detail)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [Date.now(), cleanName(entry.staff) || 'Pata nahi', entry.action, saved.id, saved.name, entry.detail ?? ''],
        );
      }
      return saved;
    });
  }

  const requireActive = (c) => {
    if (c.deleted) throw new ApiError(409, 'deleted', 'Ye card Recycle bin me hai. Pehle restore karo.');
    return c;
  };

  return {
    instanceId: seeded,

    async getState() {
      const [rows] = await pool.query('SELECT * FROM mandal_contacts');
      const main = await readSetting(pool, 'main');
      return {
        instanceId: seeded,
        candidates: rows.map(rowToCandidate),
        settings: await publicSettings(pool, main),
      };
    },

    getAuth: () => readSetting(pool, 'auth'),

    async hasPassword() {
      return Boolean(await readSetting(pool, 'auth'));
    },

    /** `verify(record)` sahi purana password na hone par error deta hai. */
    setPassword(newPassword, verify) {
      return withTransaction(pool, async (conn) => {
        const main = await readSetting(conn, 'main', true);
        const existing = await readSetting(conn, 'auth', true);
        if (existing) await verify(existing);
        const record = await hashPassword(newPassword);
        await writeSetting(conn, 'auth', record);
        const next = { ...main, rev: main.rev + 1 };
        await writeSetting(conn, 'main', next);
        return { record, settings: await publicSettings(conn, next) };
      });
    },

    /** Naye khaali database me purane password ka hash le aata hai. */
    adoptAuth(record) {
      return withTransaction(pool, async (conn) => {
        if (!(await readSetting(conn, 'auth', true))) await writeSetting(conn, 'auth', record);
      });
    },

    async addCandidate(body) {
      const built = buildApiCandidate(
        { ...body, id: isValidId(body?.id) ? body.id : undefined },
        'Naya contact add hua',
      );
      if (built.error) throw new ApiError(400, 'name_required', 'Candidate ka naam likhna zaroori hai.');
      return withTransaction(pool, async (conn) => {
        // Network atakne par wahi request dobara aaye to doosra card nahi banta.
        const existing = await lockRow(conn, built.candidate.id);
        return existing ?? insertCandidate(conn, built.candidate);
      });
    },

    /** Webhook: wahi number pehle se board par ho to duplicate nahi banata, sirf khaali fields bharta hai. */
    async addFromWebhook(body) {
      const built = buildApiCandidate(body);
      if (built.error) throw new ApiError(400, 'name_required', built.error);
      const incoming = built.candidate;
      const key = phoneKey(incoming.phone);
      return withTransaction(pool, async (conn) => {
        // Ek hi number ki do requests ek saath aayein to bhi ek hi record bane.
        await readSetting(conn, 'main', true);
        let current = await lockRow(conn, incoming.id);
        if (!current && key) {
          const [rows] = await conn.query(
            'SELECT id, phone FROM mandal_contacts WHERE deleted = 0 AND phone IS NOT NULL ORDER BY created_at DESC',
          );
          const match = rows.find((r) => phoneKey(r.phone) === key);
          if (match) current = await lockRow(conn, match.id);
        }
        if (!current) {
          return { candidate: await insertCandidate(conn, incoming), created: true, changed: true };
        }
        const fill = {};
        for (const field of ['trade', 'rate', 'notes', 'phone']) {
          if (!current[field] && incoming[field]) fill[field] = incoming[field];
        }
        if (current.deleted || !Object.keys(fill).length) {
          return { candidate: current, created: false, changed: false };
        }
        const saved = await updateRow(conn, applyPatch(current, fill), current.rev + 1);
        return { candidate: saved, created: false, changed: true };
      });
    },

    /** `pin` khaali ho to PIN hat jata hai. Naya PIN purane saare login khatam kar deta hai. */
    setStaffPin(rawName, pin) {
      const name = cleanName(rawName);
      if (!name) throw new ApiError(400, 'name_required', 'Staff ka naam likho.');
      return withTransaction(pool, async (conn) => {
        const main = await readSetting(conn, 'main', true);
        const staff = mergeNames(main.staff, [name]);
        const member = staff.find((s) => sameText(s.name, name));
        const saved = (await readSetting(conn, 'staff_pins', true)) ?? {
          secret: crypto.randomBytes(32).toString('hex'),
          pins: {},
        };
        if (pin) saved.pins[member.id] = { ...(await hashPassword(pin)), id: crypto.randomUUID() };
        else delete saved.pins[member.id];
        await writeSetting(conn, 'staff_pins', saved);
        const next = { ...main, staff, rev: main.rev + 1 };
        await writeSetting(conn, 'main', next);
        return { settings: await publicSettings(conn, next) };
      });
    },

    /** Login ke liye: staff list, unke PIN record aur cookie ka secret. Bahar kabhi nahi bhejna. */
    async getStaffAuth() {
      const main = await readSetting(pool, 'main');
      const saved = (await readSetting(pool, 'staff_pins')) ?? { secret: '', pins: {} };
      return { secret: saved.secret, staff: main.staff.map((s) => ({ ...s, pin: saved.pins[s.id] ?? null })) };
    },

    patchCandidate: (id, patch, by, onlyOwner) =>
      changeCandidate(
        id,
        (c) => {
          requireActive(c);
          if (onlyOwner && !sameText(c.currentOwner, onlyOwner)) {
            throw new ApiError(409, 'owner_changed', `Ye card ab ${c.currentOwner} ke paas hai. Aap ise badal nahi sakte.`);
          }
          return applyPatch(c, patch, by);
        },
        (before, after) => {
          const detail = describeEdit(before, after);
          return detail ? { staff: by, action: 'edit', detail } : null;
        },
      ),

    handover: (id, input) =>
      changeCandidate(id, (c) => applyHandover(requireActive(c), input, todayInOffice())),

    archive: (id, by) =>
      changeCandidate(id, (c) => {
        requireActive(c);
        if (c.archived) return c;
        if (c.stage !== 'working' && c.stage !== 'rejected') {
          throw new ApiError(409, 'bad_stage', 'Archive sirf Working ya Rejected mein hota hai.');
        }
        const now = new Date().toISOString();
        return { ...c, archived: true, archivedAt: now, archivedBy: cleanName(by) || DEFAULT_OWNER, updatedAt: now };
      }, () => ({ staff: by, action: 'archive' })),

    unarchive: (id, by) =>
      changeCandidate(id, (c) => {
        requireActive(c);
        if (!c.archived) return c;
        const { archivedAt: _at, archivedBy: _by, ...rest } = c;
        return { ...rest, archived: false, updatedAt: new Date().toISOString() };
      }, () => ({ staff: by, action: 'unarchive' })),

    softDelete: (id, by) =>
      changeCandidate(id, (c) => {
        if (c.deleted) return c;
        const now = new Date().toISOString();
        return { ...c, deleted: true, deletedAt: now, deletedBy: cleanName(by) || DEFAULT_OWNER, updatedAt: now };
      }, () => ({ staff: by, action: 'delete' })),

    restore: (id, by) =>
      changeCandidate(id, (c) => {
        if (!c.deleted) return c;
        const { deletedAt: _at, deletedBy: _by, ...rest } = c;
        return { ...rest, deleted: false, updatedAt: new Date().toISOString() };
      }, () => ({ staff: by, action: 'restore' })),

    /** Pichhle `days` din ke kaam, naye pehle. */
    async getActivity(days) {
      const span = Math.max(1, Math.min(366, Number(days) || 30));
      const [rows] = await pool.query(
        'SELECT * FROM mandal_activity WHERE at_ms >= ? ORDER BY at_ms DESC, id DESC LIMIT 5000',
        [Date.now() - span * 86_400_000],
      );
      return rows.map((r) => ({
        id: String(r.id),
        at: new Date(Number(r.at_ms)).toISOString(),
        staff: r.staff,
        action: r.action,
        candidateId: r.candidate_id,
        candidateName: r.candidate_name,
        detail: r.detail ?? '',
      }));
    },

    addStaff(rawName) {
      const name = cleanName(rawName);
      if (!name) throw new ApiError(400, 'name_required', 'Staff ka naam likho.');
      return changeSettings((s) => {
        const staff = mergeNames(s.staff, [name]);
        return staff.length === s.staff.length ? null : { staff };
      });
    },

    removeStaff(rawName) {
      const name = cleanName(rawName);
      if (sameText(name, DEFAULT_OWNER)) {
        throw new ApiError(400, 'default_staff', 'Default staff remove nahi ho sakta.');
      }
      return changeSettings((s) => ({ staff: s.staff.filter((m) => !sameText(m.name, name)) }));
    },

    changeList(list, action, rawValue) {
      const key = Object.hasOwn(LISTS, list) ? LISTS[list] : null;
      const value = cleanName(rawValue);
      if (!key || !value || !['add', 'remove'].includes(action)) {
        throw new ApiError(400, 'bad_list', 'List ka data sahi nahi hai.');
      }
      return changeSettings((s) => {
        if (action === 'remove') return { [key]: s[key].filter((v) => !sameText(v, value)) };
        return s[key].some((v) => sameText(v, value)) ? null : { [key]: [...s[key], value] };
      });
    },

    setAutoRefresh(minutes) {
      const num = Number(minutes);
      if (!Number.isFinite(num)) throw new ApiError(400, 'bad_minutes', 'Minute sahi nahi hai.');
      return changeSettings(() => ({
        autoRefreshMinutes: num <= 0 ? 0 : Math.max(1, Math.min(120, Math.round(num))),
      }));
    },

    /**
     * Backup ya purane browser ka data milata hai; kabhi koi record hataata nahi.
     * Password ke bina: sirf gayab records judte hain, aur purane version ke aise records update
     * hote hain jinhe naye version me kisi ne chhua nahi. Maujooda record delete nahi ho sakta.
     */
    importBackup(backup, trusted) {
      if (!Array.isArray(backup?.candidates)) {
        throw new ApiError(400, 'bad_backup', 'Valid Mandal backup JSON nahi mila.');
      }
      const incoming = new Map();
      for (const raw of backup.candidates) {
        const item = normalizeCandidate(raw);
        if (item) incoming.set(item.id, item);
      }
      return withTransaction(pool, async (conn) => {
        const main = await readSetting(conn, 'main', true);
        const [rows] = await conn.query('SELECT * FROM mandal_contacts FOR UPDATE');
        const existing = new Map(rows.map((r) => [r.id, rowToCandidate(r)]));
        const result = { added: 0, updated: 0, skipped: 0 };
        for (const item of incoming.values()) {
          const current = existing.get(item.id);
          if (!current) {
            await insertCandidate(conn, item);
            result.added += 1;
          } else if (item.updatedAt > current.updatedAt && (trusted || current.rev === 0)) {
            const next = { ...item };
            if (!trusted && next.deleted && !current.deleted) {
              next.deleted = false;
              delete next.deletedAt;
              delete next.deletedBy;
            }
            await updateRow(conn, next, current.rev + 1);
            result.updated += 1;
          } else {
            result.skipped += 1;
          }
        }
        const next = { ...main };
        const names = Array.isArray(backup.staff) ? backup.staff.map((s) => s?.name) : [];
        next.staff = mergeNames(main.staff, names);
        for (const key of Object.values(LISTS)) {
          const values = backup.settings?.[key];
          if (!Array.isArray(values)) continue;
          next[key] = [...main[key]];
          for (const raw of values) {
            const value = cleanName(raw);
            if (value && !next[key].some((v) => sameText(v, value))) next[key].push(value);
          }
        }
        next.rev = main.rev + 1;
        await writeSetting(conn, 'main', next);
        return result;
      });
    },

    checkPassword,
    close: () => pool.end(),
  };
}
