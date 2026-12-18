import { useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  AlertTriangle,
  Building2,
  Edit3,
  FileSpreadsheet,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  Send,
  Star,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  AvatarMedallion,
  BusinessCard,
  CompanyCrest,
  Drawer,
  IconButton,
  ProgressRing,
  SegmentedControl,
  StageStepper,
  StatusTag,
  TactileButton,
  TactileCheckbox,
  diffDaysFromToday,
  formatDateShort,
  formatRelativeDay,
  formatRelativeTimestamp,
  useSkeuoTheme,
  type Tone,
} from '../../kit';
import { useCrm } from '../store/CrmContext';
import type { Contact, Deal, DealNote, Quote } from '../types';

const PRIORITY_TONE: Record<Deal['priority'], Tone> = {
  High: 'red',
  Medium: 'amber',
  Low: 'slate',
};

const CONTACT_STATUS_TONE: Record<Contact['status'], Tone> = {
  Customer: 'green',
  Prospect: 'blue',
  Lead: 'amber',
  Churned: 'red',
};

const QUOTE_STATUS_TONE: Record<Quote['status'], Tone> = {
  Draft: 'slate',
  Sent: 'blue',
  Accepted: 'green',
  Declined: 'red',
};

function quoteNetTotal(q: Quote): number {
  const sub = q.items.reduce((sum, it) => sum + it.qty * it.price, 0);
  return sub * (1 - (q.discount || 0) / 100);
}

function onRowKeyDown(e: KeyboardEvent<HTMLDivElement>, action: () => void) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    action();
  }
}

function DealNoteComposer({
  dealId,
  onAddNote,
}: {
  dealId: string;
  onAddNote: (dealId: string, kind: DealNote['kind'], text: string) => void;
}) {
  const [noteKind, setNoteKind] = useState<DealNote['kind']>('note');
  const [noteText, setNoteText] = useState('');

  const handleLogNote = (e: FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    onAddNote(dealId, noteKind, noteText);
    setNoteText('');
  };

  return (
    <form className="crm-note-composer" onSubmit={handleLogNote}>
      <textarea
        className="sk-textarea"
        rows={2}
        value={noteText}
        onChange={(e) => setNoteText(e.target.value)}
        placeholder="Log a call summary, meeting note, or next action..."
      />
      <div className="crm-note-composer__foot">
        <SegmentedControl
          size="sm"
          label="Note kind"
          value={noteKind}
          onChange={setNoteKind}
          items={[
            { key: 'note', label: 'Note' },
            { key: 'call', label: 'Call' },
            { key: 'email', label: 'Email' },
            { key: 'meeting', label: 'Meeting' },
          ]}
        />
        <TactileButton
          type="submit"
          size="sm"
          variant="solid"
          disabled={!noteText.trim()}
        >
          Log entry
        </TactileButton>
      </div>
    </form>
  );
}

function ContactQuickLetterForm({
  contactName,
  onSend,
}: {
  contactName: string;
  onSend: (subject: string, body: string) => void;
}) {
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const handleSendEmail = (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    onSend(subject, body);
    setSubject('');
    setBody('');
  };

  return (
    <form className="crm-note-composer" onSubmit={handleSendEmail}>
      <input
        className="sk-input"
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        placeholder={`Subject for ${contactName}...`}
      />
      <textarea
        className="sk-textarea"
        rows={2}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={`Write a note to ${contactName}...`}
      />
      <div className="crm-note-composer__foot">
        <span className="crm-linked-row__sub">
          Updates last touch & delivers to Inbox
        </span>
        <TactileButton
          type="submit"
          size="sm"
          variant="solid"
          disabled={!body.trim()}
        >
          <Send size={13} /> Send Letter
        </TactileButton>
      </div>
    </form>
  );
}

/* =========================================================================
   DealDrawer
   ========================================================================= */
