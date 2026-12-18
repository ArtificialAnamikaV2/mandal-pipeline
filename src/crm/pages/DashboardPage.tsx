import { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Briefcase,
  CalendarClock,
  Check,
  DollarSign,
  FileText,
  Gauge,
  Layers,
  PieChart,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  AnalogGauge,
  AvatarMedallion,
  BlueprintLineChart,
  CardHeader,
  CompanyCrest,
  EmptyState,
  GroupedBarChart,
  KpiCard,
  LegalPad,
  MeterBar,
  Odometer,
  PageHeader,
  PaperCard,
  SegmentedControl,
  Sparkline,
  StatusTag,
  StickyNote,
  TactileButton,
  TactileCheckbox,
  TactileDonutChart,
  diffDaysFromToday,
  formatDateShort,
  formatRelativeDay,
  formatRelativeTimestamp,
  formatTime12h,
  todayIso,
  useSkeuoTheme,
  type Tone,
} from '../../kit';
import { useCrm } from '../store/CrmContext';
import type { DashboardWidgetId, Deal } from '../types';

type DashPeriod = 'quarter' | 'half' | 'year';
type ChartMode = 'revenue' | 'deals';

const TONE_COLOR: Record<Tone, string> = {
  default: '#574e45',
  accent: '#2f6b4f',
  green: '#2c6e49',
  red: '#a2372c',
  amber: '#a86418',
  navy: '#2e5185',
  blue: '#326496',
  plum: '#6d4a7f',
  brass: '#8b6622',
  slate: '#4f585d',
};

const SOURCE_PALETTE = [
  '#2f6b4f',
  '#35598f',
  '#c88a2b',
  '#6d4a7f',
  '#8e3a30',
  '#4f6272',
];

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function renderActivityIcon(iconName: string) {
  switch (iconName) {
    case 'trophy':
      return <Trophy size={13} />;
    case 'stamp':
    case 'file':
      return <FileText size={13} />;
    case 'calendar':
      return <CalendarClock size={13} />;
    case 'check':
      return <Check size={13} />;
    default:
      return <Activity size={13} />;
  }
}

