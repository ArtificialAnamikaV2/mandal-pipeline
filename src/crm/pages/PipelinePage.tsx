import {
  useMemo,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CalendarClock,
  Clock,
  DollarSign,
  Edit3,
  LayoutGrid,
  List,
  MoreHorizontal,
  Plus,
  TrendingUp,
} from 'lucide-react';
import {
  AvatarMedallion,
  CompanyCrest,
  CorkBoard,
  DataLedger,
  EmptyState,
  IconButton,
  KpiCard,
  MenuItem,
  MeterBar,
  PageHeader,
  Popover,
  SearchWell,
  SegmentedControl,
  StatusTag,
  TactileButton,
  TactileToggle,
  diffDaysFromToday,
  formatDateShort,
  formatRelativeDay,
  useSkeuoTheme,
  type LedgerColumn,
  type Tone,
} from '../../kit';
import { useCrm } from '../store/CrmContext';
import type { Deal, DealStageId } from '../types';

type ViewMode = 'board' | 'list';

const PRIORITY_TONE: Record<Deal['priority'], Tone> = {
  High: 'red',
  Medium: 'amber',
  Low: 'slate',
};

function deterministicTilt(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  const steps = [-1.4, -0.7, 0.4, 1.1, -0.9, 0.8];
  return steps[Math.abs(hash) % steps.length];
}

