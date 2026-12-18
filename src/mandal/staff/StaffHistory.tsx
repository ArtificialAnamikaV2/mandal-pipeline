import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, History } from 'lucide-react';
import { EmptyState, PaperCard, SegmentedControl, StatusTag, addDaysIso, formatDateLong, todayIso, type Tone } from '../../kit';
import { api, failureText } from '../api';
import { useMandal } from '../store/MandalContext';
import { localDateOf } from '../utils';
import { buildStaffEvents, type ActivityRow, type EventKind, type StaffEvent } from './staffData';

type Range = '1' | '7' | '30' | '365';
const PAGE = 100;

const KIND: Record<EventKind, { label: string; tone: Tone }> = {
  created: { label: 'Naya', tone: 'blue' },
  handover: { label: 'Handover', tone: 'green' },
  received: { label: 'Mila', tone: 'slate' },
  edit: { label: 'Update', tone: 'amber' },
  archive: { label: 'Archive', tone: 'slate' },
  unarchive: { label: 'Archive', tone: 'slate' },
  delete: { label: 'Delete', tone: 'red' },
  restore: { label: 'Restore', tone: 'slate' },
};

export function StaffHistory({ me }: { me: string }) {
  const { state, allStaffNames, openCandidate } = useMandal();
  const [staff, setStaff] = useState(me);
  const [range, setRange] = useState<Range>('7');
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [error, setError] = useState('');
  const [limit, setLimit] = useState(PAGE);

  // Har kaam card ko badalta hai, isliye live update aate hi history bhi taaza hoti hai.
  useEffect(() => {
    let alive = true;
    const timer = window.setTimeout(() => {
      api<{ activity: ActivityRow[] }>('GET', `/api/activity?days=${range}`)
        .then((res) => {
          if (!alive) return;
          setActivity(res.activity);
          setError('');
        })
        .catch((err: unknown) => alive && setError(failureText(err)));
    }, 150);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [range, state.candidates]);

  const events = useMemo(() => {
    const from = addDaysIso(todayIso(), 1 - Number(range));
    return buildStaffEvents(state.candidates, activity, staff).filter((e) => localDateOf(e.at) >= from);
  }, [activity, range, staff, state.candidates]);

  const days = useMemo(() => {
    const map = new Map<string, StaffEvent[]>();
    for (const e of events.slice(0, limit)) {
      const day = localDateOf(e.at);
      map.set(day, [...(map.get(day) ?? []), e]);
    }
    return Array.from(map);
  }, [events, limit]);

  const known = new Set(state.candidates.filter((c) => !c.deleted).map((c) => c.id));

  return (
    <div>
      <div className="st-filters">
        <select
          className="sk-select"
          aria-label="Kiski history"
          value={staff}
          onChange={(e) => {
            setStaff(e.target.value);
            setLimit(PAGE);
          }}
        >
          <option value="">Sabhi staff</option>
          {allStaffNames.map((name) => (
            <option key={name} value={name}>
              {name === me ? `${name} (aap)` : name}
            </option>
          ))}
        </select>
        <SegmentedControl<Range>
          size="sm"
          label="Kitne din ki history"
          value={range}
          onChange={(next) => {
            setRange(next);
            setLimit(PAGE);
          }}
          items={[
            { key: '1', label: 'Aaj' },
            { key: '7', label: '7 din' },
            { key: '30', label: '30 din' },
            { key: '365', label: '1 saal' },
          ]}
        />
      </div>

      {error && (
        <div className="mw-alert-banner mw-alert-banner--red mw-offline-bar" role="alert">
          <AlertTriangle size={15} /> Poori history nahi aayi: {error}
        </div>
      )}

      {days.length === 0 ? (
        <PaperCard>
          <EmptyState
            icon={<History size={20} />}
            title="Is samay me koi kaam nahi"
            body="Handover, document ya details ka har update yahan apne aap likha jata hai."
          />
        </PaperCard>
      ) : (
        days.map(([day, list]) => (
          <section key={day} className="st-day">
            <h2 className="st-section-title">
              {day === todayIso() ? 'Aaj' : formatDateLong(day)} <span>{list.length}</span>
            </h2>
            <PaperCard>
              <ul className="st-events">
                {list.map((e) => (
                  <li key={e.id}>
                    <time dateTime={e.at}>
                      {new Date(e.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                    </time>
                    <div className="st-events__main">
                      <div>
                        {known.has(e.candidateId) ? (
                          <button type="button" className="mw-action-row__name" onClick={() => openCandidate(e.candidateId)}>
                            {e.candidateName}
                          </button>
                        ) : (
                          <strong>{e.candidateName}</strong>
                        )}{' '}
                        <StatusTag tone={KIND[e.kind].tone}>{KIND[e.kind].label}</StatusTag>
                      </div>
                      <div className="mw-task__line">
                        {!staff && <strong>{e.staff}: </strong>}
                        {e.title}
                        {e.detail && ` · ${e.detail}`}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </PaperCard>
          </section>
        ))
      )}
      {events.length > limit && (
        <button type="button" className="sk-btn sk-btn--md sk-btn--ghost" onClick={() => setLimit((n) => n + PAGE)}>
          Aur dikhao ({events.length - limit})
        </button>
      )}
    </div>
  );
}
