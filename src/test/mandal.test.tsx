import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApiCandidate } from '../../server/contactsApi.mjs';
import { App } from '../mandal/App';
import { createEmptyState } from '../mandal/data/seed';
import { mergeServerState, upsertCandidate } from '../mandal/store/sync';
import type { Candidate } from '../mandal/types';
import { buildStaffEvents, nextStep, sectionsFor } from '../mandal/staff/staffData';
import { computeCandidateAlerts, localDateOf, normalizeStage } from '../mandal/utils';

// Poora MySQL + WebSocket flow server/test/api.test.mjs me test hota hai. Yahan sirf screen ka vyavhaar.

function candidate(over: Partial<Candidate> = {}): Candidate {
  const now = new Date().toISOString();
  return {
    id: 'c1',
    name: 'Vikram Rajput',
    phone: '9898112233',
    trade: 'Welder',
    recruiter: 'Artificial Anant',
    currentOwner: 'Mukesh Mandal',
    stage: 'new',
    clientCompany: '',
    companyContact: '',
    interviewDate: '',
    joiningDate: '',
    rate: '',
    docs: { aadhaar: false, photo: false, bank: false },
    reason: '',
    followUp: { day7: false, day30: false },
    notes: '',
    history: [],
    rev: 1,
    createdAt: now,
    stageAt: now,
    updatedAt: now,
    ...over,
  };
}

type Reply = { status?: number; body: object };

function mockServer(routes: Record<string, (body: unknown) => Reply>) {
  const calls: Array<{ route: string; body: unknown }> = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const route = `${init.method ?? 'GET'} ${url}`;
    const body: unknown = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ route, body });
    const reply = routes[route]?.(body) ?? { status: 404, body: { ok: false, error: `mock nahi: ${route}` } };
    return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200 });
  });
  return calls;
}

const ready = (candidates: Candidate[]) => ({
  'GET /api/status': () => ({ body: { ok: true, phase: 'ready', error: '', hasPassword: true } }),
  'GET /api/state': () => ({
    body: {
      ok: true,
      instanceId: 'db1',
      candidates,
      settings: { ...createEmptyState().settings, rev: 1, hasPassword: true },
    },
  }),
});

