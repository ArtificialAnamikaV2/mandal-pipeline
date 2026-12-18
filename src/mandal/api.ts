import type { Candidate, MandalSettings } from './types';

export class ApiFailure extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}

export interface ServerStatus {
  phase: 'setup' | 'db_error' | 'ready';
  error: string;
  hasPassword: boolean;
}

export interface ServerState {
  instanceId: string;
  candidates: Candidate[];
  settings: MandalSettings;
}

export interface DbConfigInput {
  host: string;
  port: string;
  user: string;
  password: string;
  database: string;
  keepPassword?: boolean;
}

export type LiveMessage =
  | { type: 'candidate'; candidate: Candidate }
  | { type: 'settings'; settings: MandalSettings }
  | { type: 'presence'; count: number }
  | { type: 'reload' }
  | { type: 'reset' }
  | { type: 'ping' };

export const SIGNED_OUT_EVENT = 'mandal-staff-signed-out';
let staffApp = false;
/** Staff dashboard khulte hi: har request par server staff ke niyam lagata hai. */
export function enableStaffRules(): void {
  staffApp = true;
}

export async function api<T = object>(
  method: 'GET' | 'POST' | 'PATCH',
  path: string,
  body?: unknown,
  settingsToken?: string | null,
): Promise<T> {
  const abort = new AbortController();
  const timer = window.setTimeout(() => abort.abort(), path === '/api/import' ? 120_000 : 20_000);
  try {
    const res = await window.fetch(path, {
      method,
      headers: {
        Accept: 'application/json',
        ...(staffApp ? { 'X-Staff-App': '1' } : {}),
        ...(method === 'GET' ? {} : { 'Content-Type': 'application/json' }),
        ...(settingsToken ? { 'X-Settings-Token': settingsToken } : {}),
      },
      ...(method === 'GET' ? {} : { body: JSON.stringify(body ?? {}) }),
      cache: 'no-store',
      signal: abort.signal,
    });
    const payload = (await res.json()) as { ok?: boolean; error?: string; code?: string };
    if (!res.ok || !payload.ok) {
      if (payload.code === 'staff_login') window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
      throw new ApiFailure(payload.error || 'Server me error aaya.', payload.code || 'server_error');
    }
    return payload as T;
  } catch (err) {
    if (err instanceof ApiFailure) throw err;
    throw new ApiFailure('Server se connection nahi hai. Internet ya server check karo.', 'network');
  } finally {
    window.clearTimeout(timer);
  }
}

export function failureText(err: unknown): string {
  return err instanceof Error ? err.message : 'Kuchh galat ho gaya.';
}

/** Apne aap dobara judne wala WebSocket. Har naye connection par `onOpen` poora data mangwata hai. */
export function connectLive(handlers: {
  onOpen: () => void;
  onDown: () => void;
  onMessage: (message: LiveMessage) => void;
}): () => void {
  if (typeof WebSocket === 'undefined') return () => {};
  let socket: WebSocket | null = null;
  let retry = 0;
  let retryTimer = 0;
  let silenceTimer = 0;
  let stopped = false;

  const heard = () => {
    window.clearTimeout(silenceTimer);
    // Server har 25s me ping karta hai. 60s chup = connection mara hua hai (laptop sleep, WiFi badla).
    silenceTimer = window.setTimeout(reconnectNow, 60_000);
  };

  function drop() {
    window.clearTimeout(silenceTimer);
    if (!socket) return;
    socket.onopen = socket.onclose = socket.onmessage = null;
    socket.close();
    socket = null;
  }

  function open() {
    window.clearTimeout(retryTimer);
    drop();
    const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${scheme}://${window.location.host}/ws`);
    socket = ws;
    heard();
    ws.onopen = () => {
      retry = 0;
      heard();
      handlers.onOpen();
    };
    ws.onmessage = (event) => {
      heard();
      let message: LiveMessage;
      try {
        message = JSON.parse(String(event.data)) as LiveMessage;
      } catch {
        return;
      }
      handlers.onMessage(message);
    };
    ws.onclose = (event) => {
      // 4001: office ne is staff ka PIN badla ya hataya. Turant login screen.
      if (event.code === 4001) window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
      window.clearTimeout(silenceTimer);
      socket = null;
      handlers.onDown();
      if (stopped) return;
      retryTimer = window.setTimeout(open, Math.min(10_000, 500 * 2 ** retry) + Math.random() * 400);
      retry += 1;
    };
  }

  function reconnectNow() {
    if (stopped) return;
    handlers.onDown();
    open();
  }

  const onVisible = () => {
    if (document.visibilityState === 'visible' && !socket) open();
  };
  const onOnline = () => {
    if (socket?.readyState !== WebSocket.OPEN) open();
  };

  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('online', onOnline);
  open();

  return () => {
    stopped = true;
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('online', onOnline);
    window.clearTimeout(retryTimer);
    drop();
  };
}
