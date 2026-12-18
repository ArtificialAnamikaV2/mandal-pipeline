import { addDaysIso, formatDateShort, type BlueprintLineSeries, type Tone } from '../kit';
import type { Candidate, ContactRegisterRow, StageId } from './types';
import { STAGE_MAP, localDateOf } from './utils';

export type ReportPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'all';

export type StatMetricKey = 'new' | 'joined' | 'rejected' | 'deleted';

export interface ReportListItem {
  id: string;
  candidateId: string;
  eventDate: string;
  name: string;
  phone: string;
  trade: string;
  recruiter: string;
  owner: string;
  companyOrReason: string;
  statusLabel: string;
  statusTone: Tone;
  isDeleted: boolean;
  isArchived: boolean;
}

export interface PeriodWindow {
  start: string | null;
  end: string | null;
  prevStart: string | null;
  prevEnd: string | null;
  currentLabel: string;
  prevLabel: string;
  deltaSuffix: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function monthRange(year: number, monthIndex0: number): { start: string; end: string } {
  const start = `${year}-${pad2(monthIndex0 + 1)}-01`;
  const lastDay = new Date(year, monthIndex0 + 1, 0).getDate();
  const end = `${year}-${pad2(monthIndex0 + 1)}-${pad2(lastDay)}`;
  return { start, end };
}

export function getPeriodWindow(period: ReportPeriod, today: string): PeriodWindow {
  const [yStr, mStr] = today.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;

  switch (period) {
    case 'daily': {
      const yesterday = addDaysIso(today, -1);
      return {
        start: today,
        end: today,
        prevStart: yesterday,
        prevEnd: yesterday,
        currentLabel: 'Aaj',
        prevLabel: 'Kal',
        deltaSuffix: 'Kal se',
      };
    }
    case 'weekly': {
      return {
        start: addDaysIso(today, -6),
        end: today,
        prevStart: addDaysIso(today, -13),
        prevEnd: addDaysIso(today, -7),
        currentLabel: 'Is Hafte (7d)',
        prevLabel: 'Pichhla Hafta',
        deltaSuffix: 'Hafte se',
      };
    }
    case 'monthly': {
      const curStart = `${yStr}-${mStr}-01`;
      const prevDate = new Date(year, monthIdx - 1, 1);
      const prev = monthRange(prevDate.getFullYear(), prevDate.getMonth());
      return {
        start: curStart,
        end: today,
        prevStart: prev.start,
        prevEnd: prev.end,
        currentLabel: 'Is Mahine',
        prevLabel: 'Pichhla Mahina',
        deltaSuffix: 'Mahine se',
      };
    }
    case 'yearly': {
      const prevYear = String(year - 1);
      return {
        start: `${yStr}-01-01`,
        end: today,
        prevStart: `${prevYear}-01-01`,
        prevEnd: `${prevYear}-12-31`,
        currentLabel: `Is Saal (${yStr})`,
        prevLabel: `Pichhla Saal (${prevYear})`,
        deltaSuffix: 'Saal se',
      };
    }
    case 'all':
    default:
      return {
        start: null,
        end: null,
        prevStart: null,
        prevEnd: null,
        currentLabel: 'All Time',
        prevLabel: '',
        deltaSuffix: '',
      };
  }
}

function inRange(dateStr: string, start: string | null, end: string | null): boolean {
  if (!dateStr) return false;
  const d = dateStr.slice(0, 10);
  if (start && d < start) return false;
  if (end && d > end) return false;
  return true;
}

function toNewListItem(r: ContactRegisterRow): ReportListItem {
  const st = STAGE_MAP[r.currentStage];
  return {
    id: `rep-new-${r.id}`,
    candidateId: r.candidateId,
    eventDate: r.addedDate,
    name: r.name,
    phone: r.phone,
    trade: r.trade,
    recruiter: r.recruiter,
    owner: r.currentOwner,
    companyOrReason: r.clientCompany || '—',
    statusLabel: r.deleted
      ? 'Recycle Bin'
      : r.archived
        ? `${st.label} · Archived`
        : st.label,
    statusTone: r.deleted ? 'red' : st.tone,
    isDeleted: r.deleted,
    isArchived: r.archived,
  };
}

function toCandidateListItem(
  c: Candidate,
  metric: 'joined' | 'rejected' | 'deleted',
  eventDate: string,
): ReportListItem {
  const st = STAGE_MAP[c.stage];
  const companyOrReason =
    metric === 'rejected'
      ? c.reason || c.clientCompany || '—'
      : metric === 'joined'
        ? c.clientCompany || c.rate || '—'
        : `Purana stage: ${st.label}`;

  return {
    id: `rep-${metric}-${c.id}`,
    candidateId: c.id,
    eventDate,
    name: c.name,
    phone: c.phone,
    trade: c.trade,
    recruiter: c.recruiter,
    owner: metric === 'deleted' ? c.deletedBy || c.currentOwner : c.currentOwner,
    companyOrReason,
    statusLabel:
      metric === 'deleted'
        ? 'Deleted (Bin)'
        : c.archived
          ? `${st.label} · Archived`
          : st.label,
    statusTone: metric === 'deleted' ? 'red' : st.tone,
    isDeleted: Boolean(c.deleted),
    isArchived: Boolean(c.archived),
  };
}

export interface PeriodReportResult {
  window: PeriodWindow;
  counts: Record<StatMetricKey, number>;
  prevCounts: Record<StatMetricKey, number>;
  deltas: Record<StatMetricKey, number | null>;
  lists: Record<StatMetricKey, ReportListItem[]>;
  comparisonBarData: Array<Record<string, string | number>>;
  trendChart: {
    title: string;
    subtitle: string;
    labels: string[];
    series: BlueprintLineSeries[];
  };
}

export function computePeriodReport({
  period,
  candidates,
  contactRegisterRows,
  today,
}: {
  period: ReportPeriod;
  candidates: Candidate[];
  contactRegisterRows: ContactRegisterRow[];
  today: string;
}): PeriodReportResult {
  const win = getPeriodWindow(period, today);

  const joinedCandidates = candidates.filter(
    (c) => !c.deleted && c.stage === 'working',
  );
  const rejectedCandidates = candidates.filter(
    (c) => !c.deleted && c.stage === 'rejected',
  );
  const deletedCandidates = candidates.filter((c) => Boolean(c.deleted));

  const joinedDateOf = (c: Candidate) =>
    localDateOf(c.joiningDate || c.stageAt || c.createdAt);
  const rejectedDateOf = (c: Candidate) =>
    localDateOf(c.stageAt || c.updatedAt || c.createdAt);
  const deletedDateOf = (c: Candidate) =>
    localDateOf(c.deletedAt || c.updatedAt || c.createdAt);

  const curNewRows = contactRegisterRows.filter((r) =>
    inRange(r.addedDate, win.start, win.end),
  );
  const curJoinedRows = joinedCandidates.filter((c) =>
    inRange(joinedDateOf(c), win.start, win.end),
  );
  const curRejectedRows = rejectedCandidates.filter((c) =>
    inRange(rejectedDateOf(c), win.start, win.end),
  );
  const curDeletedRows = deletedCandidates.filter((c) =>
    inRange(deletedDateOf(c), win.start, win.end),
  );

  const counts: Record<StatMetricKey, number> = {
    new: curNewRows.length,
    joined: curJoinedRows.length,
    rejected: curRejectedRows.length,
    deleted: curDeletedRows.length,
  };

  let prevCounts: Record<StatMetricKey, number> = {
    new: 0,
    joined: 0,
    rejected: 0,
    deleted: 0,
  };

  if (win.prevStart && win.prevEnd) {
    prevCounts = {
      new: contactRegisterRows.filter((r) =>
        inRange(r.addedDate, win.prevStart, win.prevEnd),
      ).length,
      joined: joinedCandidates.filter((c) =>
        inRange(joinedDateOf(c), win.prevStart, win.prevEnd),
      ).length,
      rejected: rejectedCandidates.filter((c) =>
        inRange(rejectedDateOf(c), win.prevStart, win.prevEnd),
      ).length,
      deleted: deletedCandidates.filter((c) =>
        inRange(deletedDateOf(c), win.prevStart, win.prevEnd),
      ).length,
    };
  }

  const deltas: Record<StatMetricKey, number | null> =
    period === 'all'
      ? { new: null, joined: null, rejected: null, deleted: null }
      : {
          new: counts.new - prevCounts.new,
          joined: counts.joined - prevCounts.joined,
          rejected: counts.rejected - prevCounts.rejected,
          deleted: counts.deleted - prevCounts.deleted,
        };

  const lists: Record<StatMetricKey, ReportListItem[]> = {
    new: curNewRows
      .map(toNewListItem)
      .sort((a, b) => b.eventDate.localeCompare(a.eventDate)),
    joined: curJoinedRows
      .map((c) => toCandidateListItem(c, 'joined', joinedDateOf(c)))
      .sort((a, b) => b.eventDate.localeCompare(a.eventDate)),
    rejected: curRejectedRows
      .map((c) => toCandidateListItem(c, 'rejected', rejectedDateOf(c)))
      .sort((a, b) => b.eventDate.localeCompare(a.eventDate)),
    deleted: curDeletedRows
      .map((c) => toCandidateListItem(c, 'deleted', deletedDateOf(c)))
      .sort((a, b) => b.eventDate.localeCompare(a.eventDate)),
  };

  const comparisonBarData =
    period === 'all'
      ? [
          {
            label: 'New Contacts',
            current: counts.new,
            prev: 0,
          },
          {
            label: 'Joined',
            current: counts.joined,
            prev: 0,
          },
          {
            label: 'Rejected',
            current: counts.rejected,
            prev: 0,
          },
          {
            label: 'Deleted',
            current: counts.deleted,
            prev: 0,
          },
        ]
      : [
          { label: 'New Contacts', prev: prevCounts.new, current: counts.new },
          { label: 'Joined', prev: prevCounts.joined, current: counts.joined },
          { label: 'Rejected', prev: prevCounts.rejected, current: counts.rejected },
          { label: 'Deleted', prev: prevCounts.deleted, current: counts.deleted },
        ];

  // Trend chart: 7-day daily curve for Daily/Weekly, 4-week for Monthly, 6-month for Yearly/All
  const trendLabels: string[] = [];
  const newSeries: number[] = [];
  const joinedSeries: number[] = [];
  const rejectedSeries: number[] = [];

  if (period === 'daily' || period === 'weekly') {
    for (let i = 6; i >= 0; i -= 1) {
      const d = addDaysIso(today, -i);
      trendLabels.push(i === 0 ? 'Aaj' : i === 1 ? 'Kal' : formatDateShort(d));
      newSeries.push(contactRegisterRows.filter((r) => r.addedDate === d).length);
      joinedSeries.push(joinedCandidates.filter((c) => joinedDateOf(c) === d).length);
      rejectedSeries.push(
        rejectedCandidates.filter((c) => rejectedDateOf(c) === d).length,
      );
    }
  } else if (period === 'monthly') {
    for (let w = 3; w >= 0; w -= 1) {
      const end = addDaysIso(today, -w * 7);
      const start = addDaysIso(end, -6);
      trendLabels.push(w === 0 ? 'This Wk' : `${formatDateShort(start)}`);
      newSeries.push(
        contactRegisterRows.filter((r) => inRange(r.addedDate, start, end)).length,
      );
      joinedSeries.push(
        joinedCandidates.filter((c) => inRange(joinedDateOf(c), start, end)).length,
      );
      rejectedSeries.push(
        rejectedCandidates.filter((c) => inRange(rejectedDateOf(c), start, end)).length,
      );
    }
  } else {
    const [yStr, mStr] = today.split('-');
    const year = Number(yStr);
    const monthIdx = Number(mStr) - 1;
    for (let m = 5; m >= 0; m -= 1) {
      const dt = new Date(year, monthIdx - m, 1);
      const { start, end } = monthRange(dt.getFullYear(), dt.getMonth());
      trendLabels.push(
        dt.toLocaleDateString('en-US', { month: 'short' }),
      );
      newSeries.push(
        contactRegisterRows.filter((r) => inRange(r.addedDate, start, end)).length,
      );
      joinedSeries.push(
        joinedCandidates.filter((c) => inRange(joinedDateOf(c), start, end)).length,
      );
      rejectedSeries.push(
        rejectedCandidates.filter((c) => inRange(rejectedDateOf(c), start, end)).length,
      );
    }
  }

  const trendTitle =
    period === 'daily' || period === 'weekly'
      ? 'Daily Trend (Kal · Aaj · 7 Din)'
      : period === 'monthly'
        ? 'Weekly Trend (4 Hafte)'
        : 'Monthly Trend (6 Mahine)';

  const trendSubtitle =
    period === 'daily' || period === 'weekly'
      ? 'Har din kitne new contacts aaye, join hue aur reject hue'
      : 'Increment / decrement trajectory';

  const series: BlueprintLineSeries[] = [
    {
      key: 'new',
      label: 'New Contacts',
      values: newSeries,
      color: '#326496',
      area: true,
    },
    {
      key: 'joined',
      label: 'Joined',
      values: joinedSeries,
      color: '#2C6E49',
    },
    {
      key: 'rejected',
      label: 'Rejected',
      values: rejectedSeries,
      color: '#A2372C',
      dashed: true,
    },
  ];

  return {
    window: win,
    counts,
    prevCounts,
    deltas,
    lists,
    comparisonBarData,
    trendChart: {
      title: trendTitle,
      subtitle: trendSubtitle,
      labels: trendLabels,
      series,
    },
  };
}

export function stageLabelFor(stage: StageId): string {
  return STAGE_MAP[stage].label;
}