beforeEach(() => {
  // Test me asli socket nahi: app ko bina live connection ke bhi chalna chahiye.
  vi.stubGlobal('WebSocket', undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('rules', () => {
  it('purane stage naam sahi stage me badalta hai', () => {
    expect(normalizeStage('selected')).toBe('interview');
    expect(normalizeStage('left')).toBe('rejected');
    expect(normalizeStage('unknown')).toBe('new');
  });

  it('raat 12 ke baad ka contact local tareekh me ginta hai, UTC me nahi', () => {
    const justAfterMidnight = new Date(2026, 5, 10, 0, 30);
    expect(localDateOf(justAfterMidnight.toISOString())).toBe('2026-06-10');
    expect(localDateOf('2026-06-10')).toBe('2026-06-10');
  });

  it('2 din se ruke candidate par alert deta hai', () => {
    const old = new Date(Date.now() - 3 * 86_400_000).toISOString();
    expect(computeCandidateAlerts(candidate({ stageAt: old })).map((a) => a.id)).toEqual(['stuck_2d']);
    expect(computeCandidateAlerts(candidate())).toEqual([]);
  });

  it('webhook payload se candidate banata hai', () => {
    expect(buildApiCandidate({ number: '1' }).error).toBeTruthy();
    const built = buildApiCandidate({ name: 'Rohit', number: 98765, kisneBheja: 'Neeraj', kiskoHandoverKiya: 'Anant' });
    expect(built.candidate).toMatchObject({ name: 'Rohit', phone: '98765', recruiter: 'Neeraj', currentOwner: 'Anant' });
  });

  it('der se aaya purana live message naye data ko nahi mitata', () => {
    const list = [candidate({ rev: 5, name: 'Naya' })];
    expect(upsertCandidate(list, candidate({ rev: 4, name: 'Purana' }))[0].name).toBe('Naya');
    const merged = mergeServerState(
      { ...createEmptyState(), candidates: [...list, candidate({ id: 'c2' })] },
      { instanceId: 'x', candidates: [candidate({ rev: 4, name: 'Purana' })], settings: createEmptyState().settings },
    );
    expect(merged.candidates.map((c) => c.name)).toEqual(['Naya', 'Vikram Rajput']);
  });
});

describe('staff dashboard', () => {
  const today = localDateOf(new Date().toISOString());
  const step = (by: string, to: string, at = new Date().toISOString()) => ({ at, from: 'new' as const, stage: 'visit' as const, by, to });

  it('sirf mere khule card, zaroori pehle', () => {
    const old = new Date(Date.now() - 4 * 86_400_000).toISOString();
    const result = sectionsFor(
      [
        candidate({ id: 'a', stageAt: old }),
        candidate({ id: 'b', stage: 'interview', interviewDate: today }),
        candidate({ id: 'c', history: [step('Anant', 'Mukesh Mandal')] }),
        candidate({ id: 'd', history: [step('Anant', 'Mukesh Mandal', old)] }),
        candidate({ id: 'e', currentOwner: 'Hitesh' }),
        candidate({ id: 'f', stage: 'rejected' }),
        candidate({ id: 'g', deleted: true }),
      ],
      'mukesh mandal',
      today,
    );
    expect(result.urgent.map((c) => c.id)).toEqual(['b', 'a']);
    expect(result.fresh.map((c) => c.id)).toEqual(['c']);
    expect(result.rest.map((c) => c.id)).toEqual(['d']);
  });

  it('history me diya, mila aur edit sahi naam se aata hai', () => {
    const list = [candidate({ history: [step('Mukesh', 'Hitesh', '2026-02-02T00:00:00Z'), step('Anant', 'Mukesh', '2026-02-01T00:00:00Z')] })];
    const edit = { id: '1', at: '2026-02-03T00:00:00Z', staff: 'Mukesh', action: 'edit' as const, candidateId: 'c1', candidateName: 'X', detail: 'Photo ho gaya' };
    expect(buildStaffEvents(list, [edit], 'Mukesh').map((e) => e.title)).toEqual(['Details update ki', 'Hitesh ko handover kiya', 'Anant se mila']);
    expect(buildStaffEvents(list, [edit], 'Hitesh').map((e) => e.kind)).toEqual(['received']);
    expect(buildStaffEvents(list, [edit], '')).toHaveLength(3);
  });

  it('card batata hai ab kya karna hai', () => {
    expect(nextStep(candidate({ stage: 'visit', docs: { aadhaar: true, photo: false, bank: false } }), today)).toBe('Documents lo: Photo, Bank details.');
    expect(nextStep(candidate({ stage: 'interview', interviewDate: today, clientCompany: 'Apex' }), today)).toMatch(/Aaj interview hai \(Apex\)/);
  });
});

describe('screens', () => {
  it('MySQL set na ho to setup form dikhata hai aur server ka error batata hai', async () => {
    const calls = mockServer({
      'GET /api/status': () => ({ body: { ok: true, phase: 'setup', error: '', hasPassword: false } }),
      'POST /api/setup/test': () => ({ status: 400, body: { ok: false, code: 'x', error: 'MySQL password galat hai' } }),
    });
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole('heading', { name: 'MySQL Setup' });
    await user.type(screen.getByLabelText('MySQL Password'), 'abc');
    await user.click(screen.getByRole('button', { name: /Connection Test Karo/ }));
    expect(await screen.findByText('MySQL password galat hai')).toBeInTheDocument();
    expect(calls.at(-1)?.body).toMatchObject({ config: { host: '127.0.0.1', password: 'abc' } });
  });

  it('save fail ho to card nahi banta aur form khula rehta hai; theek hone par ek hi id se save hota hai', async () => {
    let fail = true;
    const calls = mockServer({
      ...ready([]),
      'POST /api/candidates': (body) =>
        fail
          ? { status: 503, body: { ok: false, code: 'db_error', error: 'MySQL band hai' } }
          : { body: { ok: true, candidate: candidate(body as Partial<Candidate>) } },
    });
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Naya candidate' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Naam \(Zaroori\)/), 'Deepak');
    await user.click(within(dialog).getByRole('button', { name: 'Add Candidate' }));
    expect(await within(dialog).findByText('MySQL band hai')).toBeInTheDocument();
    expect(document.querySelector('.mw-card')).toBeNull();

    fail = false;
    await user.click(within(dialog).getByRole('button', { name: 'Add Candidate' }));
    await waitFor(() => expect(document.querySelector('.mw-card')).toHaveTextContent('Deepak'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const ids = calls.filter((c) => c.route === 'POST /api/candidates').map((c) => (c.body as Candidate).id);
    expect(new Set(ids).size).toBe(1);
  });

  it('drawer sirf badla hua field bhejta hai', async () => {
    const calls = mockServer({
      ...ready([candidate()]),
      'PATCH /api/candidates/c1': (body) => ({
        body: { ok: true, candidate: candidate({ rev: 2, ...(body as { patch: Partial<Candidate> }).patch }) },
      }),
    });
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('heading', { name: 'Vikram Rajput', level: 4 }));
    await user.type(screen.getByLabelText('Rate / Salary'), '900');
    await user.click(screen.getByRole('button', { name: /Save Changes/ }));
    await waitFor(() => expect(calls.at(-1)?.body).toEqual({ patch: { rate: '900' }, by: 'Artificial Anant' }));
  });

  it('galat password par delete nahi hota', async () => {
    mockServer({
      ...ready([candidate()]),
      'POST /api/candidates/c1/delete': () => ({
        status: 403,
        body: { ok: false, code: 'wrong_password', error: 'Password galat hai' },
      }),
    });
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('heading', { name: 'Vikram Rajput', level: 4 }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.type(screen.getByLabelText('Delete password'), 'x');
    await user.click(screen.getByRole('button', { name: /Recycle Bin Mein Bhejo/ }));
    expect(await screen.findByText('Password galat hai')).toBeInTheDocument();
    expect(document.querySelector('.mw-card')).not.toBeNull();
  });
});
