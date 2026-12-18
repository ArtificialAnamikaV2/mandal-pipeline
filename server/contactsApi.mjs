// Candidate record ke rules: naya record banana, field patch karna, purane record saaf karna.
// Is file me database ka koi kaam nahi hai (wo store.mjs me hai).
import crypto from 'node:crypto';

export const STAGE_IDS = ['new', 'visit', 'interview', 'working', 'rejected'];
export const DEFAULT_OWNER = 'Artificial Anant';

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function cleanText(value, max = 255) {
  if (value === null || value === undefined) return '';
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return Array.from(String(value).trim()).slice(0, max).join('');
}

export function cleanName(value) {
  return cleanText(value, 120).replace(/\s+/g, ' ');
}

export function cleanDate(value) {
  const text = cleanText(value, 10);
  if (!text) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(Date.parse(`${text}T00:00:00Z`))) {
    throw new ApiError(400, 'bad_date', 'Date sahi nahi hai (YYYY-MM-DD chahiye).');
  }
  return text;
}

export function normalizeStage(raw) {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'selected') return 'interview';
  if (val === 'left') return 'rejected';
  return STAGE_IDS.includes(val) ? val : 'new';
}

export function isValidId(id) {
  return typeof id === 'string' && /^[\w-]{1,64}$/.test(id);
}

