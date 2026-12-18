import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowRightLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Lock,
  MessageCircle,
  Phone,
  Save,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  Drawer,
  Field,
  StageStepper,
  StatusTag,
  TactileButton,
  TactileCheckbox,
} from '../../kit';
import { useMandal } from '../store/MandalContext';
import type { Candidate, CandidateDocs, CandidatePatch, FollowUpChecks, StageId } from '../types';
import {
  STAGES,
  STAGE_MAP,
  buildTelUrl,
  buildWhatsAppUrl,
  computeCandidateAlerts,
  countDocs,
  daysElapsedSince,
  formatShortDateTime,
} from '../utils';
import { StaffSelect } from './StaffSelect';

const DRAFT_KEYS = [
  'name',
  'phone',
  'trade',
  'rate',
  'currentOwner',
  'clientCompany',
  'companyContact',
  'interviewDate',
  'joiningDate',
  'reason',
  'notes',
] as const;

type DrawerDraft = Pick<Candidate, (typeof DRAFT_KEYS)[number]>;

function draftOf(source: DrawerDraft): DrawerDraft {
  return Object.fromEntries(DRAFT_KEYS.map((key) => [key, source[key]])) as DrawerDraft;
}

const EMPTY_DRAFT = Object.fromEntries(DRAFT_KEYS.map((key) => [key, ''])) as DrawerDraft;

