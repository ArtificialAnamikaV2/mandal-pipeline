import { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  CardHeader,
  EmptyState,
  IconButton,
  LeatherBlotter,
  MeterBar,
  PageHeader,
  PaperCard,
  SegmentedControl,
  StatusTag,
  TactileButton,
  TactileCheckbox,
  addDaysIso,
  formatDateLong,
  formatTime12h,
  parseIsoDate,
  todayIso,
  type Tone,
} from '../../kit';
import { useCrm } from '../store/CrmContext';
import type { CalendarEvent } from '../types';

type CalMode = 'month' | 'week' | 'agenda';

const WEEK_HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19] as const;
const HOUR_HEIGHT = 48;
const START_HOUR = 8;
const END_HOUR = 20;

const EVENT_TYPE_TONES: Record<CalendarEvent['type'], Tone> = {
  meeting: 'accent',
  call: 'blue',
  demo: 'plum',
  internal: 'amber',
};

function toIsoLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseMinutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm.trim());
  if (!m) return 9 * 60;
  return Math.max(0, Math.min(23 * 60 + 59, Number(m[1]) * 60 + Number(m[2])));
}

function formatHourLabel(hour24: number): string {
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${h12} ${period}`;
}

function startOfWeekIso(anchorIso: string, weekStart: 'Monday' | 'Sunday'): string {
  const d = parseIsoDate(anchorIso);
  const dow = d.getDay(); // 0 = Sun
  const offset = weekStart === 'Monday' ? (dow === 0 ? -6 : 1 - dow) : -dow;
  d.setDate(d.getDate() + offset);
  return toIsoLocal(d);
}

function tallyMarks(count: number): string {
  if (count <= 0) return '';
  if (count <= 5) return '|'.repeat(count);
  return `|||| ${'|'.repeat(Math.min(4, count - 4))}`;
}

interface PositionedEvent {
  event: CalendarEvent;
  topPx: number;
  heightPx: number;
  lane: number;
  laneCount: number;
}

function layoutDayEvents(dayEvents: CalendarEvent[]): PositionedEvent[] {
  const sorted = [...dayEvents].sort(
    (a, b) => parseMinutes(a.start) - parseMinutes(b.start),
  );
  if (sorted.length === 0) return [];

  const minMin = START_HOUR * 60;
  const maxMin = END_HOUR * 60;

  interface TempItem {
    event: CalendarEvent;
    startMin: number;
    endMin: number;
    lane: number;
    clusterId: number;
  }

  const items: TempItem[] = [];
  const laneEnds: number[] = [];
  let clusterId = -1;
  let clusterMaxEnd = -1;

  for (const ev of sorted) {
    const rawStart = parseMinutes(ev.start);
    const rawEnd = Math.max(rawStart + 30, parseMinutes(ev.end));
    const clampedStart = Math.max(minMin, Math.min(maxMin - 30, rawStart));
    const clampedEnd = Math.max(clampedStart + 30, Math.min(maxMin, rawEnd));

    if (clampedStart >= clusterMaxEnd) {
      clusterId += 1;
      laneEnds.length = 0;
      clusterMaxEnd = clampedEnd;
    } else {
      clusterMaxEnd = Math.max(clusterMaxEnd, clampedEnd);
    }

    let assignedLane = laneEnds.findIndex((endTime) => endTime <= clampedStart);
    if (assignedLane === -1) {
      assignedLane = laneEnds.length;
      laneEnds.push(clampedEnd);
    } else {
      laneEnds[assignedLane] = clampedEnd;
    }

    items.push({
      event: ev,
      startMin: clampedStart,
      endMin: clampedEnd,
      lane: assignedLane,
      clusterId,
    });
  }

  const clusterLaneCounts = new Map<number, number>();
  for (const item of items) {
    const prev = clusterLaneCounts.get(item.clusterId) ?? 0;
    clusterLaneCounts.set(item.clusterId, Math.max(prev, item.lane + 1));
  }

  return items.map((item) => ({
    event: item.event,
    topPx: ((item.startMin - minMin) / 60) * HOUR_HEIGHT,
    heightPx: Math.max(26, ((item.endMin - item.startMin) / 60) * HOUR_HEIGHT - 2),
    lane: item.lane,
    laneCount: clusterLaneCounts.get(item.clusterId) ?? 1,
  }));
}

export function CalendarPage() {
  const {
    events,
    tasks,
    deals,
    prefs,
    openModal,
    removeEvent,
    toggleTask,
    openDeal,
  } = useCrm();

  const today = todayIso();
  const [mode, setMode] = useState<CalMode>('month');
  const [anchorDate, setAnchorDate] = useState<string>(today);
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [nowMinutes, setNowMinutes] = useState<number>(() => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date();
      setNowMinutes(now.getHours() * 60 + now.getMinutes());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.start.localeCompare(b.start));
    }
    return map;
  }, [events]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, typeof tasks>();
    for (const t of tasks) {
      const list = map.get(t.due) ?? [];
      list.push(t);
      map.set(t.due, list);
    }
    return map;
  }, [tasks]);

  const dealMap = useMemo(() => new Map(deals.map((d) => [d.id, d])), [deals]);

  const weekdayHeaders = useMemo(() => {
    return prefs.weekStart === 'Sunday'
      ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
      : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  }, [prefs.weekStart]);

  const monthCells = useMemo(() => {
    const d = parseIsoDate(anchorDate);
    const year = d.getFullYear();
    const month = d.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const gridStartIso = startOfWeekIso(toIsoLocal(firstOfMonth), prefs.weekStart);

    return Array.from({ length: 42 }, (_, idx) => {
      const iso = addDaysIso(gridStartIso, idx);
      const cellDate = parseIsoDate(iso);
      return {
        iso,
        dayNum: cellDate.getDate(),
        inMonth: cellDate.getMonth() === month,
      };
    });
  }, [anchorDate, prefs.weekStart]);

  const weekDays = useMemo(() => {
    const startIso = startOfWeekIso(anchorDate, prefs.weekStart);
    return Array.from({ length: 7 }, (_, idx) => {
      const iso = addDaysIso(startIso, idx);
      const d = parseIsoDate(iso);
      return {
        iso,
        weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dayNum: d.getDate(),
        monthShort: d.toLocaleDateString('en-US', { month: 'short' }),
      };
    });
  }, [anchorDate, prefs.weekStart]);

  const agendaDays = useMemo(() => {
    return Array.from({ length: 21 }, (_, idx) => {
      const iso = addDaysIso(anchorDate, idx);
      const d = parseIsoDate(iso);
      const dayEvents = eventsByDate.get(iso) ?? [];
      const dayTasks = (tasksByDate.get(iso) ?? []).filter((t) => !t.done);
      return {
        iso,
        monthShort: d.toLocaleDateString('en-US', { month: 'short' }),
        dayNum: d.getDate(),
        weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
        events: dayEvents,
        tasks: dayTasks,
      };
    });
  }, [anchorDate, eventsByDate, tasksByDate]);

  const periodLabel = useMemo(() => {
    const d = parseIsoDate(anchorDate);
    if (mode === 'month') {
      return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
    if (mode === 'week') {
      const first = weekDays[0];
      const last = weekDays[6];
      return `${first.monthShort} ${first.dayNum} – ${last.monthShort} ${last.dayNum}`;
    }
    return `Next 21 days from ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  }, [anchorDate, mode, weekDays]);

  const stepPeriod = (dir: -1 | 1) => {
    if (mode === 'month') {
      const d = parseIsoDate(anchorDate);
      const originalDay = d.getDate();
      d.setDate(1);
      d.setMonth(d.getMonth() + dir);
      const daysInTargetMonth = new Date(
        d.getFullYear(),
        d.getMonth() + 1,
        0,
      ).getDate();
      d.setDate(Math.min(originalDay, daysInTargetMonth));
      const next = toIsoLocal(d);
      setAnchorDate(next);
      setSelectedDate(next);
    } else if (mode === 'week') {
      const next = addDaysIso(anchorDate, dir * 7);
      setAnchorDate(next);
      setSelectedDate(next);
    } else {
      const next = addDaysIso(anchorDate, dir * 21);
      setAnchorDate(next);
      setSelectedDate(next);
    }
  };

  const jumpToday = () => {
    setAnchorDate(today);
    setSelectedDate(today);
  };

  const selectedDateObj = parseIsoDate(selectedDate);
  const selectedEvents = eventsByDate.get(selectedDate) ?? [];
  const selectedTasks = tasksByDate.get(selectedDate) ?? [];

  const maxWeekLoad = useMemo(() => {
    let max = 1;
    for (const wd of weekDays) {
      const cnt =
        (eventsByDate.get(wd.iso)?.length ?? 0) +
        (tasksByDate.get(wd.iso)?.filter((t) => !t.done).length ?? 0);
      if (cnt > max) max = cnt;
    }
    return max;
  }, [weekDays, eventsByDate, tasksByDate]);

  const needleTopPx =
    nowMinutes >= START_HOUR * 60 && nowMinutes <= END_HOUR * 60
      ? ((nowMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
      : null;

  return (
    <div>
      <PageHeader
        title="Desk Blotter Calendar"
        inkFromWordIndex={2}
        subtitle={`${events.length} scheduled appointments · Double-click any day or slot to schedule`}
        actions={
          <TactileButton
            variant="solid"
            onClick={() => openModal('event', { date: selectedDate })}
          >
            <Plus size={15} />
            New event
          </TactileButton>
        }
      />

      <div className="crm-toolbar-row">
        <div className="crm-toolbar-group">
          <SegmentedControl<CalMode>
            label="Calendar view mode"
            value={mode}
            onChange={setMode}
            items={[
              { key: 'month', label: 'Month' },
              { key: 'week', label: 'Week' },
              { key: 'agenda', label: 'Agenda' },
            ]}
          />
        </div>

        <div className="crm-toolbar-group">
          <IconButton
            aria-label="Previous period"
            onClick={() => stepPeriod(-1)}
          >
            <ChevronLeft size={16} />
          </IconButton>
          <TactileButton size="sm" onClick={jumpToday}>
            Today
          </TactileButton>
          <IconButton
            aria-label="Next period"
            onClick={() => stepPeriod(1)}
          >
            <ChevronRight size={16} />
          </IconButton>
        </div>
      </div>

      <div className="cal-layout">
        <LeatherBlotter>
          <div className="cal-sheet-head">
            <h2 className="cal-sheet-title">{periodLabel}</h2>
            <span className="sk-mono" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
              Selected: {formatDateLong(selectedDate)}
            </span>
          </div>

          {mode === 'month' && (
            <div>
              <div className="cal-weekdays">
                {weekdayHeaders.map((wd) => (
                  <div key={wd} className="cal-weekday">
                    {wd}
                  </div>
                ))}
              </div>

              <div className="cal-month-grid">
                {monthCells.map((cell) => {
                  const dayEvents = eventsByDate.get(cell.iso) ?? [];
                  const openTaskCount = (tasksByDate.get(cell.iso) ?? []).filter(
                    (t) => !t.done,
                  ).length;
                  const isToday = cell.iso === today;
                  const isSelected = cell.iso === selectedDate;

                  return (
                    <div
                      key={cell.iso}
                      role="button"
                      tabIndex={0}
                      aria-label={`Select ${formatDateLong(cell.iso)}`}
                      aria-pressed={isSelected}
                      className={[
                        'cal-day-cell',
                        !cell.inMonth ? 'is-outside' : '',
                        isSelected ? 'is-selected' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => setSelectedDate(cell.iso)}
                      onDoubleClick={() =>
                        openModal('event', { date: cell.iso })
                      }
                      onKeyDown={(e) => {
                        const target = e.target as HTMLElement | null;
                        if (target && target.closest('button')) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedDate(cell.iso);
                        }
                      }}
                    >
                      <div className="cal-day-cell__top">
                        <span
                          className={[
                            'cal-day-num',
                            isToday ? 'is-today' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        >
                          {cell.dayNum}
                        </span>

                        <div className="cal-day-cell__tools">
                          {openTaskCount > 0 && (
                            <span
                              className="cal-tally"
                              title={`${openTaskCount} open task${openTaskCount === 1 ? '' : 's'} due`}
                            >
                              {tallyMarks(openTaskCount)}
                            </span>
                          )}
                          <button
                            type="button"
                            className="cal-cell-add"
                            aria-label={`Schedule event on ${cell.iso}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedDate(cell.iso);
                              openModal('event', { date: cell.iso });
                            }}
                          >
                            <Plus size={11} />
                          </button>
                        </div>
                      </div>

                      {dayEvents.slice(0, 3).map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          className={`cal-chip cal-chip--${ev.type}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDate(cell.iso);
                            openModal('event', { event: ev });
                          }}
                          title={`${formatTime12h(ev.start)} · ${ev.title}`}
                        >
                          <span className="sk-mono" style={{ fontSize: 9.5, opacity: 0.72 }}>
                            {ev.start}
                          </span>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {ev.title}
                          </span>
                        </button>
                      ))}

                      {dayEvents.length > 3 && (
                        <span
                          className="sk-mono"
                          style={{ fontSize: 10, color: 'var(--muted)', paddingLeft: 4 }}
                        >
                          +{dayEvents.length - 3} more
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {mode === 'week' && (
            <div className="cal-week-wrap">
              <div className="cal-week-head">
                <div />
                {weekDays.map((wd) => {
                  const isToday = wd.iso === today;
                  const isSelected = wd.iso === selectedDate;
                  return (
                    <div
                      key={wd.iso}
                      role="button"
                      tabIndex={0}
                      aria-label={`Select ${wd.weekday} ${wd.monthShort} ${wd.dayNum}`}
                      aria-pressed={isSelected}
                      className={[
                        'cal-week-head__cell',
                        isSelected ? 'is-selected' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => setSelectedDate(wd.iso)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedDate(wd.iso);
                        }
                      }}
                    >
                      <div className="sk-mono" style={{ fontSize: 10, color: 'var(--muted)' }}>
                        {wd.weekday}
                      </div>
                      <span
                        className={[
                          'cal-day-num',
                          isToday ? 'is-today' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        style={{ marginTop: 2 }}
                      >
                        {wd.dayNum}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="cal-week-body">
                <div className="cal-week-hours">
                  {WEEK_HOURS.map((hr) => (
                    <div key={hr} className="cal-week-hour-lbl">
                      {formatHourLabel(hr)}
                    </div>
                  ))}
                </div>

                {weekDays.map((wd) => {
                  const positioned = layoutDayEvents(eventsByDate.get(wd.iso) ?? []);
                  const isToday = wd.iso === today;

                  return (
                    <div key={wd.iso} className="cal-week-col">
                      {WEEK_HOURS.map((hr) => {
                        const startStr = `${String(hr).padStart(2, '0')}:00`;
                        const endStr = `${String(hr + 1).padStart(2, '0')}:00`;
                        return (
                          <div
                            key={hr}
                            role="button"
                            tabIndex={0}
                            aria-label={`Schedule event on ${wd.iso} at ${formatHourLabel(hr)}`}
                            className="cal-week-slot"
                            onClick={() => {
                              setSelectedDate(wd.iso);
                              openModal('event', {
                                date: wd.iso,
                                start: startStr,
                                end: endStr,
                              });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedDate(wd.iso);
                                openModal('event', {
                                  date: wd.iso,
                                  start: startStr,
                                  end: endStr,
                                });
                              }
                            }}
                          />
                        );
                      })}

                      {isToday && needleTopPx !== null && (
                        <div
                          className="cal-time-needle"
                          style={{ top: needleTopPx }}
                          aria-hidden="true"
                        />
                      )}

                      {positioned.map((pos) => {
                        const widthPct = 100 / pos.laneCount;
                        const leftPct = pos.lane * widthPct;
                        return (
                          <button
                            key={pos.event.id}
                            type="button"
                            className={`cal-slip cal-slip--${pos.event.type}`}
                            style={{
                              top: pos.topPx,
                              height: pos.heightPx,
                              left: `calc(${leftPct}% + 2px)`,
                              width: `calc(${widthPct}% - 4px)`,
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              openModal('event', { event: pos.event });
                            }}
                          >
                            <span className="cal-slip__title">{pos.event.title}</span>
                            <span className="cal-slip__time">
                              {formatTime12h(pos.event.start)} – {formatTime12h(pos.event.end)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {mode === 'agenda' && (
            <div className="cal-agenda">
              {agendaDays.every((d) => d.events.length === 0 && d.tasks.length === 0) ? (
                <EmptyState
                  icon={<CalendarIcon size={20} />}
                  title="Clear 21-day horizon"
                  body="No appointments or open tasks scheduled in this window."
                  action={
                    <TactileButton
                      size="sm"
                      onClick={() => openModal('event', { date: selectedDate })}
                    >
                      Schedule event
                    </TactileButton>
                  }
                />
              ) : (
                agendaDays
                  .filter((d) => d.events.length > 0 || d.tasks.length > 0)
                  .map((day) => (
                    <div key={day.iso} className="cal-agenda-day">
                      <div className="cal-mini-tear">
                        <div className="cal-mini-tear__top">{day.monthShort}</div>
                        <div className="cal-mini-tear__num">{day.dayNum}</div>
                        <div className="cal-mini-tear__wk">
                          {day.iso === today ? 'Today' : day.weekday}
                        </div>
                      </div>

                      <div className="cal-agenda-items">
                        {day.events.map((ev) => (
                          <div key={ev.id} className="cal-agenda-item">
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                                {ev.title}
                              </div>
                              <div
                                className="sk-mono"
                                style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}
                              >
                                {formatTime12h(ev.start)} – {formatTime12h(ev.end)} ·{' '}
                                {ev.with} · {ev.where}
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <StatusTag tone={EVENT_TYPE_TONES[ev.type]}>
                                {ev.type}
                              </StatusTag>
                              <IconButton
                                size="sm"
                                flat
                                aria-label={`Edit ${ev.title}`}
                                onClick={() => openModal('event', { event: ev })}
                              >
                                <Edit3 size={13} />
                              </IconButton>
                            </div>
                          </div>
                        ))}

                        {day.tasks.map((task) => (
                          <div key={task.id} className="cal-agenda-item">
                            <TactileCheckbox
                              checked={task.done}
                              onChange={() => toggleTask(task.id)}
                              label={`${task.title} (${formatTime12h(task.time)})`}
                            />
                            <StatusTag tone="amber">Task</StatusTag>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
              )}
            </div>
          )}
        </LeatherBlotter>

        <aside className="cal-sidebar">
          {/* Mechanical Tear-Off Desk Calendar */}
          <div className="cal-tearoff" aria-label="Selected day desk calendar">
            <div className="cal-tearoff__head">
              <span className="cal-tearoff__rivet cal-tearoff__rivet--l" aria-hidden="true" />
              <span>
                {selectedDateObj.toLocaleDateString('en-US', {
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
              <span className="cal-tearoff__rivet cal-tearoff__rivet--r" aria-hidden="true" />
            </div>
            <div className="cal-tearoff__perf" aria-hidden="true" />
            <div className="cal-tearoff__body">
              <div className="cal-tearoff__wk">
                {selectedDateObj.toLocaleDateString('en-US', { weekday: 'long' })}
              </div>
              <div className="cal-tearoff__day">{selectedDateObj.getDate()}</div>
              <div className="cal-tearoff__mon">
                {selectedDate === today
                  ? 'Today on your blotter'
                  : `${selectedEvents.length} event${selectedEvents.length === 1 ? '' : 's'} · ${selectedTasks.length} task${selectedTasks.length === 1 ? '' : 's'}`}
              </div>
            </div>
          </div>

          <PaperCard>
            <CardHeader
              icon={<Clock size={15} />}
              title="Day dossier"
              subtitle={formatDateLong(selectedDate)}
              actions={
                <IconButton
                  size="sm"
                  aria-label="Add event on selected day"
                  onClick={() => openModal('event', { date: selectedDate })}
                >
                  <Plus size={14} />
                </IconButton>
              }
            />

            {selectedEvents.length === 0 && selectedTasks.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                No appointments or tasks logged for this date.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {selectedEvents.map((ev) => {
                  const linkedDeal = ev.deal ? dealMap.get(ev.deal) : undefined;
                  return (
                    <div
                      key={ev.id}
                      style={{
                        padding: '9px 10px',
                        borderRadius: 'var(--r-sm)',
                        border: '1px solid var(--hair)',
                        background: 'var(--mat-paper-2)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: 6,
                          alignItems: 'flex-start',
                        }}
                      >
                        <strong style={{ fontSize: 13 }}>{ev.title}</strong>
                        <div style={{ display: 'flex', gap: 2 }}>
                          <IconButton
                            size="sm"
                            flat
                            aria-label={`Edit ${ev.title}`}
                            onClick={() => openModal('event', { event: ev })}
                          >
                            <Edit3 size={12} />
                          </IconButton>
                          <IconButton
                            size="sm"
                            flat
                            aria-label={`Remove ${ev.title}`}
                            onClick={() => removeEvent(ev.id)}
                          >
                            <Trash2 size={12} />
                          </IconButton>
                        </div>
                      </div>
                      <div
                        className="sk-mono"
                        style={{ fontSize: 11, color: 'var(--muted)', marginTop: 3 }}
                      >
                        {formatTime12h(ev.start)} – {formatTime12h(ev.end)} · {ev.with}
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          marginTop: 5,
                          fontSize: 11.5,
                          color: 'var(--ink-2)',
                        }}
                      >
                        <MapPin size={11} />
                        <span>{ev.where}</span>
                      </div>
                      {linkedDeal && (
                        <button
                          type="button"
                          className="ts-row__link"
                          style={{ marginTop: 4 }}
                          onClick={() => openDeal(linkedDeal.id)}
                        >
                          {linkedDeal.name}
                        </button>
                      )}
                    </div>
                  );
                })}

                {selectedTasks.map((t) => (
                  <div
                    key={t.id}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 'var(--r-sm)',
                      border: '1px dashed var(--hair)',
                      background: 'rgba(252, 242, 170, 0.35)',
                    }}
                  >
                    <TactileCheckbox
                      checked={t.done}
                      onChange={() => toggleTask(t.id)}
                      label={t.title}
                    />
                  </div>
                ))}
              </div>
            )}
          </PaperCard>

          <PaperCard>
            <CardHeader
              title="This week"
              subtitle="Daily meeting & task load"
            />
            <div className="cal-load-list">
              {weekDays.map((wd, idx) => {
                const count =
                  (eventsByDate.get(wd.iso)?.length ?? 0) +
                  (tasksByDate.get(wd.iso)?.filter((t) => !t.done).length ?? 0);
                const pct = Math.round((count / maxWeekLoad) * 100);
                return (
                  <div key={wd.iso} className="cal-load-row">
                    <span
                      className="sk-mono"
                      style={{
                        fontWeight: wd.iso === selectedDate ? 700 : 500,
                        color: wd.iso === today ? 'var(--accent)' : 'var(--ink-2)',
                      }}
                    >
                      {wd.weekday}
                    </span>
                    <MeterBar
                      value={pct}
                      tone={wd.iso === today ? 'accent' : 'amber'}
                      size="sm"
                      index={idx}
                      label={`${wd.weekday} schedule load`}
                    />
                    <span className="sk-mono" style={{ textAlign: 'right', color: 'var(--muted)' }}>
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </PaperCard>
        </aside>
      </div>
    </div>
  );
}
