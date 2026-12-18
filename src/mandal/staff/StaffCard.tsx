import { AlertTriangle, ArrowRightLeft, CalendarClock, MessageCircle, Phone, UserRound } from 'lucide-react';
import { PaperCard, StatusTag, TactileButton, TactileCheckbox, formatDateShort } from '../../kit';
import { useMandal } from '../store/MandalContext';
import type { Candidate } from '../types';
import {
  STAGE_MAP,
  buildTelUrl,
  buildWhatsAppUrl,
  computeCandidateAlerts,
  daysElapsedSince,
  formatShortDateTime,
} from '../utils';
import { nextStep } from './staffData';

export function StaffCard({ candidate: c, today }: { candidate: Candidate; today: string }) {
  const { openCandidate, openModal, updateCandidate } = useMandal();
  const stage = STAGE_MAP[c.stage];
  const tel = buildTelUrl(c.phone);
  const wa = buildWhatsAppUrl(c.phone, c.name);
  const last = c.history[0];
  const joinedDays = c.joiningDate ? daysElapsedSince(c.joiningDate) : 0;
  const facts = [c.trade, c.rate, c.clientCompany, c.companyContact && `Contact: ${c.companyContact}`].filter(Boolean);

  return (
    <PaperCard className="st-card" style={{ borderTop: `3px solid ${stage.stripColor}` }}>
      <div className="mw-task__tags">
        <StatusTag tone={stage.tone}>{stage.label}</StatusTag>
        {computeCandidateAlerts(c).map((al) => (
          <StatusTag key={al.id} tone={al.tone}>
            <AlertTriangle size={10} /> {al.label}
          </StatusTag>
        ))}
      </div>

      <div>
        <button type="button" className="mw-action-row__name st-card__name" onClick={() => openCandidate(c.id)}>
          {c.name}
        </button>
        <div className="mw-task__line">
          {c.phone || 'Phone nahi hai'}
          {facts.length > 0 && ` · ${facts.join(' · ')}`}
        </div>
      </div>

      <p className="st-card__next">{nextStep(c, today)}</p>

      {c.stage === 'interview' && c.interviewDate && (
        <div className="mw-task__line st-card__icon-line">
          <CalendarClock size={13} /> Interview: {formatDateShort(c.interviewDate)}
        </div>
      )}
      {c.notes && <div className="mw-task__line">Notes: {c.notes}</div>}

      {(c.stage === 'new' || c.stage === 'visit') && (
        <div className="st-card__checks">
          <TactileCheckbox
            checked={c.docs.aadhaar}
            onChange={(v) => void updateCandidate(c.id, { docs: { aadhaar: v } })}
            label="Aadhaar"
          />
          <TactileCheckbox
            checked={c.docs.photo}
            onChange={(v) => void updateCandidate(c.id, { docs: { photo: v } })}
            label="Photo"
          />
          <TactileCheckbox
            checked={c.docs.bank}
            onChange={(v) => void updateCandidate(c.id, { docs: { bank: v } })}
            label="Bank"
          />
        </div>
      )}
      {c.stage === 'working' && joinedDays >= 7 && (
        <div className="st-card__checks">
          <TactileCheckbox
            checked={c.followUp.day7}
            onChange={(v) => void updateCandidate(c.id, { followUp: { day7: v } })}
            label="7 din call ho gayi"
          />
          {joinedDays >= 30 && (
            <TactileCheckbox
              checked={c.followUp.day30}
              onChange={(v) => void updateCandidate(c.id, { followUp: { day30: v } })}
              label="30 din call ho gayi"
            />
          )}
        </div>
      )}

      {last && (
        <div className="st-card__from">
          <UserRound size={13} />
          <span>
            <strong>{last.by}</strong> ne diya · {formatShortDateTime(last.at)}
            {last.note && <em>{last.note}</em>}
          </span>
        </div>
      )}

      <div className="st-card__btns">
        {tel && (
          <a href={tel} className="sk-btn sk-btn--sm sk-btn--ghost" aria-label={`Call ${c.name}`}>
            <Phone size={14} /> Call
          </a>
        )}
        {wa && (
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            className="sk-btn sk-btn--sm sk-btn--ghost mw-wa-btn"
            aria-label={`WhatsApp ${c.name}`}
          >
            <MessageCircle size={14} /> WhatsApp
          </a>
        )}
        <TactileButton
          size="sm"
          variant="solid"
          className="st-card__handover"
          onClick={() => openModal({ type: 'handover', candidateId: c.id })}
        >
          <ArrowRightLeft size={14} /> Handover
        </TactileButton>
      </div>
    </PaperCard>
  );
}