export function CandidateDrawer() {
  const {
    selectedCandidate,
    closeCandidate,
    updateCandidate,
    archiveCandidate,
    unarchiveCandidate,
    modal,
    openModal,
    staffMode,
    state,
    pushToast,
    tradeSuggestions,
    clientSuggestions,
    contactSuggestions,
    reasonOptions,
  } = useMandal();

  const tradeListId = useId();
  const clientListId = useId();
  const contactListId = useId();

  const [draft, setDraft] = useState<DrawerDraft>(EMPTY_DRAFT);
  // Form aakhri baar database ki kis value se bhara tha: isi se pata chalta hai user ne kya badla.
  const baseRef = useRef<{ id: string; values: DrawerDraft }>({ id: '', values: EMPTY_DRAFT });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!selectedCandidate) {
      baseRef.current = { id: '', values: EMPTY_DRAFT };
      return;
    }
    const fresh = draftOf(selectedCandidate);
    const base = baseRef.current;
    baseRef.current = { id: selectedCandidate.id, values: fresh };
    if (base.id !== selectedCandidate.id) {
      setDraft(fresh);
      return;
    }
    // Kisi aur ka live update: jo field user likh raha hai use chhod kar baaki taaza karo.
    setDraft((current) => {
      const next = { ...fresh };
      for (const key of DRAFT_KEYS) if (current[key] !== base.values[key]) next[key] = current[key];
      return next;
    });
  }, [selectedCandidate]);

  if (!selectedCandidate) {
    return (
      <Drawer open={false} onClose={closeCandidate} title="">
        <div />
      </Drawer>
    );
  }

  const stageMeta = STAGE_MAP[selectedCandidate.stage];
  // Staff sirf wahi card badal sakta hai jo abhi uske paas hai; baaki dekh sakta hai.
  const readOnly =
    staffMode &&
    selectedCandidate.currentOwner.toLowerCase() !== state.activeUser.name.toLowerCase();
  const alerts = computeCandidateAlerts(selectedCandidate);
  const { docs, followUp, phone } = selectedCandidate;
  const telUrl = buildTelUrl(phone);
  const waUrl = buildWhatsAppUrl(phone, selectedCandidate.name);
  const activeStageIndex = STAGES.findIndex((s) => s.id === selectedCandidate.stage);
  const docsCount = countDocs(docs);

  const setField = (key: keyof DrawerDraft, value: string) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (saving || !draft.name.trim()) return;
    // Sirf badle hue fields bhejte hain, taaki doosre staff ka abhi ka edit na mite.
    const patch: CandidatePatch = {};
    for (const key of DRAFT_KEYS) {
      if (draft[key] !== baseRef.current.values[key]) patch[key] = draft[key];
    }
    if (patch.currentOwner === '') delete patch.currentOwner;
    if (Object.keys(patch).length === 0) {
      pushToast('Koi badlaav nahi', 'Pehle kuchh badlo, fir save karo.');
      return;
    }
    const id = selectedCandidate.id;
    setSaving(true);
    const res = await updateCandidate(id, patch);
    setSaving(false);
    // Server ne value saaf ki ho (space hataya) to form me bhi wahi dikhe.
    if (res.ok && baseRef.current.id === id) setDraft(baseRef.current.values);
  };

  const toggleDoc = (key: keyof CandidateDocs, next: boolean) =>
    void updateCandidate(selectedCandidate.id, { docs: { [key]: next } });

  const toggleFollowUp = (key: keyof FollowUpChecks, next: boolean) =>
    void updateCandidate(selectedCandidate.id, { followUp: { [key]: next } });

  return (
    <Drawer
      open={Boolean(selectedCandidate)}
      // Upar koi form khula ho to Esc sirf us form ko band kare.
      onClose={() => !modal && closeCandidate()}
      title={selectedCandidate.name}
      subtitle={`${stageMeta.label}${selectedCandidate.trade ? ` · ${selectedCandidate.trade}` : ''}`}
      width={560}
      header={
        <div className="mw-drawer-hd-meta">
          <div className="mw-drawer-chips">
            <StatusTag tone={stageMeta.tone}>{stageMeta.label}</StatusTag>
            {selectedCandidate.archived && <StatusTag tone="slate">Archived</StatusTag>}
            <StatusTag tone="green">
              <UserCheck size={11} /> Abhi kiske paas: {selectedCandidate.currentOwner}
            </StatusTag>
            <StatusTag tone={docsCount === 3 ? 'green' : 'slate'}>
              Docs {docsCount}/3
            </StatusTag>
            {alerts.map((al) => (
              <StatusTag key={al.id} tone={al.tone}>
                <AlertTriangle size={11} /> {al.label}
              </StatusTag>
            ))}
          </div>

          <div className="mw-drawer-quick-links">
            {telUrl && (
              <a
                href={telUrl}
                className="sk-btn sk-btn--sm sk-btn--ghost"
                aria-label={`Call ${selectedCandidate.name}`}
              >
                <Phone size={14} /> Call {phone}
              </a>
            )}
            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="sk-btn sk-btn--sm sk-btn--ghost mw-wa-btn"
                aria-label={`WhatsApp ${selectedCandidate.name}`}
              >
                <MessageCircle size={14} /> WhatsApp
              </a>
            )}
          </div>

          <div className="mw-drawer-stepper">
            <StageStepper
              steps={STAGES.map((s) => ({ id: s.id, label: s.label }))}
              activeIndex={activeStageIndex}
              inactive={selectedCandidate.stage === 'rejected'}
              onSelect={(id) => {
                if (!readOnly && id !== selectedCandidate.stage) {
                  openModal({
                    type: 'handover',
                    candidateId: selectedCandidate.id,
                    targetStage: id as StageId,
                  });
                }
              }}
            />
          </div>
        </div>
      }
      footer={
        readOnly ? (
          <div className="mw-drawer-footer">
            Ye card ab {selectedCandidate.currentOwner} ke paas hai. Aap sirf dekh sakte ho.
          </div>
        ) : (
        <div className="mw-drawer-footer">
          {!staffMode && <TactileButton
            variant="danger"
            size="sm"
            type="button"
            onClick={() =>
              openModal({
                type: 'deleteCandidate',
                candidateId: selectedCandidate.id,
              })
            }
          >
            <Trash2 size={14} /> Delete
          </TactileButton>}
          <div className="mw-drawer-footer-right">
            {!staffMode && (selectedCandidate.stage === 'working' ||
              selectedCandidate.stage === 'rejected') &&
              (selectedCandidate.archived ? (
                <TactileButton
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={() => void unarchiveCandidate(selectedCandidate.id)}
                >
                  <ArchiveRestore size={14} /> Unarchive
                </TactileButton>
              ) : (
                <TactileButton
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={() => void archiveCandidate(selectedCandidate.id)}
                >
                  <Archive size={14} /> Archive Karo
                </TactileButton>
              ))}
            <TactileButton
              variant="ghost"
              size="sm"
              type="button"
              onClick={() =>
                openModal({
                  type: 'handover',
                  candidateId: selectedCandidate.id,
                })
              }
            >
              <ArrowRightLeft size={14} /> Stage badlo / handover
            </TactileButton>
            <TactileButton
              variant="solid"
              size="sm"
              type="submit"
              form="mw-drawer-edit-form"
              disabled={saving}
            >
              <Save size={14} /> {saving ? 'Save ho raha hai…' : 'Save Changes'}
            </TactileButton>
          </div>
        </div>
        )
      }
    >
      <datalist id={tradeListId}>
        {tradeSuggestions.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
      <datalist id={clientListId}>
        {clientSuggestions.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <datalist id={contactListId}>
        {contactSuggestions.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      <fieldset className="mw-plain-fieldset" disabled={readOnly}>
      {/* Documents & Follow-up Checklists */}
      <div className="mw-drawer-check-grid">
        <section className="mw-check-box" aria-label="Documents checklist">
          <div className="mw-check-box__hd">
            <span>Documents ({docsCount}/3)</span>
            <StatusTag tone={docsCount === 3 ? 'green' : 'amber'}>
              {docsCount === 3 ? 'Complete' : 'Pending'}
            </StatusTag>
          </div>
          <div className="mw-check-list">
            <TactileCheckbox
              checked={docs.aadhaar}
              onChange={(v) => toggleDoc('aadhaar', v)}
              label="Aadhaar Card"
            />
            <TactileCheckbox
              checked={docs.photo}
              onChange={(v) => toggleDoc('photo', v)}
              label="Passport Photo"
            />
            <TactileCheckbox
              checked={docs.bank}
              onChange={(v) => toggleDoc('bank', v)}
              label="Bank Details / Passbook"
            />
          </div>
        </section>

        <section className="mw-check-box" aria-label="Working follow-up calls">
          <div className="mw-check-box__hd">
            <span>Working Follow-up Calls</span>
            {selectedCandidate.joiningDate && (
              <span className="sk-mono" style={{ fontSize: 11, color: 'var(--muted)' }}>
                {Math.max(0, daysElapsedSince(selectedCandidate.joiningDate))} din
              </span>
            )}
          </div>
          <div className="mw-check-list">
            <TactileCheckbox
              checked={followUp.day7}
              onChange={(v) => toggleFollowUp('day7', v)}
              label="7 din follow-up call ho gayi"
            />
            <TactileCheckbox
              checked={followUp.day30}
              onChange={(v) => toggleFollowUp('day30', v)}
              label="30 din follow-up call ho gayi"
            />
          </div>
        </section>
      </div>

      {/* Candidate Edit Form (all fields except Stage) */}
      <form id="mw-drawer-edit-form" className="crm-form" onSubmit={handleSave}>
        <div className="crm-form-grid">
          <Field label="Naam (Zaroori) *">
            <input
              id="ed-name"
              className="sk-input"
              value={draft.name}
              onChange={(e) => setField('name', e.target.value)}
              required
            />
          </Field>
          <Field label="Phone">
            <input
              id="ed-phone"
              type="tel"
              className="sk-input"
              value={draft.phone}
              onChange={(e) => setField('phone', e.target.value)}
            />
          </Field>
          <Field label="Trade / Kaam">
            <input
              id="ed-trade"
              className="sk-input"
              list={tradeListId}
              value={draft.trade}
              onChange={(e) => setField('trade', e.target.value)}
            />
          </Field>
          <Field label="Rate / Salary">
            <input
              id="ed-rate"
              className="sk-input"
              placeholder="Jaise: ₹800/din"
              value={draft.rate}
              onChange={(e) => setField('rate', e.target.value)}
            />
          </Field>
          <Field
            label="Recruiter (1-time fixed)"
            asDiv
            hint="Sirf naya contact banate waqt set hota hai, baad mein change nahi hota"
          >
            <div className="mw-locked-field" aria-label="Recruiter (Locked)">
              <Lock size={13} aria-hidden="true" />
              <span>{selectedCandidate.recruiter}</span>
            </div>
          </Field>
          <Field label="Abhi kiske paas" asDiv>
            {staffMode ? (
              <div className="mw-locked-field">
                <Lock size={13} aria-hidden="true" />
                <span>{selectedCandidate.currentOwner}</span>
              </div>
            ) : (
              <StaffSelect
                id="ed-owner"
                ariaLabel="Abhi kiske paas"
                value={draft.currentOwner}
                onChange={(value) => setField('currentOwner', value)}
              />
            )}
          </Field>
          <Field label="Client company">
            <input
              id="ed-client"
              className="sk-input"
              list={clientListId}
              value={draft.clientCompany}
              onChange={(e) => setField('clientCompany', e.target.value)}
            />
          </Field>
          <Field label="Company mein kisko bola">
            <input
              id="ed-contact"
              className="sk-input"
              list={contactListId}
              value={draft.companyContact}
              onChange={(e) => setField('companyContact', e.target.value)}
            />
          </Field>
          <Field label="Interview date">
            <input
              id="ed-interview-date"
              type="date"
              className="sk-input"
              value={draft.interviewDate}
              onChange={(e) => setField('interviewDate', e.target.value)}
            />
          </Field>
          <Field label="Joining date">
            <input
              id="ed-joining-date"
              type="date"
              className="sk-input"
              value={draft.joiningDate}
              onChange={(e) => setField('joiningDate', e.target.value)}
            />
          </Field>
          <div className="crm-form-span2">
            <Field label="Reject / Leaving Reason">
              <select
                id="ed-reason"
                className="sk-select"
                value={draft.reason}
                onChange={(e) => setField('reason', e.target.value)}
              >
                <option value="">— koi reason nahi —</option>
                {reasonOptions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="crm-form-span2">
            <Field label="Notes">
              <textarea
                id="ed-notes"
                className="sk-textarea"
                rows={3}
                value={draft.notes}
                onChange={(e) => setField('notes', e.target.value)}
              />
            </Field>
          </div>
        </div>
      </form>
      </fieldset>

      {/* Handover History Timeline (Append-only, newest first, color-coded by stage) */}
      <section className="mw-history-sec" aria-label="Handover history">
        <div className="mw-history-sec__hd">
          <h3 className="mw-history-sec__title">
            Handover History ({selectedCandidate.history.length})
          </h3>
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
            Sabse nayi entry upar · Edit nahi hoti
          </span>
        </div>

        <div className="mw-history-list">
          {selectedCandidate.history.map((entry, idx) => {
            const targetMeta = STAGE_MAP[entry.stage];
            const fromMeta = entry.from ? STAGE_MAP[entry.from] : null;
            return (
              <div
                key={`${entry.at}-${idx}`}
                className={`mw-history-item mw-history-item--${targetMeta.tone}`}
              >
                <div className="mw-history-item__top">
                  <StatusTag tone={targetMeta.tone}>
                    {fromMeta ? `${fromMeta.label} → ${targetMeta.label}` : targetMeta.label}
                  </StatusTag>
                  <span className="sk-mono" style={{ fontSize: 11, color: 'var(--muted)' }}>
                    {formatShortDateTime(entry.at)}
                  </span>
                </div>

                <div className="mw-history-item__flow">
                  <CheckCircle2 size={13} />
                  <span>
                    <strong>{entry.by}</strong> → <strong>{entry.to}</strong>
                  </span>
                </div>

                {(entry.client || entry.contact || entry.date || entry.reason) && (
                  <div className="mw-history-item__details">
                    {entry.client && (
                      <span>
                        <Building2 size={12} /> {entry.client}
                      </span>
                    )}
                    {entry.contact && <span>Contact: {entry.contact}</span>}
                    {entry.date && (
                      <span>
                        <Calendar size={12} /> {entry.date}
                      </span>
                    )}
                    {entry.reason && (
                      <StatusTag tone="red">{entry.reason}</StatusTag>
                    )}
                  </div>
                )}

                {entry.note && <p className="mw-history-item__note">{entry.note}</p>}
              </div>
            );
          })}
        </div>
      </section>
    </Drawer>
  );
}
