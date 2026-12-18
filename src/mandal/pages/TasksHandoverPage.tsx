import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRightLeft, ExternalLink, Phone } from 'lucide-react';
import { EmptyState, PageHeader, PaperCard, StatusTag, TactileButton } from '../../kit';
import { useMandal } from '../store/MandalContext';
import { STAGE_MAP, buildTelUrl, computeCandidateAlerts, formatShortDateTime } from '../utils';

/** Kiske paas kaunsa candidate hai. Data wahi hai jo board par hai, isliye dono kabhi alag nahi honge. */
export function TasksHandoverPage() {
  const { state, activeCandidates, allStaffNames, openCandidate, openModal } = useMandal();
  const [staff, setStaff] = useState('all');

  const open = useMemo(
    () => activeCandidates.filter((c) => c.stage !== 'working' && c.stage !== 'rejected'),
    [activeCandidates],
  );
  const countFor = (name: string) =>
    open.filter((c) => c.currentOwner.toLowerCase() === name.toLowerCase()).length;
  const shown = open.filter(
    (c) => staff === 'all' || c.currentOwner.toLowerCase() === staff.toLowerCase(),
  );

  return (
    <div>
      <PageHeader
        title="Handover Tasks"
        inkFromWordIndex={1}
        subtitle="Kis staff ke paas kaunsa candidate pending hai. Joined aur Rejected yahan nahi aate"
        actions={
          <div className="mw-header-actions">
            <a href="/staff" target="_blank" rel="noopener noreferrer" className="sk-btn sk-btn--sm sk-btn--ghost">
              <ExternalLink size={13} /> Staff dashboard
            </a>
            <TactileButton size="sm" variant="ghost" onClick={() => setStaff(state.activeUser.name)}>
              Mere tasks
            </TactileButton>
            <select
              className="sk-select mw-filter-select"
              aria-label="Staff chuno"
              value={staff}
              onChange={(e) => setStaff(e.target.value)}
            >
              <option value="all">Sabhi staff ({open.length})</option>
              {allStaffNames.map((name) => (
                <option key={name} value={name}>
                  {name} ({countFor(name)})
                </option>
              ))}
            </select>
          </div>
        }
      />

      {shown.length === 0 ? (
        <PaperCard>
          <EmptyState
            icon={<ArrowRightLeft size={20} />}
            title="Koi pending task nahi"
            body="Board par candidate add ya handover karte hi wo yahan apne aap dikhega."
          />
        </PaperCard>
      ) : (
        <div className="mw-task-grid">
          {shown.map((c) => {
            const stage = STAGE_MAP[c.stage];
            const tel = buildTelUrl(c.phone);
            const last = c.history[0];
            return (
              <PaperCard key={c.id}>
                <div className="mw-task">
                  <div className="mw-task__tags">
                    <StatusTag tone={stage.tone}>{stage.label}</StatusTag>
                    {computeCandidateAlerts(c).map((al) => (
                      <StatusTag key={al.id} tone={al.tone}>
                        <AlertTriangle size={10} /> {al.label}
                      </StatusTag>
                    ))}
                  </div>
                  <button type="button" className="mw-action-row__name" onClick={() => openCandidate(c.id)}>
                    {c.name}
                  </button>
                  <div className="mw-task__line">
                    Abhi: <strong>{c.currentOwner}</strong> · Recruiter: {c.recruiter}
                  </div>
                  <div className="mw-task__line">
                    {[c.trade, c.rate, c.clientCompany].filter(Boolean).join(' · ') || 'Trade set nahi'}
                  </div>
                  {last && (
                    <div className="mw-task__line">
                      {formatShortDateTime(last.at)} · {last.by} → {last.to}
                      {last.note ? ` · ${last.note}` : ''}
                    </div>
                  )}
                  <div className="mw-action-row__btns">
                    {tel && (
                      <a href={tel} className="sk-btn sk-btn--sm sk-btn--ghost" aria-label={`Call ${c.name}`}>
                        <Phone size={13} /> Call
                      </a>
                    )}
                    <TactileButton
                      size="sm"
                      variant="solid"
                      onClick={() => openModal({ type: 'handover', candidateId: c.id })}
                    >
                      <ArrowRightLeft size={13} /> Handover
                    </TactileButton>
                  </div>
                </div>
              </PaperCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