export function newCandidateId(prefix = 'cand') {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(5).toString('hex')}`;
}

/** Phone ke aakhri 10 digit: "+91 98765-43210" aur "9876543210" ek hi number hain. */
export function phoneKey(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
}

function pick(body, keys) {
  for (const key of keys) {
    const value = body?.[key];
    if (value !== undefined && value !== null && String(value).trim() !== '') return value;
  }
  return '';
}

/** POST /api/contacts ka body (name, number, kisneBheja, ...) -> candidate record. */
export function buildApiCandidate(body, note = 'API se contact aaya') {
  const name = cleanName(pick(body, ['name', 'naam']));
  if (!name) return { error: 'name (ya naam) field zaroori hai' };

  const recruiter =
    cleanName(pick(body, ['kisneBheja', 'kisne_bheja', 'sentBy', 'recruiter'])) || DEFAULT_OWNER;
  const currentOwner =
    cleanName(
      pick(body, [
        'kiskoHandoverKiya',
        'kisko_handover_kiya',
        'handoverTo',
        'handover',
        'currentOwner',
        'owner',
      ]),
    ) || recruiter;
  const now = new Date().toISOString();

  return {
    candidate: {
      id: isValidId(body?.id) ? body.id : newCandidateId('cand-api'),
      name,
      phone: cleanText(pick(body, ['number', 'phone', 'mobile', 'mob']), 32),
      trade: cleanText(pick(body, ['trade', 'kaam']), 120),
      recruiter,
      currentOwner,
      stage: 'new',
      clientCompany: '',
      companyContact: '',
      interviewDate: '',
      joiningDate: '',
      rate: cleanText(pick(body, ['rate', 'salary']), 60),
      docs: { aadhaar: false, photo: false, bank: false },
      reason: '',
      followUp: { day7: false, day30: false },
      notes: cleanText(pick(body, ['notes', 'note']), 5000),
      history: [{ at: now, from: null, stage: 'new', by: recruiter, to: currentOwner, note }],
      createdAt: now,
      stageAt: now,
      updatedAt: now,
      archived: false,
      deleted: false,
    },
  };
}

function cleanIso(value, fallback) {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) return fallback;
  return new Date(value).toISOString();
}

function safeDate(value) {
  try {
    return cleanDate(typeof value === 'string' ? value.slice(0, 10) : value);
  } catch {
    return '';
  }
}

/** Backup file ya purane version ke record ko poore, sahi format me lata hai. */
export function normalizeCandidate(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const now = new Date().toISOString();
  const createdAt = cleanIso(raw.createdAt, now);
  const updatedAt = cleanIso(raw.updatedAt, createdAt);
  const stageAt = cleanIso(raw.stageAt, updatedAt);
  const stage = normalizeStage(raw.stage);
  const recruiter = cleanName(raw.recruiter) || DEFAULT_OWNER;
  const currentOwner = cleanName(raw.currentOwner) || recruiter;
  const optional = (key, value) => (value ? { [key]: value } : {});
  const history = (Array.isArray(raw.history) ? raw.history : [])
    .filter((h) => h && typeof h === 'object')
    .slice(0, 500)
    .map((h) => ({
      at: cleanIso(h.at, createdAt),
      from: h.from ? normalizeStage(h.from) : null,
      stage: normalizeStage(h.stage),
      by: cleanName(h.by) || recruiter,
      to: cleanName(h.to) || currentOwner,
      ...optional('client', cleanText(h.client, 120)),
      ...optional('contact', cleanText(h.contact, 120)),
      ...optional('date', safeDate(h.date)),
      ...optional('reason', cleanText(h.reason, 120)),
      ...optional('note', cleanText(h.note, 2000)),
    }));

  return {
    id: isValidId(raw.id) ? raw.id : newCandidateId(),
    name: cleanName(raw.name) || 'Unnamed Candidate',
    phone: cleanText(raw.phone, 32),
    trade: cleanText(raw.trade, 120),
    recruiter,
    currentOwner,
    stage,
    clientCompany: cleanText(raw.clientCompany, 120),
    companyContact: cleanText(raw.companyContact, 120),
    interviewDate: safeDate(raw.interviewDate),
    joiningDate: safeDate(raw.joiningDate),
    rate: cleanText(raw.rate, 60),
    docs: {
      aadhaar: raw.docs?.aadhaar === true,
      photo: raw.docs?.photo === true,
      bank: raw.docs?.bank === true,
    },
    reason: cleanText(raw.reason, 120),
    followUp: { day7: raw.followUp?.day7 === true, day30: raw.followUp?.day30 === true },
    notes: cleanText(raw.notes, 5000),
    history: history.length
      ? history
      : [{ at: createdAt, from: null, stage, by: recruiter, to: currentOwner, note: 'Naya contact add hua' }],
    createdAt,
    stageAt,
    updatedAt,
    archived: raw.archived === true,
    ...(raw.archived === true
      ? { archivedAt: cleanIso(raw.archivedAt, updatedAt), archivedBy: cleanName(raw.archivedBy) || DEFAULT_OWNER }
      : {}),
    deleted: raw.deleted === true,
    ...(raw.deleted === true
      ? { deletedAt: cleanIso(raw.deletedAt, updatedAt), deletedBy: cleanName(raw.deletedBy) || DEFAULT_OWNER }
      : {}),
  };
}

const PATCH_FIELDS = {
  phone: (v) => cleanText(v, 32),
  trade: (v) => cleanText(v, 120),
  clientCompany: (v) => cleanText(v, 120),
  companyContact: (v) => cleanText(v, 120),
  interviewDate: cleanDate,
  joiningDate: cleanDate,
  rate: (v) => cleanText(v, 60),
  reason: (v) => cleanText(v, 120),
  notes: (v) => cleanText(v, 5000),
};

/** Sirf bheje gaye fields badalta hai, taaki do staff ke alag-alag edits ek doosre ko na mitayein. */
export function applyPatch(current, patch, by) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    throw new ApiError(400, 'bad_patch', 'Update ka data sahi nahi hai.');
  }
  const now = new Date().toISOString();
  const next = { ...current, updatedAt: now };

  if (patch.name !== undefined) {
    const name = cleanName(patch.name);
    if (!name) throw new ApiError(400, 'name_required', 'Candidate ka naam zaroori hai.');
    next.name = name;
  }
  for (const [field, clean] of Object.entries(PATCH_FIELDS)) {
    if (patch[field] !== undefined) next[field] = clean(patch[field]);
  }
  for (const key of ['aadhaar', 'photo', 'bank']) {
    if (typeof patch.docs?.[key] === 'boolean') next.docs = { ...next.docs, [key]: patch.docs[key] };
  }
  for (const key of ['day7', 'day30']) {
    if (typeof patch.followUp?.[key] === 'boolean') {
      next.followUp = { ...next.followUp, [key]: patch.followUp[key] };
    }
  }
  if (patch.currentOwner !== undefined) {
    const owner = cleanName(patch.currentOwner);
    if (owner && owner !== current.currentOwner) {
      next.currentOwner = owner;
      next.history = [
        {
          at: now,
          from: current.stage,
          stage: current.stage,
          by: cleanName(by) || current.currentOwner,
          to: owner,
          note: 'Details edit se owner badla',
        },
        ...current.history,
      ];
    }
  }
  return next;
}

const FIELD_LABELS = {
  name: 'Naam',
  phone: 'Phone',
  trade: 'Trade',
  rate: 'Rate',
  clientCompany: 'Client company',
  companyContact: 'Company contact',
  interviewDate: 'Interview date',
  joiningDate: 'Joining date',
  reason: 'Reason',
  notes: 'Notes',
};
const CHECK_LABELS = {
  docs: { aadhaar: 'Aadhaar', photo: 'Photo', bank: 'Bank details' },
  followUp: { day7: '7-din follow-up call', day30: '30-din follow-up call' },
};

/** Edit me asal me kya badla, staff history ke liye ek line me. Owner ka badlaav card ki history me hota hai. */
export function describeEdit(before, after) {
  const parts = [];
  for (const [group, labels] of Object.entries(CHECK_LABELS)) {
    for (const [key, label] of Object.entries(labels)) {
      if (before[group][key] !== after[group][key]) {
        parts.push(after[group][key] ? `${label} ho gaya` : `${label} ka tick hataya`);
      }
    }
  }
  for (const [key, label] of Object.entries(FIELD_LABELS)) {
    if (before[key] === after[key]) continue;
    const value = Array.from(after[key]);
    const short = value.length > 60 ? `${value.slice(0, 60).join('')}…` : after[key];
    parts.push(short ? `${label}: ${short}` : `${label} khaali kiya`);
  }
  return parts.join(' · ');
}

export function applyHandover(current, input, today) {
  const stage = input?.targetStage;
  const by = cleanName(input?.by);
  const to = cleanName(input?.to);
  if (!STAGE_IDS.includes(stage)) throw new ApiError(400, 'bad_stage', 'Stage sahi nahi hai.');
  if (!by || !to) {
    throw new ApiError(400, 'names_required', 'Kisne aur kisko handover kiya, dono naam zaroori hain.');
  }
  const client = cleanText(input.client, 120);
  const contact = cleanText(input.contact, 120);
  const reason = cleanText(input.reason, 120);
  const note = cleanText(input.note, 2000);
  const date = cleanDate(input.date);
  if (stage === 'interview' && !client) {
    throw new ApiError(400, 'client_required', 'Interview ke liye Client company ka naam zaroori hai.');
  }
  if (input.expectedOwner && cleanName(input.expectedOwner).toLowerCase() !== current.currentOwner.toLowerCase()) {
    throw new ApiError(409, 'owner_changed', `Ye card ab ${current.currentOwner} ke paas hai. Aap ise handover nahi kar sakte.`);
  }
  if (input.expectedStage && input.expectedStage !== current.stage) {
    throw new ApiError(
      409,
      'stage_changed',
      'Is card ka stage abhi kisi aur ne badal diya. Naya stage dekh kar dobara karo.',
    );
  }

  const now = new Date().toISOString();
  const next = { ...current, stage, currentOwner: to, updatedAt: now };
  // Sirf owner badla ho to "2+ din se ruka" ki ginti dobara shuru nahi honi chahiye.
  if (stage !== current.stage) next.stageAt = now;

  let entryDate = '';
  if (stage === 'interview') {
    next.clientCompany = client;
    if (contact) next.companyContact = contact;
    if (date) next.interviewDate = date;
    entryDate = next.interviewDate;
  } else if (stage === 'working') {
    if (client) next.clientCompany = client;
    const joining = date || current.joiningDate || today;
    if (joining !== current.joiningDate) next.followUp = { day7: false, day30: false };
    next.joiningDate = joining;
    entryDate = joining;
  } else if (stage === 'rejected' && reason) {
    next.reason = reason;
  }
  // Board par wapas aane wala card archive me nahi reh sakta.
  if (stage !== 'working' && stage !== 'rejected' && next.archived) {
    next.archived = false;
    delete next.archivedAt;
    delete next.archivedBy;
  }

  const usesCompany = stage === 'interview' || stage === 'working';
  next.history = [
    {
      at: now,
      from: current.stage,
      stage,
      by,
      to,
      ...(usesCompany && client ? { client } : {}),
      ...(stage === 'interview' && contact ? { contact } : {}),
      ...(entryDate ? { date: entryDate } : {}),
      ...(stage === 'rejected' && reason ? { reason } : {}),
      ...(note ? { note } : {}),
    },
    ...current.history,
  ];
  return next;
}
