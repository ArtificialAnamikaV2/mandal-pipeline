import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckSquare,
  Edit3,
  Mail,
  Phone,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import {
  CardHeader,
  Chip,
  EmptyState,
  IconButton,
  LegalPad,
  MeterBar,
  PageHeader,
  PaperCard,
  ProgressRing,
  SegmentedControl,
  StatusTag,
  StickyNote,
  TactileButton,
  TactileCheckbox,
  diffDaysFromToday,
  formatDateShort,
  formatRelativeDay,
  formatTime12h,
  todayIso,
  type Tone,
} from '../../kit';
import { useCrm } from '../store/CrmContext';
import type { Task } from '../types';

type TaskStatusFilter = 'open' | 'today' | 'overdue' | 'done' | 'all';
type TaskTypeFilter = 'all' | Task['type'];

const TYPE_LABELS: Record<Task['type'], string> = {
  call: 'Call',
  email: 'Email',
  meeting: 'Meeting',
  todo: 'To-do',
};

const TYPE_TONES: Record<Task['type'], Tone> = {
  call: 'blue',
  email: 'amber',
  meeting: 'plum',
  todo: 'slate',
};

const PRIORITY_TONES: Record<Task['priority'], Tone> = {
  High: 'red',
  Medium: 'amber',
  Low: 'slate',
};

function detectTaskType(raw: string): Task['type'] {
  const s = raw.toLowerCase();
  if (/\b(call|phone|dial|ring|voicemail|follow\s?up call)\b/.test(s)) {
    return 'call';
  }
  if (/\b(email|mail|send|reply|inbox|letter|recap)\b/.test(s)) {
    return 'email';
  }
  if (/\b(meet|meeting|demo|sync|zoom|walkthrough|review|qbr)\b/.test(s)) {
    return 'meeting';
  }
  return 'todo';
}

function getTypeIcon(type: Task['type']) {
  switch (type) {
    case 'call':
      return <Phone size={12} />;
    case 'email':
      return <Mail size={12} />;
    case 'meeting':
      return <Users size={12} />;
    case 'todo':
      return <CheckSquare size={12} />;
  }
}