export function PipelinePage() {
  const {
    deals,
    stages,
    team,
    openDeal,
    openModal,
    moveDeal,
    isDealRotting,
  } = useCrm();
  const { formatCompactMoney, formatMoney } = useSkeuoTheme();

  const [viewMode, setViewMode] = useState<ViewMode>('board');
  const [query, setQuery] = useState('');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [showLost, setShowLost] = useState(false);
  const [menuDealId, setMenuDealId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropStageId, setDropStageId] = useState<DealStageId | null>(null);
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({
    key: 'value',
    dir: -1,
  });

  const stageMap = useMemo(() => {
    const map = new Map<DealStageId, (typeof stages)[number]>();
    for (const s of stages) map.set(s.id, s);
    return map;
  }, [stages]);

  const visibleStages = useMemo(
    () => (showLost ? stages : stages.filter((s) => s.id !== 'lost')),
    [stages, showLost],
  );

  const filteredDeals = useMemo(() => {
    const q = query.trim().toLowerCase();
    return deals.filter((d) => {
      if (!showLost && d.stage === 'lost') return false;
      if (ownerFilter !== 'all' && d.owner !== ownerFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.company.toLowerCase().includes(q) ||
        d.owner.toLowerCase().includes(q) ||
        d.source.toLowerCase().includes(q)
      );
    });
  }, [deals, showLost, ownerFilter, query]);

  // Summary Stats (computed from open deals matching owner/search, or overall open deals)
  const openFiltered = useMemo(
    () =>
      filteredDeals.filter((d) => d.stage !== 'won' && d.stage !== 'lost'),
    [filteredDeals],
  );
  const openTotal = useMemo(
    () => openFiltered.reduce((sum, d) => sum + d.value, 0),
    [openFiltered],
  );
  const weightedForecast = useMemo(
    () =>
      openFiltered.reduce((sum, d) => {
        const prob = stageMap.get(d.stage)?.prob ?? 0;
        return sum + Math.round((d.value * prob) / 100);
      }, 0),
    [openFiltered, stageMap],
  );
  const closingSoonDeals = useMemo(
    () =>
      openFiltered.filter((d) => {
        const diff = diffDaysFromToday(d.close);
        return diff >= 0 && diff <= 7;
      }),
    [openFiltered],
  );
  const closingSoonTotal = useMemo(
    () => closingSoonDeals.reduce((sum, d) => sum + d.value, 0),
    [closingSoonDeals],
  );
  const averageDeal =
    openFiltered.length > 0 ? Math.round(openTotal / openFiltered.length) : 0;

  const triggerStageMove = (deal: Deal, targetStage: DealStageId) => {
    if (deal.stage === targetStage) return;
    if (targetStage === 'lost') {
      openModal('lostReason', { deal });
      return;
    }
    moveDeal(deal.id, targetStage);
  };

  const handleCardKeyDown = (
    e: KeyboardEvent<HTMLDivElement>,
    deal: Deal,
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button')) return;
      e.preventDefault();
      openDeal(deal.id);
      return;
    }

    if (e.key === '[' || e.key === ']') {
      e.preventDefault();
      const idx = visibleStages.findIndex((s) => s.id === deal.stage);
      if (idx === -1) return;
      const nextIdx = e.key === '[' ? idx - 1 : idx + 1;
      if (nextIdx >= 0 && nextIdx < visibleStages.length) {
        triggerStageMove(deal, visibleStages[nextIdx].id);
      }
    }
  };

  const handleDragStart = (e: DragEvent<HTMLDivElement>, dealId: string) => {
    setDraggingId(dealId);
    e.dataTransfer.setData('text/plain', dealId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnStage = (
    e: DragEvent<HTMLDivElement>,
    stageId: DealStageId,
  ) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData('text/plain') || draggingId;
    setDropStageId(null);
    setDraggingId(null);
    if (!droppedId) return;
    const deal = deals.find((d) => d.id === droppedId);
    if (deal) {
      triggerStageMove(deal, stageId);
    }
  };

  const sortedListDeals = useMemo(() => {
    const list = [...filteredDeals];
    list.sort((a, b) => {
      let cmp = 0;
      switch (sort.key) {
        case 'name':
          cmp = a.name.localeCompare(b.name);
          break;
        case 'company':
          cmp = a.company.localeCompare(b.company);
          break;
        case 'stage':
          cmp =
            stages.findIndex((s) => s.id === a.stage) -
            stages.findIndex((s) => s.id === b.stage);
          break;
        case 'prob':
          cmp =
            (stageMap.get(a.stage)?.prob ?? 0) -
            (stageMap.get(b.stage)?.prob ?? 0);
          break;
        case 'close':
          cmp = a.close.localeCompare(b.close);
          break;
        case 'owner':
          cmp = a.owner.localeCompare(b.owner);
          break;
        case 'value':
        default:
          cmp = a.value - b.value;
          break;
      }
      return cmp * sort.dir;
    });
    return list;
  }, [filteredDeals, sort, stages, stageMap]);

  const handleSort = (key: string) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 1 ? -1 : 1 }
        : { key, dir: -1 },
    );
  };

  const listColumns: LedgerColumn<Deal>[] = [
    {
      key: 'name',
      label: 'Deal',
      sortable: true,
      render: (deal) => {
        const rotting = isDealRotting(deal);
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CompanyCrest name={deal.company} size={28} />
            <div>
              <div style={{ fontWeight: 650, color: 'var(--ink)' }}>
                {deal.name}
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 11.5,
                  color: 'var(--muted)',
                }}
              >
                <span>{deal.company}</span>
                {rotting && (
                  <StatusTag tone="red">
                    <AlertTriangle size={10} /> Rotting
                  </StatusTag>
                )}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'stage',
      label: 'Stage',
      sortable: true,
      render: (deal) => {
        const st = stageMap.get(deal.stage);
        return (
          <StatusTag tone={st?.tone ?? 'default'}>
            {st?.label ?? deal.stage}
          </StatusTag>
        );
      },
    },
    {
      key: 'prob',
      label: 'Win Prob',
      sortable: true,
      width: 140,
      render: (deal) => {
        const st = stageMap.get(deal.stage);
        const prob = st?.prob ?? 0;
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MeterBar
              label={`${deal.name} win probability`}
              value={prob}
              tone={st?.tone ?? 'accent'}
              size="sm"
            />
            <span className="sk-mono" style={{ fontSize: 11.5, minWidth: 34 }}>
              {prob}%
            </span>
          </div>
        );
      },
    },
    {
      key: 'value',
      label: 'Value',
      sortable: true,
      align: 'right',
      render: (deal) => (
        <span className="sk-mono" style={{ fontWeight: 700 }}>
          {formatMoney(deal.value)}
        </span>
      ),
    },
    {
      key: 'close',
      label: 'Target Close',
      sortable: true,
      render: (deal) => (
        <span className="sk-mono" style={{ fontSize: 12 }}>
          {formatDateShort(deal.close)} · {formatRelativeDay(deal.close)}
        </span>
      ),
    },
    {
      key: 'owner',
      label: 'Owner',
      sortable: true,
      render: (deal) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <AvatarMedallion name={deal.owner} size={22} plain />
          <span>{deal.owner}</span>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Sales Pipeline"
        inkFromWordIndex={1}
        subtitle="Drag index cards between columns or press [ and ] on a focused card to shift stages"
        actions={
          <TactileButton variant="solid" onClick={() => openModal('deal')}>
            <Plus size={15} /> New deal
          </TactileButton>
        }
      />

      {/* Summary KPIs */}
      <section className="crm-kpi-grid" aria-label="Pipeline summary">
        <KpiCard
          icon={<Briefcase size={14} />}
          label="Open pipeline"
          value={openTotal}
          format={formatCompactMoney}
          note={`${openFiltered.length} open opportunities`}
          delayMs={0}
        />
        <KpiCard
          icon={<TrendingUp size={14} />}
          label="Weighted forecast"
          value={weightedForecast}
          format={formatCompactMoney}
          note="Stage-probability adjusted"
          delayMs={50}
        />
        <KpiCard
          icon={<CalendarClock size={14} />}
          label="Closing in 7 days"
          value={closingSoonTotal}
          format={formatCompactMoney}
          note={`${closingSoonDeals.length} deals due soon`}
          delayMs={100}
        />
        <KpiCard
          icon={<DollarSign size={14} />}
          label="Average deal"
          value={averageDeal}
          format={formatCompactMoney}
          note="Across open pipeline"
          delayMs={150}
        />
      </section>

      {/* Filter Toolbar */}
      <div className="crm-toolbar-row">
        <div className="crm-toolbar-group" style={{ flex: '1 1 320px' }}>
          <SearchWell
            value={query}
            onChange={setQuery}
            placeholder="Search deals, companies, or owners..."
            style={{ width: 270, maxWidth: '100%' }}
          />
          <select
            className="sk-select"
            aria-label="Filter by owner"
            style={{ width: 175 }}
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
          >
            <option value="all">All owners</option>
            {team.map((m) => (
              <option key={m.id} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>
          <TactileToggle
            on={showLost}
            onChange={setShowLost}
            label="Show lost"
          />
        </div>

        <div className="crm-toolbar-group">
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

      {/* Board or List View */}
      {viewMode === 'board' ? (
        <CorkBoard columns={visibleStages.length}>
          {visibleStages.map((stage) => {
            const stageDeals = filteredDeals.filter(
              (d) => d.stage === stage.id,
            );
            const stageSum = stageDeals.reduce((s, d) => s + d.value, 0);
            const stageWeighted = Math.round((stageSum * stage.prob) / 100);
            const isDrop = dropStageId === stage.id;

            return (
              <div
                key={stage.id}
                className={['pl-col', isDrop ? 'is-drop-over' : '']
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
                <div className="pl-col__hd">
                  <div className="pl-col__hd-top">
                    <span className="pl-col__title">
                      <span>{stage.label}</span>
                      <StatusTag tone={stage.tone}>
                        {stageDeals.length}
                      </StatusTag>
                    </span>
                    <span className="sk-mono" style={{ fontSize: 11, color: 'var(--muted)' }}>
                      {stage.prob}%
                    </span>
                  </div>
                  <div className="pl-col__metrics">
                    <span>{formatCompactMoney(stageSum)}</span>
                    <span>Wtd: {formatCompactMoney(stageWeighted)}</span>
                  </div>
                </div>

                <div className="pl-col__list">
                  {stageDeals.map((deal) => {
                    const rotting = isDealRotting(deal);
                    const ageDays = Math.max(
                      0,
                      -diffDaysFromToday(deal.created),
                    );
                    const dueDiff = diffDaysFromToday(deal.close);
                    const isMenuOpen = menuDealId === deal.id;
                    const cardStyle = {
                      '--pl-tilt': `${deterministicTilt(deal.id)}deg`,
                    } as CSSProperties;

                    return (
                      <div
                        key={deal.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, deal.id)}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDropStageId(null);
                        }}
                        style={cardStyle}
                        className={[
                          'pl-card',
                          rotting ? 'pl-card--rotting' : '',
                          draggingId === deal.id ? 'is-dragging' : '',
                          isMenuOpen ? 'is-menu-open' : '',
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
                          aria-label={`${deal.name}, ${formatMoney(deal.value)}, stage ${stage.label}${rotting ? ', rotting' : ''}`}
                          className="pl-card__body"
                          onKeyDown={(e) => handleCardKeyDown(e, deal)}
                          onClick={() => openDeal(deal.id)}
                        >
                          <div className="pl-card__top">
                            <div className="pl-card__co">
                              <CompanyCrest name={deal.company} size={22} />
                              <span className="pl-card__co-name">
                                {deal.company}
                              </span>
                            </div>
                          </div>

                          <h4 className="pl-card__title">{deal.name}</h4>

                          <div className="pl-card__val-row">
                            <span className="pl-card__val">
                              {formatMoney(deal.value)}
                            </span>
                            <StatusTag tone={PRIORITY_TONE[deal.priority]}>
                              {deal.priority}
                            </StatusTag>
                          </div>

                          {rotting && (
                            <div className="pl-card__tags">
                              <StatusTag tone="red">
                                <AlertTriangle size={10} /> Rotting · {ageDays}d
                              </StatusTag>
                            </div>
                          )}

                          <div className="pl-card__foot">
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                color:
                                  deal.stage !== 'won' &&
                                  deal.stage !== 'lost' &&
                                  dueDiff < 0
                                    ? 'var(--tone-red)'
                                    : undefined,
                              }}
                            >
                              <Clock size={11} />
                              {formatRelativeDay(deal.close)}
                            </span>
                            <AvatarMedallion name={deal.owner} size={22} plain />
                          </div>
                        </div>

                        <div className="pl-card__menu-wrap">
                          <IconButton
                            size="sm"
                            flat
                            aria-label={`Deal actions for ${deal.name}`}
                            onClick={() =>
                              setMenuDealId((prev) =>
                                prev === deal.id ? null : deal.id,
                              )
                            }
                          >
                            <MoreHorizontal size={14} />
                          </IconButton>
                          <Popover
                            open={isMenuOpen}
                            onClose={() => setMenuDealId(null)}
                            anchor="right"
                          >
                            <MenuItem
                              icon={<Edit3 size={13} />}
                              onClick={() => {
                                setMenuDealId(null);
                                openModal('deal', { deal });
                              }}
                            >
                              Edit deal
                            </MenuItem>
                            {stages
                              .filter((s) => s.id !== deal.stage)
                              .map((targetStage) => (
                                <MenuItem
                                  key={targetStage.id}
                                  icon={<ArrowRight size={13} />}
                                  tone={
                                    targetStage.id === 'lost'
                                      ? 'danger'
                                      : 'default'
                                  }
                                  onClick={() => {
                                    setMenuDealId(null);
                                    triggerStageMove(deal, targetStage.id);
                                  }}
                                >
                                  Move to {targetStage.label}
                                </MenuItem>
                              ))}
                          </Popover>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  className="pl-add-btn"
                  onClick={() => openModal('deal', { stage: stage.id })}
                >
                  <Plus size={13} /> Add deal
                </button>
              </div>
            );
          })}
        </CorkBoard>
      ) : (
        <DataLedger
          rows={sortedListDeals}
          rowKey={(d) => d.id}
          columns={listColumns}
          sort={sort}
          onSort={handleSort}
          onRowClick={(deal) => openDeal(deal.id)}
          emptyState={
            <EmptyState
              icon={<Briefcase size={18} />}
              title="No matching deals"
              body="Try adjusting your search or owner filter."
            />
          }
        />
      )}
    </div>
  );
}
