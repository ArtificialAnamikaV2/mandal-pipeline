import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  DollarSign,
  Download,
  FolderOpen,
  HeartPulse,
  List,
  Plus,
} from 'lucide-react';
import {
  AvatarMedallion,
  CompanyCrest,
  DataLedger,
  EmptyState,
  KpiCard,
  ManilaFolder,
  MeterBar,
  PageHeader,
  SearchWell,
  SegmentedControl,
  StatusTag,
  TactileButton,
  downloadFile,
  toCsv,
  todayIso,
  useSkeuoTheme,
  type LedgerColumn,
  type Tone,
} from '../../kit';
import { useCrm } from '../store/CrmContext';
import type { Company } from '../types';

type ViewMode = 'folders' | 'ledger';
type TierFilter = 'all' | Company['tier'];

const TIER_TONE: Record<Company['tier'], Tone> = {
  Enterprise: 'plum',
  Growth: 'accent',
  Starter: 'slate',
};

function healthTone(score: number): Tone {
  if (score >= 80) return 'green';
  if (score >= 60) return 'amber';
  return 'red';
}

export function CompaniesPage() {
  const {
    companies,
    deals,
    contacts,
    openCompany,
    openModal,
    pushToast,
  } = useCrm();
  const { formatCompactMoney } = useSkeuoTheme();

  const [query, setQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<TierFilter>('all');
  const [industryFilter, setIndustryFilter] = useState('all');
  const [viewMode, setViewMode] = useState<ViewMode>('folders');
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({
    key: 'revenue',
    dir: -1,
  });

  // Derived per-company stats
  const companyStats = useMemo(() => {
    const map = new Map<
      string,
      { openDeals: number; pipelineVal: number; contacts: typeof contacts }
    >();
    for (const co of companies) {
      const key = co.name.toLowerCase();
      const linkedDeals = deals.filter(
        (d) =>
          d.company.toLowerCase() === key &&
          d.stage !== 'won' &&
          d.stage !== 'lost',
      );
      const linkedContacts = contacts.filter(
        (c) => c.company.toLowerCase() === key,
      );
      map.set(co.id, {
        openDeals: linkedDeals.length,
        pipelineVal: linkedDeals.reduce((s, d) => s + d.value, 0),
        contacts: linkedContacts,
      });
    }
    return map;
  }, [companies, deals, contacts]);

  const industries = useMemo(
    () =>
      Array.from(new Set(companies.map((c) => c.industry))).sort((a, b) =>
        a.localeCompare(b),
      ),
    [companies],
  );

  // KPIs
  const totalRevenue = useMemo(
    () => companies.reduce((s, c) => s + c.revenue, 0),
    [companies],
  );
  const avgHealth = useMemo(() => {
    if (companies.length === 0) return 0;
    return Math.round(
      companies.reduce((s, c) => s + c.health, 0) / companies.length,
    );
  }, [companies]);
  const atRiskCount = useMemo(
    () => companies.filter((c) => c.health < 60).length,
    [companies],
  );

  const tierCounts = useMemo(() => {
    const counts: Record<TierFilter, number> = {
      all: companies.length,
      Enterprise: 0,
      Growth: 0,
      Starter: 0,
    };
    for (const c of companies) counts[c.tier] += 1;
    return counts;
  }, [companies]);

  const filteredCompanies = useMemo(() => {
    const q = query.trim().toLowerCase();
    return companies.filter((c) => {
      if (tierFilter !== 'all' && c.tier !== tierFilter) return false;
      if (industryFilter !== 'all' && c.industry !== industryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.owner.toLowerCase().includes(q)
      );
    });
  }, [companies, tierFilter, industryFilter, query]);

  const sortedLedgerRows = useMemo(() => {
    const list = [...filteredCompanies];
    list.sort((a, b) => {
      let cmp = 0;
      switch (sort.key) {
        case 'name':
          cmp = a.name.localeCompare(b.name);
          break;
        case 'industry':
          cmp = a.industry.localeCompare(b.industry);
          break;
        case 'tier':
          cmp = a.tier.localeCompare(b.tier);
          break;
        case 'health':
          cmp = a.health - b.health;
          break;
        case 'owner':
          cmp = a.owner.localeCompare(b.owner);
          break;
        case 'revenue':
        default:
          cmp = a.revenue - b.revenue;
          break;
      }
      return cmp * sort.dir;
    });
    return list;
  }, [filteredCompanies, sort]);

  const handleSort = (key: string) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 1 ? -1 : 1 }
        : { key, dir: -1 },
    );
  };

  const handleExportCsv = () => {
    const csv = toCsv(
      filteredCompanies.map((c) => {
        const st = companyStats.get(c.id);
        return {
          Name: c.name,
          Tier: c.tier,
          Industry: c.industry,
          Size: c.size,
          City: c.city,
          Website: c.website,
          AnnualRevenue: c.revenue,
          Health: c.health,
          OpenDeals: st?.openDeals ?? 0,
          OpenPipeline: st?.pipelineVal ?? 0,
          Owner: c.owner,
        };
      }),
    );
    const filename = `folio-companies-${todayIso()}.csv`;
    downloadFile(filename, csv, 'text/csv;charset=utf-8');
    pushToast({
      title: `Exported ${filteredCompanies.length} accounts`,
      body: filename,
    });
  };

  const columns: LedgerColumn<Company>[] = [
    {
      key: 'name',
      label: 'Company',
      sortable: true,
      render: (co) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <CompanyCrest name={co.name} size={28} />
          <div>
            <div style={{ fontWeight: 650, color: 'var(--ink)' }}>
              {co.name}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
              {co.city} · {co.website}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'tier',
      label: 'Tier',
      sortable: true,
      render: (co) => (
        <StatusTag tone={TIER_TONE[co.tier]}>{co.tier}</StatusTag>
      ),
    },
    {
      key: 'industry',
      label: 'Industry',
      sortable: true,
      render: (co) => co.industry,
    },
    {
      key: 'revenue',
      label: 'Annual Rev',
      sortable: true,
      align: 'right',
      render: (co) => (
        <span className="sk-mono" style={{ fontWeight: 700 }}>
          {formatCompactMoney(co.revenue)}
        </span>
      ),
    },
    {
      key: 'health',
      label: 'Health',
      sortable: true,
      width: 145,
      render: (co) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MeterBar
            label={`${co.name} health`}
            value={co.health}
            tone={healthTone(co.health)}
            size="sm"
          />
          <span className="sk-mono" style={{ fontSize: 11.5, minWidth: 28 }}>
            {co.health}%
          </span>
        </div>
      ),
    },
    {
      key: 'owner',
      label: 'Owner',
      sortable: true,
      render: (co) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <AvatarMedallion name={co.owner} size={22} plain />
          <span>{co.owner}</span>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Account Dossiers"
        inkFromWordIndex={1}
        subtitle="Manila account folders, health scores & active opportunity rollups"
        actions={
          <>
            <TactileButton onClick={handleExportCsv}>
              <Download size={14} /> Export CSV
            </TactileButton>
            <TactileButton
              variant="solid"
              onClick={() => openModal('company')}
            >
              <Plus size={15} /> New company
            </TactileButton>
          </>
        }
      />

      {/* 4 KPIs */}
      <section className="crm-kpi-grid" aria-label="Company metrics">
        <KpiCard
          icon={<Building2 size={14} />}
          label="Accounts"
          value={companies.length}
          note={`${tierCounts.Enterprise} Enterprise · ${tierCounts.Growth} Growth`}
          delayMs={0}
        />
        <KpiCard
          icon={<DollarSign size={14} />}
          label="Annual revenue"
          value={totalRevenue}
          format={formatCompactMoney}
          note="Combined account ARR"
          delayMs={50}
        />
        <KpiCard
          icon={<HeartPulse size={14} />}
          label="Average health"
          value={avgHealth}
          format={(n) => `${Math.round(n)}%`}
          note="Account engagement score"
          delayMs={100}
        />
        <KpiCard
          icon={<AlertTriangle size={14} />}
          label="At risk"
          value={atRiskCount}
          note="Health below 60%"
          delayMs={150}
        />
      </section>

      {/* Filter Toolbar */}
      <div className="crm-toolbar-row">
        <div className="crm-toolbar-group" style={{ flex: '1 1 420px' }}>
          <SearchWell
            value={query}
            onChange={setQuery}
            placeholder="Search accounts, cities, owners..."
            style={{ width: 240, maxWidth: '100%' }}
          />
          <SegmentedControl
            size="sm"
            label="Account tier filter"
            value={tierFilter}
            onChange={setTierFilter}
            items={[
              { key: 'all', label: 'All', count: tierCounts.all },
              {
                key: 'Enterprise',
                label: 'Enterprise',
                count: tierCounts.Enterprise,
              },
              { key: 'Growth', label: 'Growth', count: tierCounts.Growth },
              { key: 'Starter', label: 'Starter', count: tierCounts.Starter },
            ]}
          />
        </div>

        <div className="crm-toolbar-group">
          <select
            className="sk-select"
            aria-label="Filter by industry"
            style={{ width: 175 }}
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
          >
            <option value="all">All industries</option>
            {industries.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>

          <SegmentedControl
            size="sm"
            label="Companies view mode"
            value={viewMode}
            onChange={setViewMode}
            items={[
              {
                key: 'folders',
                label: 'Folders',
                icon: <FolderOpen size={13} />,
              },
              { key: 'ledger', label: 'Ledger', icon: <List size={13} /> },
            ]}
          />
        </div>
      </div>

      {/* Folders or Ledger View */}
      {viewMode === 'folders' ? (
        filteredCompanies.length === 0 ? (
          <EmptyState
            icon={<Building2 size={20} />}
            title="No matching accounts"
            body="Try clearing your tier or industry filter."
            action={
              <TactileButton
                onClick={() => {
                  setQuery('');
                  setTierFilter('all');
                  setIndustryFilter('all');
                }}
              >
                Reset filters
              </TactileButton>
            }
          />
        ) : (
          <div className="co-folders-grid">
            {filteredCompanies.map((company, idx) => {
              const st = companyStats.get(company.id) ?? {
                openDeals: 0,
                pipelineVal: 0,
                contacts: [],
              };

              return (
                <ManilaFolder
                  key={company.id}
                  index={idx}
                  tabLabel={`${company.tier.slice(0, 3)} · ${company.size}`}
                  onClick={() => openCompany(company.id)}
                  header={
                    <div className="co-folder-hd">
                      <div className="co-folder-title-wrap">
                        <CompanyCrest name={company.name} size={34} />
                        <div style={{ minWidth: 0 }}>
                          <h3 className="co-folder-name">{company.name}</h3>
                          <div className="co-folder-sub">
                            {company.industry} · {company.city}
                          </div>
                        </div>
                      </div>
                      <StatusTag tone={TIER_TONE[company.tier]}>
                        {company.tier}
                      </StatusTag>
                    </div>
                  }
                  footer={
                    <div className="co-folder-foot">
                      <div className="co-avatars">
                        {st.contacts.length > 0 ? (
                          st.contacts.slice(0, 4).map((person) => (
                            <AvatarMedallion
                              key={person.id}
                              name={person.name}
                              size={26}
                            />
                          ))
                        ) : (
                          <span
                            style={{ fontSize: 11.5, color: '#6b5839' }}
                          >
                            No contacts
                          </span>
                        )}
                      </div>
                      <span className="co-owner-sig">{company.owner}</span>
                    </div>
                  }
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 11.5,
                        fontWeight: 600,
                        color: '#5b4725',
                        marginBottom: 4,
                      }}
                    >
                      <span>Account health</span>
                      <span className="sk-mono">{company.health}%</span>
                    </div>
                    <MeterBar
                      label={`${company.name} health`}
                      value={company.health}
                      tone={healthTone(company.health)}
                      size="sm"
                      index={idx}
                    />
                  </div>

                  <div className="co-well">
                    <div>
                      <div className="co-well__lbl">Annual Rev</div>
                      <div className="co-well__val">
                        {formatCompactMoney(company.revenue)}
                      </div>
                    </div>
                    <div>
                      <div className="co-well__lbl">
                        Open Deals ({st.openDeals})
                      </div>
                      <div className="co-well__val">
                        {formatCompactMoney(st.pipelineVal)}
                      </div>
                    </div>
                  </div>
                </ManilaFolder>
              );
            })}
          </div>
        )
      ) : (
        <DataLedger
          rows={sortedLedgerRows}
          rowKey={(c) => c.id}
          columns={columns}
          sort={sort}
          onSort={handleSort}
          onRowClick={(co) => openCompany(co.id)}
          emptyState={
            <EmptyState
              icon={<Building2 size={18} />}
              title="No matching accounts"
              body="Adjust your search, tier, or industry filter."
            />
          }
        />
      )}
    </div>
  );
}