export function DashboardPage() {
  const {
    user,
    team,
    stages,
    deals,
    contacts,
    tasks,
    events,
    activities,
    prefs,
    go,
    openDeal,
    openContact,
    openModal,
    toggleTask,
  } = useCrm();
  const { formatMoney, formatCompactMoney } = useSkeuoTheme();

  const [period, setPeriod] = useState<DashPeriod>('quarter');
  const [chartMode, setChartMode] = useState<ChartMode>('revenue');
  const [hoveredSource, setHoveredSource] = useState<number | null>(null);

  const show = (id: DashboardWidgetId) => !prefs.hiddenWidgets.includes(id);

  const today = todayIso();

  // Live Pipeline Metrics
  const openDeals = useMemo(
    () => deals.filter((d) => d.stage !== 'won' && d.stage !== 'lost'),
    [deals],
  );
  const wonDeals = useMemo(
    () => deals.filter((d) => d.stage === 'won'),
    [deals],
  );
  const lostDeals = useMemo(
    () => deals.filter((d) => d.stage === 'lost'),
    [deals],
  );

  const stageProbMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of stages) map.set(s.id, s.prob);
    return map;
  }, [stages]);

  const openTotal = useMemo(
    () => openDeals.reduce((sum, d) => sum + d.value, 0),
    [openDeals],
  );
  const wonTotal = useMemo(
    () => wonDeals.reduce((sum, d) => sum + d.value, 0),
    [wonDeals],
  );
  const weightedOpen = useMemo(
    () =>
      openDeals.reduce(
        (sum, d) => sum + Math.round((d.value * (stageProbMap.get(d.stage) ?? 0)) / 100),
        0,
      ),
    [openDeals, stageProbMap],
  );
  const closedCount = wonDeals.length + lostDeals.length;
  const winRate =
    closedCount > 0 ? Math.round((wonDeals.length / closedCount) * 100) : 0;
  const avgDeal =
    openDeals.length > 0 ? Math.round(openTotal / openDeals.length) : 0;

  // Sticky Note Data
  const closingThisWeek = useMemo(
    () =>
      openDeals.filter((d) => {
        const diff = diffDaysFromToday(d.close);
        return diff >= 0 && diff <= 7;
      }),
    [openDeals],
  );
  const closingWeekTotal = useMemo(
    () => closingThisWeek.reduce((s, d) => s + d.value, 0),
    [closingThisWeek],
  );

  const quietContact = useMemo(() => {
    const sorted = [...contacts]
      .filter((c) => c.status !== 'Churned')
      .sort((a, b) => diffDaysFromToday(a.lastTouch) - diffDaysFromToday(b.lastTouch));
    return sorted[0] ?? null;
  }, [contacts]);

  const overdueTasks = useMemo(
    () => tasks.filter((t) => !t.done && diffDaysFromToday(t.due) < 0),
    [tasks],
  );

  // User Quota (Elena's personal quota or team member match, scaled by period)
  const userQuotaMember = useMemo(
    () => team.find((m) => m.name === user.name) ?? team[0],
    [team, user.name],
  );
  const periodMult = period === 'quarter' ? 1 : period === 'half' ? 2 : 4;
  const quotaTarget = (userQuotaMember?.quota ?? 250000) * periodMult;

  const userWonLive = useMemo(() => {
    const baseHistorical = period === 'quarter' ? 0 : period === 'half' ? 210000 : 540000;
    const liveOwnWon = wonDeals
      .filter((d) => d.owner === user.name)
      .reduce((s, d) => s + d.value, 0);
    return baseHistorical + liveOwnWon;
  }, [wonDeals, user.name, period]);

  const commitTotal = useMemo(
    () =>
      openDeals
        .filter((d) => d.stage === 'negotiation' || d.stage === 'proposal')
        .reduce((s, d) => s + d.value, 0),
    [openDeals],
  );
  const bestCaseTotal = userWonLive + openTotal;
  const quotaPct =
    quotaTarget > 0 ? Math.min(140, Math.round((userWonLive / quotaTarget) * 100)) : 0;
  const quotaRemaining = Math.max(0, quotaTarget - userWonLive);

  // Revenue vs Target + Deals Created vs Closed (historical baseline + live delta)
  const chartModel = useMemo(() => {
    const monthNames = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    const now = new Date();
    const count = period === 'quarter' ? 3 : period === 'half' ? 6 : 12;
    const baseRev = [145000, 168000, 192000, 184000, 215000, 238000, 224000, 256000, 272000, 248000, 286000];
    const baseTarget = [160000, 175000, 185000, 195000, 210000, 225000, 230000, 245000, 260000, 265000, 275000];
    const baseCreated = [9, 11, 13, 10, 14, 15, 12, 16, 17, 14, 18];
    const baseClosed = [4, 5, 6, 5, 7, 8, 6, 8, 9, 7, 9];

    const labels: string[] = [];
    const revenue: number[] = [];
    const target: number[] = [];
    const barRows: Array<{ label: string; created: number; closed: number }> = [];

    for (let i = count - 1; i >= 0; i -= 1) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const lbl = monthNames[dt.getMonth()];
      labels.push(lbl);

      const isCurrent = i === 0;
      const histIdx = (count - 1 - i) % baseRev.length;
      const revVal = isCurrent ? wonTotal : baseRev[histIdx];
      const tgtVal = isCurrent ? Math.round(quotaTarget / count) : baseTarget[histIdx];
      revenue.push(revVal);
      target.push(tgtVal);

      barRows.push({
        label: lbl,
        created: isCurrent ? deals.length : baseCreated[histIdx],
        closed: isCurrent ? wonDeals.length : baseClosed[histIdx],
      });
    }

    return { labels, revenue, target, barRows };
  }, [period, wonTotal, quotaTarget, deals.length, wonDeals.length]);

  // Pipeline by stage breakdown
  const stageBreakdown = useMemo(() => {
    const openStages = stages.filter((s) => s.id !== 'lost');
    const maxStageVal = Math.max(
      1,
      ...openStages.map((s) =>
        deals
          .filter((d) => d.stage === s.id)
          .reduce((sum, d) => sum + d.value, 0),
      ),
    );
    const totalAll = Math.max(
      1,
      openStages.reduce(
        (acc, s) =>
          acc +
          deals
            .filter((d) => d.stage === s.id)
            .reduce((sum, d) => sum + d.value, 0),
        0,
      ),
    );
    return openStages.map((s) => {
      const stageDeals = deals.filter((d) => d.stage === s.id);
      const sum = stageDeals.reduce((acc, d) => acc + d.value, 0);
      return {
        stage: s,
        count: stageDeals.length,
        value: sum,
        barPct: Math.round((sum / maxStageVal) * 100),
        ribbonPct: (sum / totalAll) * 100,
      };
    });
  }, [stages, deals]);

  // Closing Soon
  const closingSoonDeals = useMemo(() => {
    return [...openDeals]
      .sort((a, b) => a.close.localeCompare(b.close))
      .slice(0, 5);
  }, [openDeals]);

  // Today's Agenda
  const todayEvents = useMemo(() => {
    const todays = events
      .filter((ev) => ev.date === today)
      .sort((a, b) => a.start.localeCompare(b.start));
    if (todays.length > 0) return todays.slice(0, 4);
    return [...events]
      .filter((ev) => ev.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
      .slice(0, 4);
  }, [events, today]);

  // To-do legal pad tasks
  const padTasks = useMemo(() => {
    return [...tasks]
      .sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due))
      .slice(0, 6);
  }, [tasks]);

  // Lead Sources dynamically computed from deals
  const leadSources = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of deals) {
      const src = d.source || 'Other';
      counts.set(src, (counts.get(src) ?? 0) + d.value);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([label, value], idx) => ({
        label,
        value,
        color: SOURCE_PALETTE[idx % SOURCE_PALETTE.length],
      }));
  }, [deals]);

  // Top Performers leaderboard (dynamically reflects live team[].won)
  const leaderboard = useMemo(() => {
    return [...team]
      .map((member) => {
        const totalWon = member.won;
        const attainment =
          member.quota > 0 ? Math.round((totalWon / member.quota) * 100) : 0;
        return { ...member, totalWon, attainment };
      })
      .sort((a, b) => b.totalWon - a.totalWon)
      .slice(0, 5);
  }, [team]);

  const stageColor = (stageId: Deal['stage']) => {
    const meta = stages.find((s) => s.id === stageId);
    return meta ? TONE_COLOR[meta.tone] : TONE_COLOR.accent;
  };

  return (
    <div>
      <PageHeader
        title={`${getTimeGreeting()}, ${user.first}`}
        inkFromWordIndex={2}
        subtitle={`Here is what needs your pen today · ${openDeals.length} open deals in motion`}
        actions={
          <>
            <SegmentedControl
              size="sm"
              label="Dashboard period"
              value={period}
              onChange={setPeriod}
              items={[
                { key: 'quarter', label: 'Quarter' },
                { key: 'half', label: '6 months' },
                { key: 'year', label: 'Year' },
              ]}
            />
            <TactileButton
              variant="solid"
              onClick={() => openModal('deal')}
            >
              <Plus size={15} /> New deal
            </TactileButton>
          </>
        }
      />

      {/* 1. Sticky Notes */}
      {show('notes') && (
        <section className="dash-notes" aria-label="Desk sticky notes">
          <StickyNote
            tone="yellow"
            tiltDeg={-1.4}
            delayMs={0}
            onClick={() => go('pipeline')}
          >
            <div className="dash-note__kicker">This week</div>
            <div className="dash-note__val">
              {closingThisWeek.length} closing · {formatCompactMoney(closingWeekTotal)}
            </div>
            <div className="dash-note__sub">
              {closingThisWeek[0]
                ? `Next: ${closingThisWeek[0].company}`
                : 'Pipeline clear this week'}
            </div>
          </StickyNote>

          <StickyNote
            tone="pink"
            tiltDeg={1.2}
            delayMs={55}
            onClick={() =>
              quietContact ? openContact(quietContact.id) : go('contacts')
            }
          >
            <div className="dash-note__kicker">Gone quiet</div>
            <div className="dash-note__val">
              {quietContact ? quietContact.name : 'All warm'}
            </div>
            <div className="dash-note__sub">
              {quietContact
                ? `${Math.max(0, -diffDaysFromToday(quietContact.lastTouch))}d since last touch · ${quietContact.company}`
                : 'Every contact touched recently'}
            </div>
          </StickyNote>

          <StickyNote
            tone="blue"
            tiltDeg={-0.8}
            delayMs={110}
            onClick={() => go('tasks')}
          >
            <div className="dash-note__kicker">Overdue</div>
            <div className="dash-note__val">
              {overdueTasks.length} {overdueTasks.length === 1 ? 'task' : 'tasks'}
            </div>
            <div className="dash-note__sub">
              {overdueTasks[0]
                ? overdueTasks[0].title
                : 'Legal pad is caught up!'}
            </div>
          </StickyNote>

          <StickyNote
            tone="green"
            tiltDeg={1.5}
            delayMs={165}
            onClick={() => go('reports')}
          >
            <div className="dash-note__kicker">Quota</div>
            <div className="dash-note__val">
              {quotaPct}% hit · {formatCompactMoney(quotaRemaining)} left
            </div>
            <div className="dash-note__sub">
              Target {formatCompactMoney(quotaTarget)} this{' '}
              {period === 'quarter' ? 'quarter' : period === 'half' ? 'half' : 'year'}
            </div>
          </StickyNote>
        </section>
      )}

      {/* 2. 4 KPI Cards */}
      {show('kpis') && (
        <section className="crm-kpi-grid" aria-label="Key metrics">
          <KpiCard
            icon={<Briefcase size={14} />}
            label="Open pipeline"
            value={openTotal}
            format={formatCompactMoney}
            delta={12.4}
            note={`${openDeals.length} active deals`}
            delayMs={40}
            sparkline={
              <Sparkline
                values={[320, 345, 360, 392, 415, Math.max(100, Math.round(openTotal / 1000))]}
                color="var(--accent)"
              />
            }
          />
          <KpiCard
            icon={<Trophy size={14} />}
            label="Won"
            value={wonTotal}
            format={formatCompactMoney}
            delta={18.2}
            note={`${wonDeals.length} closed won`}
            delayMs={80}
            sparkline={
              <Sparkline
                values={[140, 185, 210, 240, 275, Math.max(80, Math.round(wonTotal / 1000))]}
                color="var(--tone-green)"
              />
            }
          />
          <KpiCard
            icon={<Target size={14} />}
            label="Win rate"
            value={winRate}
            format={(n) => `${Math.round(n)}%`}
            delta={4.5}
            note={`${wonDeals.length}W · ${lostDeals.length}L`}
            delayMs={120}
            sparkline={
              <Sparkline
                values={[42, 46, 48, 52, 54, winRate]}
                color="var(--tone-blue)"
              />
            }
          />
          <KpiCard
            icon={<DollarSign size={14} />}
            label="Avg deal size"
            value={avgDeal}
            format={formatCompactMoney}
            delta={6.8}
            note={`Weighted ${formatCompactMoney(weightedOpen)}`}
            delayMs={160}
            sparkline={
              <Sparkline
                values={[44, 48, 52, 55, 59, Math.max(10, Math.round(avgDeal / 1000))]}
                color="var(--tone-plum)"
              />
            }
          />
        </section>
      )}

      {/* 3 & 4. Revenue Chart + Quota Instrument */}
      {(show('revenue') || show('quota')) && (
        <section className="dash-grid-main">
          {show('revenue') && (
            <PaperCard delayMs={120}>
              <CardHeader
                icon={<TrendingUp size={16} />}
                title={
                  chartMode === 'revenue'
                    ? 'Revenue vs Target'
                    : 'Deals Created vs Closed'
                }
                subtitle={
                  chartMode === 'revenue'
                    ? 'Closed revenue compared against quota pace'
                    : 'Monthly pipeline inflow vs closed wins'
                }
                actions={
                  <SegmentedControl
                    size="sm"
                    label="Chart mode"
                    value={chartMode}
                    onChange={setChartMode}
                    items={[
                      { key: 'revenue', label: 'Revenue' },
                      { key: 'deals', label: 'Deal flow' },
                    ]}
                  />
                }
              />
              {chartMode === 'revenue' ? (
                <BlueprintLineChart
                  labels={chartModel.labels}
                  format={formatCompactMoney}
                  series={[
                    {
                      key: 'rev',
                      label: 'Closed revenue',
                      values: chartModel.revenue,
                      color: '#2f6b4f',
                      area: true,
                    },
                    {
                      key: 'tgt',
                      label: 'Target',
                      values: chartModel.target,
                      color: '#8e3a30',
                      dashed: true,
                    },
                  ]}
                />
              ) : (
                <GroupedBarChart
                  data={chartModel.barRows}
                  keys={[
                    { key: 'created', label: 'Created', color: '#35598f' },
                    { key: 'closed', label: 'Closed won', color: '#2f6b4f' },
                  ]}
                />
              )}
            </PaperCard>
          )}

          {show('quota') && (
            <PaperCard screwed delayMs={180}>
              <CardHeader
                icon={<Gauge size={16} />}
                title="Your Quota"
                subtitle={`${user.name} · ${period === 'quarter' ? 'This quarter' : period === 'half' ? '6 months' : 'Full year'}`}
              />
              <div className="dash-quota-body">
                <AnalogGauge
                  value={quotaPct}
                  max={120}
                  unit="%"
                  label="Quota Attainment"
                  marks={[0, 30, 60, 90, 120]}
                  zones={[
                    { from: 0, to: 50, color: '#a2372c' },
                    { from: 50, to: 85, color: '#c88a2b' },
                    { from: 85, to: 120, color: '#2f6b4f' },
                  ]}
                />
                <div className="dash-quota-odo">
                  <Odometer text={formatCompactMoney(userWonLive)} size="md" />
                  <span className="dash-quota-odo__lbl">
                    of {formatCompactMoney(quotaTarget)} target
                  </span>
                </div>
                <div className="dash-quota-meters">
                  <div className="dash-meter-row">
                    <div className="dash-meter-row__hd">
                      <span>Closed</span>
                      <span className="dash-meter-row__val">
                        {formatMoney(userWonLive)}
                      </span>
                    </div>
                    <MeterBar
                      label="Closed quota"
                      value={Math.min(100, (userWonLive / Math.max(1, quotaTarget)) * 100)}
                      tone="green"
                      size="sm"
                    />
                  </div>
                  <div className="dash-meter-row">
                    <div className="dash-meter-row__hd">
                      <span>Commit</span>
                      <span className="dash-meter-row__val">
                        {formatMoney(commitTotal)}
                      </span>
                    </div>
                    <MeterBar
                      label="Commit pipeline"
                      value={Math.min(100, (commitTotal / Math.max(1, quotaTarget)) * 100)}
                      tone="plum"
                      size="sm"
                    />
                  </div>
                  <div className="dash-meter-row">
                    <div className="dash-meter-row__hd">
                      <span>Best case</span>
                      <span className="dash-meter-row__val">
                        {formatMoney(bestCaseTotal)}
                      </span>
                    </div>
                    <MeterBar
                      label="Best case forecast"
                      value={Math.min(100, (bestCaseTotal / Math.max(1, quotaTarget)) * 100)}
                      tone="blue"
                      size="sm"
                    />
                  </div>
                </div>
              </div>
            </PaperCard>
          )}
        </section>
      )}

      {/* 5 & 6. Pipeline by Stage + Closing Soon */}
      {(show('stages') || show('closing')) && (
        <section className="dash-grid-mid">
          {show('stages') && (
            <PaperCard delayMs={140}>
              <CardHeader
                icon={<Layers size={16} />}
                title="Pipeline by Stage"
                subtitle="Live stage volume & weighted forecast"
                actions={
                  <TactileButton size="tiny" onClick={() => go('pipeline')}>
                    Open board
                  </TactileButton>
                }
              />
              <div className="dash-ribbon" aria-hidden="true">
                {stageBreakdown.map((row) => (
                  <div
                    key={row.stage.id}
                    className="dash-ribbon__seg"
                    style={{
                      width: `${row.ribbonPct}%`,
                      background: stageColor(row.stage.id),
                    }}
                    title={`${row.stage.label}: ${formatCompactMoney(row.value)}`}
                  />
                ))}
              </div>
              <div className="dash-stages">
                {stageBreakdown.map((row, idx) => (
                  <div key={row.stage.id} className="dash-stage-row">
                    <div className="dash-stage-tab">
                      <span>{row.stage.label}</span>
                      <span className="dash-stage-count">{row.count}</span>
                    </div>
                    <MeterBar
                      label={`${row.stage.label} value`}
                      value={row.barPct}
                      tone={row.stage.tone}
                      index={idx}
                    />
                    <span
                      className="sk-mono"
                      style={{ textAlign: 'right', fontSize: 12, fontWeight: 600 }}
                    >
                      {formatCompactMoney(row.value)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="dash-forecast-foot">
                <div className="dash-forecast-stat">
                  <div className="dash-forecast-stat__lbl">Weighted Forecast</div>
                  <div className="dash-forecast-stat__val">
                    {formatCompactMoney(weightedOpen)}
                  </div>
                </div>
                <div className="dash-forecast-stat">
                  <div className="dash-forecast-stat__lbl">Coverage</div>
                  <div className="dash-forecast-stat__val">
                    {quotaRemaining > 0
                      ? `${(openTotal / quotaRemaining).toFixed(1)}x`
                      : 'Covered'}
                  </div>
                </div>
                <div className="dash-forecast-stat">
                  <div className="dash-forecast-stat__lbl">Avg Deal</div>
                  <div className="dash-forecast-stat__val">
                    {formatCompactMoney(avgDeal)}
                  </div>
                </div>
              </div>
            </PaperCard>
          )}

          {show('closing') && (
            <PaperCard delayMs={180}>
              <CardHeader
                icon={<BarChart3 size={16} />}
                title="Closing Soon"
                subtitle="Click any deal to open its dossier"
                actions={
                  <TactileButton size="tiny" onClick={() => go('pipeline')}>
                    View all
                  </TactileButton>
                }
              />
              {closingSoonDeals.length === 0 ? (
                <EmptyState
                  title="No open deals"
                  body="Create a deal to track upcoming closes."
                />
              ) : (
                <div className="dash-closing-list">
                  {closingSoonDeals.map((deal) => {
                    const st = stages.find((s) => s.id === deal.stage);
                    return (
                      <button
                        key={deal.id}
                        type="button"
                        className="dash-closing-row"
                        onClick={() => openDeal(deal.id)}
                      >
                        <CompanyCrest name={deal.company} size={30} />
                        <div style={{ minWidth: 0 }}>
                          <div className="dash-closing-row__title">
                            {deal.name}
                          </div>
                          <div className="dash-closing-row__sub">
                            {deal.company} · {formatDateShort(deal.close)} (
                            {formatRelativeDay(deal.close)})
                          </div>
                        </div>
                        <div className="dash-closing-row__right">
                          <span className="dash-closing-row__val">
                            {formatMoney(deal.value)}
                          </span>
                          <StatusTag tone={st?.tone ?? 'default'}>
                            {st?.label ?? deal.stage}
                          </StatusTag>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </PaperCard>
          )}
        </section>
      )}

      {/* 7, 8, 9. Agenda + To-do Legal Pad + Lead Sources */}
      {(show('agenda') || show('tasks') || show('sources')) && (
        <section className="dash-grid-tri">
          {show('agenda') && (
            <PaperCard delayMs={160}>
              <CardHeader
                icon={<CalendarClock size={16} />}
                title="Today's Agenda"
                subtitle={formatDateShort(today)}
                actions={
                  <TactileButton size="tiny" onClick={() => go('calendar')}>
                    Blotter
                  </TactileButton>
                }
              />
              {todayEvents.length === 0 ? (
                <EmptyState
                  title="Clear desk"
                  body="No appointments scheduled today."
                />
              ) : (
                <div className="dash-agenda-list">
                  {todayEvents.map((ev) => (
                    <div key={ev.id} className="dash-agenda-item">
                      <div style={{ minWidth: 0 }}>
                        <div className="dash-agenda-item__title">{ev.title}</div>
                        <div className="dash-agenda-item__meta">
                          {ev.with} · {ev.where}
                        </div>
                      </div>
                      <span className="dash-agenda-item__time">
                        {formatTime12h(ev.start)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </PaperCard>
          )}

          {show('tasks') && (
            <LegalPad
              brandLabel="TO-DO · LEGAL PAD"
              headerSlot={
                <TactileButton size="tiny" onClick={() => go('tasks')}>
                  All tasks
                </TactileButton>
              }
            >
              <div className="dash-todo-list">
                {padTasks.map((task) => (
                  <div key={task.id} className="dash-todo-item">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 9,
                        minWidth: 0,
                        flex: '1 1 auto',
                      }}
                    >
                      <TactileCheckbox
                        checked={task.done}
                        onChange={() => toggleTask(task.id)}
                        label={task.title}
                        hideLabel
                      />
                      <span
                        className={[
                          'dash-todo-label',
                          task.done ? 'is-done' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        style={{ cursor: 'pointer' }}
                        onClick={() => toggleTask(task.id)}
                      >
                        {task.title}
                      </span>
                    </div>
                    <span
                      className="sk-mono"
                      style={{
                        fontSize: 10.5,
                        color:
                          !task.done && diffDaysFromToday(task.due) < 0
                            ? 'var(--tone-red)'
                            : '#5d4f34',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {formatRelativeDay(task.due)}
                    </span>
                  </div>
                ))}
              </div>
            </LegalPad>
          )}

          {show('sources') && (
            <PaperCard delayMs={200}>
              <CardHeader
                icon={<PieChart size={16} />}
                title="Lead Sources"
                subtitle="Pipeline value by origination channel"
              />
              <div className="dash-sources-wrap">
                <TactileDonutChart
                  data={leadSources}
                  size={162}
                  stroke={24}
                  format={formatCompactMoney}
                  onHover={setHoveredSource}
                />
                <div className="dash-sources-legend">
                  {leadSources.map((src, idx) => (
                    <div
                      key={src.label}
                      className={[
                        'dash-source-row',
                        hoveredSource === idx ? 'is-active' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 7,
                        }}
                      >
                        <span
                          className="dash-source-dot"
                          style={{ background: src.color }}
                        />
                        <span>{src.label}</span>
                      </span>
                      <span className="sk-mono" style={{ fontWeight: 600 }}>
                        {formatCompactMoney(src.value)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </PaperCard>
          )}
        </section>
      )}

      {/* 10 & 11. Top Performers + Recent Activity */}
      {(show('leaders') || show('activity')) && (
        <section className="dash-grid-mid">
          {show('leaders') && (
            <PaperCard delayMs={180}>
              <CardHeader
                icon={<Award size={16} />}
                title="Top Performers"
                subtitle="Closed revenue & quota attainment"
                actions={
                  <TactileButton size="tiny" onClick={() => go('reports')}>
                    Full report
                  </TactileButton>
                }
              />
              <div className="dash-leaders">
                {leaderboard.map((member, idx) => {
                  const medalCls =
                    idx === 0
                      ? 'dash-medal--1'
                      : idx === 1
                        ? 'dash-medal--2'
                        : idx === 2
                          ? 'dash-medal--3'
                          : 'dash-medal--rest';
                  return (
                    <div key={member.id} className="dash-leader-row">
                      <span className={`dash-medal ${medalCls}`}>
                        {idx + 1}
                      </span>
                      <AvatarMedallion name={member.name} size={30} />
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            gap: 8,
                            fontSize: 13,
                            fontWeight: 600,
                            marginBottom: 4,
                          }}
                        >
                          <span>{member.name}</span>
                          <span className="sk-mono">
                            {formatCompactMoney(member.totalWon)}
                          </span>
                        </div>
                        <MeterBar
                          label={`${member.name} quota attainment`}
                          value={Math.min(100, member.attainment)}
                          tone={idx === 0 ? 'brass' : 'accent'}
                          size="sm"
                          index={idx}
                        />
                      </div>
                      <span
                        className="sk-mono"
                        style={{ fontSize: 11.5, color: 'var(--muted)' }}
                      >
                        {member.attainment}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </PaperCard>
          )}

          {show('activity') && (
            <PaperCard delayMs={220}>
              <CardHeader
                icon={<Sparkles size={16} />}
                title="Recent Activity"
                subtitle="Chronological desk dispatch"
              />
              <div className="dash-activity-list">
                {activities.slice(0, 6).map((act) => (
                  <div key={act.id} className="dash-activity-item">
                    <span
                      className={`dash-activity-icon sk-tone-${act.tone}`}
                      aria-hidden="true"
                    >
                      {renderActivityIcon(act.icon)}
                    </span>
                    <div style={{ minWidth: 0, flex: '1 1 auto' }}>
                      <div className="dash-activity-text">
                        <strong>{act.who}</strong> {act.verb}{' '}
                        <span style={{ fontWeight: 600 }}>{act.what}</span>
                        {typeof act.amount === 'number' && (
                          <span className="sk-mono" style={{ marginLeft: 6, color: 'var(--accent)' }}>
                            {formatCompactMoney(act.amount)}
                          </span>
                        )}
                      </div>
                      <div className="dash-activity-time">
                        {formatRelativeTimestamp(act.at)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </PaperCard>
          )}
        </section>
      )}
    </div>
  );
}
