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
import type { ToastItem, Tone } from '../../kit';
import {
  ApiFailure,
  api,
  connectLive,
  failureText,
  type ServerState,
} from '../api';
import { createEmptyState } from '../data/seed';
import type {
  ActionResult,
  AddCandidateInput,
  Candidate,
  CandidatePatch,
  ContactRegisterRow,
  HandoverCheck,
  HandoverInput,
  MandalSettings,
  MandalState,
  MandalViewId,
  StageId,
} from '../types';
import {
  DEFAULT_CLIENT_SUGGESTIONS,
  DEFAULT_STAFF_NAMES,
  REJECT_REASONS,
  TRADE_SUGGESTIONS,
  computeCandidateAlerts,
  localDateOf,
} from '../utils';
import { mergeServerState, newerSettings, upsertCandidate } from './sync';

const ACTIVE_USER_KEY = 'mandal_active_user';
/** Purana version saara data sirf yahan rakhta tha. */
export const LEGACY_KEY = 'mandal_workforce_pipeline_v1';
const OFFLINE_POLL_MS = 10_000;
/** Server juda hai par data nahi aaya (jaise restart ke waqt): jaldi dobara try. */
const RETRY_MS = 2_000;

export type ListName = 'clients' | 'trades' | 'reasons';

export type ModalState =
  | { type: 'newCandidate' }
  | { type: 'handover'; candidateId: string; targetStage?: StageId }
  | { type: 'deleteCandidate'; candidateId: string }
  | { type: 'password' }
  | { type: 'recycleBin' }
  | { type: 'archiveBin' }
  | null;

export type { ContactRegisterRow };

export interface ImportResult {
  added: number;
  updated: number;
  skipped: number;
}

interface MandalContextValue {
  /** staff.<domain>: sirf apne card, delete/settings nahi. */
  staffMode: boolean;
  state: MandalState;
  loaded: boolean;
  loadError: string;
  syncStatus: 'live' | 'connecting' | 'offline';
  onlineCount: number;
  activeCandidates: Candidate[];
  archivedCandidates: Candidate[];
  allRecordCandidates: Candidate[];
  deletedCandidates: Candidate[];
  contactRegisterRows: ContactRegisterRow[];
  allStaffNames: string[];
  tradeSuggestions: string[];
  clientSuggestions: string[];
  contactSuggestions: string[];
  reasonOptions: string[];
  customClients: string[];
  customTrades: string[];
  customReasons: string[];
  autoRefreshMinutes: number;
  lastRefreshedAt: string;
  refreshBoard: (silent?: boolean) => Promise<void>;
  settingsToken: string | null;
  unlockSettings: (password: string) => Promise<ActionResult>;
  lockSettings: () => void;
  setAutoRefreshMinutes: (minutes: number) => Promise<ActionResult>;
  addListItem: (list: ListName, name: string) => Promise<boolean>;
  removeListItem: (list: ListName, name: string) => Promise<ActionResult>;
  addStaffName: (rawName: string) => Promise<string | null>;
  removeStaffMember: (name: string) => Promise<ActionResult>;
  /** null = PIN hatao. */
  setStaffPin: (name: string, pin: string | null) => Promise<ActionResult>;
  view: MandalViewId;
  setView: (v: MandalViewId) => void;
  selectedCandidateId: string | null;
  selectedCandidate: Candidate | null;
  openCandidate: (id: string) => void;
  closeCandidate: () => void;
  modal: ModalState;
  openModal: (m: ModalState) => void;
  closeModal: () => void;
  paletteOpen: boolean;
  setPaletteOpen: (open: boolean) => void;
  toasts: ToastItem[];
  pushToast: (title: string, detail?: string, tone?: Tone) => void;
  dismissToast: (id: string) => void;
  addCandidate: (input: AddCandidateInput & { id: string }) => Promise<ActionResult>;
  updateCandidate: (id: string, patch: CandidatePatch) => Promise<ActionResult>;
  handoverCandidate: (
    id: string,
    input: HandoverInput & HandoverCheck,
  ) => Promise<ActionResult>;
  setOrChangePassword: (args: {
    oldPassword?: string;
    newPassword: string;
    confirmPassword: string;
  }) => Promise<ActionResult>;
  softDeleteCandidate: (
    id: string,
    args: { password: string; staffName: string },
  ) => Promise<ActionResult>;
  restoreCandidate: (id: string) => Promise<ActionResult>;
  archiveCandidate: (id: string) => Promise<ActionResult>;
  unarchiveCandidate: (id: string) => Promise<ActionResult>;
  switchActiveUser: (name: string) => void;
  exportBackupJson: () => string;
  importBackupJson: (raw: string) => Promise<ActionResult & { result?: ImportResult }>;
  alertStats: {
    totalAlerts: number;
    alertCandidateIds: Set<string>;
  };
}

