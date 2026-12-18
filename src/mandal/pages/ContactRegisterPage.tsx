import { useMemo, useState } from 'react';
import {
  Archive,
  BookOpen,
  Calendar,
  Download,
  Eye,
  EyeOff,
  Trash2,
  Users,
} from 'lucide-react';
import {
  DataLedger,
  EmptyState,
  KpiCard,
  PageHeader,
  SearchWell,
  StatusTag,
  TactileButton,
  downloadFile,
  formatDateShort,
  toCsv,
  todayIso,
  type LedgerColumn,
} from '../../kit';
import { useMandal } from '../store/MandalContext';
import type { ContactRegisterRow } from '../types';
import { STAGES, STAGE_MAP } from '../utils';

export function ContactRegisterPage() {
  const {
    contactRegisterRows,
    archivedCandidates,
    openCandidate,
    openModal,
    pushToast,
  } = useMandal();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({
    key: 'createdAt',
    dir: -1,
  });

  const stats = useMemo(() => {
    const today = todayIso();
    let todayCount = 0;
    let workingOrRejected = 0;
    for (const r of contactRegisterRows) {
      if (r.addedDate === today) todayCount += 1;
      if (r.currentStage === 'working' || r.currentStage === 'rejected') {
        workingOrRejected += 1;
      }
    }
    return {
      total: contactRegisterRows.length,
      today: todayCount,
      archived: archivedCandidates.length,
      completed: workingOrRejected,
    };
  }, [contactRegisterRows, archivedCandidates.length]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contactRegisterRows.filter((r) => {
      if (dateFilter && r.addedDate !== dateFilter) return false;
      if (statusFilter === 'archived' && !r.archived) return false;
      if (statusFilter === 'deleted' && !r.deleted) return false;
      if (
        statusFilter !== 'all' &&
        statusFilter !== 'archived' &&
        statusFilter !== 'deleted' &&
        (r.currentStage !== statusFilter || r.deleted)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.trade.toLowerCase().includes(q) ||
        r.recruiter.toLowerCase().includes(q) ||
        r.currentOwner.toLowerCase().includes(q) ||
        r.clientCompany.toLowerCase().includes(q)
      );
    });
  }, [contactRegisterRows, dateFilter, statusFilter, query]);

  const sortedRows = useMemo(() => {
    const list = [...filteredRows];
    list.sort((a, b) => {
      let cmp = 0;
      switch (sort.key) {
        case 'name':
          cmp = a.name.localeCompare(b.name);
          break;
        case 'trade':
          cmp = a.trade.localeCompare(b.trade);
          break;
        case 'recruiter':
          cmp = a.recruiter.localeCompare(b.recruiter);
          break;
        case 'status':
          cmp = a.currentStage.localeCompare(b.currentStage);
          break;
        case 'createdAt':
        default:
          cmp = a.createdAt.localeCompare(b.createdAt);
          break;
      }
      return cmp * sort.dir;
    });
    return list;
  }, [filteredRows, sort]);

  const handleSort = (key: string) => {
    setSort((prev) =>
      prev.key === key ? { key, dir: prev.dir === 1 ? -1 : 1 } : { key, dir: -1 },
    );
  };

  const handleExportCsv = () => {
    const csv = toCsv(
      sortedRows.map((r) => ({
        Date: r.addedDate,
        Naam: r.name,
        Phone: r.phone,
        Trade: r.trade,
        Recruiter: r.recruiter,
        CurrentOwner: r.currentOwner,
        CurrentStatus: STAGE_MAP[r.currentStage].label,
        Archived: r.archived ? 'Yes' : 'No',
        Deleted: r.deleted ? 'Yes' : 'No',
        ClientCompany: r.clientCompany,
      })),
    );
    downloadFile(`mandal-contact-register-${todayIso()}.csv`, csv, 'text/csv');
    pushToast('CSV export ho gaya', `${sortedRows.length} contacts download hue.`, 'green');
  };

  const columns: LedgerColumn<ContactRegisterRow>[] = [
    {
      key: 'createdAt',
      label: 'Aaya Date',
      sortable: true,
      render: (row) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span className="sk-mono" style={{ fontWeight: 700, fontSize: 12 }}>
            {formatDateShort(row.addedDate)}
          </span>
          <span className="sk-mono" style={{ fontSize: 10.5, color: 'var(--muted)' }}>
            {row.addedDate}
          </span>
        </div>
      ),
    },
    {
      key: 'name',
      label: 'Candidate',
      sortable: true,
      render: (row) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <span style={{ fontWeight: 700, color: 'var(--ink)' }}>{row.name}</span>
          {row.clientCompany && (
            <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
              {row.clientCompany}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'trade',
      label: 'Trade & Mobile',
      sortable: true,
      render: (row) => {
        const isShown = Boolean(revealedIds[row.id]);
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            {row.trade && <StatusTag tone="amber">{row.trade}</StatusTag>}
            {row.phone && (
              <span
                className="mw-phone-eye-wrap"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="sk-mono" style={{ fontSize: 11.5 }}>
                  {isShown ? row.phone : '••••••••••'}
                </span>
                <button
                  type="button"
                  className="mw-eye-btn"
                  aria-label={
                    isShown
                      ? `Hide mobile number for ${row.name}`
                      : `Show mobile number for ${row.name}`
                  }
                  onClick={() =>
                    setRevealedIds((prev) => ({ ...prev, [row.id]: !prev[row.id] }))
                  }
                >
                  {isShown ? <EyeOff size={12} /> : <Eye size={12} />}
                </button>
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'recruiter',
      label: 'Recruiter / Abhi',
      sortable: true,
      render: (row) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 12 }}>
            Rec. <strong>{row.recruiter}</strong>
          </span>
          <span style={{ fontSize: 11.5, color: 'var(--tone-green)', fontWeight: 650 }}>
            {row.currentOwner}
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Current Status',
      sortable: true,
      render: (row) => {
        const st = STAGE_MAP[row.currentStage];
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
            <StatusTag tone={st.tone}>{st.label}</StatusTag>
            {row.archived && <StatusTag tone="slate">Archived</StatusTag>}
            {row.deleted && <StatusTag tone="red">Recycle Bin</StatusTag>}
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Contact Register"
        inkFromWordIndex={1}
        subtitle="Har naye contact ka alag permanent register — aane ki date aur abhi ka live status"
        actions={
          <div className="mw-header-actions">
            <TactileButton
              variant="ghost"
              size="sm"
              onClick={() => openModal({ type: 'archiveBin' })}
            >
              <Archive size={14} /> Archive ({archivedCandidates.length})
            </TactileButton>
            <TactileButton variant="ghost" size="sm" onClick={handleExportCsv}>
              <Download size={14} /> CSV Export
            </TactileButton>
          </div>
        }
      />

      <section className="mw-kpi-grid" aria-label="Contact register counts">
        <KpiCard
          icon={<BookOpen size={14} />}
          label="Kul Register Entries"
          value={stats.total}
          note="Alag saved contacts"
          delayMs={0}
        />
        <KpiCard
          icon={<Calendar size={14} />}
          label="Aaj Aaye Contacts"
          value={stats.today}
          note={todayIso()}
          delayMs={40}
        />
        <KpiCard
          icon={<Users size={14} />}
          label="Working / Rejected"
          value={stats.completed}
          note="Final stage records"
          delayMs={80}
        />
        <KpiCard
          icon={<Archive size={14} />}
          label="Archived Records"
          value={stats.archived}
          note="Board se alag surakshit"
          delayMs={120}
        />
        <KpiCard
          icon={<Trash2 size={14} />}
          label="Filtered Dikh Rahe"
          value={sortedRows.length}
          note="Current register view"
          delayMs={160}
        />
      </section>

      <div className="crm-toolbar-row">
        <div className="crm-toolbar-group" style={{ flex: '1 1 380px' }}>
          <SearchWell
            value={query}
            onChange={setQuery}
            placeholder="Naam, phone, trade, recruiter ya company khojo..."
            style={{ width: 290, maxWidth: '100%' }}
          />
          <select
            className="sk-select mw-filter-select"
            aria-label="Status filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">Sabhi status</option>
            {STAGES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.label}
              </option>
            ))}
            <option value="archived">Archived only</option>
            <option value="deleted">Recycle bin only</option>
          </select>
          <input
            type="date"
            className="sk-input mw-filter-date"
            aria-label="Filter by added date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
          />
          {dateFilter && (
            <TactileButton
              size="sm"
              variant="ghost"
              onClick={() => setDateFilter('')}
            >
              Clear Date
            </TactileButton>
          )}
        </div>
      </div>

      <DataLedger
        rows={sortedRows}
        rowKey={(r) => r.id}
        columns={columns}
        sort={sort}
        onSort={handleSort}
        onRowClick={(row) => {
          if (!row.deleted) {
            openCandidate(row.candidateId);
          } else {
            openModal({ type: 'recycleBin' });
          }
        }}
        emptyState={
          <EmptyState
            icon={<BookOpen size={18} />}
            title="Koi contact entry nahi mili"
            body="Search, date ya status filter badal kar dekho."
          />
        }
      />
    </div>
  );
}