export function TasksPage() {
  const {
    tasks,
    deals,
    contacts,
    team,
    user,
    saveTask,
    toggleTask,
    removeTask,
    openModal,
    openDeal,
    openContact,
  } = useCrm();

  const [statusFilter, setStatusFilter] = useState<TaskStatusFilter>('open');
  const [typeFilter, setTypeFilter] = useState<TaskTypeFilter>('all');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [quickTitle, setQuickTitle] = useState('');

  const today = todayIso();
  const detectedType = useMemo(() => detectTaskType(quickTitle), [quickTitle]);

  const statusCounts = useMemo(() => {
    let open = 0;
    let todayCount = 0;
    let overdue = 0;
    let done = 0;
    for (const t of tasks) {
      if (t.done) {
        done += 1;
      } else {
        open += 1;
        const diff = diffDaysFromToday(t.due);
        if (diff === 0) todayCount += 1;
        if (diff < 0) overdue += 1;
      }
    }
    return { open, today: todayCount, overdue, done, all: tasks.length };
  }, [tasks]);

  const ownerOptions = useMemo(() => {
    const names = new Set<string>(team.map((m) => m.name));
    names.add(user.name);
    tasks.forEach((t) => names.add(t.owner));
    return Array.from(names);
  }, [team, user.name, tasks]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (ownerFilter !== 'all' && t.owner !== ownerFilter) return false;
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      const diff = diffDaysFromToday(t.due);
      switch (statusFilter) {
        case 'open':
          return !t.done;
        case 'today':
          return !t.done && diff === 0;
        case 'overdue':
          return !t.done && diff < 0;
        case 'done':
          return t.done;
        case 'all':
          return true;
      }
    });
  }, [tasks, ownerFilter, typeFilter, statusFilter]);

  const groupedSections = useMemo(() => {
    const buckets: Record<
      'overdue' | 'today' | 'tomorrow' | 'week' | 'later' | 'done',
      Task[]
    > = {
      overdue: [],
      today: [],
      tomorrow: [],
      week: [],
      later: [],
      done: [],
    };

    const sorted = [...filteredTasks].sort((a, b) => {
      if (a.due !== b.due) return a.due.localeCompare(b.due);
      return a.time.localeCompare(b.time);
    });

    for (const t of sorted) {
      if (t.done) {
        buckets.done.push(t);
        continue;
      }
      const diff = diffDaysFromToday(t.due);
      if (diff < 0) buckets.overdue.push(t);
      else if (diff === 0) buckets.today.push(t);
      else if (diff === 1) buckets.tomorrow.push(t);
      else if (diff <= 7) buckets.week.push(t);
      else buckets.later.push(t);
    }

    const defs: Array<{ key: keyof typeof buckets; label: string; isOverdue?: boolean }> = [
      { key: 'overdue', label: 'Overdue', isOverdue: true },
      { key: 'today', label: 'Today' },
      { key: 'tomorrow', label: 'Tomorrow' },
      { key: 'week', label: 'This week' },
      { key: 'later', label: 'Later on' },
      { key: 'done', label: 'Done' },
    ];

    return defs
      .map((d) => ({ ...d, items: buckets[d.key] }))
      .filter((sec) => sec.items.length > 0);
  }, [filteredTasks]);

  // Sidebar stats
  const todayStats = useMemo(() => {
    const dueTodayAll = tasks.filter((t) => diffDaysFromToday(t.due) === 0);
    const dueTodayDone = dueTodayAll.filter((t) => t.done).length;
    const dueTodayOpen = dueTodayAll.length - dueTodayDone;
    const overdueCount = tasks.filter(
      (t) => !t.done && diffDaysFromToday(t.due) < 0,
    ).length;
    const openTotal = tasks.filter((t) => !t.done).length;
    const totalDone = tasks.filter((t) => t.done).length;
    const pct =
      dueTodayAll.length > 0
        ? Math.round((dueTodayDone / dueTodayAll.length) * 100)
        : openTotal === 0
          ? 100
          : 0;
    return {
      dueTodayOpen,
      dueTodayDone,
      dueTodayTotal: dueTodayAll.length,
      overdueCount,
      openTotal,
      totalDone,
      pct,
    };
  }, [tasks]);

  const nextCalls = useMemo(
    () =>
      tasks
        .filter((t) => !t.done && t.type === 'call')
        .sort((a, b) => a.due.localeCompare(b.due))
        .slice(0, 4),
    [tasks],
  );

  const emailsOwed = useMemo(
    () =>
      tasks
        .filter((t) => !t.done && t.type === 'email')
        .sort((a, b) => a.due.localeCompare(b.due))
        .slice(0, 4),
    [tasks],
  );

  const openByType = useMemo(() => {
    const open = tasks.filter((t) => !t.done);
    const total = Math.max(1, open.length);
    const types: Task['type'][] = ['call', 'email', 'meeting', 'todo'];
    return types.map((tp) => {
      const count = open.filter((t) => t.type === tp).length;
      return {
        type: tp,
        label: TYPE_LABELS[tp],
        count,
        pct: Math.round((count / total) * 100),
        tone: TYPE_TONES[tp],
      };
    });
  }, [tasks]);

  const handleQuickAdd = (e: FormEvent) => {
    e.preventDefault();
    const clean = quickTitle.trim();
    if (!clean) return;
    saveTask({
      title: clean,
      type: detectedType,
      due: today,
      time: '14:00',
      priority: 'Medium',
      done: false,
      deal: null,
      contact: null,
      owner: ownerFilter === 'all' ? user.name : ownerFilter,
    });
    setQuickTitle('');
    if (statusFilter === 'done') {
      setStatusFilter('open');
    }
  };

  const dealMap = useMemo(() => new Map(deals.map((d) => [d.id, d])), [deals]);
  const contactMap = useMemo(
    () => new Map(contacts.map((c) => [c.id, c])),
    [contacts],
  );

  return (
    <div>
      <PageHeader
        title="Legal-Pad Tasks"
        inkFromWordIndex={1}
        subtitle={`${statusCounts.open} open items · ${statusCounts.overdue} overdue · Auto-detects Call, Email, Meeting, or To-do`}
        actions={
          <TactileButton
            variant="solid"
            onClick={() => openModal('task')}
          >
            <Plus size={15} />
            New task
          </TactileButton>
        }
      />

      <div className="crm-toolbar-row">
        <div className="crm-toolbar-group">
          <SegmentedControl<TaskStatusFilter>
            label="Task status filter"
            value={statusFilter}
            onChange={setStatusFilter}
            items={[
              { key: 'open', label: 'Open', count: statusCounts.open },
              { key: 'today', label: 'Today', count: statusCounts.today },
              { key: 'overdue', label: 'Overdue', count: statusCounts.overdue },
              { key: 'done', label: 'Done', count: statusCounts.done },
              { key: 'all', label: 'All', count: statusCounts.all },
            ]}
          />
        </div>

        <div className="crm-toolbar-group">
          <Chip
            active={typeFilter === 'all'}
            onClick={() => setTypeFilter('all')}
          >
            All types
          </Chip>
          <Chip
            active={typeFilter === 'call'}
            icon={<Phone size={12} />}
            onClick={() =>
              setTypeFilter((prev) => (prev === 'call' ? 'all' : 'call'))
            }
          >
            Calls
          </Chip>
          <Chip
            active={typeFilter === 'email'}
            icon={<Mail size={12} />}
            onClick={() =>
              setTypeFilter((prev) => (prev === 'email' ? 'all' : 'email'))
            }
          >
            Emails
          </Chip>
          <Chip
            active={typeFilter === 'meeting'}
            icon={<Users size={12} />}
            onClick={() =>
              setTypeFilter((prev) => (prev === 'meeting' ? 'all' : 'meeting'))
            }
          >
            Meetings
          </Chip>
          <Chip
            active={typeFilter === 'todo'}
            icon={<CheckSquare size={12} />}
            onClick={() =>
              setTypeFilter((prev) => (prev === 'todo' ? 'all' : 'todo'))
            }
          >
            To-dos
          </Chip>

          <select
            className="sk-select"
            style={{ width: 'auto', minWidth: 155, height: 32 }}
            aria-label="Filter tasks by owner"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
          >
            <option value="all">All owners</option>
            {ownerOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="ts-layout">
        <LegalPad
          brandLabel="FOLIO · LEGAL PAD NO. 14"
          headerSlot={
            <span className="sk-mono" style={{ fontSize: 11, color: '#e5cc99' }}>
              {filteredTasks.length} {filteredTasks.length === 1 ? 'item' : 'items'}
            </span>
          }
        >
          <form className="ts-quickadd" onSubmit={handleQuickAdd}>
            <Plus size={16} color="#6b5835" aria-hidden="true" />
            <input
              type="text"
              className="ts-quickadd__input"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder='Quick-add on pad... e.g. "Call Nora on MSA" or "Email Tessa updated quote"'
              aria-label="Quick add task"
            />
            {quickTitle.trim().length > 0 && (
              <StatusTag tone={TYPE_TONES[detectedType]}>
                {getTypeIcon(detectedType)}
                {TYPE_LABELS[detectedType]}
              </StatusTag>
            )}
            <TactileButton type="submit" size="sm" variant="brass">
              Add
            </TactileButton>
          </form>

          {groupedSections.length === 0 ? (
            <EmptyState
              icon={<CheckSquare size={20} />}
              title="Blank legal sheet"
              body="No tasks match the current filter. Jot one down above or switch status views."
              action={
                <TactileButton
                  size="sm"
                  onClick={() => {
                    setStatusFilter('all');
                    setTypeFilter('all');
                    setOwnerFilter('all');
                  }}
                >
                  Show all tasks
                </TactileButton>
              }
            />
          ) : (
            groupedSections.map((section) => (
              <section key={section.key} className="ts-group">
                <div
                  className={[
                    'ts-group__hd',
                    section.isOverdue ? 'is-overdue' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <span>{section.label}</span>
                  <span>{section.items.length}</span>
                </div>

                {section.items.map((task) => {
                  const linkedDeal = task.deal ? dealMap.get(task.deal) : undefined;
                  const linkedContact = task.contact
                    ? contactMap.get(task.contact)
                    : undefined;
                  const diff = diffDaysFromToday(task.due);
                  const isOverdue = !task.done && diff < 0;

                  return (
                    <div
                      key={task.id}
                      className={['ts-row', task.done ? 'is-done' : '']
                        .filter(Boolean)
                        .join(' ')}
                    >
                      <TactileCheckbox
                        checked={task.done}
                        onChange={() => toggleTask(task.id)}
                        label={`Mark "${task.title}" ${task.done ? 'open' : 'done'}`}
                        hideLabel
                      />

                      <div className="ts-row__main">
                        <div className="ts-row__title-wrap">
                          <span className="ts-row__title">{task.title}</span>
                          <StatusTag tone={TYPE_TONES[task.type]}>
                            {getTypeIcon(task.type)}
                            {TYPE_LABELS[task.type]}
                          </StatusTag>
                          <StatusTag tone={PRIORITY_TONES[task.priority]}>
                            {task.priority}
                          </StatusTag>
                        </div>

                        <div className="ts-row__meta">
                          <span
                            className="sk-mono"
                            style={{
                              color: isOverdue ? 'var(--tone-red)' : undefined,
                              fontWeight: isOverdue ? 700 : 500,
                            }}
                          >
                            {formatRelativeDay(task.due)} · {formatTime12h(task.time)}
                          </span>
                          <span>· {task.owner}</span>
                          {linkedDeal && (
                            <button
                              type="button"
                              className="ts-row__link"
                              onClick={() => openDeal(linkedDeal.id)}
                            >
                              {linkedDeal.name}
                            </button>
                          )}
                          {linkedContact && (
                            <button
                              type="button"
                              className="ts-row__link"
                              onClick={() => openContact(linkedContact.id)}
                            >
                              {linkedContact.name}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="ts-row__actions">
                        <IconButton
                          size="sm"
                          flat
                          aria-label={`Edit ${task.title}`}
                          onClick={() => openModal('task', { task })}
                        >
                          <Edit3 size={13} />
                        </IconButton>
                        <IconButton
                          size="sm"
                          flat
                          aria-label={`Delete ${task.title}`}
                          onClick={() => removeTask(task.id)}
                        >
                          <Trash2 size={13} />
                        </IconButton>
                      </div>
                    </div>
                  );
                })}
              </section>
            ))
          )}
        </LegalPad>

        <aside className="ts-sidebar">
          <PaperCard screwed>
            <CardHeader
              icon={<CheckSquare size={16} />}
              title="Today's progress"
              subtitle={
                todayStats.dueTodayTotal > 0
                  ? `${todayStats.dueTodayDone} of ${todayStats.dueTodayTotal} due today cleared`
                  : 'Clear schedule today'
              }
            />

            <div className="ts-progress-top">
              <ProgressRing value={todayStats.pct} size={74} stroke={7}>
                <span className="sk-serif" style={{ fontSize: 16, fontWeight: 700 }}>
                  {todayStats.pct}%
                </span>
              </ProgressRing>
              <div style={{ fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.45 }}>
                {todayStats.overdueCount > 0 ? (
                  <strong style={{ color: 'var(--tone-red)' }}>
                    {todayStats.overdueCount} overdue{' '}
                    {todayStats.overdueCount === 1 ? 'item' : 'items'}
                  </strong>
                ) : (
                  <strong style={{ color: 'var(--tone-green)' }}>
                    Zero overdue items
                  </strong>
                )}
                <div>{todayStats.openTotal} total open across desk</div>
              </div>
            </div>

            <div className="ts-progress-grid">
              <div className="ts-stat-well">
                <div className="ts-stat-well__num">{todayStats.dueTodayOpen}</div>
                <div className="ts-stat-well__lbl">Due today</div>
              </div>
              <div className="ts-stat-well">
                <div className="ts-stat-well__num">{todayStats.totalDone}</div>
                <div className="ts-stat-well__lbl">Completed</div>
              </div>
              <div className="ts-stat-well">
                <div
                  className="ts-stat-well__num"
                  style={{
                    color: todayStats.overdueCount > 0 ? 'var(--tone-red)' : undefined,
                  }}
                >
                  {todayStats.overdueCount}
                </div>
                <div className="ts-stat-well__lbl">Overdue</div>
              </div>
              <div className="ts-stat-well">
                <div className="ts-stat-well__num">{todayStats.openTotal}</div>
                <div className="ts-stat-well__lbl">Open total</div>
              </div>
            </div>
          </PaperCard>

          <div className="ts-stickies">
            <StickyNote tone="yellow" tiltDeg={-1.2} delayMs={60}>
              <h4 className="ts-sticky-title">Next calls</h4>
              {nextCalls.length === 0 ? (
                <div style={{ fontSize: 12, opacity: 0.72 }}>
                  No pending calls queued.
                </div>
              ) : (
                <div className="ts-sticky-list">
                  {nextCalls.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className="ts-sticky-item"
                      onClick={() => openModal('task', { task: t })}
                    >
                      <span>{t.title}</span>
                      <span className="sk-mono" style={{ fontSize: 10.5, flexShrink: 0 }}>
                        {formatDateShort(t.due)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </StickyNote>

            <StickyNote tone="blue" tiltDeg={1.4} delayMs={120}>
              <h4 className="ts-sticky-title">Emails owed</h4>
              {emailsOwed.length === 0 ? (
                <div style={{ fontSize: 12, opacity: 0.72 }}>
                  Inbox follow-ups are clear.
                </div>
              ) : (
                <div className="ts-sticky-list">
                  {emailsOwed.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className="ts-sticky-item"
                      onClick={() => openModal('task', { task: t })}
                    >
                      <span>{t.title}</span>
                      <span className="sk-mono" style={{ fontSize: 10.5, flexShrink: 0 }}>
                        {formatDateShort(t.due)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </StickyNote>
          </div>

          <PaperCard delayMs={150}>
            <CardHeader
              title="Open by type"
              subtitle="Distribution of active follow-ups"
            />
            <div className="ts-type-bars">
              {openByType.map((row, idx) => (
                <div key={row.type} className="ts-type-bar__row">
                  <div className="ts-type-bar__hd">
                    <span>{row.label}</span>
                    <span className="sk-mono">{row.count}</span>
                  </div>
                  <MeterBar
                    value={row.pct}
                    tone={row.tone}
                    size="sm"
                    index={idx}
                    label={`${row.label} open tasks`}
                  />
                </div>
              ))}
            </div>
          </PaperCard>
        </aside>
      </div>
    </div>
  );
}