export function DealDrawer() {
  const {
    activeDealId,
    openDeal,
    openContact,
    openCompany,
    openModal,
    go,
    deals,
    stages,
    contacts,
    tasks,
    quotes,
    dealNotes,
    moveDeal,
    removeDeal,
    addDealNote,
    toggleTask,
    isDealRotting,
  } = useCrm();
  const { formatMoney } = useSkeuoTheme();

  const deal = activeDealId
    ? deals.find((d) => d.id === activeDealId) ?? null
    : null;

  if (!deal) {
    return null;
  }

  const stageMeta = stages.find((s) => s.id === deal.stage) ?? stages[0];
  const progressSteps = stages
    .filter((s) => s.id !== 'lost')
    .map((s) => ({ id: s.id, label: s.label }));
  const activeStepIdx = progressSteps.findIndex((s) => s.id === deal.stage);
  const rotting = isDealRotting(deal);
  const ageDays = Math.max(0, -diffDaysFromToday(deal.created));

  const primaryContact = deal.contact
    ? contacts.find((c) => c.id === deal.contact) ?? null
    : null;
  const linkedTasks = tasks.filter((t) => t.deal === deal.id);
  const linkedQuotes = quotes.filter((q) => q.deal === deal.id);
  const notes = dealNotes[deal.id] ?? [];
  const weightedValue = Math.round(deal.value * (stageMeta.prob / 100));

  return (
    <Drawer
      open
      onClose={() => openDeal(null)}
      title={deal.name}
      subtitle={deal.company}
      width={540}
      header={
        <div className="crm-drawer-badges">
          <StatusTag tone={stageMeta.tone}>{stageMeta.label}</StatusTag>
          <StatusTag tone={PRIORITY_TONE[deal.priority]}>
            {deal.priority} priority
          </StatusTag>
          {rotting && (
            <StatusTag tone="red">
              <AlertTriangle size={11} /> Rotting · {ageDays}d
            </StatusTag>
          )}
        </div>
      }
      footer={
        <>
          <div style={{ display: 'flex', gap: 8 }}>
            <TactileButton
              size="sm"
              variant="danger"
              onClick={() => removeDeal(deal.id)}
            >
              <Trash2 size={14} /> Delete
            </TactileButton>
            {deal.stage !== 'lost' && (
              <TactileButton
                size="sm"
                onClick={() => openModal('lostReason', { deal })}
              >
                <XCircle size={14} /> Mark Lost
              </TactileButton>
            )}
          </div>
          <TactileButton
            size="sm"
            variant="solid"
            onClick={() => openModal('deal', { deal })}
          >
            <Edit3 size={14} /> Edit Deal
          </TactileButton>
        </>
      }
    >
      <div className="crm-drawer-stack">
        <StageStepper
          steps={progressSteps}
          activeIndex={activeStepIdx >= 0 ? activeStepIdx : 0}
          inactive={deal.stage === 'lost'}
          onSelect={(nextId) => moveDeal(deal.id, nextId as Deal['stage'])}
        />

        {rotting && (
          <div className="crm-rotting-banner" role="status">
            <AlertTriangle size={15} />
            <span>
              Open for {ageDays} days — exceeds your rotting deal threshold.
            </span>
          </div>
        )}

        <div className="crm-drawer-value-box">
          <div>
            <div className="crm-fact__label">Deal Value</div>
            <div className="crm-drawer-value-num">
              {formatMoney(deal.value)}
            </div>
            <div className="crm-drawer-value-sub">
              Weighted ({stageMeta.prob}%): {formatMoney(weightedValue)}
            </div>
          </div>
          <TactileButton
            size="sm"
            onClick={() => {
              openDeal(null);
              openCompany(deal.company);
            }}
          >
            <Building2 size={14} /> {deal.company}
          </TactileButton>
        </div>

        <div className="crm-facts-grid">
          <div className="crm-fact">
            <div className="crm-fact__label">Target Close</div>
            <div className="crm-fact__val">
              {formatDateShort(deal.close)} · {formatRelativeDay(deal.close)}
            </div>
          </div>
          <div className="crm-fact">
            <div className="crm-fact__label">Owner</div>
            <div
              className="crm-fact__val"
              style={{ display: 'flex', alignItems: 'center', gap: 7 }}
            >
              <AvatarMedallion name={deal.owner} size={22} plain />
              <span>{deal.owner}</span>
            </div>
          </div>
          <div className="crm-fact">
            <div className="crm-fact__label">Source</div>
            <div className="crm-fact__val">{deal.source}</div>
          </div>
          <div className="crm-fact">
            <div className="crm-fact__label">Age</div>
            <div className="crm-fact__val">
              {ageDays} days (created {formatDateShort(deal.created)})
            </div>
          </div>
          <div className="crm-fact" style={{ gridColumn: '1 / -1' }}>
            <div className="crm-fact__label">Next Step</div>
            <div
              className="crm-fact__val sk-hand"
              style={{ fontSize: 17, fontWeight: 600 }}
            >
              {deal.next}
            </div>
          </div>
          {deal.stage === 'lost' && deal.lostReason && (
            <div className="crm-fact" style={{ gridColumn: '1 / -1' }}>
              <div className="crm-fact__label">Lost Reason</div>
              <div className="crm-fact__val" style={{ color: 'var(--tone-red)' }}>
                {deal.lostReason}
              </div>
            </div>
          )}
        </div>

        {/* Primary Contact */}
        <div className="crm-drawer-section">
          <div className="crm-drawer-section__hd">
            <h3 className="crm-drawer-section__title">Primary Contact</h3>
          </div>
          {primaryContact ? (
            <div
              className="crm-linked-row is-clickable"
              role="button"
              tabIndex={0}
              onClick={() => openContact(primaryContact.id)}
              onKeyDown={(e) => onRowKeyDown(e, () => openContact(primaryContact.id))}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <AvatarMedallion name={primaryContact.name} size={32} />
                <div className="crm-linked-row__main">
                  <div className="crm-linked-row__title">
                    {primaryContact.name}
                  </div>
                  <div className="crm-linked-row__sub">
                    {primaryContact.title} · {primaryContact.email}
                  </div>
                </div>
              </div>
              <StatusTag tone={CONTACT_STATUS_TONE[primaryContact.status]}>
                {primaryContact.status}
              </StatusTag>
            </div>
          ) : (
            <div className="crm-linked-row">
              <span className="crm-linked-row__sub">No primary contact linked.</span>
            </div>
          )}
        </div>

        {/* Linked Tasks */}
        <div className="crm-drawer-section">
          <div className="crm-drawer-section__hd">
            <h3 className="crm-drawer-section__title">
              Tasks ({linkedTasks.length})
            </h3>
            <TactileButton
              size="tiny"
              onClick={() =>
                openModal('task', {
                  dealId: deal.id,
                  contactId: deal.contact ?? undefined,
                })
              }
            >
              <Plus size={12} /> Task
            </TactileButton>
          </div>
          {linkedTasks.length === 0 ? (
            <div className="crm-linked-row">
              <span className="crm-linked-row__sub">No open tasks for this deal.</span>
            </div>
          ) : (
            <div className="crm-linked-list">
              {linkedTasks.map((t) => (
                <div key={t.id} className="crm-linked-row">
                  <TactileCheckbox
                    checked={t.done}
                    onChange={() => toggleTask(t.id)}
                    label={t.title}
                  />
                  <span className="crm-linked-row__sub sk-mono">
                    {formatRelativeDay(t.due)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Linked Quotes */}
        <div className="crm-drawer-section">
          <div className="crm-drawer-section__hd">
            <h3 className="crm-drawer-section__title">
              Quotations ({linkedQuotes.length})
            </h3>
            <TactileButton
              size="tiny"
              onClick={() => openModal('quote', { dealId: deal.id })}
            >
              <Plus size={12} /> Quote
            </TactileButton>
          </div>
          {linkedQuotes.length === 0 ? (
            <div className="crm-linked-row">
              <span className="crm-linked-row__sub">No quotations issued yet.</span>
            </div>
          ) : (
            <div className="crm-linked-list">
              {linkedQuotes.map((q) => (
                <div
                  key={q.id}
                  className="crm-linked-row is-clickable"
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    openDeal(null);
                    go('quotes', { quoteId: q.id });
                  }}
                  onKeyDown={(e) =>
                    onRowKeyDown(e, () => {
                      openDeal(null);
                      go('quotes', { quoteId: q.id });
                    })
                  }
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                    <FileSpreadsheet size={15} />
                    <div>
                      <div className="crm-linked-row__title sk-mono">
                        {q.number}
                      </div>
                      <div className="crm-linked-row__sub">
                        {formatMoney(quoteNetTotal(q))} · Expires{' '}
                        {formatDateShort(q.expires)}
                      </div>
                    </div>
                  </div>
                  <StatusTag tone={QUOTE_STATUS_TONE[q.status]}>
                    {q.status}
                  </StatusTag>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Activity & Timeline Notes */}
        <div className="crm-drawer-section">
          <div className="crm-drawer-section__hd">
            <h3 className="crm-drawer-section__title">Deal Timeline</h3>
          </div>

          <DealNoteComposer
            key={deal.id}
            dealId={deal.id}
            onAddNote={addDealNote}
          />

          {notes.length > 0 && (
            <div className="crm-timeline">
              {notes.map((n) => (
                <div key={n.id} className="crm-timeline-item">
                  <div className="crm-timeline-item__meta">
                    <span className="sk-mono" style={{ textTransform: 'uppercase' }}>
                      {n.kind} · {n.by}
                    </span>
                    <span>{formatRelativeTimestamp(n.at)}</span>
                  </div>
                  <div className="crm-timeline-item__text">{n.text}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Drawer>
  );
}

/* =========================================================================
   ContactDrawer
   ========================================================================= */
export function ContactDrawer() {
  const {
    activeContactId,
    openContact,
    openDeal,
    openCompany,
    openModal,
    go,
    contacts,
    deals,
    tasks,
    threads,
    stages,
    toggleStar,
    touchContact,
    toggleTask,
    removeContacts,
    composeThread,
  } = useCrm();
  const { formatMoney } = useSkeuoTheme();

  const contact = activeContactId
    ? contacts.find((c) => c.id === activeContactId) ?? null
    : null;

  if (!contact) {
    return null;
  }

  const linkedDeals = deals.filter((d) => d.contact === contact.id);
  const linkedTasks = tasks.filter((t) => t.contact === contact.id);
  const linkedThreads = threads.filter((th) => th.contact === contact.id);

  const handleSendEmail = (subject: string, body: string) => {
    composeThread({
      contactId: contact.id,
      subject: subject.trim() || `Following up — ${contact.company}`,
      body: body.trim(),
      label: linkedDeals.length > 0 ? 'Deal' : 'Follow-up',
      dealId: linkedDeals[0]?.id ?? null,
    });
  };

  return (
    <Drawer
      open
      onClose={() => openContact(null)}
      title={contact.name}
      subtitle={`${contact.title} · ${contact.company}`}
      width={540}
      footer={
        <>
          <TactileButton
            size="sm"
            variant="danger"
            onClick={() => removeContacts([contact.id])}
          >
            <Trash2 size={14} /> Delete
          </TactileButton>
          <div style={{ display: 'flex', gap: 8 }}>
            <TactileButton
              size="sm"
              onClick={() =>
                openModal('deal', {
                  contactId: contact.id,
                  company: contact.company,
                })
              }
            >
              <Plus size={14} /> New Deal
            </TactileButton>
            <TactileButton
              size="sm"
              variant="solid"
              onClick={() => openModal('contact', { contact })}
            >
              <Edit3 size={14} /> Edit
            </TactileButton>
          </div>
        </>
      }
    >
      <div className="crm-drawer-stack">
        <BusinessCard
          companyCrest={<CompanyCrest name={contact.company} size={26} />}
          companyName={contact.company}
          statusBadge={
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <StatusTag tone={CONTACT_STATUS_TONE[contact.status]}>
                {contact.status}
              </StatusTag>
              <IconButton
                size="sm"
                flat
                active={contact.starred}
                aria-label={contact.starred ? 'Unstar contact' : 'Star contact'}
                onClick={() => toggleStar(contact.id)}
              >
                <Star
                  size={14}
                  fill={contact.starred ? 'currentColor' : 'none'}
                />
              </IconButton>
            </div>
          }
          name={contact.name}
          title={contact.title}
          lines={
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Mail size={13} /> <span>{contact.email}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Phone size={13} /> <span>{contact.phone}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <MapPin size={13} /> <span>{contact.city}</span>
              </div>
            </>
          }
        />

        {/* Lead Score & Last Touch */}
        <div className="crm-drawer-value-box">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <ProgressRing value={contact.score} size={62} stroke={6}>
              <span className="sk-mono" style={{ fontWeight: 700, fontSize: 13 }}>
                {contact.score}
              </span>
            </ProgressRing>
            <div>
              <div className="crm-fact__label">Lead Score & Cadence</div>
              <div style={{ fontWeight: 650, fontSize: 14, marginTop: 2 }}>
                Last touch: {formatRelativeDay(contact.lastTouch)}
              </div>
              <div className="crm-drawer-value-sub">
                Owner: {contact.owner}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <TactileButton
              size="tiny"
              onClick={() => touchContact(contact.id)}
            >
              Log Touch
            </TactileButton>
            <TactileButton
              size="tiny"
              variant="ghost"
              onClick={() => openCompany(contact.company)}
            >
              View Company
            </TactileButton>
          </div>
        </div>

        {/* Inline Email Composer */}
        <div className="crm-drawer-section">
          <div className="crm-drawer-section__hd">
            <h3 className="crm-drawer-section__title">Quick Letter</h3>
          </div>
          <ContactQuickLetterForm
            key={contact.id}
            contactName={contact.name}
            onSend={handleSendEmail}
          />
        </div>

        {/* Linked Deals */}
        <div className="crm-drawer-section">
          <div className="crm-drawer-section__hd">
            <h3 className="crm-drawer-section__title">
              Deals ({linkedDeals.length})
            </h3>
          </div>
          {linkedDeals.length === 0 ? (
            <div className="crm-linked-row">
              <span className="crm-linked-row__sub">No deals linked yet.</span>
            </div>
          ) : (
            <div className="crm-linked-list">
              {linkedDeals.map((d) => {
                const st = stages.find((s) => s.id === d.stage);
                return (
                  <div
                    key={d.id}
                    className="crm-linked-row is-clickable"
                    role="button"
                    tabIndex={0}
                    onClick={() => openDeal(d.id)}
                    onKeyDown={(e) => onRowKeyDown(e, () => openDeal(d.id))}
                  >
                    <div className="crm-linked-row__main">
                      <div className="crm-linked-row__title">{d.name}</div>
                      <div className="crm-linked-row__sub">
                        {formatMoney(d.value)} · Close {formatDateShort(d.close)}
                      </div>
                    </div>
                    <StatusTag tone={st?.tone ?? 'default'}>
                      {st?.label ?? d.stage}
                    </StatusTag>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Linked Tasks */}
        <div className="crm-drawer-section">
          <div className="crm-drawer-section__hd">
            <h3 className="crm-drawer-section__title">
              Tasks ({linkedTasks.length})
            </h3>
            <TactileButton
              size="tiny"
              onClick={() => openModal('task', { contactId: contact.id })}
            >
              <Plus size={12} /> Task
            </TactileButton>
          </div>
          {linkedTasks.length === 0 ? (
            <div className="crm-linked-row">
              <span className="crm-linked-row__sub">No tasks assigned.</span>
            </div>
          ) : (
            <div className="crm-linked-list">
              {linkedTasks.map((t) => (
                <div key={t.id} className="crm-linked-row">
                  <TactileCheckbox
                    checked={t.done}
                    onChange={() => toggleTask(t.id)}
                    label={t.title}
                  />
                  <span className="crm-linked-row__sub sk-mono">
                    {formatRelativeDay(t.due)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Conversations */}
        <div className="crm-drawer-section">
          <div className="crm-drawer-section__hd">
            <h3 className="crm-drawer-section__title">
              Inbox Threads ({linkedThreads.length})
            </h3>
          </div>
          {linkedThreads.length === 0 ? (
            <div className="crm-linked-row">
              <span className="crm-linked-row__sub">
                No correspondence history yet.
              </span>
            </div>
          ) : (
            <div className="crm-linked-list">
              {linkedThreads.map((th) => (
                <div
                  key={th.id}
                  className="crm-linked-row is-clickable"
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    openContact(null);
                    go('inbox', { threadId: th.id });
                  }}
                  onKeyDown={(e) =>
                    onRowKeyDown(e, () => {
                      openContact(null);
                      go('inbox', { threadId: th.id });
                    })
                  }
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                    <MessageSquare size={14} />
                    <div className="crm-linked-row__main">
                      <div className="crm-linked-row__title">{th.subject}</div>
                      <div className="crm-linked-row__sub">
                        {th.messages.length} messages ·{' '}
                        {formatRelativeTimestamp(th.at)}
                      </div>
                    </div>
                  </div>
                  {th.unread && <StatusTag tone="red">Unread</StatusTag>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Drawer>
  );
}

/* =========================================================================
   CompanyDrawer
   ========================================================================= */
const TIER_TONE: Record<'Enterprise' | 'Growth' | 'Starter', Tone> = {
  Enterprise: 'plum',
  Growth: 'accent',
  Starter: 'slate',
};

export function CompanyDrawer() {
  const {
    activeCompanyKey,
    openCompany,
    openDeal,
    openContact,
    openModal,
    companies,
    deals,
    contacts,
    quotes,
    stages,
    removeCompany,
  } = useCrm();
  const { formatCompactMoney, formatMoney } = useSkeuoTheme();

  const company = activeCompanyKey
    ? companies.find(
        (c) =>
          c.id === activeCompanyKey ||
          c.name.toLowerCase() === activeCompanyKey.toLowerCase(),
      ) ?? null
    : null;

  if (!company) {
    return null;
  }

  const companyDeals = deals.filter(
    (d) => d.company.toLowerCase() === company.name.toLowerCase(),
  );
  const companyContacts = contacts.filter(
    (c) => c.company.toLowerCase() === company.name.toLowerCase(),
  );
  const companyQuotes = quotes.filter(
    (q) => q.company.toLowerCase() === company.name.toLowerCase(),
  );

  const healthColor =
    company.health >= 75
      ? 'var(--tone-green)'
      : company.health >= 55
        ? 'var(--tone-amber)'
        : 'var(--tone-red)';

  return (
    <Drawer
      open
      onClose={() => openCompany(null)}
      title={company.name}
      subtitle={`${company.industry} · ${company.city}`}
      width={540}
      footer={
        <>
          <TactileButton
            size="sm"
            variant="danger"
            onClick={() => removeCompany(company.id)}
          >
            <Trash2 size={14} /> Delete
          </TactileButton>
          <TactileButton
            size="sm"
            variant="solid"
            onClick={() => openModal('company', { company })}
          >
            <Edit3 size={14} /> Edit Company
          </TactileButton>
        </>
      }
    >
      <div className="crm-drawer-stack">
        <div className="crm-drawer-company-hero">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <CompanyCrest name={company.name} size={44} />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <StatusTag tone={TIER_TONE[company.tier]}>
                  {company.tier}
                </StatusTag>
                <span className="sk-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {company.website}
                </span>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 5 }}>
                Owner: <strong>{company.owner}</strong> · Client since{' '}
                {formatDateShort(company.since, { includeYear: true })}
              </div>
            </div>
          </div>

          <ProgressRing
            value={company.health}
            size={66}
            stroke={6}
            color={healthColor}
          >
            <span className="sk-mono" style={{ fontWeight: 700, fontSize: 13 }}>
              {company.health}%
            </span>
          </ProgressRing>
        </div>

        <div className="crm-facts-grid">
          <div className="crm-fact">
            <div className="crm-fact__label">Annual Revenue</div>
            <div className="crm-fact__val">
              {formatCompactMoney(company.revenue)}
            </div>
          </div>
          <div className="crm-fact">
            <div className="crm-fact__label">Team Size</div>
            <div className="crm-fact__val">{company.size} employees</div>
          </div>
          <div className="crm-fact">
            <div className="crm-fact__label">Active Pipeline</div>
            <div className="crm-fact__val">
              {formatMoney(
                companyDeals
                  .filter((d) => d.stage !== 'lost')
                  .reduce((s, d) => s + d.value, 0),
              )}
            </div>
          </div>
          <div className="crm-fact">
            <div className="crm-fact__label">Quotes Issued</div>
            <div className="crm-fact__val">{companyQuotes.length}</div>
          </div>
        </div>

        {/* Linked Deals */}
        <div className="crm-drawer-section">
          <div className="crm-drawer-section__hd">
            <h3 className="crm-drawer-section__title">
              Deals ({companyDeals.length})
            </h3>
            <TactileButton
              size="tiny"
              onClick={() => openModal('deal', { company: company.name })}
            >
              <Plus size={12} /> Deal
            </TactileButton>
          </div>
          {companyDeals.length === 0 ? (
            <div className="crm-linked-row">
              <span className="crm-linked-row__sub">
                No deals recorded for {company.name}.
              </span>
            </div>
          ) : (
            <div className="crm-linked-list">
              {companyDeals.map((d) => {
                const st = stages.find((s) => s.id === d.stage);
                return (
                  <div
                    key={d.id}
                    className="crm-linked-row is-clickable"
                    role="button"
                    tabIndex={0}
                    onClick={() => openDeal(d.id)}
                    onKeyDown={(e) => onRowKeyDown(e, () => openDeal(d.id))}
                  >
                    <div className="crm-linked-row__main">
                      <div className="crm-linked-row__title">{d.name}</div>
                      <div className="crm-linked-row__sub">
                        {formatMoney(d.value)} · Close {formatDateShort(d.close)}
                      </div>
                    </div>
                    <StatusTag tone={st?.tone ?? 'default'}>
                      {st?.label ?? d.stage}
                    </StatusTag>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Linked People */}
        <div className="crm-drawer-section">
          <div className="crm-drawer-section__hd">
            <h3 className="crm-drawer-section__title">
              People ({companyContacts.length})
            </h3>
            <TactileButton
              size="tiny"
              onClick={() => openModal('contact', { company: company.name })}
            >
              <Plus size={12} /> Contact
            </TactileButton>
          </div>
          {companyContacts.length === 0 ? (
            <div className="crm-linked-row">
              <span className="crm-linked-row__sub">
                No contacts linked to {company.name}.
              </span>
            </div>
          ) : (
            <div className="crm-linked-list">
              {companyContacts.map((c) => (
                <div
                  key={c.id}
                  className="crm-linked-row is-clickable"
                  role="button"
                  tabIndex={0}
                  onClick={() => openContact(c.id)}
                  onKeyDown={(e) => onRowKeyDown(e, () => openContact(c.id))}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <AvatarMedallion name={c.name} size={30} plain />
                    <div className="crm-linked-row__main">
                      <div className="crm-linked-row__title">{c.name}</div>
                      <div className="crm-linked-row__sub">
                        {c.title} · {c.email}
                      </div>
                    </div>
                  </div>
                  <StatusTag tone={CONTACT_STATUS_TONE[c.status]}>
                    {c.status}
                  </StatusTag>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Drawer>
  );
}
