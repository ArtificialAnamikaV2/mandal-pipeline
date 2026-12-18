import type { CurrencyCode } from '../types';

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  CAD: 'C$',
  AUD: 'A$',
  PKR: 'Rs ',
};

export function formatCurrency(
  value: number,
  currency: CurrencyCode = 'USD',
  decimals = 0,
): string {
  const symbol = CURRENCY_SYMBOLS[currency] ?? '$';
  const safeValue = Number.isFinite(value) ? value : 0;
  const sign = safeValue < 0 ? '-' : '';
  const abs = Math.abs(safeValue);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);
  return `${sign}${symbol}${formatted}`;
}

export function formatCompactCurrency(
  value: number,
  currency: CurrencyCode = 'USD',
): string {
  const symbol = CURRENCY_SYMBOLS[currency] ?? '$';
  const safeValue = Number.isFinite(value) ? value : 0;
  const sign = safeValue < 0 ? '-' : '';
  const abs = Math.abs(safeValue);
  if (abs >= 1_000_000) {
    const num = abs / 1_000_000;
    const text = num >= 10 ? num.toFixed(1) : num.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
    return `${sign}${symbol}${text}M`;
  }
  if (abs >= 1_000) {
    const num = abs / 1_000;
    const text = num >= 100 ? Math.round(num).toString() : num.toFixed(1).replace(/\.0$/, '');
    return `${sign}${symbol}${text}k`;
  }
  return `${sign}${symbol}${Math.round(abs)}`;
}

export function initials(name: string): string {
  if (typeof name !== 'string') return '?';
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const TONE_PALETTE = [
  '#2f6b4f',
  '#35598f',
  '#8e3a30',
  '#6d4a7f',
  '#8a5a2b',
  '#4f6272',
  '#9c6828',
  '#516c49',
];

export function hashToneColor(seed: string): string {
  if (typeof seed !== 'string') return TONE_PALETTE[0];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % TONE_PALETTE.length;
  return TONE_PALETTE[index];
}

function toLocalIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayIso(): string {
  return toLocalIso(new Date());
}

function todayLocalDate(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
}

export function parseIsoDate(iso: string): Date {
  if (typeof iso !== 'string') {
    return todayLocalDate();
  }
  const trimmed = iso.trim();
  if (!trimmed) {
    return todayLocalDate();
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const candidate = new Date(year, month, day, 0, 0, 0, 0);
    if (
      !Number.isNaN(candidate.getTime()) &&
      candidate.getFullYear() === year &&
      candidate.getMonth() === month &&
      candidate.getDate() === day
    ) {
      return candidate;
    }
    return todayLocalDate();
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 0, 0, 0, 0);
  }
  return todayLocalDate();
}

export function addDaysIso(iso: string, delta: number): string {
  const d = parseIsoDate(iso);
  const safeDelta = Number.isFinite(delta) ? Math.trunc(delta) : 0;
  d.setDate(d.getDate() + safeDelta);
  return toLocalIso(d);
}

export function diffDaysFromToday(iso: string): number {
  const target = parseIsoDate(iso);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const msPerDay = 86_400_000;
  return Math.round((target.getTime() - today.getTime()) / msPerDay);
}

export function formatDateShort(
  iso: string,
  opts?: { includeYear?: boolean },
): string {
  const d = parseIsoDate(iso);
  const includeYear = opts?.includeYear ?? false;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(includeYear ? { year: 'numeric' } : {}),
  });
}

export function formatDateLong(iso: string): string {
  const d = parseIsoDate(iso);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRelativeDay(iso: string): string {
  const diff = diffDaysFromToday(iso);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff <= 6) return `In ${diff}d`;
  if (diff < -1 && diff >= -6) return `${Math.abs(diff)}d ago`;
  return formatDateShort(iso);
}

export function formatTime12h(hhmm: string): string {
  if (typeof hhmm !== 'string') return '';
  const match = /^(\d{1,2}):(\d{2})/.exec(hhmm.trim());
  if (!match) return hhmm;
  const h24 = Number(match[1]);
  const mins = match[2];
  if (!Number.isFinite(h24) || h24 < 0 || h24 > 23) return hhmm;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mins} ${period}`;
}

export function formatRelativeTimestamp(ms: number, nowMs: number = Date.now()): string {
  if (!Number.isFinite(ms)) return 'just now';
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const diffSec = Math.round((safeNow - ms) / 1000);
  if (diffSec < 45) return 'just now';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.round(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDay = Math.round(diffHour / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return formatDateShort(toLocalIso(new Date(ms)));
}

export function downloadFile(
  filename: string,
  content: string,
  mime = 'text/plain;charset=utf-8',
): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  try {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    // Ignore download errors in constrained headless environments
  }
}

function escapeCsvCell(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const str = Array.isArray(raw) ? raw.join('; ') : String(raw);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return '';
  const headers: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        headers.push(key);
      }
    }
  }
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => headers.map((h) => escapeCsvCell(row[h])).join(',')),
  ];
  return lines.join('\r\n');
}
