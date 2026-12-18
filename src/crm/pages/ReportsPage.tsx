import { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Clock,
  DollarSign,
  Download,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  ActivityHeatmap,
  AnalogGauge,
  AvatarMedallion,
  BlueprintLineChart,
  CardHeader,
  GroupedBarChart,
  KpiCard,
  MeterBar,
  Odometer,
  PageHeader,
  PaperCard,
  SegmentedControl,
  StatusTag,
  TactileButton,
  TactileDonutChart,
  downloadFile,
  parseIsoDate,
  toCsv,
  todayIso,
  useSkeuoTheme,
} from '../../kit';
import { useCrm } from '../store/CrmContext';
import type { ReasonStat } from '../types';

type ReportPeriod = 'quarter' | 'half' | 'year';

const SOURCE_COLORS: Record<string, string> = {
  Inbound: '#2f6b4f',
  Outbound: '#35598f',
  Referral: '#8a5a2b',
  Partner: '#6d4a7f',
  Expansion: '#a86418',
  Conference: '#8e3a30',
};

export function ReportsPage() {
  const {
    deals,
    stages,
    team,
    winReasons,
    lossReasons,
    activityHeatmap,
    pushToast,
  } = useCrm();
  const { formatCompactMoney, formatMoney } = useSkeuoTheme();

  const [period, setPeriod] = useState<ReportPeriod>('quarter');

  const wonDeals = useMemo(
    () => deals.filter((d) => d.stage === 'won'),
    [deals],
  );
  const lostDeals = useMemo(
    () => deals.filter((d) => d.stage === 'lost'),
    [deals],
  );
  const openDeals = useMemo(
    () => deals.filter((d) => d.stage !== 'won' && d.stage !== 'lost'),
    [deals],
  );

  const stageMap = useMemo(
    () => new Map(stages.map((s) => [s.id, s])),
    [stages],
  );

  const periodFactor = period === 'quarter' ? 1 : period === 'half' ? 1.92 : 3.75;

  const instrumentMetrics = useMemo(() => {
    const teamQuota = team.reduce((sum, m) => sum + m.quota, 0);
    const liveWonSum = wonDeals.reduce((sum, d) => sum + d.value, 0);
    const totalWon = team.reduce((sum, m) => sum + m.won, 0);
    const quotaPct = teamQuota > 0 ? Math.round((totalWon / teamQuota) * 100) : 0;

    const weightedPipeline = openDeals.reduce((sum, d) => {
      const prob = stageMap.get(d.stage)?.prob ?? 0;
      return sum + d.value * (prob / 100);
    }, 0);
    const forecastTotal = liveWonSum + weightedPipeline;
    const forecastPct =
      teamQuota > 0 ? Math.round((forecastTotal / teamQuota) * 100) : 0;

    const totalTouches = activityHeatmap
      .flat()
      .reduce((sum, v) => sum + v, 0);
    const weeklyAvg = Math.round(
      totalTouches / Math.max(1, activityHeatmap.length),
    );
    const activityScore = Math.min(100, Math.round((weeklyAvg / 40) * 100));

    return {
      teamQuota,
      totalWon,
      quotaPct,
      forecastTotal,
      forecastPct,
      totalTouches,
      weeklyAvg,
      activityScore,
    };
  }, [team, wonDeals, openDeals, stageMap, activityHeatmap]);

  const kpiStats = useMemo(() => {
    const baseWonRev = wonDeals.reduce((sum, d) => sum + d.value, 0);
    const historicalBase =
      period === 'quarter' ? 0 : period === 'half' ? 460000 : 1240000;
    const revenue = baseWonRev + historicalBase;

    const decidedCount = wonDeals.length + lostDeals.length;
    const closeRate =
      decidedCount > 0 ? Math.round((wonDeals.length / decidedCount) * 100) : 0;

    const avgWon =
      wonDeals.length > 0 ? Math.round(baseWonRev / wonDeals.length) : 0;

    const cycleDaysList = wonDeals.map((d) => {
      const diffMs =
        parseIsoDate(d.close).getTime() - parseIsoDate(d.created).getTime();
      return Math.max(7, Math.round(diffMs / 86_400_000));
    });
    const avgCycle =
      cycleDaysList.length > 0
        ? Math.round(
            cycleDaysList.reduce((a, b) => a + b, 0) / cycleDaysList.length,
          )
        : 28;

    return { revenue, closeRate, avgWon, avgCycle };
  }, [wonDeals, lostDeals, period]);

  const revenueChartData = useMemo(() => {
    const wonSum = wonDeals.reduce((s, d) => s + d.value, 0);
    if (period === 'quarter') {
      return {
        labels: ['Month 1', 'Month 2', 'Month 3 (Curr)'],
        actual: [248000, 312000, Math.round(wonSum * 0.96)],
        target: [260000, 300000, 340000],
      };
    }
    if (period === 'half') {
      return {
        labels: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
        actual: [215000, 238000, 264000, 248000, 312000, Math.round(wonSum * 0.96)],
        target: [220000, 240000, 260000, 280000, 300000, 340000],
      };
    }
    return {
      labels: ['Q1', 'Q2', 'Q3', 'Q4'],
      actual: [680000, 745000, 812000, Math.round(wonSum + 410000)],
      target: [700000, 760000, 820000, 935000],
    };
  }, [wonDeals, period]);

  const funnelStages = useMemo(() => {
    const orderedIds = ['lead', 'qualified', 'proposal', 'negotiation', 'won'] as const;
    const rows = orderedIds.map((id) => {
      const meta = stageMap.get(id);
      const stageIdx = orderedIds.indexOf(id);
      // Cumulative funnel: deals at or past this stage (excluding lost)
      const cumulativeDeals = deals.filter((d) => {
        if (d.stage === 'lost') return false;
        const dIdx = orderedIds.indexOf(d.stage as (typeof orderedIds)[number]);
        return dIdx >= stageIdx;
      });
      const val = cumulativeDeals.reduce((sum, d) => sum + d.value, 0);
      return {
        id,
        label: meta?.label ?? id,
        tone: meta?.tone ?? 'accent',
        count: cumulativeDeals.length,
        value: val,
      };
    });

    const topCount = Math.max(1, rows[0]?.count ?? 1);
    return rows.map((row, idx) => {
      const prevCount = idx === 0 ? row.count : rows[idx - 1].count;
      const stepConv =
        idx === 0 || prevCount === 0
          ? 100
          : Math.round((row.count / prevCount) * 100);
      return {
        ...row,
        pctOfTop: Math.round((row.count / topCount) * 100),
        stepConv,
      };
    });
  }, [deals, stageMap]);

  const leaderboard = useMemo(() => {
    return [...team]
      .map((member) => {
        const wonAdjusted =
          period === 'quarter'
            ? member.won
            : Math.round(member.won * periodFactor * 0.55);
        const quotaAdjusted =
          period === 'quarter'
            ? member.quota
            : Math.round(member.quota * periodFactor * 0.55);
        const attainment =
          quotaAdjusted > 0 ? Math.round((wonAdjusted / quotaAdjusted) * 100) : 0;
        return {
          ...member,
          wonAdjusted,
          quotaAdjusted,
          attainment,
        };
      })
      .sort((a, b) => b.attainment - a.attainment);
  }, [team, period, periodFactor]);

  const dealFlowData = useMemo(() => {
    if (period === 'quarter') {
      return [
        { label: 'Oct', created: 9, won: 4, lost: 2 },
        { label: 'Nov', created: 11, won: 5, lost: 1 },
        { label: 'Dec', created: Math.max(6, openDeals.length), won: wonDeals.length + 3, lost: lostDeals.length },
      ];
    }
    return [
      { label: 'Jul', created: 7, won: 3, lost: 2 },
      { label: 'Aug', created: 8, won: 4, lost: 1 },
      { label: 'Sep', created: 10, won: 4, lost: 2 },
      { label: 'Oct', created: 9, won: 4, lost: 2 },
      { label: 'Nov', created: 11, won: 5, lost: 1 },
      { label: 'Dec', created: Math.max(6, openDeals.length), won: wonDeals.length + 3, lost: lostDeals.length },
    ];
  }, [period, openDeals.length, wonDeals.length, lostDeals.length]);

  const dynamicLossReasons = useMemo<ReasonStat[]>(() => {
    const map = new Map<string, { count: number; value: number }>();
    for (const stat of lossReasons) {
      map.set(stat.reason, { count: stat.count, value: stat.value });
    }
    // Incorporate any newly lost deals (beyond seeded dl-11 & dl-12) dynamically
    for (const d of lostDeals) {
      if (d.id === 'dl-11' || d.id === 'dl-12') continue;
      const reason = d.lostReason?.trim() || 'Other';
      const existing = map.get(reason) ?? { count: 0, value: 0 };
      map.set(reason, {
        count: existing.count + 1,
        value: existing.value + d.value,
      });
    }
    return Array.from(map.entries())
      .map(([reason, data]) => ({ reason, ...data }))
      .sort((a, b) => b.value - a.value);
  }, [lossReasons, lostDeals]);

  const sourceBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of deals) {
      map.set(d.source, (map.get(d.source) ?? 0) + d.value);
    }
    return Array.from(map.entries())
      .map(([label, value]) => ({
        label,
        value,
        color: SOURCE_COLORS[label] ?? '#4f6272',
      }))
      .sort((a, b) => b.value - a.value);
  }, [deals]);

  const maxWinVal = Math.max(1, ...winReasons.map((r) => r.value));
  const maxLossVal = Math.max(1, ...dynamicLossReasons.map((r) => r.value));

  const handleExportCsv = () => {
    const rows = deals.map((d) => ({
      id: d.id,
      name: d.name,
      company: d.company,
      stage: stageMap.get(d.stage)?.label ?? d.stage,
      value: d.value,
      owner: d.owner,
      source: d.source,
      close: d.close,
      lostReason: d.lostReason ?? '',
    }));
    const filename = `folio-revenue-report-${period}-${todayIso()}.csv`;
    downloadFile(filename, toCsv(rows), 'text/csv;charset=utf-8');
    pushToast({
      title: 'Report exported',
      body: `Downloaded ${filename}`,
    });
  };

  return (
    <div>
      <PageHeader
        title="Revenue & Win/Loss Reports"
        inkFromWordIndex={2}
        subtitle="Brass-plate instrument panel, conversion funnel, and 26-week desk cadence"
        actions={
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <SegmentedControl<ReportPeriod>
              label="Reporting period"
              value={period}
              onChange={setPeriod}
              items={[
                { key: 'quarter', label: 'Quarter' },
                { key: 'half', label: 'Half year' },
                { key: 'year', label: 'Year' },
              ]}
            />
            <TactileButton onClick={handleExportCsv}>
              <Download size={14} /> Export CSV
            </TactileButton>
          </div>
        }
      />

      {/* 3 Screwed Brass-Nameplate Instrument Gauges */}
      <div className="rep-gauges-grid">
        <PaperCard screwed className="rep-gauge-card" delayMs={0}>
          <span className="rep-nameplate">Team Quota</span>
          <AnalogGauge
            value={instrumentMetrics.quotaPct}
            max={120}
            unit="%"
            size={172}
            label="Attainment"
            marks={[0, 30, 60, 90, 120]}
            delayMs={60}
          />
          <Odometer
            text={formatCompactMoney(instrumentMetrics.totalWon)}
            size="md"
            delayMs={120}
          />
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>
            Target {formatCompactMoney(instrumentMetrics.teamQuota)}
          </div>
        </PaperCard>

        <PaperCard screwed className="rep-gauge-card" delayMs={60}>
          <span className="rep-nameplate">Quarter Forecast</span>
          <AnalogGauge
            value={instrumentMetrics.forecastPct}
            max={140}
            unit="%"
            size={172}
            label="Weighted coverage"
            marks={[0, 35, 70, 105, 140]}
            delayMs={120}
          />
          <Odometer
            text={formatCompactMoney(instrumentMetrics.forecastTotal)}
            size="md"
            delayMs={180}
          />
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>
            Closed won + stage-weighted open pipeline
          </div>
        </PaperCard>

        <PaperCard screwed className="rep-gauge-card" delayMs={120}>
          <span className="rep-nameplate">Activity</span>
          <AnalogGauge
            value={instrumentMetrics.activityScore}
            max={100}
            unit="%"
            size={172}
            label="Cadence index"
            marks={[0, 25, 50, 75, 100]}
            delayMs={180}
          />
          <Odometer
            text={`${instrumentMetrics.totalTouches} touches`}
            size="md"
            delayMs={240}
          />
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>
            {instrumentMetrics.weeklyAvg} avg touches / week
          </div>
        </PaperCard>
      </div>

      {/* 4 KPIs */}
      <div className="crm-kpi-grid">
        <KpiCard
          icon={<DollarSign size={14} />}
          label="Revenue"
          value={kpiStats.revenue}
          format={formatCompactMoney}
          delta={14.2}
          note={`Closed won (${period})`}
          delayMs={0}
        />
        <KpiCard
          icon={<Target size={14} />}
          label="Close rate"
          value={kpiStats.closeRate}
          format={(n) => `${Math.round(n)}%`}
          delta={3.4}
          note={`${wonDeals.length} won · ${lostDeals.length} lost`}
          delayMs={50}
        />
        <KpiCard
          icon={<TrendingUp size={14} />}
          label="Average won deal"
          value={kpiStats.avgWon}
          format={formatCompactMoney}
          delta={8.1}
          note="Across closed won deals"
          delayMs={100}
        />
        <KpiCard
          icon={<Clock size={14} />}
          label="Sales cycle"
          value={kpiStats.avgCycle}
          format={(n) => `${Math.round(n)}d`}
          delta={-4.0}
          note="Created to close"
          delayMs={150}
        />
      </div>

      {/* Revenue vs Target + Pipeline Funnel */}
      <div className="rep-grid-2">
        <PaperCard>
          <CardHeader
            icon={<TrendingUp size={15} />}
            title="Revenue vs Target"
            subtitle="Booked closed-won revenue against plan"
          />
          <BlueprintLineChart
            labels={revenueChartData.labels}
            format={formatCompactMoney}
            series={[
              {
                key: 'actual',
                label: 'Actual revenue',
                values: revenueChartData.actual,
                color: '#2f6b4f',
                area: true,
              },
              {
                key: 'target',
                label: 'Target plan',
                values: revenueChartData.target,
                color: '#8e3a30',
                dashed: true,
              },
            ]}
          />
        </PaperCard>

        <PaperCard>
          <CardHeader
            icon={<BarChart3 size={15} />}
            title="Pipeline Funnel"
            subtitle="Stage volume and step-to-step conversion"
          />
          <div className="rep-funnel">
            {funnelStages.map((st, idx) => (
              <div key={st.id} className="rep-funnel-row">
                <div className="rep-funnel-row__top">
                  <span>
                    {st.label}{' '}
                    <span className="sk-mono" style={{ color: 'var(--muted)', fontSize: 11 }}>
                      ({st.count} deals)
                    </span>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    {idx > 0 && (
                      <StatusTag tone="slate">{st.stepConv}% step</StatusTag>
                    )}
                    <span className="sk-mono">{formatCompactMoney(st.value)}</span>
                  </span>
                </div>
                <MeterBar
                  value={st.pctOfTop}
                  tone={st.tone}
                  index={idx}
                  label={`${st.label} funnel stage`}
                />
              </div>
            ))}
          </div>
        </PaperCard>
      </div>

      {/* Leaderboard + Deal Flow */}
      <div className="rep-grid-2">
        <PaperCard>
          <CardHeader
            icon={<Award size={15} />}
            title="Leaderboard"
            subtitle="Quota attainment & activity by representative"
          />
          <div className="rep-leader-list">
            {leaderboard.map((rep, idx) => (
              <div key={rep.id} className="rep-leader-row">
                <div className="rep-leader-row__top">
                  <div className="rep-leader-row__who">
                    <span
                      className={`rep-medal ${idx < 3 ? `rep-medal--${idx + 1}` : ''}`}
                    >
                      {idx + 1}
                    </span>
                    <AvatarMedallion name={rep.name} size={28} />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{rep.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                        {rep.role} · {rep.calls} calls · {rep.meetings} meetings
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="sk-mono" style={{ fontWeight: 700, fontSize: 13 }}>
                      {formatCompactMoney(rep.wonAdjusted)}
                    </div>
                    <div className="sk-mono" style={{ fontSize: 11, color: 'var(--accent)' }}>
                      {rep.attainment}% quota
                    </div>
                  </div>
                </div>
                <MeterBar
                  value={Math.min(100, rep.attainment)}
                  tone={rep.attainment >= 85 ? 'green' : rep.attainment >= 65 ? 'amber' : 'blue'}
                  size="sm"
                  index={idx}
                  label={`${rep.name} quota attainment`}
                />
              </div>
            ))}
          </div>
        </PaperCard>

        <PaperCard>
          <CardHeader
            icon={<BarChart3 size={15} />}
            title="Deal Flow"
            subtitle="New opportunities created vs closed won & lost"
          />
          <GroupedBarChart
            data={dealFlowData}
            keys={[
              { key: 'created', label: 'Created', color: '#35598f' },
              { key: 'won', label: 'Won', color: '#2f6b4f' },
              { key: 'lost', label: 'Lost', color: '#a2372c' },
            ]}
          />
        </PaperCard>
      </div>

      {/* Why we win — and lose + Lead Sources */}
      <div className="rep-grid-2">
        <PaperCard>
          <CardHeader
            title="Why we win — and lose"
            subtitle="Incorporates live Closed Lost deal reasons"
          />
          <div className="rep-reasons-grid">
            <div className="rep-reason-col">
              <div
                className="sk-mono"
                style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--tone-green)' }}
              >
                WIN DRIVERS
              </div>
              {winReasons.map((stat, idx) => (
                <div key={stat.reason} className="rep-reason-row">
                  <div className="rep-reason-row__hd">
                    <span>{stat.reason}</span>
                    <span className="sk-mono" style={{ fontSize: 11.5 }}>
                      {stat.count} · {formatCompactMoney(stat.value)}
                    </span>
                  </div>
                  <MeterBar
                    value={Math.round((stat.value / maxWinVal) * 100)}
                    tone="green"
                    size="sm"
                    index={idx}
                    label={stat.reason}
                  />
                </div>
              ))}
            </div>

            <div className="rep-reason-col">
              <div
                className="sk-mono"
                style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--tone-red)' }}
              >
                LOSS REASONS
              </div>
              {dynamicLossReasons.map((stat, idx) => (
                <div key={stat.reason} className="rep-reason-row">
                  <div className="rep-reason-row__hd">
                    <span>{stat.reason}</span>
                    <span className="sk-mono" style={{ fontSize: 11.5 }}>
                      {stat.count} · {formatCompactMoney(stat.value)}
                    </span>
                  </div>
                  <MeterBar
                    value={Math.round((stat.value / maxLossVal) * 100)}
                    tone="red"
                    size="sm"
                    index={idx}
                    label={stat.reason}
                  />
                </div>
              ))}
            </div>
          </div>
        </PaperCard>

        <PaperCard>
          <CardHeader
            title="Lead Sources"
            subtitle="Pipeline value by acquisition channel"
          />
          <div className="rep-donut-layout">
            <TactileDonutChart
              data={sourceBreakdown}
              size={188}
              stroke={28}
              format={formatCompactMoney}
            />
            <div className="rep-donut-legend">
              {sourceBreakdown.map((seg) => (
                <div key={seg.label} className="rep-donut-legend__row">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 3,
                        background: seg.color,
                      }}
                    />
                    <span>{seg.label}</span>
                  </span>
                  <strong className="sk-mono">{formatMoney(seg.value)}</strong>
                </div>
              ))}
            </div>
          </div>
        </PaperCard>
      </div>

      {/* 26-week Activity Heatmap */}
      <PaperCard>
        <CardHeader
          icon={<Activity size={15} />}
          title="26-Week Desk Activity Cadence"
          subtitle="Daily outreach touches across calls, emails, and executive demos"
        />
        <ActivityHeatmap
          weeks={activityHeatmap}
          caption={`${instrumentMetrics.totalTouches} logged touches across 26 weeks`}
        />
      </PaperCard>
    </div>
  );
}
