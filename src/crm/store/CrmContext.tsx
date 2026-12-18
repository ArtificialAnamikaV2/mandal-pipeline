import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  diffDaysFromToday,
  downloadFile,
  playTactileSound,
  todayIso,
  useSkeuoTheme,
  type ToastItem,
} from '../../kit';
import {
  DEFAULT_PREFS,
  DEFAULT_STAGES,
  DEFAULT_USER,
  SEED_ACTIVITY_HEATMAP,
  SEED_LOSS_REASONS,
  SEED_WIN_REASONS,
  createSeedState,
} from '../data/seed';
import type { Tone } from '../../kit';
import type {
  ActivityItem,
  CalendarEvent,
  Company,
  Contact,
  CrmModalPayload,
  CrmModalType,
  CrmPrefs,
  CrmViewId,
  DashboardWidgetId,
  Deal,
  DealNote,
  DealStageId,
  EmailMessage,
  EmailThread,
  NotificationItem,
  PersistedCrmState,
  PipelineStage,
  Quote,
  QuoteLineItem,
  ReasonStat,
  Task,
  TeamMember,
  UserProfile,
} from '../types';

export const CRM_STORAGE_KEY = 'folio-crm-state-v1';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const VALID_STAGE_IDS: readonly DealStageId[] = [
  'lead',
  'qualified',
  'proposal',
  'negotiation',
  'won',
  'lost',
];
const VALID_PRIORITIES: readonly Deal['priority'][] = ['High', 'Medium', 'Low'];
const VALID_CONTACT_STATUSES: readonly Contact['status'][] = [
  'Lead',
  'Prospect',
  'Customer',
  'Churned',
];
const VALID_COMPANY_TIERS: readonly Company['tier'][] = [
  'Enterprise',
  'Growth',
  'Starter',
];
const VALID_TASK_TYPES: readonly Task['type'][] = [
  'call',
  'email',
  'meeting',
  'todo',
];
const VALID_EVENT_TYPES: readonly CalendarEvent['type'][] = [
  'meeting',
  'call',
  'demo',
  'internal',
];
const VALID_THREAD_LABELS: readonly EmailThread['label'][] = [
  'Deal',
  'Customer',
  'Follow-up',
];
const VALID_QUOTE_STATUSES: readonly Quote['status'][] = [
  'Draft',
  'Sent',
  'Accepted',
  'Declined',
];
const VALID_NOTE_KINDS: readonly DealNote['kind'][] = [
  'note',
  'call',
  'email',
  'meeting',
];
const VALID_TONES: readonly Tone[] = [
  'default',
  'accent',
  'green',
  'red',
  'amber',
  'navy',
  'blue',
  'plum',
  'brass',
  'slate',
];
const VALID_VIEW_IDS: readonly CrmViewId[] = [
  'dashboard',
  'pipeline',
  'inbox',
  'contacts',
  'companies',
  'tasks',
  'calendar',
  'quotes',
  'reports',
  'settings',
  'kit-studio',
];
const VALID_WIDGET_IDS: readonly DashboardWidgetId[] = [
  'notes',
  'kpis',
  'revenue',
  'quota',
  'stages',
  'closing',
  'agenda',
  'tasks',
  'sources',
  'leaders',
  'activity',
];
const VALID_WEEK_STARTS: readonly CrmPrefs['weekStart'][] = ['Monday', 'Sunday'];

