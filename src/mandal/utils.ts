import { diffDaysFromToday, todayIso } from '../kit';
import type {
  AlertItem,
  Candidate,
  CandidateDocs,
  StageId,
  StageMeta,
} from './types';

export const STAGES: StageMeta[] = [
  {
    id: 'new',
    label: 'New Contact',
    sub: 'Call ya contact aaya',
    tone: 'slate',
    stripColor: '#5B7DB1',
    nextStageId: 'visit',
  },
  {
    id: 'visit',
    label: 'Office Visit',
    sub: 'Registration & docs',
    tone: 'blue',
    stripColor: '#326496',
    nextStageId: 'interview',
  },
  {
    id: 'interview',
    label: 'Interview Scheduled',
    sub: 'Company + contact fix',
    tone: 'amber',
    stripColor: '#C96D24',
    nextStageId: 'working',
  },
  {
    id: 'working',
    label: 'Joined / Working',
    sub: 'Kaam par lag gaya',
    tone: 'green',
    stripColor: '#2C6E49',
    nextStageId: null,
  },
  {
    id: 'rejected',
    label: 'Rejected / Not Interested',
    sub: 'Mana kiya ya kaam chhoda',
    tone: 'red',
    stripColor: '#A2372C',
    nextStageId: null,
  },
];

export const STAGE_MAP: Record<StageId, StageMeta> = STAGES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<StageId, StageMeta>,
);

export const TRADE_SUGGESTIONS = [
  'Welder',
  'Fitter',
  'Fabricator',
  'Helper',
  'Machine Operator',
  'CNC Operator',
  'Electrician',
  'Driver',
  'Security Guard',
  'Packing',
];

export const REJECT_REASONS = [
  'Salary kam',
  'Kaam ki jagah door hai',
  'Kaam pasand nahi aaya',
  'Ghar wapas gaya',
  'Doosri naukri mili',
  'Interview mein reject',
  'Khud mana kiya',
  'Other',
];

export const DEFAULT_STAFF_NAMES = ['Artificial Anant'];

export const DEFAULT_CLIENT_SUGGESTIONS = ['Ravi Technoforge'];

export function normalizeStage(raw: string | undefined | null): StageId {
  const val = (raw ?? '').trim().toLowerCase();
  if (val === 'selected' || val === 'interview') return 'interview';
  if (val === 'left' || val === 'rejected') return 'rejected';
  if (val === 'visit') return 'visit';
  if (val === 'working') return 'working';
  return 'new';
}

export function countDocs(docs: CandidateDocs): number {
  return (docs.aadhaar ? 1 : 0) + (docs.photo ? 1 : 0) + (docs.bank ? 1 : 0);
}

/**
 * ISO time (UTC) ki local tareekh. Seedha slice(0, 10) karne par raat 12 se subah 5:30 IST
 * ke beech ke records pichhle din me gine jaate hain.
 */
export function localDateOf(dateOrIso: string): string {
  if (!dateOrIso.includes('T')) return dateOrIso.slice(0, 10);
  const d = new Date(dateOrIso);
  if (Number.isNaN(d.getTime())) return dateOrIso.slice(0, 10);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Returns elapsed days since a YYYY-MM-DD or ISO timestamp string relative to today.
 * Positive means in the past (e.g. 2 means 2 days ago).
 */
export function daysElapsedSince(dateOrIso: string): number {
  if (!dateOrIso) return 0;
  return -diffDaysFromToday(localDateOf(dateOrIso));
}

export function computeCandidateAlerts(candidate: Candidate): AlertItem[] {
  if (candidate.deleted) return [];
  const alerts: AlertItem[] = [];
  const today = todayIso();

  if (candidate.stage === 'new' || candidate.stage === 'visit') {
    const stuckDays = daysElapsedSince(candidate.stageAt);
    if (stuckDays >= 2) {
      alerts.push({
        id: 'stuck_2d',
        label: '2+ din se ruka',
        tone: 'red',
      });
    }
  }

  if (candidate.stage === 'interview' && candidate.interviewDate) {
    if (candidate.interviewDate === today) {
      alerts.push({
        id: 'interview_today',
        label: 'Aaj interview',
        tone: 'amber',
      });
    } else if (candidate.interviewDate < today) {
      alerts.push({
        id: 'interview_overdue',
        label: 'Interview ho gaya? update karo',
        tone: 'red',
      });
    }
  }

  if (candidate.stage === 'working' && candidate.joiningDate) {
    const joinedDays = daysElapsedSince(candidate.joiningDate);
    if (joinedDays >= 7 && !candidate.followUp.day7) {
      alerts.push({
        id: 'followup_7d',
        label: '7-din follow-up',
        tone: 'amber',
      });
    }
    if (joinedDays >= 30 && !candidate.followUp.day30) {
      alerts.push({
        id: 'followup_30d',
        label: '30-din follow-up',
        tone: 'amber',
      });
    }
  }

  return alerts;
}

export function cleanPhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function buildWhatsAppUrl(phone: string, candidateName: string): string | null {
  const digits = cleanPhoneDigits(phone);
  if (digits.length < 10) return null;
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  const msg = encodeURIComponent(
    `Namaste ${candidateName} ji, Mandal WorkForce (Shapar, Rajkot) se baat kar rahe hain.`,
  );
  return `https://wa.me/${normalized}?text=${msg}`;
}

export function buildTelUrl(phone: string): string | null {
  const digits = cleanPhoneDigits(phone);
  if (digits.length < 7) return null;
  return `tel:${phone.trim()}`;
}

export function formatShortDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}
