import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  Download,
  KeyRound,
  Palette,
  Phone,
  Plus,
  Shield,
  Trash2,
  TrendingUp,
  Upload,
  UserPlus,
  Users,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  AvatarMedallion,
  BlueprintLineChart,
  CardHeader,
  CompanyCrest,
  DataLedger,
  EmptyState,
  GroupedBarChart,
  KpiCard,
  LegalPad,
  MeterBar,
  PageHeader,
  PaperCard,
  SegmentedControl,
  StatusTag,
  TactileButton,
  TactileDonutChart,
  TactileToggle,
  downloadFile,
  formatDateShort,
  toCsv,
  todayIso,
  useSkeuoTheme,
  type DeskFinish,
  type InkAccent,
  type LedgerColumn,
} from '../../kit';
import {
  computePeriodReport,
  type ReportListItem,
  type ReportPeriod,
  type StatMetricKey,
} from '../reportUtils';
import { useMandal } from '../store/MandalContext';
import {
  STAGES,
  buildTelUrl,
  computeCandidateAlerts,
} from '../utils';

export function ReportsTeamPage() {
  const {
    state,
    activeCandidates,
    allRecordCandidates,
    contactRegisterRows,
    allStaffNames,
    openCandidate,
    updateCandidate,
    addStaffName,
    openModal,
    exportBackupJson,
    importBackupJson,
    pushToast,
  } = useMandal();

  const {
    desk,
    setDesk,
    accent,
    setAccent,
    soundEnabled,
    setSoundEnabled,
  } = useSkeuoTheme();

  const [newStaffInput, setNewStaffInput] = useState('');
  const [period, setPeriod] = useState<ReportPeriod>('daily');
  const [selectedMetric, setSelectedMetric] = useState<StatMetricKey>('new');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const periodReport = useMemo(
    () =>
      computePeriodReport({
        period,
        candidates: state.candidates,
        contactRegisterRows,
        today: todayIso(),
      }),
    [period, state.candidates, contactRegisterRows],
  );

  const selectedListRows = periodReport.lists[selectedMetric];

  const metricMeta: Record<
    StatMetricKey,
    { label: string; icon: typeof UserPlus; emptyText: string }
  > = {
    new: {
      label: 'New Contacts Aaye',
      icon: UserPlus,
      emptyText: 'Is duration mein koi naya contact nahi aaya.',
    },
    joined: {
      label: 'Join Hue (Working)',
      icon: CheckCircle2,
      emptyText: 'Is duration mein koi candidate join nahi hua.',
    },
    rejected: {
      label: 'Reject Hue',
      icon: XCircle,
      emptyText: 'Is duration mein koi candidate reject nahi hua.',
    },
    deleted: {
      label: 'Delete Hue',
      icon: Trash2,
      emptyText: 'Is duration mein koi record delete nahi hua.',
    },
  };

  const reportColumns: LedgerColumn<ReportListItem>[] = [
    {
      key: 'eventDate',
      label: 'Date',
      sortable: true,
      render: (row) => (
        <span className="sk-mono" style={{ fontSize: 12 }}>
          {formatDateShort(row.eventDate)}
        </span>
      ),
    },
    {
      key: 'name',
      label: 'Candidate',
      sortable: true,
      render: (row) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontWeight: 700, color: 'var(--ink)' }}>{row.name}</span>
          {row.trade && (
            <span style={{ fontSize: 11, color: 'var(--muted)' }}>{row.trade}</span>
          )}
        </div>
      ),
    },
    {
      key: 'phone',
      label: 'Phone',
      render: (row) => (
        <span className="sk-mono" style={{ fontSize: 12 }}>
          {row.phone || '—'}
        </span>
      ),
    },
    {
      key: 'companyOrReason',
      label: selectedMetric === 'rejected' ? 'Reason' : 'Company / Details',
      render: (row) => <span>{row.companyOrReason}</span>,
    },
    {
      key: 'owner',
      label: selectedMetric === 'deleted' ? 'Delete Kiya' : 'Abhi / Recruiter',
      render: (row) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 12, fontWeight: 650, color: 'var(--tone-green)' }}>
            {row.owner}
          </span>
          <span style={{ fontSize: 11, color: 'var(--muted)' }}>
            Rec: {row.recruiter}
          </span>
        </div>
      ),
    },
    {
      key: 'statusLabel',
      label: 'Status',
      render: (row) => (
        <StatusTag tone={row.statusTone}>{row.statusLabel}</StatusTag>
      ),
    },
  ];

  const handleExportStatList = () => {
    const csv = toCsv(
      selectedListRows.map((r) => ({
        Date: r.eventDate,
        Name: r.name,
        Trade: r.trade,
        Phone: r.phone,
        Details: r.companyOrReason,
        Recruiter: r.recruiter,
        Owner: r.owner,
        Status: r.statusLabel,
      })),
    );
    downloadFile(
      `mandal-report-${period}-${selectedMetric}-${todayIso()}.csv`,
      csv,
      'text/csv',
    );
    pushToast('Report CSV download hua', `${selectedListRows.length} records exported`, 'green');
  };

  // Urgent Action Queue (all cards with active alerts)
  const alertQueue = useMemo(() => {
    return activeCandidates
      .map((c) => ({
        candidate: c,
        alerts: computeCandidateAlerts(c),
      }))
      .filter((item) => item.alerts.length > 0);
  }, [activeCandidates]);

  // Stage Donut Data (includes archived Working/Rejected so historical funnel stays intact)
  const stageDonut = useMemo(() => {
    return STAGES.map((st) => ({
      label: st.label,
      value: allRecordCandidates.filter((c) => c.stage === st.id).length,
      color: st.stripColor,
    })).filter((d) => d.value > 0);
  }, [allRecordCandidates]);

  // Top Trades Breakdown
  const tradeStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of allRecordCandidates) {
      const t = c.trade.trim() || 'Trade Not Set';
      counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    const max = Math.max(1, ...counts.values());
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, count]) => ({
        label,
        count,
        pct: Math.round((count / max) * 100),
      }));
  }, [allRecordCandidates]);

  // Top Reject / Leaving Reasons
  const reasonStats = useMemo(() => {
    const counts = new Map<string, number>();
    const rejected = allRecordCandidates.filter((c) => c.stage === 'rejected');
    for (const c of rejected) {
      const r = c.reason.trim() || 'Reason Not Given';
      counts.set(r, (counts.get(r) ?? 0) + 1);
    }
    const max = Math.max(1, ...counts.values());
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([label, count]) => ({
        label,
        count,
        pct: Math.round((count / max) * 100),
      }));
  }, [allRecordCandidates]);

  // Client Company Placement Tracker
  const companyStats = useMemo(() => {
    const map = new Map<
      string,
      { name: string; interview: number; working: number; rejected: number }
    >();
    for (const c of allRecordCandidates) {
      const co = c.clientCompany.trim();
      if (!co) continue;
      const cur = map.get(co) ?? { name: co, interview: 0, working: 0, rejected: 0 };
      if (c.stage === 'interview') cur.interview += 1;
      else if (c.stage === 'working') cur.working += 1;
      else if (c.stage === 'rejected') cur.rejected += 1;
      map.set(co, cur);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.working + b.interview - (a.working + a.interview),
    );
  }, [allRecordCandidates]);

  // Staff Workload
  const staffWorkload = useMemo(() => {
    return allStaffNames.map((name) => {
      const holding = activeCandidates.filter(
        (c) => c.currentOwner.toLowerCase() === name.toLowerCase(),
      ).length;
      const recruited = allRecordCandidates.filter(
        (c) => c.recruiter.toLowerCase() === name.toLowerCase(),
      ).length;
      const joined = allRecordCandidates.filter(
        (c) =>
          c.stage === 'working' &&
          (c.currentOwner.toLowerCase() === name.toLowerCase() ||
            c.recruiter.toLowerCase() === name.toLowerCase()),
      ).length;
      return { name, holding, recruited, joined };
    });
  }, [allStaffNames, activeCandidates, allRecordCandidates]);

  const handleAddStaff = async () => {
    const saved = await addStaffName(newStaffInput);
    if (saved) setNewStaffInput('');
  };

  const handleExport = () => {
    const json = exportBackupJson();
    downloadFile(
      `mandal-workforce-backup-${todayIso()}.json`,
      json,
      'application/json',
    );
    pushToast('Backup download ho gaya', 'JSON file save kar li gayi hai.', 'green');
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = await importBackupJson(text);
      if (!res.ok) {
        pushToast('Import fail hua', res.error, 'red');
      } else if (res.result) {
        const { added, updated, skipped } = res.result;
        pushToast(
          'Backup mil gaya',
          `${added} naye jude, ${updated} update hue, ${skipped} pehle se theek the.`,
          'green',
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const hasPassword = Boolean(state.settings.hasPassword);

  return (
    <div>
      <PageHeader
        title="Dhyan & Reports"
        inkFromWordIndex={2}
        subtitle="Aaj ka follow-up register, client companies, staff workload aur desk security settings"
        actions={
          <div className="mw-header-actions">
            <TactileButton variant="ghost" size="sm" onClick={handleExport}>
              <Download size={14} /> Backup Export
            </TactileButton>
            <TactileButton
              variant="ghost"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} /> Restore JSON
            </TactileButton>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleImportFile}
            />
          </div>
        }
      />

      {/* Period Statistics & Comparison Reports */}
      <section className="mw-period-section" aria-label="Period statistics reports">
        <div className="mw-period-bar">
          <div>
            <h2 className="mw-period-bar__title">Statistics Reports</h2>
            <p className="mw-period-bar__sub">
              Kisi bhi card par click karein — uski poori list neeche khul jayegi
            </p>
          </div>
          <SegmentedControl<ReportPeriod>
            size="sm"
            label="Report period"
            value={period}
            onChange={setPeriod}
            items={[
              { key: 'daily', label: 'Daily' },
              { key: 'weekly', label: 'Weekly' },
              { key: 'monthly', label: 'Monthly' },
              { key: 'yearly', label: 'Yearly' },
              { key: 'all', label: 'All Time' },
            ]}
          />
        </div>

        <div className="mw-stat-grid">
          {(
            [
              {
                key: 'new' as const,
                label: 'New Contacts Aaye',
                icon: <UserPlus size={14} />,
              },
              {
                key: 'joined' as const,
                label: 'Join Hue',
                icon: <CheckCircle2 size={14} />,
              },
              {
                key: 'rejected' as const,
                label: 'Reject Hue',
                icon: <XCircle size={14} />,
              },
              {
                key: 'deleted' as const,
                label: 'Delete Hue',
                icon: <Trash2 size={14} />,
              },
            ] as const
          ).map((card, idx) => {
            const count = periodReport.counts[card.key];
            const delta = periodReport.deltas[card.key];
            const isSelected = selectedMetric === card.key;
            const note =
              delta === null
                ? 'All time total · Click for list'
                : `${periodReport.window.deltaSuffix}: ${periodReport.prevCounts[card.key]} · Click`;

            return (
              <div
                key={card.key}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                data-stat-card={card.key}
                className={`mw-stat-card-btn ${isSelected ? 'is-selected' : ''}`}
                onClick={() => setSelectedMetric(card.key)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedMetric(card.key);
                  }
                }}
              >
                <KpiCard
                  icon={card.icon}
                  label={card.label}
                  value={count}
                  delta={delta === null ? undefined : delta}
                  note={note}
                  delayMs={idx * 40}
                />
              </div>
            );
          })}
        </div>

        {/* Selected Stat Card Drill-down List */}
        <PaperCard style={{ marginTop: 14, marginBottom: 16 }}>
          <CardHeader
            icon={<BarChart3 size={15} />}
            title={`${metricMeta[selectedMetric].label} — ${periodReport.window.currentLabel} (${selectedListRows.length})`}
            subtitle="Kisi bhi row par click karke candidate details khol sakte ho"
            actions={
              <TactileButton
                variant="ghost"
                size="sm"
                onClick={handleExportStatList}
                disabled={selectedListRows.length === 0}
              >
                <Download size={13} /> CSV
              </TactileButton>
            }
          />
          <DataLedger
            rows={selectedListRows}
            rowKey={(r) => r.id}
            columns={reportColumns}
            onRowClick={(row) => {
              if (row.isDeleted) {
                openModal({ type: 'recycleBin' });
              } else {
                openCandidate(row.candidateId);
              }
            }}
            emptyState={
              <EmptyState
                icon={<BarChart3 size={18} />}
                title="Koi record nahi mila"
                body={metricMeta[selectedMetric].emptyText}
              />
            }
          />
        </PaperCard>

        {/* Comparison & Increment/Decrement Charts */}
        <div className="mw-reports-charts">
          <PaperCard>
            <CardHeader
              icon={<BarChart3 size={15} />}
              title={
                period === 'all'
                  ? 'All Time Totals Breakdown'
                  : `Comparison: ${periodReport.window.prevLabel} vs ${periodReport.window.currentLabel}`
              }
              subtitle={
                period === 'all'
                  ? 'New, Joined, Rejected aur Deleted kul ginti'
                  : 'Increment (+) aur Decrement (-) pichhli avadhi ke muqable'
              }
            />
            <GroupedBarChart
              data={periodReport.comparisonBarData}
              keys={
                period === 'all'
                  ? [{ key: 'current', label: 'All Time', color: '#2C6E49' }]
                  : [
                      {
                        key: 'prev',
                        label: periodReport.window.prevLabel,
                        color: '#84776a',
                      },
                      {
                        key: 'current',
                        label: periodReport.window.currentLabel,
                        color: '#2C6E49',
                      },
                    ]
              }
              height={210}
            />
            {period !== 'all' && (
              <div className="mw-delta-strip">
                {(
                  [
                    { key: 'new', label: 'New' },
                    { key: 'joined', label: 'Joined' },
                    { key: 'rejected', label: 'Rejected' },
                    { key: 'deleted', label: 'Deleted' },
                  ] as const
                ).map((item) => {
                  const d = periodReport.deltas[item.key] ?? 0;
                  const tone = d > 0 ? 'green' : d < 0 ? 'red' : 'slate';
                  return (
                    <StatusTag key={item.key} tone={tone}>
                      {item.label}: {d > 0 ? `+${d}` : d}
                    </StatusTag>
                  );
                })}
              </div>
            )}
          </PaperCard>

          <PaperCard>
            <CardHeader
              icon={<TrendingUp size={15} />}
              title={periodReport.trendChart.title}
              subtitle={periodReport.trendChart.subtitle}
            />
            <BlueprintLineChart
              labels={periodReport.trendChart.labels}
              series={periodReport.trendChart.series}
              height={210}
            />
          </PaperCard>
        </div>
      </section>

      <div className="mw-reports-grid">
        {/* Left: Aaj ka Dhyan Legal Pad */}
        <LegalPad
          brandLabel="Mandal WorkForce · Aaj Ka Dhyan Register"
          headerSlot={
            <StatusTag tone={alertQueue.length > 0 ? 'red' : 'green'}>
              {alertQueue.length} pending
            </StatusTag>
          }
        >
          {alertQueue.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 size={20} />}
              title="Sab clear hai!"
              body="Aaj kisi candidate par koi pending alert ya follow-up call baaki nahi hai."
            />
          ) : (
            <div className="mw-action-queue">
              {alertQueue.map(({ candidate, alerts }) => {
                const telUrl = buildTelUrl(candidate.phone);
                const needs7d = alerts.some((a) => a.id === 'followup_7d');
                const needs30d = alerts.some((a) => a.id === 'followup_30d');

                return (
                  <div key={candidate.id} className="mw-action-row">
                    <div className="mw-action-row__main">
                      <button
                        type="button"
                        className="mw-action-row__name"
                        onClick={() => openCandidate(candidate.id)}
                      >
                        {candidate.name}
                      </button>
                      <div className="mw-action-row__meta">
                        {candidate.trade && <span>{candidate.trade}</span>}
                        {candidate.clientCompany && (
                          <span>· {candidate.clientCompany}</span>
                        )}
                        <span style={{ color: 'var(--tone-green)', fontWeight: 600 }}>
                          · Abhi: {candidate.currentOwner}
                        </span>
                      </div>
                      <div className="mw-action-row__tags">
                        {alerts.map((al) => (
                          <StatusTag key={al.id} tone={al.tone}>
                            <AlertTriangle size={10} /> {al.label}
                          </StatusTag>
                        ))}
                      </div>
                    </div>

                    <div className="mw-action-row__btns">
                      {telUrl && (
                        <a
                          href={telUrl}
                          className="sk-btn sk-btn--sm sk-btn--ghost"
                          aria-label={`Call ${candidate.name}`}
                        >
                          <Phone size={13} />
                        </a>
                      )}
                      {needs7d && (
                        <TactileButton
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            void updateCandidate(candidate.id, {
                              followUp: { ...candidate.followUp, day7: true },
                            })
                          }
                        >
                          7d Done
                        </TactileButton>
                      )}
                      {needs30d && (
                        <TactileButton
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            void updateCandidate(candidate.id, {
                              followUp: { ...candidate.followUp, day30: true },
                            })
                          }
                        >
                          30d Done
                        </TactileButton>
                      )}
                      <TactileButton
                        size="sm"
                        variant="solid"
                        onClick={() => openCandidate(candidate.id)}
                      >
                        Kholo
                      </TactileButton>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </LegalPad>

        {/* Right: Stage Breakdown Donut + Trade & Reason Bars */}
        <div className="mw-reports-col">
          <PaperCard>
            <CardHeader
              icon={<Users size={15} />}
              title="Pipeline Stage Summary"
              subtitle={`${allRecordCandidates.length} total records (active + archived)`}
            />
            <div className="mw-donut-wrap">
              <TactileDonutChart data={stageDonut} size={156} stroke={22}>
                <div style={{ textAlign: 'center' }}>
                  <div className="sk-mono" style={{ fontSize: 22, fontWeight: 700 }}>
                    {allRecordCandidates.length}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--muted)' }}>Total</div>
                </div>
              </TactileDonutChart>
              <div className="mw-donut-legend">
                {STAGES.map((st) => {
                  const cnt = allRecordCandidates.filter((c) => c.stage === st.id).length;
                  return (
                    <div key={st.id} className="mw-legend-row">
                      <span
                        className="mw-legend-dot"
                        style={{ background: st.stripColor }}
                      />
                      <span className="mw-legend-label">{st.label}</span>
                      <span className="sk-mono mw-legend-val">{cnt}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </PaperCard>

          <PaperCard>
            <CardHeader
              icon={<Building2 size={15} />}
              title="Client Company Tracker"
              subtitle="Har company mein interview, working aur reject count"
            />
            {companyStats.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>
                Abhi kisi candidate ko client company assign nahi hui hai.
              </p>
            ) : (
              <div className="mw-company-list">
                {companyStats.map((co) => (
                  <div key={co.name} className="mw-company-row">
                    <div className="mw-company-row__name">
                      <CompanyCrest name={co.name} size={24} />
                      <span>{co.name}</span>
                    </div>
                    <div className="mw-company-row__counts">
                      <StatusTag tone="amber">Int: {co.interview}</StatusTag>
                      <StatusTag tone="green">Work: {co.working}</StatusTag>
                      <StatusTag tone="red">Rej: {co.rejected}</StatusTag>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </PaperCard>
        </div>
      </div>

      {/* Middle Row: Top Trades, Top Reasons, Staff Directory */}
      <div className="mw-reports-tri">
        <PaperCard>
          <CardHeader
            title="Top Trades"
            subtitle="Board par kaam ke hisab se ginti"
          />
          <div className="mw-meter-list">
            {tradeStats.map((item) => (
              <div key={item.label} className="mw-meter-item">
                <div className="mw-meter-item__hd">
                  <span>{item.label}</span>
                  <span className="sk-mono">{item.count}</span>
                </div>
                <MeterBar label={item.label} value={item.pct} tone="amber" size="sm" />
              </div>
            ))}
          </div>
        </PaperCard>

        <PaperCard>
          <CardHeader
            title="Chhodne / Reject Reasons"
            subtitle="Sabse zyada aane wale kaaran"
          />
          {reasonStats.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>
              Abhi koi rejected candidate nahi hai.
            </p>
          ) : (
            <div className="mw-meter-list">
              {reasonStats.map((item) => (
                <div key={item.label} className="mw-meter-item">
                  <div className="mw-meter-item__hd">
                    <span>{item.label}</span>
                    <span className="sk-mono">{item.count}</span>
                  </div>
                  <MeterBar label={item.label} value={item.pct} tone="red" size="sm" />
                </div>
              ))}
            </div>
          )}
        </PaperCard>

        <PaperCard>
          <CardHeader
            icon={<Users size={15} />}
            title="Team Workload & Staff List"
            subtitle="Abhi kiske paas kitne card hain"
          />
          <div className="mw-staff-table">
            {staffWorkload.map((st) => (
              <div key={st.name} className="mw-staff-row">
                <div className="mw-staff-row__who">
                  <AvatarMedallion name={st.name} size={26} plain />
                  <div>
                    <div style={{ fontWeight: 650, fontSize: 13 }}>{st.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                      Recruited: {st.recruited} · Joined: {st.joined}
                    </div>
                  </div>
                </div>
                <StatusTag tone="green">{st.holding} paas</StatusTag>
              </div>
            ))}
          </div>

          <div className="mw-staff-add-box">
            <input
              type="text"
              className="sk-input"
              placeholder="+ Naya staff naam add karo..."
              value={newStaffInput}
              onChange={(e) => setNewStaffInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleAddStaff();
                }
              }}
            />
            <TactileButton
              variant="solid"
              size="sm"
              onClick={() => void handleAddStaff()}
              disabled={!newStaffInput.trim()}
            >
              <Plus size={14} /> Add
            </TactileButton>
          </div>
        </PaperCard>
      </div>

      {/* Bottom Row: Desk Appearance + Security & Role Switcher */}
      <div className="mw-reports-grid" style={{ marginTop: 18 }}>
        <PaperCard>
          <CardHeader
            icon={<Palette size={15} />}
            title="Desk Appearance & Audio"
            subtitle="Project ke Folio skeuomorphic theme controls"
          />
          <div className="mw-settings-stack">
            <div>
              <div className="mw-setting-label">Desk Surface</div>
              <SegmentedControl<DeskFinish>
                size="sm"
                label="Desk finish"
                value={desk}
                onChange={setDesk}
                items={[
                  { key: 'linen', label: 'Linen' },
                  { key: 'walnut', label: 'Walnut' },
                  { key: 'slate', label: 'Slate' },
                ]}
              />
            </div>

            <div>
              <div className="mw-setting-label">Ink Accent</div>
              <SegmentedControl<InkAccent>
                size="sm"
                label="Ink accent"
                value={accent}
                onChange={setAccent}
                items={[
                  { key: 'forest', label: 'Forest' },
                  { key: 'navy', label: 'Navy' },
                  { key: 'oxblood', label: 'Oxblood' },
                  { key: 'plum', label: 'Plum' },
                  { key: 'tobacco', label: 'Tobacco' },
                ]}
              />
            </div>

            <div className="mw-setting-toggle-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Volume2 size={15} color="var(--muted)" />
                <span style={{ fontSize: 13.5, fontWeight: 600 }}>
                  Tactile Desk Sounds
                </span>
              </div>
              <TactileToggle
                on={soundEnabled}
                onChange={setSoundEnabled}
                label={soundEnabled ? 'On' : 'Off'}
              />
            </div>
          </div>
        </PaperCard>

        <PaperCard>
          <CardHeader
            icon={<Shield size={15} />}
            title="Delete & Settings Password"
            subtitle="Login nahi hai. Delete aur Settings ek hi password se chalte hain"
          />
          <div className="mw-settings-stack">
            <div className="mw-role-box">
              <div>
                <div className="mw-setting-label">Is browser par kaam kar rahe hain</div>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                  {state.activeUser.name} <StatusTag tone="green">{state.activeUser.title}</StatusTag>
                </div>
              </div>
            </div>

            <div className="mw-security-actions">
              <TactileButton
                variant="solid"
                onClick={() => openModal({ type: 'password' })}
              >
                <KeyRound size={14} />{' '}
                {hasPassword ? 'Password badlo' : 'Delete password set karo'}
              </TactileButton>
            </div>
          </div>
        </PaperCard>
      </div>
    </div>
  );
}
