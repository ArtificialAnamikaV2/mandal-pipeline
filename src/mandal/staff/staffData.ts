import type { Candidate, StageId } from '../types';
import { STAGE_MAP, computeCandidateAlerts, localDateOf } from '../utils';

export interface ActivityRow {
  id: string;
  at: string;
  staff: string;
  action: 'edit' | 'archive' | 'unarchive' | 'delete' | 'restore';
  candidateId: string;
  candidateName: string;
  detail: string;
}

export type EventKind = 'created' | 'handover' | 'received' | ActivityRow['action'];

export interface StaffEvent {
  id: string;
  at: string;
  staff: string;
  kind: EventKind;
  candidateId: string;
  candidateName: string;
  title: string;
  detail: string;
}

export const sameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

const ACTION_TITLES: Record<ActivityRow['action'], string> = {
  edit: 'Details update ki',
  archive: 'Archive kiya',
  unarchive: 'Archive se wapas laya',
  delete: 'Recycle bin me dala',
  restore: 'Recycle bin se wapas laya',
};

/**
 * Handover card ki history se, baaki kaam activity table se. `staff` khaali ho to sabka.
 * Ek staff dekhte waqt use mile hue card bhi dikhte hain.
 */
export function buildStaffEvents(
  candidates: Candidate[],
  activity: ActivityRow[],
  staff: string,
): StaffEvent[] {
  const events: StaffEvent[] = [];
  for (const c of candidates) {
    c.history.forEach((h, index) => {
      const mine = !staff || sameName(h.by, staff);
      const received = Boolean(staff) && !mine && sameName(h.to, staff);
      if (!mine && !received) return;
      const stage = STAGE_MAP[h.stage].label;
      const moved = h.from && h.from !== h.stage ? `${STAGE_MAP[h.from].label} → ${stage}` : stage;
      const passed = !sameName(h.by, h.to);
      const title = received
        ? `${h.by} se mila`
        : h.from === null
          ? `Naya contact add kiya${passed ? `, ${h.to} ko diya` : ''}`
          : passed
            ? `${h.to} ko handover kiya`
            : 'Stage update kiya';
      events.push({
        // Nayi entry history ke shuru me judti hai, isliye ginti peeche se.
        id: `${c.id}-${c.history.length - index}`,
        at: h.at,
        staff: h.by,
        kind: received ? 'received' : h.from === null ? 'created' : 'handover',
        candidateId: c.id,
        candidateName: c.name,
        title,
        detail: [moved, h.client, h.date, h.reason, h.note].filter(Boolean).join(' · '),
      });
    });
  }
  for (const row of activity) {
    if (staff && !sameName(row.staff, staff)) continue;
    events.push({
      id: `act-${row.id}`,
      at: row.at,
      staff: row.staff,
      kind: row.action,
      candidateId: row.candidateId,
      candidateName: row.candidateName,
      title: ACTION_TITLES[row.action] ?? row.action,
      detail: row.detail,
    });
  }
  return events.sort((a, b) => b.at.localeCompare(a.at));
}

const DOC_LABELS = { aadhaar: 'Aadhaar', photo: 'Photo', bank: 'Bank details' } as const;

/** Card par ek line: ab is candidate ke liye kya karna hai. */
export function nextStep(c: Candidate, today: string): string {
  switch (c.stage) {
    case 'new':
      return 'Call karo aur office visit ke liye bulao.';
    case 'visit': {
      const missing = (Object.keys(DOC_LABELS) as Array<keyof typeof DOC_LABELS>)
        .filter((key) => !c.docs[key])
        .map((key) => DOC_LABELS[key]);
      return missing.length
        ? `Documents lo: ${missing.join(', ')}.`
        : 'Documents poore hain. Client company me interview fix karo.';
    }
    case 'interview': {
      const where = c.clientCompany ? ` (${c.clientCompany})` : '';
      if (!c.interviewDate) return `Interview ki date fix karo${where}.`;
      if (c.interviewDate === today) return `Aaj interview hai${where}. Call karke time par bhejo.`;
      if (c.interviewDate < today) return `Interview ka result pucho${where} aur stage badlo.`;
      return `Interview aane wala hai${where}. Ek din pehle yaad dilao.`;
    }
    case 'working': {
      const due = computeCandidateAlerts(c);
      if (due.some((a) => a.id === 'followup_30d')) return '30 din wali follow-up call karo.';
      if (due.length) return '7 din wali follow-up call karo.';
      return 'Kaam par laga hai. Follow-up ki date aane par yahan upar aa jayega.';
    }
    default:
      return 'Ye candidate reject ho chuka hai.';
  }
}

export interface StaffSections {
  urgent: Candidate[];
  fresh: Candidate[];
  rest: Candidate[];
  working: Candidate[];
}

const URGENCY: Record<string, number> = {
  interview_today: 0,
  interview_overdue: 1,
  followup_30d: 2,
  followup_7d: 2,
  stuck_2d: 3,
};
const STAGE_ORDER: Record<StageId, number> = { interview: 0, visit: 1, new: 2, working: 3, rejected: 4 };

/** Mere card: pehle jo aaj zaroori hain, phir aaj mile hue, phir baaki. */
export function sectionsFor(candidates: Candidate[], me: string, today: string): StaffSections {
  const out: StaffSections = { urgent: [], fresh: [], rest: [], working: [] };
  for (const c of candidates) {
    if (c.deleted || c.archived || c.stage === 'rejected' || !sameName(c.currentOwner, me)) continue;
    if (computeCandidateAlerts(c).length) out.urgent.push(c);
    else if (c.stage === 'working') out.working.push(c);
    else if (c.history[0] && localDateOf(c.history[0].at) === today) out.fresh.push(c);
    else out.rest.push(c);
  }
  const urgency = (c: Candidate) =>
    Math.min(...computeCandidateAlerts(c).map((a) => URGENCY[a.id] ?? 9));
  out.urgent.sort((a, b) => urgency(a) - urgency(b) || a.stageAt.localeCompare(b.stageAt));
  out.fresh.sort((a, b) => b.history[0].at.localeCompare(a.history[0].at));
  out.rest.sort(
    (a, b) => STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage] || a.stageAt.localeCompare(b.stageAt),
  );
  return out;
}
