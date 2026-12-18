import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Download,
  Flame,
  LayoutGrid,
  List,
  Mail,
  MapPin,
  Phone,
  Plus,
  Star,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  AvatarMedallion,
  BusinessCard,
  Chip,
  CompanyCrest,
  DataLedger,
  EmptyState,
  IconButton,
  KpiCard,
  MeterBar,
  PageHeader,
  SearchWell,
  SegmentedControl,
  StatusTag,
  TactileButton,
  diffDaysFromToday,
  downloadFile,
  formatRelativeDay,
  toCsv,
  todayIso,
  type LedgerColumn,
  type Tone,
} from '../../kit';
import { useCrm } from '../store/CrmContext';
import type { Contact } from '../types';

type ViewMode = 'cards' | 'ledger';
type StatusFilter = 'all' | Contact['status'];

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const STATUS_TONE: Record<Contact['status'], Tone> = {
  Customer: 'green',
  Prospect: 'blue',
  Lead: 'amber',
  Churned: 'red',
};

function surnameInitial(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const target = parts.length > 1 ? parts[parts.length - 1] : parts[0] ?? 'A';
  const ch = target[0]?.toUpperCase() ?? 'A';
  return /^[A-Z]$/.test(ch) ? ch : 'A';
}

export function ContactsPage() {
  const {
    contacts,
    team,
    openContact,
    openModal,
    toggleStar,
    removeContacts,
    pushToast,
  } = useCrm();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [ownerFilter, setOwnerFilter] = useState('all');
  const [starredOnly, setStarredOnly] = useState(false);
  const [letterFilter, setLetterFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({
    key: 'name',
    dir: 1,
  });

  // KPIs
  const customerCount = useMemo(
    () => contacts.filter((c) => c.status === 'Customer').length,
    [contacts],
  );
  const avgScore = useMemo(() => {
    if (contacts.length === 0) return 0;
    return Math.round(
      contacts.reduce((s, c) => s + c.score, 0) / contacts.length,
    );
  }, [contacts]);
  const goingColdCount = useMemo(
    () =>
      contacts.filter(
        (c) => c.status !== 'Churned' && diffDaysFromToday(c.lastTouch) < -14,
      ).length,
    [contacts],
  );

  // Status counts
  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: contacts.length,
      Customer: 0,
      Prospect: 0,
      Lead: 0,
      Churned: 0,
    };
    for (const c of contacts) counts[c.status] += 1;
    return counts;
  }, [contacts]);

  // Available surname letters before letter filter
  const baseFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contacts.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (ownerFilter !== 'all' && c.owner !== ownerFilter) return false;
      if (starredOnly && !c.starred) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q)
      );
    });
  }, [contacts, statusFilter, ownerFilter, starredOnly, query]);

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    for (const c of baseFiltered) set.add(surnameInitial(c.name));
    return set;
  }, [baseFiltered]);

  const filteredContacts = useMemo(() => {
    const list =
      letterFilter === 'ALL'
        ? baseFiltered
        : baseFiltered.filter((c) => surnameInitial(c.name) === letterFilter);

    return [...list].sort((a, b) => {
      const aLast = surnameInitial(a.name);
      const bLast = surnameInitial(b.name);
      if (aLast !== bLast) return aLast.localeCompare(bLast);
      return a.name.localeCompare(b.name);
    });
  }, [baseFiltered, letterFilter]);

  const sortedLedgerRows = useMemo(() => {
    const list = [...filteredContacts];
    list.sort((a, b) => {
      let cmp = 0;
      switch (sort.key) {
        case 'company':
          cmp = a.company.localeCompare(b.company);
          break;
        case 'status':
          cmp = a.status.localeCompare(b.status);
          break;
        case 'score':
          cmp = a.score - b.score;
          break;
        case 'lastTouch':
          cmp = a.lastTouch.localeCompare(b.lastTouch);
          break;
        case 'owner':
          cmp = a.owner.localeCompare(b.owner);
          break;
        case 'name':
        default:
          cmp = a.name.localeCompare(b.name);
          break;
      }
      return cmp * sort.dir;
    });
    return list;
  }, [filteredContacts, sort]);

  const handleSort = (key: string) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 1 ? -1 : 1 }
        : { key, dir: 1 },
    );
  };

  const exportCsv = (rows: Contact[], label: string) => {
    const csv = toCsv(
      rows.map((c) => ({
        Name: c.name,
        Title: c.title,
        Company: c.company,
        Status: c.status,
        Score: c.score,
        Email: c.email,
        Phone: c.phone,
        Owner: c.owner,
        LastTouch: c.lastTouch,
        City: c.city,
        Tags: c.tags.join('; '),
      })),
    );
    const filename = `folio-contacts-${todayIso()}.csv`;
    downloadFile(filename, csv, 'text/csv;charset=utf-8');
    pushToast({
      title: `Exported ${rows.length} ${label}`,
      body: filename,
    });
  };

  const columns: LedgerColumn<Contact>[] = [
    {
      key: 'name',
      label: 'Contact',
      sortable: true,
      render: (c) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <AvatarMedallion name={c.name} size={30} plain />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 650 }}>
              <span>{c.name}</span>
              {c.starred && (
                <Star
                  size={12}
                  fill="var(--tone-brass)"
                  color="var(--tone-brass)"
                  aria-label="Starred"
                />
              )}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{c.title}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'company',
      label: 'Company',
      sortable: true,
      render: (c) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <CompanyCrest name={c.company} size={22} />
          <span>{c.company}</span>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      render: (c) => <StatusTag tone={STATUS_TONE[c.status]}>{c.status}</StatusTag>,
    },
    {
      key: 'score',
      label: 'Lead Score',
      sortable: true,
      width: 140,
      render: (c) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MeterBar
            label={`${c.name} lead score`}
            value={c.score}
            tone={c.score >= 80 ? 'green' : c.score >= 60 ? 'amber' : 'red'}
            size="sm"
          />
          <span className="sk-mono" style={{ fontSize: 11.5, minWidth: 26 }}>
            {c.score}
          </span>
        </div>
      ),
    },
    {
      key: 'lastTouch',
      label: 'Last Touch',
      sortable: true,
      render: (c) => {
        const cold = c.status !== 'Churned' && diffDaysFromToday(c.lastTouch) < -14;
        return (
          <span
            className="sk-mono"
            style={{
              fontSize: 12,
              color: cold ? 'var(--tone-red)' : 'var(--ink-2)',
              fontWeight: cold ? 700 : 500,
            }}
          >
            {formatRelativeDay(c.lastTouch)}
          </span>
        );
      },
    },
    {
      key: 'owner',
      label: 'Owner',
      sortable: true,
      render: (c) => c.owner,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Address Book"
        inkFromWordIndex={1}
        subtitle="Stitched A–Z contact index, relationship scores & correspondence cadence"
        actions={
          <>
            <TactileButton
              onClick={() => exportCsv(filteredContacts, 'contacts')}
            >
              <Download size={14} /> Export CSV
            </TactileButton>
            <TactileButton
              variant="solid"
              onClick={() => openModal('contact')}
            >
              <Plus size={15} /> New contact
            </TactileButton>
          </>
        }
      />

      {/* 4 KPIs */}
      <section className="crm-kpi-grid" aria-label="Address book metrics">
        <KpiCard
          icon={<BookOpen size={14} />}
          label="In the book"
          value={contacts.length}
          note={`${contacts.filter((c) => c.starred).length} starred VIPs`}
          delayMs={0}
        />
        <KpiCard
          icon={<UserCheck size={14} />}
          label="Customers"
          value={customerCount}
          note={`${Math.round((customerCount / Math.max(1, contacts.length)) * 100)}% of book`}
          delayMs={50}
        />
        <KpiCard
          icon={<Flame size={14} />}
          label="Avg lead score"
          value={avgScore}
          format={(n) => `${Math.round(n)}/100`}
          note="Across all contacts"
          delayMs={100}
        />
        <KpiCard
          icon={<AlertCircle size={14} />}
          label="Going cold"
          value={goingColdCount}
          note="Untouched > 14 days"
          delayMs={150}
        />
      </section>

      {/* Filter Toolbar */}
      <div className="crm-toolbar-row">
        <div className="crm-toolbar-group" style={{ flex: '1 1 420px' }}>
          <SearchWell
            value={query}
            onChange={setQuery}
            placeholder="Search name, company, email, city..."
            style={{ width: 250, maxWidth: '100%' }}
          />
          <SegmentedControl
            size="sm"
            label="Contact status filter"
            value={statusFilter}
            onChange={setStatusFilter}
            items={[
              { key: 'all', label: 'All', count: statusCounts.all },
              { key: 'Customer', label: 'Customer', count: statusCounts.Customer },
              { key: 'Prospect', label: 'Prospect', count: statusCounts.Prospect },
              { key: 'Lead', label: 'Lead', count: statusCounts.Lead },
              { key: 'Churned', label: 'Churned', count: statusCounts.Churned },
            ]}
          />
        </div>

        <div className="crm-toolbar-group">
          <select
            className="sk-select"
            aria-label="Filter by owner"
            style={{ width: 160 }}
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

          <Chip
            active={starredOnly}
            icon={<Star size={12} fill={starredOnly ? 'currentColor' : 'none'} />}
            onClick={() => setStarredOnly((v) => !v)}
          >
            Starred
          </Chip>

          <SegmentedControl
            size="sm"
            label="Contacts view mode"
            value={viewMode}
            onChange={setViewMode}
            items={[
              { key: 'cards', label: 'Cards', icon: <LayoutGrid size={13} /> },
              { key: 'ledger', label: 'Ledger', icon: <List size={13} /> },
            ]}
          />
        </div>
      </div>

      {/* Main Content with Sticky Leather A-Z Index Rail */}
      <div className="ct-layout">
        <nav className="ct-az-rail" aria-label="A to Z surname index">
          <button
            type="button"
            className={['ct-az-btn', letterFilter === 'ALL' ? 'is-active' : '']
              .filter(Boolean)
              .join(' ')}
            onClick={() => setLetterFilter('ALL')}
          >
            All
          </button>
          {ALPHABET.map((letter) => {
            const hasAny = availableLetters.has(letter);
            const active = letterFilter === letter;
            return (
              <button
                key={letter}
                type="button"
                disabled={!hasAny}
                className={['ct-az-btn', active ? 'is-active' : '']
                  .filter(Boolean)
                  .join(' ')}
                onClick={() =>
                  setLetterFilter((prev) => (prev === letter ? 'ALL' : letter))
                }
              >
                {letter}
              </button>
            );
          })}
        </nav>

        <div>
          {viewMode === 'cards' ? (
            filteredContacts.length === 0 ? (
              <EmptyState
                icon={<Users size={20} />}
                title="No contacts found"
                body="Adjust your search, status filter, or A–Z index selection."
                action={
                  <TactileButton
                    onClick={() => {
                      setQuery('');
                      setStatusFilter('all');
                      setOwnerFilter('all');
                      setStarredOnly(false);
                      setLetterFilter('ALL');
                    }}
                  >
                    Reset filters
                  </TactileButton>
                }
              />
            ) : (
              <div className="ct-cards-grid">
                {filteredContacts.map((contact) => {
                  const letter = surnameInitial(contact.name);
                  const cold =
                    contact.status !== 'Churned' &&
                    diffDaysFromToday(contact.lastTouch) < -14;

                  return (
                    <div
                      key={contact.id}
                      className="ct-card-wrap"
                    >
                      <span className="ct-letter-flag" aria-hidden="true">
                        {letter}
                      </span>

                      <div
                        role="button"
                        tabIndex={0}
                        aria-label={`Open ${contact.name}, ${contact.company}`}
                        className="ct-card-body"
                        onClick={() => openContact(contact.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openContact(contact.id);
                          }
                        }}
                      >
                        <BusinessCard
                          companyCrest={
                            <CompanyCrest name={contact.company} size={24} />
                          }
                          companyName={contact.company}
                          statusBadge={
                            <div className="ct-card-status-slot">
                              <StatusTag tone={STATUS_TONE[contact.status]}>
                                {contact.status}
                              </StatusTag>
                            </div>
                          }
                          name={contact.name}
                          title={contact.title}
                          lines={
                            <>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 6,
                                }}
                              >
                                <Mail size={12} /> <span>{contact.email}</span>
                              </div>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 6,
                                }}
                              >
                                <Phone size={12} /> <span>{contact.phone}</span>
                              </div>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 6,
                                }}
                              >
                                <MapPin size={12} /> <span>{contact.city}</span>
                              </div>
                            </>
                          }
                        >
                          <div className="ct-card-foot">
                            <div className="ct-card-score-row">
                              <span>Lead score</span>
                              <span
                                className="sk-mono"
                                style={{ fontWeight: 700 }}
                              >
                                {contact.score}/100
                              </span>
                            </div>
                            <MeterBar
                              label={`${contact.name} score`}
                              value={contact.score}
                              tone={
                                contact.score >= 80
                                  ? 'green'
                                  : contact.score >= 60
                                    ? 'amber'
                                    : 'red'
                              }
                              size="sm"
                            />
                            <div className="ct-card-touch-row">
                              <span>Owner: {contact.owner}</span>
                              <span
                                className="sk-mono"
                                style={{
                                  color: cold ? 'var(--tone-red)' : undefined,
                                  fontWeight: cold ? 700 : 500,
                                }}
                              >
                                {cold ? 'Cold · ' : ''}
                                {formatRelativeDay(contact.lastTouch)}
                              </span>
                            </div>
                          </div>
                        </BusinessCard>
                      </div>

                      <div className="ct-card-star">
                        <IconButton
                          size="sm"
                          flat
                          active={contact.starred}
                          aria-label={
                            contact.starred
                              ? `Unstar ${contact.name}`
                              : `Star ${contact.name}`
                          }
                          onClick={() => toggleStar(contact.id)}
                        >
                          <Star
                            size={13}
                            fill={contact.starred ? 'currentColor' : 'none'}
                          />
                        </IconButton>
                      </div>

                      {contact.starred && (
                        <span className="ct-dogear" aria-hidden="true" />
                      )}
                    </div>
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
              selectable
              selectedIds={selectedIds}
              onSelectionChange={setSelectedIds}
              onRowClick={(c) => openContact(c.id)}
              emptyState={
                <EmptyState
                  icon={<Users size={18} />}
                  title="No matching contacts"
                  body="Try broadening your filters or surname letter."
                />
              }
              bulkActions={
                <>
                  <TactileButton
                    size="tiny"
                    variant="brass"
                    onClick={() => {
                      const picked = contacts.filter((c) =>
                        selectedIds.includes(c.id),
                      );
                      exportCsv(picked, 'selected contacts');
                    }}
                  >
                    <Download size={12} /> Export
                  </TactileButton>
                  <TactileButton
                    size="tiny"
                    variant="danger"
                    onClick={() => {
                      removeContacts(selectedIds);
                      setSelectedIds([]);
                    }}
                  >
                    <Trash2 size={12} /> Delete
                  </TactileButton>
                  <TactileButton
                    size="tiny"
                    onClick={() => setSelectedIds([])}
                  >
                    Clear
                  </TactileButton>
                </>
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
