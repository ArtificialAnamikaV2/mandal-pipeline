import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  Archive,
  Briefcase,
  Mail,
  MailOpen,
  PenSquare,
  Send,
  Star,
} from 'lucide-react';
import {
  AvatarMedallion,
  Chip,
  EmptyState,
  Field,
  IconButton,
  Modal,
  PageHeader,
  PaperCard,
  SearchWell,
  SegmentedControl,
  StatusTag,
  TactileButton,
  formatDateShort,
  formatRelativeTimestamp,
  useSkeuoTheme,
  type Tone,
} from '../../kit';
import { useCrm } from '../store/CrmContext';
import type { EmailMessage, EmailThread } from '../types';

type TrayFilter = 'all' | 'unread' | 'starred';

const LABEL_TONE: Record<EmailThread['label'], Tone> = {
  Deal: 'plum',
  Customer: 'green',
  'Follow-up': 'amber',
};

const QUICK_REPLIES = [
  'Sending the updated schedule over shortly.',
  'Works on my end — let us lock 2 PM.',
  'Appreciate the quick turnaround!',
];

function dayGroupLabel(ms: number): string {
  const d = new Date(ms);
  const now = new Date();
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (sameDay(d, now)) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return 'Yesterday';

  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return formatDateShort(iso);
}

function formatMsgTime(ms: number): string {
  return new Date(ms).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function InboxPage() {
  const {
    threads,
    contacts,
    deals,
    params,
    openContact,
    openDeal,
    markThread,
    toggleThreadStar,
    archiveThread,
    sendReply,
    composeThread,
  } = useCrm();
  const { formatCompactMoney } = useSkeuoTheme();

  const [query, setQuery] = useState('');
  const [trayFilter, setTrayFilter] = useState<TrayFilter>('all');
  const [labelFilter, setLabelFilter] = useState<EmailThread['label'] | null>(
    null,
  );
  const [selectedId, setSelectedId] = useState<string | null>(
    params.threadId ?? threads[0]?.id ?? null,
  );
  const [replyText, setReplyText] = useState('');

  // Compose New Letter Modal
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeContactId, setComposeContactId] = useState(
    contacts[0]?.id ?? '',
  );
  const [composeLabel, setComposeLabel] =
    useState<EmailThread['label']>('Follow-up');
  const [composeDealId, setComposeDealId] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [composeError, setComposeError] = useState<string | null>(null);

  useEffect(() => {
    if (params.threadId) {
      setSelectedId(params.threadId);
    }
  }, [params.threadId]);

  const contactById = useMemo(() => {
    const map = new Map<string, (typeof contacts)[number]>();
    for (const c of contacts) map.set(c.id, c);
    return map;
  }, [contacts]);

  const dealById = useMemo(() => {
    const map = new Map<string, (typeof deals)[number]>();
    for (const d of deals) map.set(d.id, d);
    return map;
  }, [deals]);

  const sortedThreads = useMemo(
    () => [...threads].sort((a, b) => b.at - a.at),
    [threads],
  );

  const filteredThreads = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortedThreads.filter((th) => {
      if (trayFilter === 'unread' && !th.unread) return false;
      if (trayFilter === 'starred' && !th.starred) return false;
      if (labelFilter && th.label !== labelFilter) return false;
      if (!q) return true;
      const contact = contactById.get(th.contact);
      const hay = `${th.subject} ${contact?.name ?? ''} ${contact?.company ?? ''} ${th.messages.map((m) => m.text).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [sortedThreads, trayFilter, labelFilter, query, contactById]);

  const activeThread = useMemo(() => {
    if (selectedId) {
      const found = threads.find((t) => t.id === selectedId);
      if (found) return found;
    }
    return filteredThreads[0] ?? null;
  }, [selectedId, threads, filteredThreads]);

  const activeContact = activeThread
    ? contactById.get(activeThread.contact) ?? null
    : null;
  const activeDeal =
    activeThread && activeThread.deal
      ? dealById.get(activeThread.deal) ?? null
      : null;

  const groupedMessages = useMemo(() => {
    if (!activeThread) return [];
    const groups: Array<{ day: string; items: EmailMessage[] }> = [];
    for (const msg of activeThread.messages) {
      const day = dayGroupLabel(msg.at);
      const last = groups[groups.length - 1];
      if (!last || last.day !== day) {
        groups.push({ day, items: [msg] });
      } else {
        last.items.push(msg);
      }
    }
    return groups;
  }, [activeThread]);

  const unreadCount = threads.filter((t) => t.unread).length;
  const starredCount = threads.filter((t) => t.starred).length;

  const handleSelectThread = (th: EmailThread) => {
    setSelectedId(th.id);
    if (th.unread) {
      markThread(th.id, false);
    }
  };

  const handleSendReply = () => {
    if (!activeThread || !replyText.trim()) return;
    sendReply(activeThread.id, replyText);
    setReplyText('');
  };

  const handleComposerKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendReply();
    }
  };

  const handleComposeSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!composeContactId) {
      setComposeError('Select a recipient contact.');
      return;
    }
    if (!composeSubject.trim()) {
      setComposeError('Please enter a subject.');
      return;
    }
    if (!composeBody.trim()) {
      setComposeError('Please write a message.');
      return;
    }
    const created = composeThread({
      contactId: composeContactId,
      subject: composeSubject.trim(),
      body: composeBody.trim(),
      label: composeLabel,
      dealId: composeDealId || null,
    });
    setSelectedId(created.id);
    setComposeOpen(false);
    setComposeSubject('');
    setComposeBody('');
    setComposeDealId('');
    setComposeError(null);
  };

  return (
    <div>
      <PageHeader
        title="Correspondence Inbox"
        inkFromWordIndex={1}
        subtitle={`${threads.length} active threads · ${unreadCount} unread sealed envelopes`}
        actions={
          <TactileButton
            variant="solid"
            onClick={() => {
              setComposeContactId(contacts[0]?.id ?? '');
              setComposeError(null);
              setComposeOpen(true);
            }}
          >
            <PenSquare size={15} /> New letter
          </TactileButton>
        }
      />

      <div className="ib-layout">
        {/* Left Envelope Tray */}
        <aside className="ib-tray" aria-label="Envelope tray">
          <div className="ib-tray-filters">
            <SearchWell
              value={query}
              onChange={setQuery}
              placeholder="Search correspondence..."
            />
            <SegmentedControl
              size="sm"
              label="Inbox filter"
              value={trayFilter}
              onChange={setTrayFilter}
              items={[
                { key: 'all', label: 'All', count: threads.length },
                { key: 'unread', label: 'Unread', count: unreadCount },
                { key: 'starred', label: 'Starred', count: starredCount },
              ]}
            />
            <div className="ib-chips-row">
              {(['Deal', 'Customer', 'Follow-up'] as const).map((lbl) => (
                <Chip
                  key={lbl}
                  active={labelFilter === lbl}
                  onClick={() =>
                    setLabelFilter((prev) => (prev === lbl ? null : lbl))
                  }
                >
                  {lbl}
                </Chip>
              ))}
            </div>
          </div>

          {filteredThreads.length === 0 ? (
            <PaperCard>
              <EmptyState
                icon={<Mail size={18} />}
                title="No letters match"
                body="Clear filters or compose a new letter."
              />
            </PaperCard>
          ) : (
            <div className="ib-env-list">
              {filteredThreads.map((th) => {
                const contact = contactById.get(th.contact) ?? null;
                const lastMsg = th.messages[th.messages.length - 1];
                const isSelected = activeThread?.id === th.id;

                return (
                  <div
                    key={th.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectThread(th)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectThread(th);
                      }
                    }}
                    className={['ib-env', isSelected ? 'is-selected' : '']
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <div className="ib-env__top">
                      <span className="ib-env__sender">
                        {th.unread && (
                          <span
                            className="ib-wax"
                            title="Unread"
                            aria-label="Unread"
                          />
                        )}
                        <AvatarMedallion
                          name={contact?.name ?? 'Unknown Contact'}
                          size={22}
                          plain
                        />
                        <span
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {contact?.name ?? 'Deleted Contact'}
                        </span>
                      </span>
                      <div
                        style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span
                          className="sk-mono"
                          style={{ fontSize: 10.5, color: 'var(--muted)' }}
                        >
                          {formatRelativeTimestamp(th.at)}
                        </span>
                        <IconButton
                          size="sm"
                          flat
                          active={th.starred}
                          aria-label={
                            th.starred ? 'Unstar thread' : 'Star thread'
                          }
                          onClick={() => toggleThreadStar(th.id)}
                        >
                          <Star
                            size={13}
                            fill={th.starred ? 'currentColor' : 'none'}
                          />
                        </IconButton>
                      </div>
                    </div>

                    <div className="ib-env__subject">{th.subject}</div>
                    <div className="ib-env__snippet">
                      {lastMsg ? lastMsg.text : 'No messages yet'}
                    </div>

                    <div className="ib-env__foot">
                      <StatusTag tone={LABEL_TONE[th.label]}>
                        {th.label}
                      </StatusTag>
                      <span style={{ fontSize: 11, color: 'var(--muted)' }}>
                        {contact?.company ?? 'No company'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right Ruled Correspondence Thread */}
        <PaperCard className="ib-thread">
          {!activeThread ? (
            <EmptyState
              icon={<MailOpen size={20} />}
              title="Select a letter"
              body="Pick an envelope from the tray to read the correspondence thread."
            />
          ) : (
            <>
              <div className="ib-thread-hd">
                <button
                  type="button"
                  className="ib-thread-sender"
                  disabled={!activeContact}
                  onClick={() => {
                    if (activeContact) openContact(activeContact.id);
                  }}
                >
                  <AvatarMedallion
                    name={activeContact?.name ?? 'Unknown Contact'}
                    size={38}
                  />
                  <div>
                    <div className="ib-thread-sender__name">
                      {activeContact?.name ?? 'Unknown Contact'}
                    </div>
                    <div className="ib-thread-sender__sub">
                      {activeContact
                        ? `${activeContact.title} · ${activeContact.company}`
                        : 'Contact unavailable'}
                    </div>
                  </div>
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <IconButton
                    size="sm"
                    active={activeThread.starred}
                    aria-label={
                      activeThread.starred ? 'Unstar letter' : 'Star letter'
                    }
                    onClick={() => toggleThreadStar(activeThread.id)}
                  >
                    <Star
                      size={14}
                      fill={activeThread.starred ? 'currentColor' : 'none'}
                    />
                  </IconButton>
                  <TactileButton
                    size="sm"
                    onClick={() =>
                      markThread(activeThread.id, !activeThread.unread)
                    }
                  >
                    {activeThread.unread ? (
                      <>
                        <MailOpen size={13} /> Mark read
                      </>
                    ) : (
                      <>
                        <Mail size={13} /> Mark unread
                      </>
                    )}
                  </TactileButton>
                  <TactileButton
                    size="sm"
                    onClick={() => {
                      const next = filteredThreads.find(
                        (t) => t.id !== activeThread.id,
                      );
                      archiveThread(activeThread.id);
                      setSelectedId(next?.id ?? null);
                    }}
                  >
                    <Archive size={13} /> Archive
                  </TactileButton>
                </div>
              </div>

              <div className="ib-thread-subbar">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h3 className="ib-thread-subj">{activeThread.subject}</h3>
                  <StatusTag tone={LABEL_TONE[activeThread.label]}>
                    {activeThread.label}
                  </StatusTag>
                </div>

                {activeDeal && (
                  <Chip
                    icon={<Briefcase size={12} />}
                    onClick={() => openDeal(activeDeal.id)}
                  >
                    {activeDeal.name} · {formatCompactMoney(activeDeal.value)}
                  </Chip>
                )}
              </div>

              <div className="ib-paper">
                {groupedMessages.map((group) => (
                  <div
                    key={group.day}
                    style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
                  >
                    <div className="ib-day-divider">{group.day}</div>
                    {group.items.map((msg) => (
                      <div
                        key={msg.id}
                        className={[
                          'ib-bubble',
                          msg.from === 'me'
                            ? 'ib-bubble--me'
                            : 'ib-bubble--them',
                        ].join(' ')}
                      >
                        <div>{msg.text}</div>
                        <div className="ib-bubble__meta">
                          {msg.from === 'me'
                            ? 'You'
                            : activeContact?.name ?? 'Contact'}{' '}
                          · {formatMsgTime(msg.at)}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}

                {activeThread.typing && (
                  <div className="ib-typing" role="status">
                    <span>
                      {activeContact?.name ?? 'Recipient'} is typing
                    </span>
                    <span className="ib-typing-dots" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </span>
                  </div>
                )}
              </div>

              <div className="ib-composer">
                <div className="ib-quick-replies">
                  {QUICK_REPLIES.map((snippet) => (
                    <Chip
                      key={snippet}
                      onClick={() =>
                        setReplyText((prev) =>
                          prev.trim() ? `${prev.trim()} ${snippet}` : snippet,
                        )
                      }
                    >
                      {snippet}
                    </Chip>
                  ))}
                </div>

                <div className="ib-composer__row">
                  <textarea
                    className="sk-textarea"
                    rows={2}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={handleComposerKeyDown}
                    placeholder={`Write a reply to ${activeContact?.name ?? 'recipient'}... (Enter to send)`}
                    style={{ minHeight: 54 }}
                  />
                  <TactileButton
                    variant="solid"
                    disabled={!replyText.trim()}
                    onClick={handleSendReply}
                  >
                    <Send size={14} /> Send
                  </TactileButton>
                </div>
              </div>
            </>
          )}
        </PaperCard>
      </div>

      {/* New Letter Compose Modal */}
      <Modal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="New Letter"
        subtitle="Dispatch correspondence and log contact touch"
        icon={<PenSquare size={17} />}
        width={540}
        footer={
          <>
            <TactileButton
              variant="ghost"
              onClick={() => setComposeOpen(false)}
            >
              Cancel
            </TactileButton>
            <TactileButton
              type="submit"
              form="crm-compose-letter-form"
              variant="solid"
            >
              <Send size={14} /> Dispatch Letter
            </TactileButton>
          </>
        }
      >
        <form
          id="crm-compose-letter-form"
          className="crm-form"
          onSubmit={handleComposeSubmit}
        >
          <div className="crm-form-grid">
            <Field label="To Contact" error={composeError}>
              <select
                className="sk-select"
                value={composeContactId}
                onChange={(e) => {
                  setComposeContactId(e.target.value);
                  setComposeError(null);
                }}
              >
                {contacts.length === 0 && <option value="">No contacts</option>}
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.company})
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Category">
              <select
                className="sk-select"
                value={composeLabel}
                onChange={(e) =>
                  setComposeLabel(e.target.value as EmailThread['label'])
                }
              >
                <option value="Deal">Deal</option>
                <option value="Customer">Customer</option>
                <option value="Follow-up">Follow-up</option>
              </select>
            </Field>

            <div className="crm-form-span2">
              <Field label="Linked Deal (Optional)">
                <select
                  className="sk-select"
                  value={composeDealId}
                  onChange={(e) => setComposeDealId(e.target.value)}
                >
                  <option value="">None</option>
                  {deals.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.company})
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="crm-form-span2">
              <Field label="Subject">
                <input
                  className="sk-input"
                  value={composeSubject}
                  onChange={(e) => {
                    setComposeSubject(e.target.value);
                    setComposeError(null);
                  }}
                  placeholder="e.g. Q4 rollout contract & kickoff schedule"
                  autoFocus
                />
              </Field>
            </div>

            <div className="crm-form-span2">
              <Field label="Message">
                <textarea
                  className="sk-textarea"
                  rows={4}
                  value={composeBody}
                  onChange={(e) => {
                    setComposeBody(e.target.value);
                    setComposeError(null);
                  }}
                  placeholder="Write your letter..."
                />
              </Field>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
