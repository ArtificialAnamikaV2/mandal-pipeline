import {
  useMemo,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import {
  CompanyCrest,
  CorkBoard,
  DataLedger,
  EmptyState,
  KpiCard,
  PageHeader,
  SearchWell,
  SegmentedControl,
  StatusTag,
  TactileButton,
  TactileToggle,
  formatDateShort,
  type LedgerColumn,
} from '../../kit';
import mandalLogo from '../assets/mandal-logo.png';
import { useMandal } from '../store/MandalContext';
import type { Candidate, StageId } from '../types';
import {
  STAGES,
  STAGE_MAP,
  computeCandidateAlerts,
  countDocs,
  daysElapsedSince,
} from '../utils';

type ViewMode = 'board' | 'list';

function deterministicTilt(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  const steps = [-1.1, -0.5, 0.3, 0.9, -0.7, 0.6];
  return steps[Math.abs(hash) % steps.length];
}

export function PipelinePage() {
  const {
    state,
    activeCandidates,
    allRecordCandidates,
    archivedCandidates,
    deletedCandidates,
    allStaffNames,
    openCandidate,
    openModal,
    archiveCandidate,
    autoRefreshMinutes,
    refreshBoard,
    alertStats,
    syncStatus,
    onlineCount,
  } = useMandal();

  const [viewMode, setViewMode] = useState<ViewMode>('board');
  const [query, setQuery] = useState('');
  const [tradeFilter, setTradeFilter] = useState('all');
  const [staffFilter, setStaffFilter] = useState('all');
  const [onlyAlerts, setOnlyAlerts] = useState(false);
  const [revealedPhones, setRevealedPhones] = useState<Record<string, boolean>>({});
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropStageId, setDropStageId] = useState<StageId | null>(null);
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({
    key: 'updatedAt',
    dir: -1,
  });

  // Dynamic trades currently present on active board cards
  const boardTrades = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of activeCandidates) {
      const clean = c.trade.trim();
      if (!clean) continue;
      const k = clean.toLowerCase();
      if (!map.has(k)) map.set(k, clean);
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [activeCandidates]);

  // Top 5 KPI counts include active + archived (so archiving keeps stats totals intact)
  const kpiCounts = useMemo(() => {
    let interview = 0;
    let working = 0;
    let workingArchived = 0;
    let rejected = 0;
    let rejectedArchived = 0;
    for (const c of allRecordCandidates) {
      if (c.stage === 'interview') interview += 1;
      else if (c.stage === 'working') {
        working += 1;
        if (c.archived) workingArchived += 1;
      } else if (c.stage === 'rejected') {
        rejected += 1;
        if (c.archived) rejectedArchived += 1;
      }
    }
    return {
      total: allRecordCandidates.length,
      interview,
      working,
      workingArchived,
      rejected,
      rejectedArchived,
      alerts: alertStats.totalAlerts,
    };
  }, [allRecordCandidates, alertStats]);

  const filteredCandidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeCandidates.filter((c) => {
      if (tradeFilter !== 'all' && c.trade.toLowerCase() !== tradeFilter.toLowerCase()) {
        return false;
      }
      if (
        staffFilter !== 'all' &&
        c.currentOwner.toLowerCase() !== staffFilter.toLowerCase() &&
        c.recruiter.toLowerCase() !== staffFilter.toLowerCase()
      ) {
        return false;
      }
      if (onlyAlerts && !alertStats.alertCandidateIds.has(c.id)) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.clientCompany.toLowerCase().includes(q) ||
        c.recruiter.toLowerCase().includes(q) ||
        c.currentOwner.toLowerCase().includes(q) ||
        c.companyContact.toLowerCase().includes(q) ||
        c.trade.toLowerCase().includes(q)
      );
    });
  }, [activeCandidates, tradeFilter, staffFilter, onlyAlerts, alertStats, query]);

  const openHandoverFor = (candidate: Candidate, targetStage?: StageId) => {
    openModal({
      type: 'handover',
      candidateId: candidate.id,
      targetStage,
    });
  };

  const handleCardKeyDown = (
    e: KeyboardEvent<HTMLDivElement>,
    candidate: Candidate,
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, a')) return;
      e.preventDefault();
      openCandidate(candidate.id);
      return;
    }
    if (e.key === '[' || e.key === ']') {
      e.preventDefault();
      const idx = STAGES.findIndex((s) => s.id === candidate.stage);
      const nextIdx = e.key === '[' ? idx - 1 : idx + 1;
      if (nextIdx >= 0 && nextIdx < STAGES.length) {
        openHandoverFor(candidate, STAGES[nextIdx].id);
      }
    }
  };

  const handleDragStart = (e: DragEvent<HTMLDivElement>, candidateId: string) => {
    setDraggingId(candidateId);
    e.dataTransfer.setData('text/plain', candidateId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnStage = (e: DragEvent<HTMLDivElement>, stageId: StageId) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData('text/plain') || draggingId;
    setDropStageId(null);
    setDraggingId(null);
    if (!droppedId) return;
    const cand = activeCandidates.find((c) => c.id === droppedId);
    if (cand && cand.stage !== stageId) {
      openHandoverFor(cand, stageId);
    }
  };

  const sortedListRows = useMemo(() => {
    const list = [...filteredCandidates];
    list.sort((a, b) => {
      let cmp = 0;
      switch (sort.key) {
        case 'name':
          cmp = a.name.localeCompare(b.name);
          break;
        case 'trade':
          cmp = a.trade.localeCompare(b.trade);
          break;
        case 'stage':
          cmp =
            STAGES.findIndex((s) => s.id === a.stage) -
            STAGES.findIndex((s) => s.id === b.stage);
          break;
        case 'client':
          cmp = a.clientCompany.localeCompare(b.clientCompany);
          break;
        case 'owner':
          cmp = a.currentOwner.localeCompare(b.currentOwner);
          break;
        case 'updatedAt':
        default:
          cmp = (a.stageAt || a.updatedAt).localeCompare(b.stageAt || b.updatedAt);
          break;
      }
      return cmp * sort.dir;
    });
    return list;
  }, [filteredCandidates, sort]);

  const handleSort = (key: string) => {
    setSort((prev) =>
      prev.key === key ? { key, dir: prev.dir === 1 ? -1 : 1 } : { key, dir: -1 },
    );
  };

  const listColumns: LedgerColumn<Candidate>[] = [
    {
      key: 'name',
      label: 'Candidate',
      sortable: true,
      render: (cand) => {
        const alerts = computeCandidateAlerts(cand);
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <div style={{ fontWeight: 700, color: 'var(--ink)' }}>{cand.name}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
              {cand.phone && (
                <span className="sk-mono" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                  {cand.phone}
                </span>
              )}
              {alerts.map((al) => (
                <StatusTag key={al.id} tone={al.tone}>
                  <AlertTriangle size={10} /> {al.label}
                </StatusTag>
              ))}
            </div>
          </div>
        );
      },
    },
    {
      key: 'trade',
      label: 'Trade & Rate',
      sortable: true,
      render: (cand) => (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          {cand.trade ? <StatusTag tone="amber">{cand.trade}</StatusTag> : <span>—</span>}
          {cand.rate && (
            <span className="sk-mono" style={{ fontSize: 11.5 }}>
              {cand.rate}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'stage',
      label: 'Stage',
      sortable: true,
      render: (cand) => {
        const st = STAGE_MAP[cand.stage];
        return <StatusTag tone={st.tone}>{st.label}</StatusTag>;
      },
    },
    {
      key: 'client',
      label: 'Company / Docs',
      sortable: true,
      render: (cand) => {
        const docsN = countDocs(cand.docs);
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span>{cand.clientCompany || '—'}</span>
            <span className="sk-mono" style={{ fontSize: 11, color: 'var(--muted)' }}>
              Docs {docsN}/3
              {cand.companyContact ? ` · ${cand.companyContact}` : ''}
            </span>
          </div>
        );
      },
    },
    {
      key: 'owner',
      label: 'Abhi kiske paas',
      sortable: true,
      render: (cand) => (
        <span style={{ color: 'var(--tone-green)', fontWeight: 650 }}>
          {cand.currentOwner}
        </span>
      ),
    },
  ];

  const hasPassword = Boolean(state.settings.hasPassword);

  return (
    <div>
      <PageHeader
        title="Candidate Pipeline"
        inkFromWordIndex={1}
        subtitle={
          <span className="mw-brand-subline mw-header-brand">
            <img
              src={mandalLogo}
              alt="Mandal WorkForce"
              className="mw-header-logo"
            />
            <span>
              <strong>Mandal WorkForce</strong> · Private Limited · Shapar (Veraval), Rajkot ·{' '}
              <span className={`mw-sync-note${syncStatus === 'live' ? '' : ' is-down'}`}>
                {syncStatus === 'live'
                  ? `● Live${onlineCount > 1 ? ` · ${onlineCount} screen online` : ''}`
                  : syncStatus === 'connecting'
                    ? 'Jud raha hai…'
                    : 'Live connection nahi'}
                {autoRefreshMinutes > 0 ? ` · Auto-refresh: ${autoRefreshMinutes} min` : ''}
              </span>
            </span>
          </span>
        }
        actions={
          <div className="mw-header-actions">
            <TactileButton
              variant="ghost"
              size="sm"
              aria-label="Refresh board"
              title="Board refresh karo"
              onClick={() => void refreshBoard()}
            >
              <RefreshCw size={14} /> Refresh
            </TactileButton>
            <TactileButton
              variant="ghost"
              size="sm"
              onClick={() => openModal({ type: 'password' })}
            >
              <KeyRound size={14} />{' '}
              {hasPassword ? 'Password badlo' : 'Delete password set karo'}
            </TactileButton>
            <TactileButton
              variant="solid"
              onClick={() => openModal({ type: 'newCandidate' })}
            >
              <Plus size={15} /> Naya candidate
            </TactileButton>
          </div>
        }
      />

      {/* Top 5 KPI Summary Cards */}
      <section className="mw-kpi-grid" aria-label="Pipeline counts">
        <KpiCard
          icon={<Users size={14} />}
          label="Total Candidates"
          value={kpiCounts.total}
          note={
            archivedCandidates.length > 0
              ? `Board: ${activeCandidates.length} · Archive: ${archivedCandidates.length}`
              : 'Active board records'
          }
          delayMs={0}
        />
        <KpiCard
          icon={<CalendarClock size={14} />}
          label="Interview mein"
          value={kpiCounts.interview}
          note="Client company scheduled"
          delayMs={40}
        />
        <KpiCard
          icon={<CheckCircle2 size={14} />}
          label="Working"
          value={kpiCounts.working}
          note={
            kpiCounts.workingArchived > 0
              ? `Board: ${kpiCounts.working - kpiCounts.workingArchived} · Archive: ${kpiCounts.workingArchived}`
              : 'Joined candidates'
          }
          delayMs={80}
        />
        <KpiCard
          icon={<XCircle size={14} />}
          label="Rejected / chhod gaye"
          value={kpiCounts.rejected}
          note={
            kpiCounts.rejectedArchived > 0
              ? `Board: ${kpiCounts.rejected - kpiCounts.rejectedArchived} · Archive: ${kpiCounts.rejectedArchived}`
              : 'Reason ke saath'
          }
          delayMs={120}
        />
        <div
          role="button"
          tabIndex={0}
          className={`mw-kpi-alert-btn ${onlyAlerts ? 'is-active' : ''}`}
          aria-pressed={onlyAlerts}
          onClick={() => setOnlyAlerts((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOnlyAlerts((v) => !v);
            }
          }}
        >
          <KpiCard
            icon={<AlertTriangle size={14} />}
            label="Dhyan do"
            value={kpiCounts.alerts}
            note={onlyAlerts ? 'Filter active · click to clear' : 'Click karke sirf alerts dekho'}
            delayMs={160}
          />
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <div className="crm-toolbar-row">
        <div className="crm-toolbar-group" style={{ flex: '1 1 380px' }}>
          <SearchWell
            value={query}
            onChange={setQuery}
            placeholder="Naam, phone, company, recruiter ya owner khojo..."
            style={{ width: 290, maxWidth: '100%' }}
          />
          <select
            className="sk-select mw-filter-select"
            aria-label="Trade filter"
            value={tradeFilter}
            onChange={(e) => setTradeFilter(e.target.value)}
          >
            <option value="all">Sabhi trades</option>
            {boardTrades.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            className="sk-select mw-filter-select"
            aria-label="Staff filter"
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
          >
            <option value="all">Sabhi staff</option>
            {allStaffNames.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <TactileToggle
            on={onlyAlerts}
            onChange={setOnlyAlerts}
            label="Sirf Dhyan do"
          />
        </div>

        <div className="crm-toolbar-group">
          <TactileButton
            variant="ghost"
            size="sm"
            onClick={() => openModal({ type: 'archiveBin' })}
          >
            <Archive size={14} /> Archive ({archivedCandidates.length})
          </TactileButton>
          <TactileButton
            variant="ghost"
            size="sm"
            onClick={() => openModal({ type: 'recycleBin' })}
          >
            <Trash2 size={14} /> Recycle bin ({deletedCandidates.length})
          </TactileButton>
          <SegmentedControl
            size="sm"
            label="Pipeline view mode"
            value={viewMode}
            onChange={setViewMode}
            items={[
              { key: 'board', label: 'Board', icon: <LayoutGrid size={13} /> },
              { key: 'list', label: 'List', icon: <List size={13} /> },
            ]}
          />
        </div>
      </div>

      {/* Kanban CorkBoard or DataLedger List */}
      {viewMode === 'board' ? (
        <CorkBoard columns={STAGES.length} className="mw-corkboard">
          {STAGES.map((stage) => {
            const stageCards = filteredCandidates.filter((c) => c.stage === stage.id);
            const isDrop = dropStageId === stage.id;

            return (
              <div
                key={stage.id}
                data-stage-col={stage.id}
                className={['pl-col', 'mw-col', isDrop ? 'is-drop-over' : '']
                  .filter(Boolean)
                  .join(' ')}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dropStageId !== stage.id) {
                    setDropStageId(stage.id);
                  }
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setDropStageId((prev) => (prev === stage.id ? null : prev));
                  }
                }}
                onDrop={(e) => handleDropOnStage(e, stage.id)}
              >
                <div
                  className="pl-col__hd mw-col__hd"
                  style={{ borderTop: `3px solid ${stage.stripColor}` }}
                >
                  <div className="pl-col__hd-top">
                    <span className="pl-col__title">
                      <span>{stage.label}</span>
                      <StatusTag tone={stage.tone}>{stageCards.length}</StatusTag>
                    </span>
                  </div>
                  <div className="pl-col__metrics">
                    <span>{stage.sub}</span>
                  </div>
                </div>

                <div className="pl-col__list">
                  {stageCards.length === 0 ? (
                    <div className="mw-col-empty">Card yahan khiskao</div>
                  ) : (
                    stageCards.map((cand) => {
                      const alerts = computeCandidateAlerts(cand);
                      const isPhoneVisible = Boolean(revealedPhones[cand.id]);
                      const joinedDays = cand.joiningDate
                        ? Math.max(0, daysElapsedSince(cand.joiningDate))
                        : null;
                      const cardStyle = {
                        '--pl-tilt': `${deterministicTilt(cand.id)}deg`,
                      } as CSSProperties;

                      return (
                        <div
                          key={cand.id}
                          draggable
                          data-candidate-id={cand.id}
                          onDragStart={(e) => handleDragStart(e, cand.id)}
                          onDragEnd={() => {
                            setDraggingId(null);
                            setDropStageId(null);
                          }}
                          style={cardStyle}
                          className={[
                            'pl-card',
                            'mw-card',
                            alerts.some((a) => a.tone === 'red') ? 'pl-card--rotting' : '',
                            draggingId === cand.id ? 'is-dragging' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        >
                          <span
                            className={`pl-pin sk-tone-${stage.tone}`}
                            aria-hidden="true"
                          />

                          <div
                            role="button"
                            tabIndex={0}
                            aria-label={`${cand.name}, stage ${stage.label}, kiske paas ${cand.currentOwner}`}
                            className="pl-card__body"
                            onKeyDown={(e) => handleCardKeyDown(e, cand)}
                            onClick={() => openCandidate(cand.id)}
                          >
                            {/* Top: Name + Trade (only 3 dots on top-right, no Docs pill) */}
                            <div className="mw-card__head">
                              <h4 className="pl-card__title mw-card__name">
                                {cand.name}
                              </h4>
                              <div className="mw-card__chips">
                                {cand.trade && (
                                  <StatusTag tone="amber">{cand.trade}</StatusTag>
                                )}
                                {cand.rate && (
                                  <span className="mw-rate-pill">{cand.rate}</span>
                                )}
                              </div>
                            </div>

                            {/* Company / Contact / Date / Reason (compact) */}
                            {(cand.clientCompany ||
                              cand.companyContact ||
                              (cand.stage === 'interview' && cand.interviewDate) ||
                              (cand.stage === 'working' && cand.joiningDate) ||
                              (cand.stage === 'rejected' && cand.reason)) && (
                              <div className="mw-card__compact-info">
                                {cand.clientCompany && (
                                  <span className="mw-card__company">
                                    <CompanyCrest name={cand.clientCompany} size={14} />
                                    <span className="mw-ellipsis">{cand.clientCompany}</span>
                                  </span>
                                )}
                                {cand.companyContact && (
                                  <span className="mw-card__sub-chip mw-ellipsis">
                                    · {cand.companyContact}
                                  </span>
                                )}
                                {cand.stage === 'interview' && cand.interviewDate && (
                                  <span className="mw-card__date-pill">
                                    <CalendarClock size={10} />{' '}
                                    {formatDateShort(cand.interviewDate)}
                                  </span>
                                )}
                                {cand.stage === 'working' && cand.joiningDate && (
                                  <span className="mw-card__date-pill">
                                    {formatDateShort(cand.joiningDate)} ·{' '}
                                    <strong>{joinedDays}d</strong>
                                  </span>
                                )}
                                {cand.stage === 'rejected' && cand.reason && (
                                  <StatusTag tone="red">{cand.reason}</StatusTag>
                                )}
                              </div>
                            )}

                            {/* Middle: Rec. + Name & Mobile No with Eye toggle */}
                            <div className="mw-card__people-row">
                              <span
                                className="mw-card__recruiter mw-ellipsis"
                                title={`Recruiter: ${cand.recruiter}`}
                              >
                                Rec. <strong>{cand.recruiter}</strong>
                              </span>
                              {cand.phone && (
                                <span className="mw-phone-eye-wrap">
                                  <span className="mw-phone-inline sk-mono">
                                    {isPhoneVisible ? cand.phone : '••••••••••'}
                                  </span>
                                  <button
                                    type="button"
                                    className="mw-eye-btn"
                                    aria-label={
                                      isPhoneVisible
                                        ? `Hide mobile number for ${cand.name}`
                                        : `Show mobile number for ${cand.name}`
                                    }
                                    aria-pressed={isPhoneVisible}
                                    title={
                                      isPhoneVisible
                                        ? 'Mobile number chhupao'
                                        : 'Mobile number dekho'
                                    }
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setRevealedPhones((prev) => ({
                                        ...prev,
                                        [cand.id]: !prev[cand.id],
                                      }));
                                    }}
                                  >
                                    {isPhoneVisible ? (
                                      <EyeOff size={12} />
                                    ) : (
                                      <Eye size={12} />
                                    )}
                                  </button>
                                </span>
                              )}
                            </div>

                            {/* Auto Alert Chips */}
                            {alerts.length > 0 && (
                              <div className="pl-card__tags mw-card__alerts">
                                {alerts.map((al) => (
                                  <StatusTag key={al.id} tone={al.tone}>
                                    <AlertTriangle size={9} /> {al.label}
                                  </StatusTag>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Bottom Row: Green Owner Tag (sirf naam) + Agla stage -> */}
                          <div className="mw-card__actions">
                            <span
                              className="mw-card__owner"
                              title={`Abhi kiske paas: ${cand.currentOwner}`}
                            >
                              <UserCheck size={10} />
                              <span className="mw-ellipsis">{cand.currentOwner}</span>
                            </span>

                            {stage.nextStageId ? (
                              <button
                                type="button"
                                className="mw-next-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openHandoverFor(cand, stage.nextStageId ?? undefined);
                                }}
                              >
                                Agla stage <ArrowRight size={12} />
                              </button>
                            ) : (
                              (cand.stage === 'working' || cand.stage === 'rejected') && (
                                <button
                                  type="button"
                                  className="mw-archive-btn"
                                  aria-label={`Archive ${cand.name}`}
                                  title="Board se hata kar Archive mein surakshit rakho"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void archiveCandidate(cand.id);
                                  }}
                                >
                                  <Archive size={11} /> Archive
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </CorkBoard>
      ) : (
        <DataLedger
          rows={sortedListRows}
          rowKey={(c) => c.id}
          columns={listColumns}
          sort={sort}
          onSort={handleSort}
          onRowClick={(cand) => openCandidate(cand.id)}
          emptyState={
            <EmptyState
              icon={<Briefcase size={18} />}
              title="Koi candidate nahi mila"
              body="Search ya filter badal kar dekho, ya naya candidate add karo."
            />
          }
        />
      )}
    </div>
  );
}
