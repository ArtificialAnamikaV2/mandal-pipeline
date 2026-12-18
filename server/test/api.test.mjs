// Asli MySQL par chalta hai. Ek alag test database banata aur hata deta hai:
//   TEST_DB_HOST=127.0.0.1 TEST_DB_USER=root TEST_DB_PASSWORD= npm run test:server
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import mysql from 'mysql2/promise';
import { WebSocket } from 'ws';
import { createApp } from '../app.mjs';

const { TEST_DB_HOST, TEST_DB_PORT = '3306', TEST_DB_USER = 'root', TEST_DB_PASSWORD = '' } = process.env;
const DB = `mandal_test_${process.pid}`;
const DB2 = `${DB}_b`;
const config = { host: TEST_DB_HOST, port: TEST_DB_PORT, user: TEST_DB_USER, password: TEST_DB_PASSWORD, database: DB };

describe('Mandal API + MySQL', { skip: !TEST_DB_HOST && 'TEST_DB_HOST set nahi hai' }, () => {
  let app, server, base, dataDir, root, token, keep;

  const call = async (method, url, body, headers = {}) => {
    const res = await fetch(base + url, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    });
    return { status: res.status, ...(await res.json()) };
  };
  const secure = () => ({ 'X-Settings-Token': token });
  const boot = async () => {
    app = createApp({ dataDir });
    server = http.createServer((req, res) => app.handler(req, res, () => res.end()));
    app.attachWebSocket(server);
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${server.address().port}`;
    await app.start();
  };
  const halt = async () => {
    await app.close();
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  };

  before(async () => {
    for (const key of ['DB_HOST', 'DB_USER', 'DB_NAME']) delete process.env[key];
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mandal-'));
    root = await mysql.createConnection({ ...config, port: Number(TEST_DB_PORT), database: undefined, allowPublicKeyRetrieval: true });
    // Purane version ka table: UNIQUE phone, purana password hash, staff login table.
    await root.query(`CREATE DATABASE ${DB} CHARACTER SET latin1`);
    await root.query(`CREATE TABLE ${DB}.mandal_contacts (
      id VARCHAR(64) PRIMARY KEY, phone VARCHAR(32) UNIQUE, name VARCHAR(255) NOT NULL, trade VARCHAR(128),
      recruiter VARCHAR(128), current_owner VARCHAR(128), stage VARCHAR(64), notes TEXT, data_json JSON,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);
    await root.query(`INSERT INTO ${DB}.mandal_contacts (id, phone, name, data_json) VALUES ('old-1', '9000000001', 'Purana Contact', ?)`, [
      JSON.stringify({ id: 'old-1', name: 'Purana Contact', phone: '9000000001', stage: 'new', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }),
    ]);
    await root.query(`CREATE TABLE ${DB}.mandal_pipeline_staff (id VARCHAR(64) PRIMARY KEY, name VARCHAR(128))`);
    await root.query(`INSERT INTO ${DB}.mandal_pipeline_staff VALUES ('a', 'Mukesh Mandal')`);
    await boot();
  });
  after(async () => {
    await halt();
    await root.query(`DROP DATABASE IF EXISTS ${DB}`);
    await root.query(`DROP DATABASE IF EXISTS ${DB2}`);
    await root.end();
    fs.rmSync(dataDir, { recursive: true, force: true });
  });

  it('pehli baar setup maangta hai, galat details par saaf error deta hai', async () => {
    assert.equal((await call('GET', '/api/status')).phase, 'setup');
    assert.equal((await call('GET', '/api/state')).code, 'setup_needed');
    const bad = await call('POST', '/api/setup/save', { config: { ...config, password: 'galat-hai' } });
    assert.equal(bad.status, 400);
    assert.match(bad.error, /password galat/);
    assert.match((await call('POST', '/api/setup/test', { config: { ...config, port: 1 } })).error, /nahi chal raha/);
    assert.equal((await call('POST', '/api/setup/test', { config: { ...config, database: 'a`b' } })).code, 'bad_config');
    assert.equal((await call('POST', '/api/setup/test', { config })).contacts, 1);
    assert.equal((await call('POST', '/api/setup/save', { config })).ok, true);
    assert.equal((await call('GET', '/api/status')).phase, 'ready');
  });

  it('purana data, staff ke naam sambhalta hai aur UNIQUE phone hata deta hai', async () => {
    const state = await call('GET', '/api/state');
    assert.equal(state.candidates[0].name, 'Purana Contact');
    assert.deepEqual(state.settings.staff.map((s) => s.name), ['Artificial Anant', 'Mukesh Mandal']);
    const add = await call('POST', '/api/candidates', { name: 'रमेश ₹', phone: '9000000001' });
    assert.equal(add.status, 200);
    const [[row]] = await root.query(`SELECT name FROM ${DB}.mandal_contacts WHERE id = ?`, [add.candidate.id]);
    assert.equal(row.name, 'रमेश ₹');
  });

  it('password ke bina delete aur settings band; galat password par lock', async () => {
    const { candidate } = await call('POST', '/api/candidates', { name: 'Delete Test' });
    const del = (password) => call('POST', `/api/candidates/${candidate.id}/delete`, { password, staffName: 'Mukesh' });
    assert.equal((await del('x')).code, 'no_password');
    assert.equal((await call('POST', '/api/auth/password', { newPassword: '12' })).code, 'weak_password');
    assert.equal((await call('POST', '/api/auth/password', { newPassword: 'sahi-1234' })).ok, true);
    assert.equal((await call('POST', '/api/auth/password', { newPassword: 'chor-1234' })).code, 'wrong_password');
    assert.equal((await del(undefined)).code, 'wrong_password');
    assert.equal((await call('POST', '/api/settings/list', { list: 'clients', action: 'add', value: 'X' })).code, 'locked');
    assert.equal((await call('POST', '/api/setup/save', { config })).code, 'wrong_password');
    assert.equal((await call('GET', '/api/db-config')).code, 'locked');
    assert.equal((await del('sahi-1234')).candidate.deleted, true);
    assert.equal((await call('PATCH', `/api/candidates/${candidate.id}`, { patch: { name: 'Z' } })).code, 'deleted');
    assert.equal((await call('POST', `/api/candidates/${candidate.id}/restore`)).candidate.deleted, false);
    ({ token } = await call('POST', '/api/auth/unlock', { password: 'sahi-1234' }));
    assert.deepEqual(
      (await call('POST', '/api/settings/list', { list: 'clients', action: 'add', value: 'Apex' }, secure())).settings.customClients,
      ['Apex'],
    );
    const shown = await call('GET', '/api/db-config', null, secure());
    assert.equal('password' in shown.config, false);
    assert.equal(JSON.stringify(await call('GET', '/api/state')).includes('scrypt'), false);
    for (let i = 0; i < 5; i += 1) await del('galat');
    assert.equal((await del('sahi-1234')).status, 429);
  });

  it('edit, handover, archive MySQL me jaate hain aur har browser ko live milte hain', async () => {
    const ws = new WebSocket(`${base.replace('http', 'ws')}/ws`);
    const seen = [];
    ws.on('message', (m) => seen.push(JSON.parse(m)));
    await new Promise((r) => ws.once('open', r));
    const { candidate } = await call('POST', '/api/candidates', { id: 'cand-live', name: 'Live Test', phone: '9111111111' });
    await call('POST', '/api/candidates', { id: 'cand-live', name: 'Live Test', phone: '9111111111' });
    const id = candidate.id;
    await call('PATCH', `/api/candidates/${id}`, { patch: { rate: '₹800', docs: { photo: true }, stage: 'working', deleted: true } });
    assert.equal((await call('POST', `/api/candidates/${id}/handover`, { targetStage: 'interview', by: 'A', to: 'B' })).code, 'client_required');
    const ho = await call('POST', `/api/candidates/${id}/handover`, { targetStage: 'working', by: 'A', to: 'B', expectedStage: 'new' });
    assert.match(ho.candidate.joiningDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(
      (await call('POST', `/api/candidates/${id}/handover`, { targetStage: 'visit', by: 'A', to: 'B', expectedStage: 'new' })).code,
      'stage_changed',
    );
    await call('POST', `/api/candidates/${id}/archive`, { by: 'B' });
    await new Promise((r) => setTimeout(r, 100));
    ws.close();

    const [[row]] = await root.query(`SELECT * FROM ${DB}.mandal_contacts WHERE id = ?`, [id]);
    assert.deepEqual([row.stage, row.current_owner, row.archived, row.deleted, row.rate], ['working', 'B', 1, 0, '₹800']);
    const last = seen.filter((m) => m.type === 'candidate').at(-1).candidate;
    assert.equal(last.archived, true);
    assert.equal(last.docs.photo, true);
    assert.equal(last.history.length, 2);
  });

  it('ek saath 30 edits me se ek bhi nahi khota', async () => {
    const { candidate } = await call('POST', '/api/candidates', { name: 'Bheed' });
    const fields = ['trade', 'rate', 'notes', 'clientCompany', 'companyContact', 'reason'];
    const all = await Promise.all(
      Array.from({ length: 30 }, (_, i) =>
        call('PATCH', `/api/candidates/${candidate.id}`, { patch: { [fields[i % 6]]: `v${i % 6}` } }),
      ),
    );
    assert.ok(all.every((r) => r.ok));
    const saved = (await call('GET', '/api/state')).candidates.find((c) => c.id === candidate.id);
    assert.equal(saved.rev, 31);
    fields.forEach((f, i) => assert.equal(saved[f], `v${i}`));
    await Promise.all(Array.from({ length: 10 }, (_, i) => call('POST', '/api/staff', { name: `Staff ${i}` })));
    assert.equal((await call('GET', '/api/state')).settings.staff.length, 12);
  });

  it('webhook: naya add, duplicate nahi, chalte hue record ka stage reset nahi', async () => {
    const body = { name: 'Raju Patel', number: '+91 98765 43210', kisneBheja: 'Neeraj', kiskoHandoverKiya: 'Anant' };
    const many = await Promise.all(Array.from({ length: 5 }, () => call('POST', '/api/contacts', body)));
    assert.equal(many.filter((r) => r.status === 201).length, 1);
    const { id } = many[0].candidate;
    await call('POST', `/api/candidates/${id}/handover`, { targetStage: 'visit', by: 'A', to: 'B' });
    const again = await call('POST', '/api/new-contact', { name: 'Raju', number: '9876543210', trade: 'Welder' });
    assert.deepEqual(
      [again.duplicate, again.candidate.stage, again.candidate.trade, again.candidate.name],
      [true, 'visit', 'Welder', 'Raju Patel'],
    );
    assert.equal((await call('POST', '/api/contacts', { number: '1' })).status, 400);
  });

  it('purane browser ka data: naye jodta hai, naya kaam nahi mitata, bina password delete nahi karta', async () => {
    const future = '2030-01-01T00:00:00.000Z';
    const result = await call('POST', '/api/import', {
      candidates: [
        { id: 'old-1', name: 'Purana Contact', stage: 'working', deleted: true, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-02-01T00:00:00Z' },
        { id: 'sirf-browser', name: 'Sirf Browser Me', stage: 'interview', updatedAt: '2026-02-01T00:00:00Z' },
        { id: 'cand-live', name: 'Hamla', updatedAt: future, deleted: true },
      ],
    });
    assert.deepEqual([result.added, result.updated, result.skipped], [1, 1, 1]);
    const byId = Object.fromEntries((await call('GET', '/api/state')).candidates.map((c) => [c.id, c]));
    assert.deepEqual([byId['old-1'].stage, byId['old-1'].deleted], ['working', false]);
    assert.equal(byId['cand-live'].name, 'Live Test');
    assert.equal(byId['sirf-browser'].stage, 'interview');
  });

  it('staff dashboard: kaam ki history likhta hai aur staff domain par delete/settings band hain', async () => {
    const { candidate } = await call('POST', '/api/candidates', { name: 'Staff Wala', currentOwner: 'Mukesh Mandal' });
    const url = `/api/candidates/${candidate.id}`;
    await call('PATCH', url, { patch: { docs: { aadhaar: true }, rate: '700' }, by: 'Mukesh Mandal' });
    await call('PATCH', url, { patch: { rate: '700' }, by: 'Mukesh Mandal' });
    const pass = { targetStage: 'visit', by: 'Mukesh Mandal', to: 'Hitesh', expectedStage: 'new', expectedOwner: 'mukesh mandal' };
    assert.equal((await call('POST', `${url}/handover`, pass)).candidate.currentOwner, 'Hitesh');
    assert.equal((await call('POST', `${url}/handover`, { ...pass, expectedStage: 'visit' })).code, 'owner_changed');
    const mine = (await call('GET', '/api/activity?days=7')).activity.filter((a) => a.candidateId === candidate.id);
    assert.deepEqual(mine.map((a) => [a.staff, a.action, a.detail]), [['Mukesh Mandal', 'edit', 'Aadhaar ho gaya · Rate: 700']]);

    const anon = staffClient();
    assert.equal((await anon('GET', '/api/state')).code, 'staff_login');
    assert.equal((await anon('PATCH', url)).code, 'staff_login');
    for (const blocked of [`${url}/delete`, '/api/setup/save', '/api/auth/password', '/api/import', '/api/settings/list', '/api/staff/pin', '/api/contacts']) {
      assert.equal((await anon('POST', blocked)).status, 403, blocked);
    }
  });

  // staff.<domain> se aane wala browser, apni cookie ke saath.
  function staffClient() {
    const client = (method, pathname, body) =>
      new Promise((resolve, reject) => {
        const headers = { Host: 'staff.example.com', 'Content-Type': 'application/json', Cookie: client.cookie };
        const req = http.request(base + pathname, { method, headers }, async (res) => {
          if (res.headers['set-cookie']) client.cookie = res.headers['set-cookie'][0].split(';')[0];
          let text = '';
          for await (const chunk of res) text += chunk;
          resolve({ status: res.statusCode, setCookie: res.headers['set-cookie']?.[0], ...JSON.parse(text) });
        });
        req.on('error', reject).end(method === 'GET' ? undefined : JSON.stringify(body ?? {}));
      });
    client.cookie = '';
    client.ws = () =>
      new Promise((resolve) => {
        const ws = new WebSocket(`${base.replace('http', 'ws')}/ws`, { headers: { Host: 'staff.example.com', Cookie: client.cookie } });
        ws.on('open', () => resolve(ws)).on('unexpected-response', (_q, r) => resolve(r.statusCode)).on('error', () => {});
      });
    return client;
  }

  it('staff PIN: login, apne hi naam se kaam, sirf apne card, PIN badalte hi logout', async () => {
    const pinFor = (name, pin) => call('POST', '/api/staff/pin', { name, pin }, secure());
    assert.equal((await call('POST', '/api/staff/pin', { name: 'Mukesh Mandal', pin: '4321' })).code, 'locked');
    assert.equal((await pinFor('Mukesh Mandal', '12')).code, 'bad_pin');
    assert.ok((await pinFor('Mukesh Mandal', '4321')).settings.pinStaff.includes('Mukesh Mandal'));
    await pinFor('Hitesh', '8765');

    const mukesh = staffClient();
    const hitesh = staffClient();
    assert.equal(await mukesh.ws(), 401);
    const listed = (await mukesh('GET', '/api/staff/names')).names;
    assert.deepEqual(listed.find((n) => n.name === 'Mukesh Mandal'), { name: 'Mukesh Mandal', hasPin: true });
    assert.equal((await mukesh('POST', '/api/staff/login', { name: 'Staff 1', pin: '1111' })).code, 'no_pin');
    assert.equal((await mukesh('POST', '/api/staff/login', { name: 'Mukesh Mandal', pin: '8765' })).code, 'wrong_pin');
    const login = await mukesh('POST', '/api/staff/login', { name: 'Mukesh Mandal', pin: '4321' });
    assert.match(login.setCookie, /HttpOnly; SameSite=Strict/);
    await hitesh('POST', '/api/staff/login', { name: 'Hitesh', pin: '8765' });
    assert.equal((await mukesh('GET', '/api/staff/me')).name, 'Mukesh Mandal');
    const state = JSON.stringify(await mukesh('GET', '/api/state'));
    for (const secret of ['scrypt', 'secret', '"salt"']) assert.equal(state.includes(secret), false, secret);

    // Doosre ka naam bhejne par bhi kaam login wale ke naam se likha jata hai.
    const { candidate } = await call('POST', '/api/candidates', { name: 'PIN Wala', currentOwner: 'Mukesh Mandal' });
    const url = `/api/candidates/${candidate.id}`;
    assert.equal((await hitesh('PATCH', url, { patch: { rate: '1' } })).code, 'owner_changed');
    assert.equal((await hitesh('POST', `${url}/handover`, { targetStage: 'visit', by: 'Mukesh Mandal', to: 'Hitesh', expectedOwner: 'Mukesh Mandal' })).code, 'owner_changed');
    assert.equal((await mukesh('PATCH', url, { patch: { rate: '9', currentOwner: 'Hitesh' }, by: 'Hitesh' })).candidate.currentOwner, 'Mukesh Mandal');
    const passed = await mukesh('POST', `${url}/handover`, { targetStage: 'visit', by: 'Neeraj', to: 'Hitesh' });
    assert.deepEqual([passed.candidate.history[0].by, passed.candidate.currentOwner], ['Mukesh Mandal', 'Hitesh']);
    const log = (await hitesh('GET', '/api/activity')).activity.find((a) => a.candidateId === candidate.id);
    assert.equal(log.staff, 'Mukesh Mandal');

    // Cookie badalne se doosra staff nahi ban sakte.
    const forged = staffClient();
    forged.cookie = mukesh.cookie.replace(/\.(.)/, (_m, c) => `.${c === 'a' ? 'b' : 'a'}`);
    assert.equal((await forged('GET', '/api/state')).code, 'staff_login');

    const ws = await mukesh.ws();
    const closed = new Promise((r) => ws.on('close', r));
    await pinFor('Mukesh Mandal', '999999');
    assert.equal(await closed, 4001);
    assert.equal((await mukesh('GET', '/api/state')).code, 'staff_login');
    assert.equal((await hitesh('GET', '/api/state')).status, 200);
    await hitesh('POST', '/api/staff/logout');
    assert.equal((await hitesh('GET', '/api/state')).code, 'staff_login');

    await mukesh('POST', '/api/staff/login', { name: 'Mukesh Mandal', pin: '999999' });
    const guesses = [];
    for (let i = 0; i < 6; i += 1) guesses.push((await staffClient()('POST', '/api/staff/login', { name: 'Mukesh Mandal', pin: '0000' })).status);
    assert.deepEqual(guesses, [403, 403, 403, 403, 403, 429]);
    assert.equal((await mukesh('GET', '/api/state')).status, 200);
    keep = mukesh;
  });

  it('doosri website se request aur galat input rok deta hai', async () => {
    const res = await fetch(`${base}/api/candidates`, { method: 'POST', body: '{"name":"x"}', headers: { 'Content-Type': 'text/plain' } });
    assert.equal(res.status, 415);
    const ws = new WebSocket(`${base.replace('http', 'ws')}/ws`, { origin: 'https://evil.example' });
    const status = await new Promise((r) => ws.on('unexpected-response', (_q, s) => r(s.statusCode)).on('error', () => {}));
    assert.equal(status, 403);
    assert.equal((await call('POST', '/api/candidates/nahi-hai/archive')).status, 404);
    assert.equal((await call('GET', '/api/kuchh-bhi')).status, 404);
  });

  it('restart ke baad sab wahi rehta hai, aur doosre database par password saath jata hai', async () => {
    const count = (await call('GET', '/api/state')).candidates.length;
    await halt();
    await boot();
    const status = await call('GET', '/api/status');
    assert.deepEqual([status.phase, status.hasPassword], ['ready', true]);
    assert.equal((await call('GET', '/api/state')).candidates.length, count);
    assert.equal((await keep('GET', '/api/staff/me')).name, 'Mukesh Mandal');
    const moved = await call('POST', '/api/setup/save', { config: { ...config, database: DB2 }, password: 'sahi-1234' });
    assert.equal(moved.hasPassword, true);
    assert.equal((await call('GET', '/api/state')).candidates.length, 0);
  });
});