const MandalContext = createContext<MandalContextValue | null>(null);

function initialState(): MandalState {
  const state = createEmptyState();
  try {
    const name = window.localStorage.getItem(ACTIVE_USER_KEY)?.trim();
    if (name) state.activeUser = profileFor(name);
  } catch {
    // Private mode me storage band ho sakta hai; default naam chalega.
  }
  return state;
}

function profileFor(name: string) {
  return { name, title: DEFAULT_STAFF_NAMES.includes(name) ? 'Owner / Admin' : 'Staff' };
}

export function MandalProvider({
  children,
  onServerLost,
  staffMode = false,
}: {
  children: ReactNode;
  /** Database badla ya setup hata: setup/connection screen ko dobara check karna hai. */
  onServerLost: () => void;
  staffMode?: boolean;
}) {
  const [state, setState] = useState<MandalState>(initialState);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [syncStatus, setSyncStatus] = useState<'live' | 'connecting' | 'offline'>('connecting');
  const [onlineCount, setOnlineCount] = useState(0);
  const [settingsToken, setSettingsToken] = useState<string | null>(null);
  const [view, setViewState] = useState<MandalViewId>('pipeline');
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [lastRefreshedAt, setLastRefreshedAt] = useState(() => new Date().toISOString());
  const instanceRef = useRef<string | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, body?: string, tone: Tone = 'accent') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [
        ...prev.slice(-3),
        { id, title, body, tone: tone === 'red' ? 'red' : 'default' },
      ]);
      window.setTimeout(() => dismissToast(id), tone === 'red' ? 7000 : 3600);
    },
    [dismissToast],
  );

  const applyCandidate = useCallback((candidate: Candidate) => {
    setState((prev) => ({ ...prev, candidates: upsertCandidate(prev.candidates, candidate) }));
  }, []);

  const applySettings = useCallback((settings: MandalSettings) => {
    setState((prev) => ({ ...prev, settings: newerSettings(prev.settings, settings) }));
  }, []);

  /** MySQL ka poora data laata hai. Board ka data sirf yahin se ya live messages se aata hai. */
  const loadFromServer = useCallback(async (): Promise<string | null> => {
    try {
      const server = await api<ServerState>('GET', '/api/state');
      const sameDatabase = instanceRef.current === server.instanceId;
      instanceRef.current = server.instanceId;
      setState((prev) =>
        sameDatabase
          ? mergeServerState(prev, server)
          : { ...prev, candidates: server.candidates, settings: server.settings },
      );
      setLoaded(true);
      setLoadError('');
      setLastRefreshedAt(new Date().toISOString());
      return null;
    } catch (err) {
      const message = failureText(err);
      setLoadError(message);
      if (err instanceof ApiFailure && err.code === 'setup_needed') onServerLost();
      return message;
    }
  }, [onServerLost]);

  const refreshBoard = useCallback(
    async (silent = false) => {
      const error = await loadFromServer();
      if (silent) return;
      if (error) pushToast('Refresh nahi hua', error, 'red');
      else pushToast('Board refresh ho gaya', 'Database se latest data aa gaya.', 'accent');
    },
    [loadFromServer, pushToast],
  );

  useEffect(() => {
    void loadFromServer();
    return connectLive({
      onOpen: () => {
        setSyncStatus('live');
        // Connection tootne ke dauran jo badla wo yahan mil jata hai.
        void loadFromServer();
      },
      onDown: () => setSyncStatus('offline'),
      onMessage: (message) => {
        if (message.type === 'candidate') applyCandidate(message.candidate);
        else if (message.type === 'settings') applySettings(message.settings);
        else if (message.type === 'presence') setOnlineCount(message.count);
        else if (message.type === 'reload' || message.type === 'reset') void loadFromServer();
      },
    });
  }, [applyCandidate, applySettings, loadFromServer]);

  // Live connection na ho (jaise proxy websocket roke) to bhi data aata rahe.
  useEffect(() => {
    if (syncStatus === 'live' && !loadError) return undefined;
    const id = window.setInterval(() => void loadFromServer(), syncStatus === 'live' ? RETRY_MS : OFFLINE_POLL_MS);
    return () => window.clearInterval(id);
  }, [syncStatus, loadError, loadFromServer]);

  const autoRefreshMinutes = state.settings.autoRefreshMinutes;
  useEffect(() => {
    if (autoRefreshMinutes <= 0) return undefined;
    const id = window.setInterval(() => void refreshBoard(true), autoRefreshMinutes * 60_000);
    return () => window.clearInterval(id);
  }, [autoRefreshMinutes, refreshBoard]);

  // Active board candidates (non-deleted, non-archived)
  const activeCandidates = useMemo(
    () =>
      state.candidates
        .filter((c) => !c.deleted && !c.archived)
        .sort((a, b) => (b.stageAt || b.updatedAt).localeCompare(a.stageAt || a.updatedAt)),
    [state.candidates],
  );

  // Archived records (from Joined / Working or Rejected)
  const archivedCandidates = useMemo(
    () =>
      state.candidates
        .filter((c) => !c.deleted && Boolean(c.archived))
        .sort((a, b) => (b.archivedAt || b.updatedAt).localeCompare(a.archivedAt || a.updatedAt)),
    [state.candidates],
  );

  // All non-deleted records (active + archived) for reports & lookups
  const allRecordCandidates = useMemo(
    () =>
      state.candidates
        .filter((c) => !c.deleted)
        .sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)),
    [state.candidates],
  );

  const deletedCandidates = useMemo(
    () =>
      state.candidates
        .filter((c) => c.deleted)
        .sort((a, b) => (b.deletedAt || '').localeCompare(a.deletedAt || '')),
    [state.candidates],
  );

  // Contact Register candidates se hi banta hai, isliye dono kabhi alag nahi ho sakte.
  const contactRegisterRows = useMemo<ContactRegisterRow[]>(
    () =>
      state.candidates
        .map((c) => ({
          id: `reg-${c.id}`,
          candidateId: c.id,
          name: c.name,
          phone: c.phone,
          trade: c.trade,
          recruiter: c.recruiter,
          addedDate: localDateOf(c.createdAt),
          createdAt: c.createdAt,
          currentStage: c.stage,
          currentOwner: c.currentOwner,
          clientCompany: c.clientCompany,
          archived: Boolean(c.archived),
          deleted: Boolean(c.deleted),
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.candidates],
  );

  const selectedCandidate = useMemo(
    () =>
      selectedCandidateId
        ? state.candidates.find((c) => c.id === selectedCandidateId && !c.deleted) ?? null
        : null,
    [state.candidates, selectedCandidateId],
  );

  // Khula card kisi aur ne delete kiya to drawer band; restore hone par apne aap dobara na khule.
  useEffect(() => {
    if (selectedCandidateId && !selectedCandidate) setSelectedCandidateId(null);
  }, [selectedCandidate, selectedCandidateId]);

  // Unified deduplicated A->Z staff list from default, saved list, cards, and history
  const allStaffNames = useMemo(() => {
    const map = new Map<string, string>();
    const addName = (n?: string) => {
      const clean = (n ?? '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!map.has(key)) map.set(key, clean);
    };

    for (const def of DEFAULT_STAFF_NAMES) addName(def);
    addName(state.activeUser.name);
    for (const st of state.settings.staff) addName(st.name);
    for (const c of state.candidates) {
      addName(c.recruiter);
      addName(c.currentOwner);
      for (const h of c.history) {
        addName(h.by);
        addName(h.to);
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      a.localeCompare(b, 'en', { sensitivity: 'base' }),
    );
  }, [state.activeUser.name, state.settings.staff, state.candidates]);

  const { customClients, customTrades, customReasons } = state.settings;

  const tradeSuggestions = useMemo(() => {
    const map = new Map<string, string>();
    const push = (t?: string) => {
      const clean = (t ?? '').trim();
      if (!clean) return;
      const k = clean.toLowerCase();
      if (!map.has(k)) map.set(k, clean);
    };
    for (const t of TRADE_SUGGESTIONS) push(t);
    for (const t of customTrades) push(t);
    for (const c of state.candidates) push(c.trade);
    return Array.from(map.values());
  }, [state.candidates, customTrades]);

  const clientSuggestions = useMemo(() => {
    const map = new Map<string, string>();
    const push = (val?: string) => {
      const clean = (val ?? '').trim();
      if (!clean) return;
      const k = clean.toLowerCase();
      if (!map.has(k)) map.set(k, clean);
    };
    for (const cl of DEFAULT_CLIENT_SUGGESTIONS) push(cl);
    for (const cl of customClients) push(cl);
    for (const c of state.candidates) {
      push(c.clientCompany);
      for (const h of c.history) push(h.client);
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [state.candidates, customClients]);

  const reasonOptions = useMemo(() => {
    const map = new Map<string, string>();
    const push = (val?: string) => {
      const clean = (val ?? '').trim();
      if (!clean) return;
      const k = clean.toLowerCase();
      if (!map.has(k)) map.set(k, clean);
    };
    for (const r of REJECT_REASONS) push(r);
    for (const r of customReasons) push(r);
    for (const c of state.candidates) push(c.reason);
    return Array.from(map.values());
  }, [state.candidates, customReasons]);

  const contactSuggestions = useMemo(() => {
    const map = new Map<string, string>();
    const push = (val?: string) => {
      const clean = (val ?? '').trim();
      if (!clean) return;
      const k = clean.toLowerCase();
      if (!map.has(k)) map.set(k, clean);
    };
    for (const c of state.candidates) {
      push(c.companyContact);
      for (const h of c.history) push(h.contact);
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [state.candidates]);

  const alertStats = useMemo(() => {
    void lastRefreshedAt; // din badalne par alerts dobara ginne ke liye
    const ids = new Set<string>();
    for (const c of activeCandidates) {
      if (computeCandidateAlerts(c).length > 0) {
        ids.add(c.id);
      }
    }
    return {
      totalAlerts: ids.size,
      alertCandidateIds: ids,
    };
  }, [activeCandidates, lastRefreshedAt]);

  /** Har save yahan se: pehle MySQL, uske baad hi screen. Fail ho to saaf error dikhta hai. */
  const save = useCallback(
    async (work: () => Promise<void>, quiet = false): Promise<ActionResult> => {
      try {
        await work();
        return { ok: true };
      } catch (err) {
        const code = err instanceof ApiFailure ? err.code : 'client_error';
        if (code === 'locked') setSettingsToken(null);
        if (!quiet) pushToast('Save nahi hua', failureText(err), 'red');
        return { ok: false, error: failureText(err), code };
      }
    },
    [pushToast],
  );

  const postCandidate = useCallback(
    async (method: 'POST' | 'PATCH', path: string, body: unknown) => {
      const { candidate } = await api<{ candidate: Candidate }>(method, path, body);
      applyCandidate(candidate);
      return candidate;
    },
    [applyCandidate],
  );

  const postSettings = useCallback(
    async (path: string, body: unknown) => {
      const { settings } = await api<{ settings: MandalSettings }>('POST', path, body, settingsToken);
      applySettings(settings);
    },
    [applySettings, settingsToken],
  );

  const byName = state.activeUser.name;
  const cardPath = (id: string, action = '') =>
    `/api/candidates/${encodeURIComponent(id)}${action ? `/${action}` : ''}`;

  const addCandidate = useCallback(
    (input: AddCandidateInput & { id: string }) =>
      save(async () => {
        const created = await postCandidate('POST', '/api/candidates', input);
        pushToast('Naya candidate add hua', `${created.name} · database me save`, 'green');
      }, true),
    [postCandidate, pushToast, save],
  );

  const updateCandidate = useCallback(
    (id: string, patch: CandidatePatch) =>
      save(async () => {
        await postCandidate('PATCH', cardPath(id), { patch, by: byName });
        pushToast('Record save ho gaya', 'Candidate details database me update ho gayi', 'green');
      }),
    [byName, postCandidate, pushToast, save],
  );

  const handoverCandidate = useCallback(
    (id: string, input: HandoverInput & HandoverCheck) =>
      save(async () => {
        const saved = await postCandidate('POST', cardPath(id, 'handover'), input);
        pushToast('Handover save hua', `Abhi kiske paas: ${saved.currentOwner}`, 'green');
      }, true),
    [postCandidate, pushToast, save],
  );

  const softDeleteCandidate = useCallback(
    (id: string, args: { password: string; staffName: string }) =>
      save(async () => {
        await postCandidate('POST', cardPath(id, 'delete'), args);
        setSelectedCandidateId((curr) => (curr === id ? null : curr));
        pushToast('Card Recycle bin mein gaya', 'Wahan se kabhi bhi restore kar sakte ho.', 'amber');
      }, true),
    [postCandidate, pushToast, save],
  );

  const restoreCandidate = useCallback(
    (id: string) =>
      save(async () => {
        const saved = await postCandidate('POST', cardPath(id, 'restore'), { by: byName });
        pushToast('Candidate restore ho gaya', `${saved.name} wapas aa gaya.`, 'green');
      }),
    [byName, postCandidate, pushToast, save],
  );

  const archiveCandidate = useCallback(
    (id: string) =>
      save(async () => {
        const saved = await postCandidate('POST', cardPath(id, 'archive'), { by: byName });
        setSelectedCandidateId((curr) => (curr === id ? null : curr));
        pushToast('Record Archive ho gaya', `${saved.name} ab Archive list mein hai.`, 'green');
      }),
    [byName, postCandidate, pushToast, save],
  );

  const unarchiveCandidate = useCallback(
    (id: string) =>
      save(async () => {
        const saved = await postCandidate('POST', cardPath(id, 'unarchive'), { by: byName });
        pushToast('Board par wapas aa gaya', saved.name, 'green');
      }),
    [byName, postCandidate, pushToast, save],
  );

  const addStaffName = useCallback(
    async (rawName: string): Promise<string | null> => {
      const clean = rawName.trim().replace(/\s+/g, ' ').slice(0, 120);
      if (!clean) return null;
      const existing = state.settings.staff.find((s) => s.name.toLowerCase() === clean.toLowerCase());
      if (existing) return existing.name;
      const res = await save(() => postSettings('/api/staff', { name: clean }));
      if (!res.ok) return null;
      pushToast('Staff naam add hua', `${clean} ab sabhi dropdown mein dikhega`, 'green');
      return clean;
    },
    [postSettings, pushToast, save, state.settings.staff],
  );

  const removeStaffMember = useCallback(
    (name: string) =>
      save(async () => {
        await postSettings('/api/staff/remove', { name });
        pushToast('Staff list se hataya gaya', name, 'accent');
      }),
    [postSettings, pushToast, save],
  );

  const setStaffPin = useCallback(
    (name: string, pin: string | null) =>
      save(async () => {
        await postSettings('/api/staff/pin', { name, pin });
        pushToast(pin ? 'PIN save ho gaya' : 'PIN hat gaya', name, 'green');
      }),
    [postSettings, pushToast, save],
  );

  const addListItem = useCallback(
    async (list: ListName, raw: string): Promise<boolean> => {
      const clean = raw.trim().replace(/\s+/g, ' ').slice(0, 120);
      if (!clean) return false;
      const shown = { clients: clientSuggestions, trades: tradeSuggestions, reasons: reasonOptions }[list];
      if (shown.some((v) => v.toLowerCase() === clean.toLowerCase())) {
        pushToast('Ye pehle se list me hai', clean, 'amber');
        return false;
      }
      const res = await save(() => postSettings('/api/settings/list', { list, action: 'add', value: clean }));
      if (res.ok) pushToast('List me add hua', `${clean} ab dropdown me dikhega`, 'green');
      return res.ok;
    },
    [clientSuggestions, postSettings, pushToast, reasonOptions, save, tradeSuggestions],
  );

  const removeListItem = useCallback(
    (list: ListName, name: string) =>
      save(() => postSettings('/api/settings/list', { list, action: 'remove', value: name })),
    [postSettings, save],
  );

  const setAutoRefreshMinutes = useCallback(
    (minutes: number) =>
      save(async () => {
        await postSettings('/api/settings/auto-refresh', { minutes });
        pushToast(minutes <= 0 ? 'Auto-refresh band kiya' : `Auto-refresh: har ${minutes} min`);
      }),
    [postSettings, pushToast, save],
  );

  const unlockSettings = useCallback(
    (password: string) =>
      save(async () => {
        const { token } = await api<{ token: string }>('POST', '/api/auth/unlock', { password });
        setSettingsToken(token);
      }, true),
    [save],
  );
  const lockSettings = useCallback(() => setSettingsToken(null), []);

  const setOrChangePassword = useCallback(
    async ({
      oldPassword,
      newPassword,
      confirmPassword,
    }: {
      oldPassword?: string;
      newPassword: string;
      confirmPassword: string;
    }): Promise<ActionResult> => {
      if (newPassword !== confirmPassword) {
        return { ok: false, code: 'mismatch', error: 'Dono password match nahi ho rahe.' };
      }
      return save(async () => {
        await postSettings('/api/auth/password', { oldPassword, newPassword });
        setSettingsToken(null);
        pushToast('Password save ho gaya', 'Delete aur Settings ab isi password se chalenge.', 'green');
      }, true);
    },
    [postSettings, pushToast, save],
  );

  const switchActiveUser = useCallback((name: string) => {
    setState((prev) => ({ ...prev, activeUser: profileFor(name) }));
    try {
      window.localStorage.setItem(ACTIVE_USER_KEY, name);
    } catch {
      // Is tab me naam chalega, agli baar dobara chunna hoga.
    }
  }, []);

  const exportBackupJson = useCallback(
    () =>
      JSON.stringify(
        {
          app: 'mandal-workforce',
          exportedAt: new Date().toISOString(),
          candidates: state.candidates,
          staff: state.settings.staff,
          settings: { customClients, customTrades, customReasons },
        },
        null,
        2,
      ),
    [customClients, customReasons, customTrades, state.candidates, state.settings.staff],
  );

  const importBackupJson = useCallback(
    async (raw: string) => {
      let result: ImportResult | undefined;
      const res = await save(async () => {
        let parsed: unknown;
        try {
          parsed = JSON.parse(raw);
        } catch {
          throw new ApiFailure('Ye file sahi JSON nahi hai.', 'bad_backup');
        }
        result = await api<ImportResult>('POST', '/api/import', parsed, settingsToken);
        await loadFromServer();
      }, true);
      return { ...res, result };
    },
    [loadFromServer, save, settingsToken],
  );

  const openCandidate = useCallback((id: string) => setSelectedCandidateId(id), []);
  const closeCandidate = useCallback(() => setSelectedCandidateId(null), []);
  const openModal = useCallback((m: ModalState) => setModal(m), []);
  const closeModal = useCallback(() => setModal(null), []);
  const setView = useCallback((v: MandalViewId) => {
    setViewState(v);
    setSelectedCandidateId(null);
  }, []);

  const value: MandalContextValue = {
    staffMode,
    state,
    loaded,
    loadError,
    syncStatus,
    onlineCount,
    activeCandidates,
    archivedCandidates,
    allRecordCandidates,
    deletedCandidates,
    contactRegisterRows,
    allStaffNames,
    tradeSuggestions,
    clientSuggestions,
    contactSuggestions,
    reasonOptions,
    customClients,
    customTrades,
    customReasons,
    autoRefreshMinutes,
    lastRefreshedAt,
    refreshBoard,
    settingsToken,
    unlockSettings,
    lockSettings,
    setAutoRefreshMinutes,
    addListItem,
    removeListItem,
    addStaffName,
    removeStaffMember,
    setStaffPin,
    view,
    setView,
    selectedCandidateId,
    selectedCandidate,
    openCandidate,
    closeCandidate,
    modal,
    openModal,
    closeModal,
    paletteOpen,
    setPaletteOpen,
    toasts,
    pushToast,
    dismissToast,
    addCandidate,
    updateCandidate,
    handoverCandidate,
    setOrChangePassword,
    softDeleteCandidate,
    restoreCandidate,
    archiveCandidate,
    unarchiveCandidate,
    switchActiveUser,
    exportBackupJson,
    importBackupJson,
    alertStats,
  };

  return <MandalContext.Provider value={value}>{children}</MandalContext.Provider>;
}

export function useMandal(): MandalContextValue {
  const ctx = useContext(MandalContext);
  if (!ctx) {
    throw new Error('useMandal must be used inside MandalProvider');
  }
  return ctx;
}