function strOr(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function nonEmptyStrOr(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 ? value : fallback;
}

function isoDateOr(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
}

function numOr(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function enumOr<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function nullableIdOr(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

const SEED_WON_BY_OWNER: Map<string, number> = (() => {
  const map = new Map<string, number>();
  const seed = createSeedState();
  for (const deal of seed.deals) {
    if (deal.stage === 'won') {
      map.set(deal.owner, (map.get(deal.owner) ?? 0) + deal.value);
    }
  }
  return map;
})();

function validateAndHydrateState(raw: unknown): PersistedCrmState | null {
  if (!isRecord(raw)) return null;
  if (
    !isRecord(raw.user) ||
    !Array.isArray(raw.stages) ||
    !Array.isArray(raw.deals) ||
    !Array.isArray(raw.contacts) ||
    !Array.isArray(raw.companies) ||
    !Array.isArray(raw.tasks) ||
    !Array.isArray(raw.events) ||
    !Array.isArray(raw.threads) ||
    !Array.isArray(raw.quotes)
  ) {
    return null;
  }

  const fallback = createSeedState();
  const today = todayIso();
  const now = Date.now();

  const user: UserProfile = {
    id: nonEmptyStrOr(raw.user.id, DEFAULT_USER.id),
    name: nonEmptyStrOr(raw.user.name, DEFAULT_USER.name),
    first: nonEmptyStrOr(raw.user.first, DEFAULT_USER.first),
    role: nonEmptyStrOr(raw.user.role, DEFAULT_USER.role),
    email: strOr(raw.user.email, DEFAULT_USER.email),
    phone: strOr(raw.user.phone, DEFAULT_USER.phone),
    team: nonEmptyStrOr(raw.user.team, DEFAULT_USER.team),
    location: strOr(raw.user.location, DEFAULT_USER.location),
    timezone: nonEmptyStrOr(raw.user.timezone, DEFAULT_USER.timezone),
  };

  const stageById = new Map<DealStageId, PipelineStage>();
  for (const s of raw.stages) {
    if (!isRecord(s)) continue;
    if (
      typeof s.id === 'string' &&
      (VALID_STAGE_IDS as readonly string[]).includes(s.id)
    ) {
      const id = s.id as DealStageId;
      if (stageById.has(id)) continue;
      const def = DEFAULT_STAGES.find((d) => d.id === id)!;
      const prob =
        id === 'won'
          ? 100
          : id === 'lost'
            ? 0
            : Math.max(0, Math.min(100, Math.round(numOr(s.prob, def.prob))));
      stageById.set(id, {
        id,
        label: nonEmptyStrOr(s.label, def.label),
        prob,
        tone: enumOr(s.tone, VALID_TONES, def.tone),
      });
    }
  }
  const stages: PipelineStage[] =
    stageById.size === DEFAULT_STAGES.length
      ? Array.from(stageById.values())
      : fallback.stages;

  const team: TeamMember[] = Array.isArray(raw.team)
    ? raw.team.filter(isRecord).map((m, idx) => ({
        id: nonEmptyStrOr(m.id, `tm-hydrated-${idx + 1}`),
        name: nonEmptyStrOr(m.name, 'Team Member'),
        role: nonEmptyStrOr(m.role, 'Account Executive'),
        quota: Math.max(0, numOr(m.quota, 140000)),
        won: Math.max(0, numOr(m.won, 0)),
        calls: Math.max(0, numOr(m.calls, 0)),
        meetings: Math.max(0, numOr(m.meetings, 0)),
      }))
    : fallback.team;

  const deals: Deal[] = raw.deals.filter(isRecord).map((d, idx) => {
    const stage = enumOr(d.stage, VALID_STAGE_IDS, 'lead');
    const lostReason =
      stage === 'lost' && typeof d.lostReason === 'string' && d.lostReason.trim()
        ? d.lostReason.trim()
        : undefined;
    return {
      id: nonEmptyStrOr(d.id, `dl-hydrated-${idx + 1}`),
      name: nonEmptyStrOr(d.name, 'Untitled Deal'),
      company: strOr(d.company, ''),
      contact: nullableIdOr(d.contact),
      value: Math.max(0, numOr(d.value, 0)),
      stage,
      owner: nonEmptyStrOr(d.owner, user.name),
      close: isoDateOr(d.close, today),
      created: isoDateOr(d.created, today),
      source: nonEmptyStrOr(d.source, 'Inbound'),
      priority: enumOr(d.priority, VALID_PRIORITIES, 'Medium'),
      next: strOr(d.next, 'Schedule follow-up call'),
      ...(lostReason ? { lostReason } : {}),
    };
  });

  const dealNotes: Record<string, DealNote[]> = {};
  if (isRecord(raw.dealNotes)) {
    for (const [dealId, list] of Object.entries(raw.dealNotes)) {
      if (!Array.isArray(list)) continue;
      dealNotes[dealId] = list.filter(isRecord).map((n, idx) => ({
        id: nonEmptyStrOr(n.id, `dn-hydrated-${idx + 1}`),
        kind: enumOr(n.kind, VALID_NOTE_KINDS, 'note'),
        text: strOr(n.text, ''),
        at: numOr(n.at, now),
        by: nonEmptyStrOr(n.by, user.name),
      }));
    }
  } else {
    Object.assign(dealNotes, fallback.dealNotes);
  }

  const contacts: Contact[] = raw.contacts.filter(isRecord).map((c, idx) => ({
    id: nonEmptyStrOr(c.id, `ct-hydrated-${idx + 1}`),
    name: nonEmptyStrOr(c.name, 'Unnamed Contact'),
    title: strOr(c.title, ''),
    company: strOr(c.company, ''),
    email: strOr(c.email, ''),
    phone: strOr(c.phone, ''),
    status: enumOr(c.status, VALID_CONTACT_STATUSES, 'Lead'),
    score: Math.max(0, Math.min(100, Math.round(numOr(c.score, 50)))),
    owner: nonEmptyStrOr(c.owner, user.name),
    lastTouch: isoDateOr(c.lastTouch, today),
    tags: Array.isArray(c.tags)
      ? c.tags.filter((t): t is string => typeof t === 'string')
      : [],
    starred: Boolean(c.starred),
    city: strOr(c.city, ''),
  }));

  const companies: Company[] = raw.companies.filter(isRecord).map((co, idx) => ({
    id: nonEmptyStrOr(co.id, `co-hydrated-${idx + 1}`),
    name: nonEmptyStrOr(co.name, 'Unnamed Company'),
    industry: strOr(co.industry, 'General'),
    size: strOr(co.size, '1-50'),
    city: strOr(co.city, ''),
    website: strOr(co.website, ''),
    revenue: Math.max(0, numOr(co.revenue, 0)),
    health: Math.max(0, Math.min(100, Math.round(numOr(co.health, 75)))),
    tier: enumOr(co.tier, VALID_COMPANY_TIERS, 'Growth'),
    owner: nonEmptyStrOr(co.owner, user.name),
    since: isoDateOr(co.since, today),
  }));

  const tasks: Task[] = raw.tasks.filter(isRecord).map((t, idx) => ({
    id: nonEmptyStrOr(t.id, `ts-hydrated-${idx + 1}`),
    title: nonEmptyStrOr(t.title, 'Untitled Task'),
    type: enumOr(t.type, VALID_TASK_TYPES, 'todo'),
    due: isoDateOr(t.due, today),
    time: nonEmptyStrOr(t.time, '10:00'),
    priority: enumOr(t.priority, VALID_PRIORITIES, 'Medium'),
    done: Boolean(t.done),
    deal: nullableIdOr(t.deal),
    contact: nullableIdOr(t.contact),
    owner: nonEmptyStrOr(t.owner, user.name),
  }));

  const events: CalendarEvent[] = raw.events.filter(isRecord).map((ev, idx) => ({
    id: nonEmptyStrOr(ev.id, `ev-hydrated-${idx + 1}`),
    title: nonEmptyStrOr(ev.title, 'Untitled Event'),
    date: isoDateOr(ev.date, today),
    start: nonEmptyStrOr(ev.start, '10:00'),
    end: nonEmptyStrOr(ev.end, '11:00'),
    type: enumOr(ev.type, VALID_EVENT_TYPES, 'meeting'),
    with: strOr(ev.with, ''),
    where: strOr(ev.where, ''),
    deal: nullableIdOr(ev.deal),
  }));

  const threads: EmailThread[] = raw.threads.filter(isRecord).map((th, idx) => {
    const messages: EmailMessage[] = Array.isArray(th.messages)
      ? th.messages.filter(isRecord).map((m, mIdx) => ({
          id: nonEmptyStrOr(m.id, `msg-hydrated-${idx + 1}-${mIdx + 1}`),
          from: m.from === 'me' || m.from === 'them' ? m.from : 'them',
          text: strOr(m.text, ''),
          at: numOr(m.at, now),
        }))
      : [];
    return {
      id: nonEmptyStrOr(th.id, `th-hydrated-${idx + 1}`),
      contact: strOr(th.contact, ''),
      subject: nonEmptyStrOr(th.subject, '(No subject)'),
      unread: Boolean(th.unread),
      starred: Boolean(th.starred),
      label: enumOr(th.label, VALID_THREAD_LABELS, 'Follow-up'),
      deal: nullableIdOr(th.deal),
      at: numOr(th.at, now),
      typing: false,
      messages,
    };
  });

  const quotes: Quote[] = raw.quotes.filter(isRecord).map((q, idx) => {
    const items: QuoteLineItem[] = Array.isArray(q.items)
      ? q.items.filter(isRecord).map((it) => ({
          desc: nonEmptyStrOr(it.desc, 'Line item'),
          qty: Math.max(1, numOr(it.qty, 1)),
          price: Math.max(0, numOr(it.price, 0)),
        }))
      : [];
    return {
      id: nonEmptyStrOr(q.id, `qt-hydrated-${idx + 1}`),
      number: nonEmptyStrOr(
        q.number,
        `QT-${new Date().getFullYear()}-${101 + idx}`,
      ),
      deal: strOr(q.deal, ''),
      company: strOr(q.company, ''),
      contact: nullableIdOr(q.contact),
      status: enumOr(q.status, VALID_QUOTE_STATUSES, 'Draft'),
      issued: isoDateOr(q.issued, today),
      expires: isoDateOr(q.expires, today),
      discount: Math.max(0, Math.min(90, numOr(q.discount, 0))),
      items,
    };
  });

  const activities: ActivityItem[] = Array.isArray(raw.activities)
    ? raw.activities.filter(isRecord).map((a, idx) => {
        const amount =
          a.amount !== undefined && a.amount !== null
            ? numOr(a.amount, Number.NaN)
            : Number.NaN;
        return {
          id: nonEmptyStrOr(a.id, `act-hydrated-${idx + 1}`),
          who: nonEmptyStrOr(a.who, user.name),
          verb: nonEmptyStrOr(a.verb, 'updated'),
          what: strOr(a.what, ''),
          tone: enumOr(a.tone, VALID_TONES, 'slate'),
          icon: nonEmptyStrOr(a.icon, 'note'),
          at: numOr(a.at, now),
          ...(Number.isFinite(amount) ? { amount } : {}),
        };
      })
    : fallback.activities;

  const notifications: NotificationItem[] = Array.isArray(raw.notifications)
    ? raw.notifications.filter(isRecord).map((n, idx) => {
        const targetView =
          typeof n.targetView === 'string' &&
          (VALID_VIEW_IDS as readonly string[]).includes(n.targetView)
            ? (n.targetView as CrmViewId)
            : undefined;
        return {
          id: nonEmptyStrOr(n.id, `nt-hydrated-${idx + 1}`),
          icon: nonEmptyStrOr(n.icon, 'bell'),
          title: nonEmptyStrOr(n.title, 'Notification'),
          body: strOr(n.body, ''),
          at: numOr(n.at, now),
          read: Boolean(n.read),
          ...(targetView ? { targetView } : {}),
        };
      })
    : fallback.notifications;

  const rawPrefs = isRecord(raw.prefs) ? raw.prefs : {};
  const hiddenWidgets = Array.isArray(rawPrefs.hiddenWidgets)
    ? rawPrefs.hiddenWidgets.filter(
        (w): w is DashboardWidgetId =>
          typeof w === 'string' &&
          (VALID_WIDGET_IDS as readonly string[]).includes(w),
      )
    : DEFAULT_PREFS.hiddenWidgets;
  const rottingDaysNum = numOr(rawPrefs.rottingDays, DEFAULT_PREFS.rottingDays);
  const prefs: CrmPrefs = {
    notifyDeals:
      typeof rawPrefs.notifyDeals === 'boolean'
        ? rawPrefs.notifyDeals
        : DEFAULT_PREFS.notifyDeals,
    notifyMentions:
      typeof rawPrefs.notifyMentions === 'boolean'
        ? rawPrefs.notifyMentions
        : DEFAULT_PREFS.notifyMentions,
    notifyTasks:
      typeof rawPrefs.notifyTasks === 'boolean'
        ? rawPrefs.notifyTasks
        : DEFAULT_PREFS.notifyTasks,
    dailyDigest:
      typeof rawPrefs.dailyDigest === 'boolean'
        ? rawPrefs.dailyDigest
        : DEFAULT_PREFS.dailyDigest,
    weeklyReport:
      typeof rawPrefs.weeklyReport === 'boolean'
        ? rawPrefs.weeklyReport
        : DEFAULT_PREFS.weeklyReport,
    autoAssign:
      typeof rawPrefs.autoAssign === 'boolean'
        ? rawPrefs.autoAssign
        : DEFAULT_PREFS.autoAssign,
    rottingDays: rottingDaysNum > 0 ? rottingDaysNum : DEFAULT_PREFS.rottingDays,
    fiscalStart: nonEmptyStrOr(rawPrefs.fiscalStart, DEFAULT_PREFS.fiscalStart),
    weekStart: enumOr(
      rawPrefs.weekStart,
      VALID_WEEK_STARTS,
      DEFAULT_PREFS.weekStart,
    ),
    hiddenWidgets,
  };

  return {
    version: 1,
    user,
    team,
    stages,
    deals,
    dealNotes,
    contacts,
    companies,
    tasks,
    events,
    threads,
    quotes,
    activities,
    notifications,
    prefs,
    signedOut: Boolean(raw.signedOut),
  };
}

function loadInitialState(): PersistedCrmState {
  if (typeof window === 'undefined') return createSeedState();
  try {
    const raw = window.localStorage.getItem(CRM_STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed: unknown = JSON.parse(raw);
    return validateAndHydrateState(parsed) ?? createSeedState();
  } catch {
    return createSeedState();
  }
}

export interface CrmModalState {
  type: CrmModalType;
  payload?: CrmModalPayload;
}

export type DealInput = Omit<Deal, 'id' | 'created'> & {
  id?: string;
  created?: string;
};
export type ContactInput = Omit<Contact, 'id'> & { id?: string };
export type CompanyInput = Omit<Company, 'id'> & { id?: string };
export type TaskInput = Omit<Task, 'id'> & { id?: string };
export type EventInput = Omit<CalendarEvent, 'id'> & { id?: string };
export type QuoteInput = Omit<Quote, 'id' | 'number'> & {
  id?: string;
  number?: string;
};

export interface CrmContextValue {
  // Persisted entities
  user: UserProfile;
  team: TeamMember[];
  stages: PipelineStage[];
  deals: Deal[];
  dealNotes: Record<string, DealNote[]>;
  contacts: Contact[];
  companies: Company[];
  tasks: Task[];
  events: CalendarEvent[];
  threads: EmailThread[];
  quotes: Quote[];
  activities: ActivityItem[];
  notifications: NotificationItem[];
  prefs: CrmPrefs;
  signedOut: boolean;
  winReasons: ReasonStat[];
  lossReasons: ReasonStat[];
  activityHeatmap: number[][];

  // Ephemeral UI state
  view: CrmViewId;
  params: Record<string, string>;
  modal: CrmModalState | null;
  activeDealId: string | null;
  activeContactId: string | null;
  activeCompanyKey: string | null;
  paletteOpen: boolean;
  introKey: number;
  toasts: ToastItem[];

  // Navigation & overlays
  go: (view: CrmViewId, params?: Record<string, string>) => void;
  openModal: (type: CrmModalType, payload?: CrmModalPayload) => void;
  closeModal: () => void;
  openDeal: (id: string | null) => void;
  openContact: (id: string | null) => void;
  openCompany: (companyIdOrName: string | null) => void;
  setPaletteOpen: (open: boolean) => void;
  openPalette: () => void;

  // Profile & Team
  saveUser: (patch: Partial<UserProfile>) => void;
  inviteMember: (input: { name: string; role: string; quota?: number }) => void;

  // Deals
  saveDeal: (input: DealInput) => Deal;
  moveDeal: (id: string, nextStage: DealStageId, lostReason?: string) => void;
  removeDeal: (id: string) => void;
  addDealNote: (dealId: string, kind: DealNote['kind'], text: string) => void;
  isDealRotting: (deal: Deal) => boolean;

  // Contacts
  saveContact: (input: ContactInput) => Contact;
  removeContacts: (ids: string[]) => void;
  toggleStar: (id: string) => void;
  touchContact: (id: string) => void;

  // Companies
  saveCompany: (input: CompanyInput) => Company;
  removeCompany: (id: string) => void;

  // Tasks
  saveTask: (input: TaskInput) => Task;
  toggleTask: (id: string) => void;
  removeTask: (id: string) => void;

  // Events
  saveEvent: (input: EventInput) => CalendarEvent;
  removeEvent: (id: string) => void;

  // Inbox
  markThread: (id: string, unread: boolean) => void;
  toggleThreadStar: (id: string) => void;
  archiveThread: (id: string) => void;
  sendReply: (threadId: string, text: string) => void;
  composeThread: (input: {
    contactId: string;
    subject: string;
    body: string;
    label?: EmailThread['label'];
    dealId?: string | null;
  }) => EmailThread;

  // Quotes
  saveQuote: (input: QuoteInput) => Quote;
  setQuoteStatus: (id: string, status: Quote['status']) => void;
  removeQuote: (id: string) => void;

  // Notifications & Pipeline Stages & Prefs
  markAllRead: () => void;
  readNote: (id: string) => void;
  clearNotes: () => void;
  updateStageProb: (stageId: DealStageId, prob: number) => void;
  setPrefs: (
    patch: Partial<CrmPrefs> | ((prev: CrmPrefs) => CrmPrefs),
  ) => void;

  // Toasts & Session
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  signOut: () => void;
  signIn: () => void;
  replayIntro: () => void;
  resetDemo: () => void;
  exportAllJson: () => void;
}

const CrmContext = createContext<CrmContextValue | null>(null);

export function CrmProvider({ children }: { children: ReactNode }) {
  const { soundEnabled, formatCompactMoney } = useSkeuoTheme();

  const [state, setState] = useState<PersistedCrmState>(loadInitialState);
  const [view, setView] = useState<CrmViewId>('dashboard');
  const [params, setParams] = useState<Record<string, string>>({});
  const [modal, setModal] = useState<CrmModalState | null>(null);
  const [activeDealId, setActiveDealId] = useState<string | null>(null);
  const [activeContactId, setActiveContactId] = useState<string | null>(null);
  const [activeCompanyKey, setActiveCompanyKey] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [introKey, setIntroKey] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const stateRef = useRef<PersistedCrmState>(state);
  const toastTimersRef = useRef<Map<string, number>>(new Map());
  const replyTimersRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const commitState = useCallback((next: PersistedCrmState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  // Persist CRM state to localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(CRM_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota or storage restriction errors
    }
  }, [state]);

  // Cleanup timers on unmount
  useEffect(() => {
    const toastTimers = toastTimersRef.current;
    const replyTimers = replyTimersRef.current;
    return () => {
      toastTimers.forEach((id) => window.clearTimeout(id));
      toastTimers.clear();
      replyTimers.forEach((id) => window.clearTimeout(id));
      replyTimers.clear();
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    const existing = toastTimersRef.current.get(id);
    if (existing !== undefined) {
      window.clearTimeout(existing);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = makeId('toast');
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      const timer = window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
        toastTimersRef.current.delete(id);
      }, 4800);
      toastTimersRef.current.set(id, timer);
    },
    [],
  );

  // Navigation & overlays
  const go = useCallback(
    (nextView: CrmViewId, nextParams: Record<string, string> = {}) => {
      setView(nextView);
      setParams(nextParams);
    },
    [],
  );

  const openModal = useCallback(
    (type: CrmModalType, payload?: CrmModalPayload) => {
      setModal({ type, payload });
    },
    [],
  );

  const closeModal = useCallback(() => {
    setModal(null);
  }, []);

  const openDeal = useCallback((id: string | null) => {
    setActiveDealId(id);
    if (id) {
      setActiveContactId(null);
      setActiveCompanyKey(null);
    }
  }, []);

  const openContact = useCallback((id: string | null) => {
    setActiveContactId(id);
    if (id) {
      setActiveDealId(null);
      setActiveCompanyKey(null);
    }
  }, []);

  const openCompany = useCallback((companyIdOrName: string | null) => {
    setActiveCompanyKey(companyIdOrName);
    if (companyIdOrName) {
      setActiveDealId(null);
      setActiveContactId(null);
    }
  }, []);

  const openPalette = useCallback(() => {
    setPaletteOpen(true);
  }, []);

  // Profile & Team
  const saveUser = useCallback(
    (patch: Partial<UserProfile>) => {
      const prev = stateRef.current;
      const nextName = patch.name ?? prev.user.name;
      const derivedFirst =
        patch.first ?? (nextName.trim().split(/\s+/)[0] || prev.user.first);
      commitState({
        ...prev,
        user: { ...prev.user, ...patch, first: derivedFirst },
      });
      playTactileSound('click', soundEnabled);
      pushToast({ title: 'Profile updated', body: 'Saved to your Folio desk.' });
    },
    [commitState, soundEnabled, pushToast],
  );

  const inviteMember = useCallback(
    (input: { name: string; role: string; quota?: number }) => {
      const cleanName = input.name.trim();
      if (!cleanName) return;
      const prev = stateRef.current;
      const newMember: TeamMember = {
        id: makeId('tm'),
        name: cleanName,
        role: input.role.trim() || 'Account Executive',
        quota: Math.max(25000, Number(input.quota) || 140000),
        won: 0,
        calls: 0,
        meetings: 0,
      };
      commitState({
        ...prev,
        team: [...prev.team, newMember],
        activities: [
          {
            id: makeId('act'),
            who: prev.user.name,
            verb: 'invited',
            what: `${newMember.name} (${newMember.role})`,
            tone: 'accent',
            icon: 'user',
            at: Date.now(),
          },
          ...prev.activities,
        ],
      });
      playTactileSound('chime', soundEnabled);
      pushToast({
        title: 'Team member invited',
        body: `${newMember.name} joined ${newMember.role}.`,
      });
    },
    [commitState, soundEnabled, pushToast],
  );

  // Deals
  const isDealRotting = useCallback(
    (deal: Deal): boolean => {
      if (deal.stage === 'won' || deal.stage === 'lost') return false;
      const ageDays = -diffDaysFromToday(deal.created);
      return ageDays > state.prefs.rottingDays;
    },
    [state.prefs.rottingDays],
  );

  const saveDeal = useCallback(
    (input: DealInput): Deal => {
      const prev = stateRef.current;
      const isEdit = Boolean(input.id);
      const saved: Deal = {
        id: input.id ?? makeId('dl'),
        name: input.name.trim(),
        company: input.company.trim(),
        contact: input.contact ?? null,
        value: Math.max(0, Number(input.value) || 0),
        stage: input.stage,
        owner: input.owner.trim() || prev.user.name,
        close: input.close || todayIso(),
        created: input.created || todayIso(),
        source: input.source || 'Inbound',
        priority: input.priority || 'Medium',
        next: input.next.trim() || 'Schedule follow-up call',
        ...(input.lostReason ? { lostReason: input.lostReason } : {}),
      };

      const exists = prev.deals.some((d) => d.id === saved.id);
      const deals = exists
        ? prev.deals.map((d) => (d.id === saved.id ? saved : d))
        : [saved, ...prev.deals];

      const activities = exists
        ? prev.activities
        : [
            {
              id: makeId('act'),
              who: prev.user.name,
              verb: 'created deal',
              what: saved.name,
              tone: 'accent' as const,
              icon: 'briefcase',
              at: Date.now(),
              amount: saved.value,
            },
            ...prev.activities,
          ];

      commitState({ ...prev, deals, activities });

      playTactileSound('click', soundEnabled);
      pushToast({
        title: isEdit ? 'Deal updated' : 'Deal added to pipeline',
        body: `${saved.name} · ${formatCompactMoney(saved.value)}`,
      });
      return saved;
    },
    [commitState, soundEnabled, pushToast, formatCompactMoney],
  );

  const moveDeal = useCallback(
    (id: string, nextStage: DealStageId, lostReason?: string) => {
      const prev = stateRef.current;
      const existing = prev.deals.find((d) => d.id === id);
      if (!existing) return;
      if (
        existing.stage === nextStage &&
        (nextStage !== 'lost' || existing.lostReason === lostReason)
      ) {
        return;
      }

      const prevStage = existing.stage;
      const prevReason = existing.lostReason;

      const updated: Deal = {
        ...existing,
        stage: nextStage,
        lostReason:
          nextStage === 'lost'
            ? (lostReason?.trim() || existing.lostReason || 'Other')
            : undefined,
      };

      const deals = prev.deals.map((d) => (d.id === id ? updated : d));
      const stageMeta = prev.stages.find((s) => s.id === nextStage);
      const stageLabel = stageMeta?.label ?? nextStage;

      let activities = prev.activities;
      let notifications = prev.notifications;

      if (nextStage === 'won') {
        activities = [
          {
            id: makeId('act'),
            who: updated.owner,
            verb: 'closed won',
            what: updated.name,
            tone: 'green',
            icon: 'trophy',
            at: Date.now(),
            amount: updated.value,
          },
          ...prev.activities,
        ];
        if (prev.prefs.notifyDeals) {
          notifications = [
            {
              id: makeId('nt'),
              icon: 'trophy',
              title: `Deal won · ${updated.company}`,
              body: `${updated.name} closed at ${formatCompactMoney(updated.value)}.`,
              at: Date.now(),
              read: false,
              targetView: 'pipeline',
            },
            ...prev.notifications,
          ];
        }
      } else if (nextStage === 'lost') {
        activities = [
          {
            id: makeId('act'),
            who: updated.owner,
            verb: 'marked closed lost',
            what: updated.name,
            tone: 'red',
            icon: 'alert',
            at: Date.now(),
            amount: updated.value,
          },
          ...prev.activities,
        ];
      } else {
        activities = [
          {
            id: makeId('act'),
            who: prev.user.name,
            verb: `moved to ${stageLabel}`,
            what: updated.name,
            tone: stageMeta?.tone ?? 'accent',
            icon: 'arrow',
            at: Date.now(),
            amount: updated.value,
          },
          ...prev.activities,
        ];
      }

      commitState({ ...prev, deals, activities, notifications });

      playTactileSound(nextStage === 'won' ? 'stamp' : 'paper', soundEnabled);
      pushToast({
        title:
          nextStage === 'won'
            ? 'Deal marked Closed won'
            : nextStage === 'lost'
              ? 'Deal marked Closed lost'
              : 'Stage updated',
        body: existing.name,
        tone: nextStage === 'lost' ? 'red' : 'default',
        action: {
          label: 'Undo',
          fn: () => {
            const curr = stateRef.current;
            commitState({
              ...curr,
              deals: curr.deals.map((d) =>
                d.id === existing.id
                  ? { ...d, stage: prevStage, lostReason: prevReason }
                  : d,
              ),
            });
          },
        },
      });
    },
    [commitState, soundEnabled, pushToast, formatCompactMoney],
  );

  const removeDeal = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      const target = prev.deals.find((d) => d.id === id);
      if (!target) return;

      const nextDealNotes = { ...prev.dealNotes };
      delete nextDealNotes[id];

      commitState({
        ...prev,
        deals: prev.deals.filter((d) => d.id !== id),
        dealNotes: nextDealNotes,
        tasks: prev.tasks.map((t) => (t.deal === id ? { ...t, deal: null } : t)),
        events: prev.events.map((ev) =>
          ev.deal === id ? { ...ev, deal: null } : ev,
        ),
        threads: prev.threads.map((th) =>
          th.deal === id ? { ...th, deal: null } : th,
        ),
        quotes: prev.quotes.filter((q) => q.deal !== id),
      });

      if (activeDealId === id) {
        setActiveDealId(null);
      }

      playTactileSound('paper', soundEnabled);
      pushToast({
        title: 'Deal deleted',
        body: target.name,
        tone: 'red',
        action: {
          label: 'Undo',
          fn: () => commitState(prev),
        },
      });
    },
    [commitState, activeDealId, soundEnabled, pushToast],
  );

  const addDealNote = useCallback(
    (dealId: string, kind: DealNote['kind'], text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const prev = stateRef.current;
      const entry: DealNote = {
        id: makeId('dn'),
        kind,
        text: clean,
        at: Date.now(),
        by: prev.user.name,
      };
      const existing = prev.dealNotes[dealId] ?? [];
      const deal = prev.deals.find((d) => d.id === dealId);
      commitState({
        ...prev,
        dealNotes: {
          ...prev.dealNotes,
          [dealId]: [entry, ...existing],
        },
        activities: deal
          ? [
              {
                id: makeId('act'),
                who: prev.user.name,
                verb: `logged ${kind} on`,
                what: deal.name,
                tone: 'slate',
                icon: 'note',
                at: Date.now(),
              },
              ...prev.activities,
            ]
          : prev.activities,
      });
      playTactileSound('tick', soundEnabled);
    },
    [commitState, soundEnabled],
  );

  // Contacts
  const saveContact = useCallback(
    (input: ContactInput): Contact => {
      const prev = stateRef.current;
      const isEdit = Boolean(input.id);
      const saved: Contact = {
        id: input.id ?? makeId('ct'),
        name: input.name.trim(),
        title: input.title.trim(),
        company: input.company.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        status: input.status,
        score: Math.max(0, Math.min(100, Number(input.score) || 50)),
        owner: input.owner.trim() || prev.user.name,
        lastTouch: input.lastTouch || todayIso(),
        tags: input.tags,
        starred: Boolean(input.starred),
        city: input.city.trim(),
      };

      const exists = prev.contacts.some((c) => c.id === saved.id);
      commitState({
        ...prev,
        contacts: exists
          ? prev.contacts.map((c) => (c.id === saved.id ? saved : c))
          : [saved, ...prev.contacts],
      });

      playTactileSound('click', soundEnabled);
      pushToast({
        title: isEdit ? 'Contact updated' : 'Contact added',
        body: `${saved.name} · ${saved.company}`,
      });
      return saved;
    },
    [commitState, soundEnabled, pushToast],
  );

  const removeContacts = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const prev = stateRef.current;
      const removedCount = prev.contacts.filter((c) => idSet.has(c.id)).length;
      if (removedCount === 0) return;

      commitState({
        ...prev,
        contacts: prev.contacts.filter((c) => !idSet.has(c.id)),
        deals: prev.deals.map((d) =>
          d.contact && idSet.has(d.contact) ? { ...d, contact: null } : d,
        ),
        tasks: prev.tasks.map((t) =>
          t.contact && idSet.has(t.contact) ? { ...t, contact: null } : t,
        ),
        quotes: prev.quotes.map((q) =>
          q.contact && idSet.has(q.contact) ? { ...q, contact: null } : q,
        ),
        threads: prev.threads.filter((th) => !idSet.has(th.contact)),
      });

      if (activeContactId && idSet.has(activeContactId)) {
        setActiveContactId(null);
      }

      playTactileSound('paper', soundEnabled);
      pushToast({
        title:
          removedCount === 1
            ? 'Contact deleted'
            : `${removedCount} contacts deleted`,
        tone: 'red',
        action: {
          label: 'Undo',
          fn: () => commitState(prev),
        },
      });
    },
    [commitState, activeContactId, soundEnabled, pushToast],
  );

  const toggleStar = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      commitState({
        ...prev,
        contacts: prev.contacts.map((c) =>
          c.id === id ? { ...c, starred: !c.starred } : c,
        ),
      });
      playTactileSound('tick', soundEnabled);
    },
    [commitState, soundEnabled],
  );

  const touchContact = useCallback(
    (id: string) => {
      const today = todayIso();
      const prev = stateRef.current;
      commitState({
        ...prev,
        contacts: prev.contacts.map((c) =>
          c.id === id ? { ...c, lastTouch: today } : c,
        ),
      });
      playTactileSound('tick', soundEnabled);
      pushToast({ title: 'Contact touch logged', body: 'Last touch updated to today.' });
    },
    [commitState, soundEnabled, pushToast],
  );

  // Companies
  const saveCompany = useCallback(
    (input: CompanyInput): Company => {
      const prev = stateRef.current;
      const isEdit = Boolean(input.id);
      const saved: Company = {
        id: input.id ?? makeId('co'),
        name: input.name.trim(),
        industry: input.industry.trim(),
        size: input.size.trim(),
        city: input.city.trim(),
        website: input.website.trim(),
        revenue: Math.max(0, Number(input.revenue) || 0),
        health: Math.max(0, Math.min(100, Number(input.health) || 75)),
        tier: input.tier,
        owner: input.owner.trim() || prev.user.name,
        since: input.since || todayIso(),
      };

      const existing = prev.companies.find((c) => c.id === saved.id);
      const exists = Boolean(existing);
      const renamed = Boolean(existing && existing.name !== saved.name);
      const oldName = existing?.name ?? '';

      commitState({
        ...prev,
        companies: exists
          ? prev.companies.map((c) => (c.id === saved.id ? saved : c))
          : [saved, ...prev.companies],
        deals: renamed
          ? prev.deals.map((d) =>
              d.company === oldName ? { ...d, company: saved.name } : d,
            )
          : prev.deals,
        contacts: renamed
          ? prev.contacts.map((c) =>
              c.company === oldName ? { ...c, company: saved.name } : c,
            )
          : prev.contacts,
        quotes: renamed
          ? prev.quotes.map((q) =>
              q.company === oldName ? { ...q, company: saved.name } : q,
            )
          : prev.quotes,
      });

      if (
        renamed &&
        activeCompanyKey &&
        activeCompanyKey.toLowerCase() === oldName.toLowerCase()
      ) {
        setActiveCompanyKey(saved.name);
      }

      playTactileSound('click', soundEnabled);
      pushToast({
        title: isEdit ? 'Company updated' : 'Company added',
        body: saved.name,
      });
      return saved;
    },
    [commitState, activeCompanyKey, soundEnabled, pushToast],
  );

  const removeCompany = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      const removedCompany = prev.companies.find((c) => c.id === id);
      if (!removedCompany) return;

      commitState({
        ...prev,
        companies: prev.companies.filter((c) => c.id !== id),
      });

      if (
        activeCompanyKey &&
        (activeCompanyKey === removedCompany.id ||
          activeCompanyKey.toLowerCase() === removedCompany.name.toLowerCase())
      ) {
        setActiveCompanyKey(null);
      }

      playTactileSound('paper', soundEnabled);
      pushToast({
        title: 'Company deleted',
        body: removedCompany.name,
        tone: 'red',
        action: {
          label: 'Undo',
          fn: () => commitState(prev),
        },
      });
    },
    [commitState, activeCompanyKey, soundEnabled, pushToast],
  );

  // Tasks
  const saveTask = useCallback(
    (input: TaskInput): Task => {
      const prev = stateRef.current;
      const isEdit = Boolean(input.id);
      const saved: Task = {
        id: input.id ?? makeId('ts'),
        title: input.title.trim(),
        type: input.type,
        due: input.due || todayIso(),
        time: input.time || '10:00',
        priority: input.priority || 'Medium',
        done: Boolean(input.done),
        deal: input.deal ?? null,
        contact: input.contact ?? null,
        owner: input.owner.trim() || prev.user.name,
      };

      const exists = prev.tasks.some((t) => t.id === saved.id);
      commitState({
        ...prev,
        tasks: exists
          ? prev.tasks.map((t) => (t.id === saved.id ? saved : t))
          : [saved, ...prev.tasks],
      });

      playTactileSound('click', soundEnabled);
      pushToast({
        title: isEdit ? 'Task updated' : 'Task added',
        body: saved.title,
      });
      return saved;
    },
    [commitState, soundEnabled, pushToast],
  );

  const toggleTask = useCallback(
    (id: string) => {
      const today = todayIso();
      const prev = stateRef.current;
      const target = prev.tasks.find((t) => t.id === id);
      if (!target) return;

      const nextDone = !target.done;
      const nextContacts =
        nextDone && target.contact
          ? prev.contacts.map((c) =>
              c.id === target.contact ? { ...c, lastTouch: today } : c,
            )
          : prev.contacts;

      commitState({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id ? { ...t, done: nextDone } : t,
        ),
        contacts: nextContacts,
      });
      playTactileSound('tick', soundEnabled);
    },
    [commitState, soundEnabled],
  );

  const removeTask = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      const target = prev.tasks.find((t) => t.id === id);
      if (!target) return;

      commitState({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      });

      playTactileSound('paper', soundEnabled);
      pushToast({
        title: 'Task deleted',
        body: target.title,
        tone: 'red',
        action: {
          label: 'Undo',
          fn: () => commitState(prev),
        },
      });
    },
    [commitState, soundEnabled, pushToast],
  );

  // Events
  const saveEvent = useCallback(
    (input: EventInput): CalendarEvent => {
      const prev = stateRef.current;
      const isEdit = Boolean(input.id);
      const saved: CalendarEvent = {
        id: input.id ?? makeId('ev'),
        title: input.title.trim(),
        date: input.date || todayIso(),
        start: input.start || '10:00',
        end: input.end || '11:00',
        type: input.type,
        with: input.with.trim(),
        where: input.where.trim(),
        deal: input.deal ?? null,
      };

      const exists = prev.events.some((ev) => ev.id === saved.id);
      commitState({
        ...prev,
        events: exists
          ? prev.events.map((ev) => (ev.id === saved.id ? saved : ev))
          : [...prev.events, saved],
      });

      playTactileSound('click', soundEnabled);
      pushToast({
        title: isEdit ? 'Event updated' : 'Event scheduled',
        body: `${saved.title} · ${saved.date}`,
      });
      return saved;
    },
    [commitState, soundEnabled, pushToast],
  );

  const removeEvent = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      const target = prev.events.find((ev) => ev.id === id);
      if (!target) return;

      commitState({
        ...prev,
        events: prev.events.filter((ev) => ev.id !== id),
      });

      playTactileSound('paper', soundEnabled);
      pushToast({
        title: 'Event removed',
        body: target.title,
        tone: 'red',
        action: { label: 'Undo', fn: () => commitState(prev) },
      });
    },
    [commitState, soundEnabled, pushToast],
  );

  // Inbox
  const markThread = useCallback(
    (id: string, unread: boolean) => {
      const prev = stateRef.current;
      commitState({
        ...prev,
        threads: prev.threads.map((th) =>
          th.id === id ? { ...th, unread } : th,
        ),
      });
    },
    [commitState],
  );

  const toggleThreadStar = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      commitState({
        ...prev,
        threads: prev.threads.map((th) =>
          th.id === id ? { ...th, starred: !th.starred } : th,
        ),
      });
      playTactileSound('tick', soundEnabled);
    },
    [commitState, soundEnabled],
  );

  const archiveThread = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      const target = prev.threads.find((th) => th.id === id);
      if (!target) return;

      commitState({
        ...prev,
        threads: prev.threads.filter((th) => th.id !== id),
      });

      playTactileSound('paper', soundEnabled);
      pushToast({
        title: 'Thread archived',
        body: target.subject,
        action: { label: 'Undo', fn: () => commitState(prev) },
      });
    },
    [commitState, soundEnabled, pushToast],
  );

  const sendReply = useCallback(
    (threadId: string, text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const now = Date.now();
      const today = todayIso();
      const prev = stateRef.current;
      const target = prev.threads.find((th) => th.id === threadId);
      if (!target) return;

      const nextThreads = prev.threads.map((th) =>
        th.id === threadId
          ? {
              ...th,
              unread: false,
              at: now,
              typing: true,
              messages: [
                ...th.messages,
                { id: makeId('msg'), from: 'me' as const, text: clean, at: now },
              ],
            }
          : th,
      );

      const nextContacts = prev.contacts.map((c) =>
        c.id === target.contact ? { ...c, lastTouch: today } : c,
      );

      commitState({
        ...prev,
        threads: nextThreads,
        contacts: nextContacts,
      });

      playTactileSound('chime', soundEnabled);

      const timer = window.setTimeout(() => {
        replyTimersRef.current.delete(timer);
        setState((curr) => ({
          ...curr,
          threads: curr.threads.map((th) =>
            th.id === threadId ? { ...th, typing: false } : th,
          ),
        }));
      }, 1100);
      replyTimersRef.current.add(timer);
    },
    [commitState, soundEnabled],
  );

  const composeThread = useCallback(
    (input: {
      contactId: string;
      subject: string;
      body: string;
      label?: EmailThread['label'];
      dealId?: string | null;
    }): EmailThread => {
      const prev = stateRef.current;
      const now = Date.now();
      const today = todayIso();
      const thread: EmailThread = {
        id: makeId('th'),
        contact: input.contactId,
        subject: input.subject.trim() || 'Follow-up note',
        unread: false,
        starred: false,
        label: input.label ?? 'Follow-up',
        deal: input.dealId ?? null,
        at: now,
        messages: [
          {
            id: makeId('msg'),
            from: 'me',
            text: input.body.trim(),
            at: now,
          },
        ],
      };

      commitState({
        ...prev,
        threads: [thread, ...prev.threads],
        contacts: prev.contacts.map((c) =>
          c.id === input.contactId ? { ...c, lastTouch: today } : c,
        ),
      });

      playTactileSound('chime', soundEnabled);
      pushToast({ title: 'Letter dispatched', body: thread.subject });
      return thread;
    },
    [commitState, soundEnabled, pushToast],
  );

  // Quotes
  const saveQuote = useCallback(
    (input: QuoteInput): Quote => {
      const prev = stateRef.current;
      const isEdit = Boolean(input.id);
      const maxQuoteSuffix = prev.quotes.reduce((max, q) => {
        const match = /(\d+)\s*$/.exec(q.number);
        if (!match) return max;
        const suffix = Number(match[1]);
        return Number.isFinite(suffix) && suffix > max ? suffix : max;
      }, 100);
      const nextNum =
        input.number?.trim() ||
        `QT-${new Date().getFullYear()}-${String(maxQuoteSuffix + 1)}`;
      const saved: Quote = {
        id: input.id ?? makeId('qt'),
        number: nextNum,
        deal: input.deal,
        company: input.company.trim(),
        contact: input.contact ?? null,
        status: input.status,
        issued: input.issued || todayIso(),
        expires: input.expires || todayIso(),
        discount: Math.max(0, Math.min(90, Number(input.discount) || 0)),
        items:
          input.items.length > 0
            ? input.items
            : [{ desc: 'Subscription License', qty: 1, price: 12000 }],
      };

      const exists = prev.quotes.some((q) => q.id === saved.id);
      commitState({
        ...prev,
        quotes: exists
          ? prev.quotes.map((q) => (q.id === saved.id ? saved : q))
          : [saved, ...prev.quotes],
      });

      playTactileSound('click', soundEnabled);
      pushToast({
        title: isEdit ? 'Quote updated' : 'Quote drafted',
        body: `${saved.number} · ${saved.company}`,
      });
      return saved;
    },
    [commitState, soundEnabled, pushToast],
  );

  const setQuoteStatus = useCallback(
    (id: string, status: Quote['status']) => {
      const prev = stateRef.current;
      const target = prev.quotes.find((q) => q.id === id);
      if (!target || target.status === status) return;

      const nextQuotes = prev.quotes.map((q) =>
        q.id === id ? { ...q, status } : q,
      );

      let linkedDealWon = false;
      let nextDeals = prev.deals;
      let nextActivities = prev.activities;
      let nextNotifications = prev.notifications;

      if (status === 'Accepted' && target.deal) {
        const linked = prev.deals.find((d) => d.id === target.deal);
        if (linked && linked.stage !== 'won') {
          linkedDealWon = true;
          nextDeals = prev.deals.map((d) =>
            d.id === linked.id ? { ...d, stage: 'won', lostReason: undefined } : d,
          );
          nextActivities = [
            {
              id: makeId('act'),
              who: prev.user.name,
              verb: `accepted quote ${target.number} · won`,
              what: linked.name,
              tone: 'green',
              icon: 'trophy',
              at: Date.now(),
              amount: linked.value,
            },
            ...prev.activities,
          ];
          if (prev.prefs.notifyDeals) {
            nextNotifications = [
              {
                id: makeId('nt'),
                icon: 'trophy',
                title: `Quote ${target.number} accepted`,
                body: `${linked.name} automatically moved to Closed won.`,
                at: Date.now(),
                read: false,
                targetView: 'quotes',
              },
              ...prev.notifications,
            ];
          }
        }
      }

      commitState({
        ...prev,
        quotes: nextQuotes,
        deals: nextDeals,
        activities: nextActivities,
        notifications: nextNotifications,
      });

      playTactileSound('stamp', soundEnabled);
      pushToast({
        title: `Quote ${target.number} marked ${status}`,
        body: linkedDealWon ? 'Linked deal marked Closed won.' : undefined,
        tone: status === 'Declined' ? 'red' : 'default',
        action: {
          label: 'Undo',
          fn: () => commitState(prev),
        },
      });
    },
    [commitState, soundEnabled, pushToast],
  );

  const removeQuote = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      const target = prev.quotes.find((q) => q.id === id);
      if (!target) return;

      commitState({
        ...prev,
        quotes: prev.quotes.filter((q) => q.id !== id),
      });

      playTactileSound('paper', soundEnabled);
      pushToast({
        title: 'Quote deleted',
        body: target.number,
        tone: 'red',
        action: { label: 'Undo', fn: () => commitState(prev) },
      });
    },
    [commitState, soundEnabled, pushToast],
  );

  // Notifications
  const markAllRead = useCallback(() => {
    const prev = stateRef.current;
    commitState({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    });
  }, [commitState]);

  const readNote = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      commitState({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.id === id ? { ...n, read: true } : n,
        ),
      });
    },
    [commitState],
  );

  const clearNotes = useCallback(() => {
    const prev = stateRef.current;
    commitState({ ...prev, notifications: [] });
  }, [commitState]);

  // Pipeline stage probabilities (Won locked 100%, Lost locked 0%, open clamped [0, 100])
  const updateStageProb = useCallback(
    (stageId: DealStageId, prob: number) => {
      if (stageId === 'won' || stageId === 'lost') return;
      const clamped = Math.max(0, Math.min(100, Math.round(Number(prob) || 0)));
      const prev = stateRef.current;
      commitState({
        ...prev,
        stages: prev.stages.map((s) =>
          s.id === stageId ? { ...s, prob: clamped } : s,
        ),
      });
    },
    [commitState],
  );

  const setPrefs = useCallback(
    (patch: Partial<CrmPrefs> | ((prev: CrmPrefs) => CrmPrefs)) => {
      const prev = stateRef.current;
      const nextPrefs =
        typeof patch === 'function'
          ? patch(prev.prefs)
          : { ...prev.prefs, ...patch };
      commitState({ ...prev, prefs: nextPrefs });
    },
    [commitState],
  );

  // Session & data management
  const signOut = useCallback(() => {
    const prev = stateRef.current;
    commitState({ ...prev, signedOut: true });
    setModal(null);
    setActiveDealId(null);
    setActiveContactId(null);
    setActiveCompanyKey(null);
    setPaletteOpen(false);
  }, [commitState]);

  const signIn = useCallback(() => {
    const prev = stateRef.current;
    commitState({ ...prev, signedOut: false });
    playTactileSound('chime', soundEnabled);
  }, [commitState, soundEnabled]);

  const replayIntro = useCallback(() => {
    setIntroKey((k) => k + 1);
    playTactileSound('click', soundEnabled);
  }, [soundEnabled]);

  const resetDemo = useCallback(() => {
    replyTimersRef.current.forEach((id) => window.clearTimeout(id));
    replyTimersRef.current.clear();
    const fresh = createSeedState();
    commitState(fresh);
    setModal(null);
    setActiveDealId(null);
    setActiveContactId(null);
    setActiveCompanyKey(null);
    setPaletteOpen(false);
    playTactileSound('stamp', soundEnabled);
    pushToast({
      title: 'Demo workspace restored',
      body: 'All sample deals, contacts, and dispatches reset.',
    });
  }, [commitState, soundEnabled, pushToast]);

  const exportAllJson = useCallback(() => {
    const filename = `folio-crm-backup-${todayIso()}.json`;
    downloadFile(
      filename,
      JSON.stringify(stateRef.current, null, 2),
      'application/json;charset=utf-8',
    );
    playTactileSound('paper', soundEnabled);
    pushToast({
      title: 'Workspace exported',
      body: `Downloaded ${filename}`,
    });
  }, [soundEnabled, pushToast]);

  const liveTeam = useMemo<TeamMember[]>(() => {
    const liveWonByOwner = new Map<string, number>();
    for (const deal of state.deals) {
      if (deal.stage === 'won') {
        liveWonByOwner.set(
          deal.owner,
          (liveWonByOwner.get(deal.owner) ?? 0) + deal.value,
        );
      }
    }
    return state.team.map((member) => {
      const seedLiveWon = SEED_WON_BY_OWNER.get(member.name) ?? 0;
      const historicalBaseline = Math.max(0, member.won - seedLiveWon);
      const liveOwnWon = liveWonByOwner.get(member.name) ?? 0;
      return {
        ...member,
        won: historicalBaseline + liveOwnWon,
      };
    });
  }, [state.team, state.deals]);

  const value = useMemo<CrmContextValue>(
    () => ({
      user: state.user,
      team: liveTeam,
      stages: state.stages,
      deals: state.deals,
      dealNotes: state.dealNotes,
      contacts: state.contacts,
      companies: state.companies,
      tasks: state.tasks,
      events: state.events,
      threads: state.threads,
      quotes: state.quotes,
      activities: state.activities,
      notifications: state.notifications,
      prefs: state.prefs,
      signedOut: state.signedOut,
      winReasons: SEED_WIN_REASONS,
      lossReasons: SEED_LOSS_REASONS,
      activityHeatmap: SEED_ACTIVITY_HEATMAP,
      view,
      params,
      modal,
      activeDealId,
      activeContactId,
      activeCompanyKey,
      paletteOpen,
      introKey,
      toasts,
      go,
      openModal,
      closeModal,
      openDeal,
      openContact,
      openCompany,
      setPaletteOpen,
      openPalette,
      saveUser,
      inviteMember,
      saveDeal,
      moveDeal,
      removeDeal,
      addDealNote,
      isDealRotting,
      saveContact,
      removeContacts,
      toggleStar,
      touchContact,
      saveCompany,
      removeCompany,
      saveTask,
      toggleTask,
      removeTask,
      saveEvent,
      removeEvent,
      markThread,
      toggleThreadStar,
      archiveThread,
      sendReply,
      composeThread,
      saveQuote,
      setQuoteStatus,
      removeQuote,
      markAllRead,
      readNote,
      clearNotes,
      updateStageProb,
      setPrefs,
      pushToast,
      dismissToast,
      signOut,
      signIn,
      replayIntro,
      resetDemo,
      exportAllJson,
    }),
    [
      state,
      liveTeam,
      view,
      params,
      modal,
      activeDealId,
      activeContactId,
      activeCompanyKey,
      paletteOpen,
      introKey,
      toasts,
      go,
      openModal,
      closeModal,
      openDeal,
      openContact,
      openCompany,
      openPalette,
      saveUser,
      inviteMember,
      saveDeal,
      moveDeal,
      removeDeal,
      addDealNote,
      isDealRotting,
      saveContact,
      removeContacts,
      toggleStar,
      touchContact,
      saveCompany,
      removeCompany,
      saveTask,
      toggleTask,
      removeTask,
      saveEvent,
      removeEvent,
      markThread,
      toggleThreadStar,
      archiveThread,
      sendReply,
      composeThread,
      saveQuote,
      setQuoteStatus,
      removeQuote,
      markAllRead,
      readNote,
      clearNotes,
      updateStageProb,
      setPrefs,
      pushToast,
      dismissToast,
      signOut,
      signIn,
      replayIntro,
      resetDemo,
      exportAllJson,
    ],
  );

  return <CrmContext.Provider value={value}>{children}</CrmContext.Provider>;
}

export function useCrm(): CrmContextValue {
  const ctx = useContext(CrmContext);
  if (!ctx) {
    throw new Error('useCrm must be used inside a <CrmProvider>');
  }
  return ctx;
}
