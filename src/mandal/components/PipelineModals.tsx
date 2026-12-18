import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowRightLeft,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldAlert,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  EmptyState,
  Field,
  Modal,
  SearchWell,
  SegmentedControl,
  StatusTag,
  TactileButton,
  todayIso,
} from '../../kit';
import { useMandal } from '../store/MandalContext';
import type { StageId } from '../types';
import { STAGES, STAGE_MAP, formatShortDateTime } from '../utils';
import { StaffSelect } from './StaffSelect';

export function PipelineModals() {
  const {
    state,
    modal,
    closeModal,
    openModal,
    openCandidate,
    archivedCandidates,
    deletedCandidates,
    tradeSuggestions,
    clientSuggestions,
    contactSuggestions,
    reasonOptions,
    addCandidate,
    handoverCandidate,
    setOrChangePassword,
    softDeleteCandidate,
    restoreCandidate,
    unarchiveCandidate,
    staffMode,
  } = useMandal();

  const tradeListId = useId();
  const clientListId = useId();
  const contactListId = useId();

  // 1. New Candidate state
  const [ncName, setNcName] = useState('');
  const [ncPhone, setNcPhone] = useState('');
  const [ncTrade, setNcTrade] = useState('');
  const [ncRate, setNcRate] = useState('');
  const [ncRecruiter, setNcRecruiter] = useState('Artificial Anant');
  const [ncOwner, setNcOwner] = useState('');
  const [ncNotes, setNcNotes] = useState('');
  const [ncError, setNcError] = useState('');
  const [ncBusy, setNcBusy] = useState(false);
  const ncIdRef = useRef('');

  // 2. Handover state
  const handoverCandidateObj =
    modal?.type === 'handover'
      ? state.candidates.find((c) => c.id === modal.candidateId) ?? null
      : null;
  const [hoStage, setHoStage] = useState<StageId>('visit');
  const [hoBy, setHoBy] = useState('');
  const [hoTo, setHoTo] = useState('');
  const [hoClient, setHoClient] = useState('');
  const [hoContact, setHoContact] = useState('');
  const [hoDate, setHoDate] = useState('');
  const [hoReason, setHoReason] = useState('');
  const [hoNote, setHoNote] = useState('');
  const [hoError, setHoError] = useState('');
  const [hoBusy, setHoBusy] = useState(false);
  const hoFromRef = useRef<StageId>('new');

  // 3. Password modal state
  const [pwOld, setPwOld] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  // 4. Delete modal state
  const deleteCandidateObj =
    modal?.type === 'deleteCandidate'
      ? state.candidates.find((c) => c.id === modal.candidateId) ?? null
      : null;
  const [delPw, setDelPw] = useState('');
  const [delStaff, setDelStaff] = useState(state.activeUser.name);
  const [delError, setDelError] = useState('');
  const [delBusy, setDelBusy] = useState(false);

  // 5. Archive modal state
  const [archQuery, setArchQuery] = useState('');
  const [archStage, setArchStage] = useState<'all' | 'working' | 'rejected'>('all');

  useEffect(() => {
    if (!modal) return;
    if (modal.type === 'newCandidate') {
      // Ek form = ek id: network atakne par dobara dabane se duplicate card nahi banta.
      ncIdRef.current = `cand-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      setNcBusy(false);
      setNcName('');
      setNcPhone('');
      setNcTrade('');
      setNcRate('');
      setNcRecruiter(state.activeUser.name);
      setNcOwner('');
      setNcNotes('');
      setNcError('');
    } else if (modal.type === 'handover' && handoverCandidateObj) {
      const defaultTarget =
        modal.targetStage ??
        STAGE_MAP[handoverCandidateObj.stage].nextStageId ??
        'interview';
      hoFromRef.current = handoverCandidateObj.stage;
      setHoBusy(false);
      setHoStage(defaultTarget);
      const owner = handoverCandidateObj.currentOwner || handoverCandidateObj.recruiter;
      setHoBy(staffMode ? state.activeUser.name : owner);
      // Staff ko har baar soch kar chunna hai ki card ab kiske paas jayega.
      setHoTo(staffMode ? '' : owner);
      setHoClient(handoverCandidateObj.clientCompany || '');
      setHoContact(handoverCandidateObj.companyContact || '');
      setHoDate(
        defaultTarget === 'working'
          ? handoverCandidateObj.joiningDate || todayIso()
          : defaultTarget === 'interview'
            ? handoverCandidateObj.interviewDate || todayIso()
            : '',
      );
      setHoReason(handoverCandidateObj.reason || '');
      setHoNote('');
      setHoError('');
    } else if (modal.type === 'password') {
      setPwOld('');
      setPwNew('');
      setPwConfirm('');
      setPwError('');
      setPwBusy(false);
    } else if (modal.type === 'deleteCandidate') {
      setDelPw('');
      setDelStaff(state.activeUser.name);
      setDelError('');
      setDelBusy(false);
    }
    // Sirf form khulne par bharna hai. Live update aane par likha hua data mitna nahi chahiye.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal]);

  const phoneDigits = ncPhone.replace(/\D/g, '').slice(-10);
  const samePhone =
    phoneDigits.length === 10
      ? state.candidates.find((c) => c.phone.replace(/\D/g, '').slice(-10) === phoneDigits)
      : undefined;

  const handleNewCandidateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (ncBusy) return;
    if (!ncName.trim()) {
      setNcError('Candidate ka naam likhna zaroori hai.');
      return;
    }
    setNcBusy(true);
    setNcError('');
    const res = await addCandidate({
      id: ncIdRef.current,
      name: ncName,
      phone: ncPhone,
      trade: ncTrade,
      rate: ncRate,
      recruiter: ncRecruiter || 'Artificial Anant',
      currentOwner: ncOwner || ncRecruiter || 'Artificial Anant',
      notes: ncNotes,
    });
    setNcBusy(false);
    if (!res.ok) {
      setNcError(res.error);
      return;
    }
    closeModal();
  };

  const handleHandoverSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!handoverCandidateObj || hoBusy) return;
    if (!hoBy.trim()) {
      setHoError('Kisne handover kiya — yeh chuno.');
      return;
    }
    if (!hoTo.trim()) {
      setHoError('Kisko handover kiya — yeh chuno.');
      return;
    }
    if (hoStage === 'interview' && !hoClient.trim()) {
      setHoError('Interview ke liye Client company ka naam zaroori hai.');
      return;
    }

    setHoBusy(true);
    setHoError('');
    const res = await handoverCandidate(handoverCandidateObj.id, {
      expectedStage: hoFromRef.current,
      ...(staffMode ? { expectedOwner: state.activeUser.name } : {}),
      targetStage: hoStage,
      by: hoBy,
      to: hoTo,
      client: hoClient,
      contact: hoContact,
      date: hoStage === 'interview' || hoStage === 'working' ? hoDate : '',
      reason: hoReason,
      note: hoNote,
    });
    setHoBusy(false);
    if (!res.ok) {
      setHoError(res.error);
      // Agli koshish naye stage ko dekh kar hogi (subtitle me dikh raha hai).
      hoFromRef.current = handoverCandidateObj.stage;
      return;
    }
    closeModal();
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPwBusy(true);
    setPwError('');
    const res = await setOrChangePassword({
      oldPassword: pwOld,
      newPassword: pwNew,
      confirmPassword: pwConfirm,
    });
    setPwBusy(false);
    if (!res.ok) {
      setPwError(res.error);
      return;
    }
    closeModal();
  };

  const handleDeleteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!deleteCandidateObj) return;
    setDelBusy(true);
    setDelError('');
    const res = await softDeleteCandidate(deleteCandidateObj.id, {
      password: delPw,
      staffName: delStaff,
    });
    setDelBusy(false);
    if (!res.ok) {
      setDelError(res.error);
      return;
    }
    closeModal();
  };

  const hasPassword = Boolean(state.settings.hasPassword);

  return (
    <>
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

      {/* 1. New Candidate Modal */}
      <Modal
        open={modal?.type === 'newCandidate'}
        onClose={closeModal}
        title="Naya Candidate Add Karo"
        subtitle="Naya card hamesha New Contact stage mein judega"
        icon={<UserPlus size={18} />}
        width={560}
        footer={
          <>
            <TactileButton variant="ghost" onClick={closeModal}>
              Cancel
            </TactileButton>
            <TactileButton
              variant="solid"
              type="submit"
              form="mw-new-cand-form"
              disabled={ncBusy}
            >
              {ncBusy ? 'Save ho raha hai…' : 'Add Candidate'}
            </TactileButton>
          </>
        }
      >
        <form id="mw-new-cand-form" className="crm-form" onSubmit={handleNewCandidateSubmit}>
          {ncError && (
            <div className="mw-alert-banner mw-alert-banner--red">
              <AlertTriangle size={15} /> {ncError}
            </div>
          )}
          {samePhone && (
            <div className="mw-alert-banner mw-alert-banner--amber">
              <AlertTriangle size={15} /> Ye number pehle se hai: {samePhone.name} (
              {samePhone.deleted ? 'Recycle bin' : STAGE_MAP[samePhone.stage].label})
            </div>
          )}
          <div className="crm-form-grid">
            <Field label="Naam (Zaroori)">
              <input
                id="nc-name"
                className="sk-input"
                placeholder="Jaise: Ramesh Kumar"
                value={ncName}
                onChange={(e) => setNcName(e.target.value)}
                autoFocus
                required
              />
            </Field>
            <Field label="Phone">
              <input
                id="nc-phone"
                className="sk-input"
                type="tel"
                placeholder="10 digit mobile number"
                value={ncPhone}
                onChange={(e) => setNcPhone(e.target.value)}
              />
            </Field>
            <Field label="Trade / Kaam">
              <input
                id="nc-trade"
                className="sk-input"
                list={tradeListId}
                placeholder="Welder, Fitter, Helper..."
                value={ncTrade}
                onChange={(e) => setNcTrade(e.target.value)}
              />
            </Field>
            <Field label="Rate / Salary">
              <input
                id="nc-rate"
                className="sk-input"
                placeholder="Jaise: ₹800/din"
                value={ncRate}
                onChange={(e) => setNcRate(e.target.value)}
              />
            </Field>
            <Field label="Recruiter (Contact kisne liya)" asDiv>
              <StaffSelect
                id="nc-recruiter"
                ariaLabel="Recruiter"
                value={ncRecruiter}
                onChange={setNcRecruiter}
              />
            </Field>
            <Field
              label="Abhi kiske paas"
              asDiv
              hint="Khaali chhodne par Recruiter ka naam aayega"
            >
              <StaffSelect
                id="nc-owner"
                ariaLabel="Abhi kiske paas"
                value={ncOwner}
                onChange={setNcOwner}
              />
            </Field>
            <div className="crm-form-span2">
              <Field label="Notes">
                <textarea
                  id="nc-notes"
                  className="sk-textarea"
                  rows={3}
                  placeholder="Kaam ka anubhav, shift preference ya koi aur baat..."
                  value={ncNotes}
                  onChange={(e) => setNcNotes(e.target.value)}
                />
              </Field>
            </div>
          </div>
        </form>
      </Modal>

      {/* 2. Handover / Stage Change Modal */}
      <Modal
        open={modal?.type === 'handover' && Boolean(handoverCandidateObj)}
        onClose={closeModal}
        title="Stage Badlo / Handover Form"
        subtitle={
          handoverCandidateObj
            ? `${handoverCandidateObj.name} · Abhi: ${STAGE_MAP[handoverCandidateObj.stage].label}`
            : ''
        }
        icon={<ArrowRightLeft size={18} />}
        width={580}
        footer={
          <>
            <TactileButton variant="ghost" onClick={closeModal}>
              Cancel
            </TactileButton>
            <TactileButton
              variant="solid"
              type="submit"
              form="mw-handover-form"
              disabled={hoBusy}
            >
              {hoBusy ? 'Save ho raha hai…' : 'Handover Save Karo'}
            </TactileButton>
          </>
        }
      >
        {handoverCandidateObj && (
          <form id="mw-handover-form" className="crm-form" onSubmit={handleHandoverSubmit}>
            {hoError && (
              <div className="mw-alert-banner mw-alert-banner--red">
                <AlertTriangle size={15} /> {hoError}
              </div>
            )}

            <div className="crm-form-grid">
              <div className="crm-form-span2">
                <Field label="Naya Stage (Zaroori)">
                  <select
                    id="ho-stage"
                    className="sk-select"
                    value={hoStage}
                    onChange={(e) => {
                      const next = e.target.value as StageId;
                      setHoStage(next);
                      // Interview aur joining ki date alag hain: stage badalne par sahi wali dikhao.
                      setHoDate(
                        next === 'working'
                          ? handoverCandidateObj.joiningDate || todayIso()
                          : next === 'interview'
                            ? handoverCandidateObj.interviewDate || todayIso()
                            : '',
                      );
                    }}
                  >
                    {STAGES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label} — {st.sub}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <Field label="Kisne handover kiya (Zaroori)" asDiv>
                {staffMode ? (
                  <div className="mw-locked-field">
                    <Lock size={13} aria-hidden="true" />
                    <span>{hoBy}</span>
                  </div>
                ) : (
                  <StaffSelect
                    id="ho-by"
                    ariaLabel="Kisne handover kiya"
                    value={hoBy}
                    onChange={setHoBy}
                    required
                  />
                )}
              </Field>

              <Field label="Kisko handover kiya (Zaroori)" asDiv>
                <StaffSelect
                  id="ho-to"
                  ariaLabel="Kisko handover kiya"
                  value={hoTo}
                  onChange={setHoTo}
                  required
                />
              </Field>

              {(hoStage === 'interview' || hoStage === 'working') && (
                <Field
                  label={
                    hoStage === 'interview'
                      ? 'Client company (Interview ke liye zaroori)'
                      : 'Client company'
                  }
                >
                  <input
                    id="ho-client"
                    className="sk-input"
                    list={clientListId}
                    placeholder="Jaise: Ravi Technoforge"
                    value={hoClient}
                    onChange={(e) => setHoClient(e.target.value)}
                    required={hoStage === 'interview'}
                  />
                </Field>
              )}

              {hoStage === 'interview' && (
                <>
                  <Field label="Company mein kisko bola">
                    <input
                      id="ho-contact"
                      className="sk-input"
                      list={contactListId}
                      placeholder="HR ya Supervisor ka naam"
                      value={hoContact}
                      onChange={(e) => setHoContact(e.target.value)}
                    />
                  </Field>
                  <Field label="Interview date">
                    <input
                      id="ho-interview-date"
                      type="date"
                      className="sk-input"
                      value={hoDate}
                      onChange={(e) => setHoDate(e.target.value)}
                    />
                  </Field>
                </>
              )}

              {hoStage === 'working' && (
                <Field
                  label="Joining date"
                  hint="Khaali ho to aaj ki date save hogi"
                >
                  <input
                    id="ho-join-date"
                    type="date"
                    className="sk-input"
                    value={hoDate}
                    onChange={(e) => setHoDate(e.target.value)}
                  />
                </Field>
              )}

              {hoStage === 'rejected' && (
                <div className="crm-form-span2">
                  <Field label="Reason (Reject / Chhodne ka kaaran)">
                    <select
                      id="ho-reason"
                      className="sk-select"
                      value={hoReason}
                      onChange={(e) => setHoReason(e.target.value)}
                    >
                      <option value="">— reason chuno —</option>
                      {reasonOptions.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              )}

              <div className="crm-form-span2">
                <Field label="Handover Note">
                  <textarea
                    id="ho-note"
                    className="sk-textarea"
                    rows={2}
                    placeholder="Is step ke baare mein koi zaroori baat..."
                    value={hoNote}
                    onChange={(e) => setHoNote(e.target.value)}
                  />
                </Field>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* 3. Delete Password Set / Change Modal */}
      <Modal
        open={modal?.type === 'password'}
        onClose={closeModal}
        title={hasPassword ? 'Password Badlo' : 'Delete Password Set Karo'}
        subtitle="Yahi ek password delete aur Settings dono ke liye chalega"
        icon={<KeyRound size={18} />}
        width={460}
        footer={
            <>
              <TactileButton variant="ghost" onClick={closeModal}>
                Cancel
              </TactileButton>
              <TactileButton
                variant="solid"
                type="submit"
                form="mw-password-form"
                disabled={pwBusy}
              >
                {hasPassword ? 'Password Badlo' : 'Password Set Karo'}
              </TactileButton>
            </>
        }
      >
          <form id="mw-password-form" className="crm-form" onSubmit={handlePasswordSubmit}>
            {pwError && (
              <div className="mw-alert-banner mw-alert-banner--red">
                <AlertTriangle size={15} /> {pwError}
              </div>
            )}
            {hasPassword && (
              <Field label="Purana password">
                <input
                  id="pw-old"
                  type="password"
                  className="sk-input"
                  value={pwOld}
                  onChange={(e) => setPwOld(e.target.value)}
                  required
                />
              </Field>
            )}
            <Field
              label="Naya password (kam se kam 4 akshar)"
            >
              <input
                id="pw-new"
                type="password"
                className="sk-input"
                minLength={4}
                value={pwNew}
                onChange={(e) => setPwNew(e.target.value)}
                required
              />
            </Field>
            <Field label="Naya password dobara daalo">
              <input
                id="pw-confirm"
                type="password"
                className="sk-input"
                minLength={4}
                value={pwConfirm}
                onChange={(e) => setPwConfirm(e.target.value)}
                required
              />
            </Field>
          </form>
      </Modal>

      {/* 4. Soft Delete Confirmation Modal */}
      <Modal
        open={modal?.type === 'deleteCandidate' && Boolean(deleteCandidateObj)}
        onClose={closeModal}
        title="Candidate Record Delete Karo"
        subtitle={
          deleteCandidateObj
            ? `${deleteCandidateObj.name} · Record Recycle bin mein jayega (hamesha ke liye nahi mitega)`
            : ''
        }
        icon={<Trash2 size={18} />}
        width={460}
        footer={
          !hasPassword ? (
            <>
              <TactileButton variant="ghost" onClick={closeModal}>
                Band Karo
              </TactileButton>
              <TactileButton
                variant="solid"
                onClick={() => openModal({ type: 'password' })}
              >
                <KeyRound size={14} /> Pehle Password Set Karo
              </TactileButton>
            </>
          ) : (
            <>
              <TactileButton variant="ghost" onClick={closeModal}>
                Cancel
              </TactileButton>
              <TactileButton
                variant="danger"
                type="submit"
                form="mw-delete-form"
                disabled={delBusy}
              >
                <Trash2 size={14} /> Recycle Bin Mein Bhejo
              </TactileButton>
            </>
          )
        }
      >
        {!hasPassword ? (
          <div className="mw-alert-banner mw-alert-banner--amber">
            <ShieldAlert size={18} />
            <div>
              <strong>Pehle delete password set karo.</strong>
              <div style={{ fontSize: 12.5, marginTop: 4 }}>
                Bina password set kiye koi bhi candidate record delete nahi kiya ja sakta.
              </div>
            </div>
          </div>
        ) : (
          <form id="mw-delete-form" className="crm-form" onSubmit={handleDeleteSubmit}>
            {delError && (
              <div className="mw-alert-banner mw-alert-banner--red">
                <AlertTriangle size={15} /> {delError}
              </div>
            )}
            <Field label="Aapka naam" asDiv>
              <StaffSelect
                id="del-staff"
                ariaLabel="Aapka naam"
                value={delStaff}
                onChange={setDelStaff}
                required
              />
            </Field>
            <Field label="Delete password">
              <input
                id="del-password"
                type="password"
                className="sk-input"
                placeholder="Owner dwara set kiya password daalo"
                value={delPw}
                onChange={(e) => setDelPw(e.target.value)}
                required
                autoFocus
              />
            </Field>
          </form>
        )}
      </Modal>

      {/* 5. Recycle Bin Modal */}
      <Modal
        open={modal?.type === 'recycleBin'}
        onClose={closeModal}
        title={`Recycle bin (${deletedCandidates.length})`}
        subtitle="Yahan se koi bhi card bina password wapas Restore kar sakte ho. Permanent delete option nahi hai."
        icon={<Trash2 size={18} />}
        width={620}
        footer={
          <TactileButton variant="solid" onClick={closeModal}>
            Band Karo
          </TactileButton>
        }
      >
        {deletedCandidates.length === 0 ? (
          <EmptyState
            icon={<Trash2 size={20} />}
            title="Recycle bin khaali hai"
            body="Delete kiye gaye candidates yahan surakshit rehte hain aur kabhi bhi restore ho sakte hain."
          />
        ) : (
          <div className="mw-bin-list">
            {deletedCandidates.map((cand) => {
              const st = STAGE_MAP[cand.stage];
              return (
                <div key={cand.id} className="mw-bin-item">
                  <div className="mw-bin-item__info">
                    <div className="mw-bin-item__top">
                      <span className="mw-bin-item__name">{cand.name}</span>
                      <StatusTag tone={st.tone}>{st.label}</StatusTag>
                      {cand.trade && <StatusTag tone="amber">{cand.trade}</StatusTag>}
                    </div>
                    <div className="mw-bin-item__meta">
                      <span>Delete kiya: <strong>{cand.deletedBy || '—'}</strong></span>
                      <span>·</span>
                      <span>{formatShortDateTime(cand.deletedAt || '')}</span>
                    </div>
                  </div>
                  <TactileButton
                    variant="solid"
                    size="sm"
                    onClick={() => void restoreCandidate(cand.id)}
                  >
                    <RotateCcw size={14} /> Restore
                  </TactileButton>
                </div>
              );
            })}
          </div>
        )}
      </Modal>

      {/* 6. Archive Records Modal (Joined / Working & Rejected) */}
      <Modal
        open={modal?.type === 'archiveBin'}
        onClose={closeModal}
        title={`Archived Records (${archivedCandidates.length})`}
        subtitle="Joined / Working aur Rejected candidates jo board se archive kiye gaye — records hamesha surakshit hain"
        icon={<Archive size={18} />}
        width={680}
        footer={
          <TactileButton variant="solid" onClick={closeModal}>
            Band Karo
          </TactileButton>
        }
      >
        <div className="mw-archive-toolbar">
          <SearchWell
            value={archQuery}
            onChange={setArchQuery}
            placeholder="Naam, phone, company ya trade khojo..."
            style={{ flex: '1 1 220px' }}
          />
          <SegmentedControl<'all' | 'working' | 'rejected'>
            size="sm"
            label="Archive stage filter"
            value={archStage}
            onChange={setArchStage}
            items={[
              { key: 'all', label: 'Sabhi' },
              { key: 'working', label: 'Working' },
              { key: 'rejected', label: 'Rejected' },
            ]}
          />
        </div>

        {(() => {
          const q = archQuery.trim().toLowerCase();
          const list = archivedCandidates.filter((c) => {
            if (archStage !== 'all' && c.stage !== archStage) return false;
            if (!q) return true;
            return (
              c.name.toLowerCase().includes(q) ||
              c.phone.toLowerCase().includes(q) ||
              c.trade.toLowerCase().includes(q) ||
              c.clientCompany.toLowerCase().includes(q) ||
              c.reason.toLowerCase().includes(q)
            );
          });

          if (list.length === 0) {
            return (
              <EmptyState
                icon={<Archive size={20} />}
                title="Koi archived record nahi mila"
                body="Joined / Working ya Rejected card par Archive dabane par woh yahan surakshit save hoga."
              />
            );
          }

          return (
            <div className="mw-bin-list">
              {list.map((cand) => {
                const st = STAGE_MAP[cand.stage];
                return (
                  <div key={cand.id} className="mw-bin-item">
                    <div className="mw-bin-item__info">
                      <div className="mw-bin-item__top">
                        <span className="mw-bin-item__name">{cand.name}</span>
                        <StatusTag tone={st.tone}>{st.label}</StatusTag>
                        {cand.trade && <StatusTag tone="amber">{cand.trade}</StatusTag>}
                        {cand.reason && <StatusTag tone="red">{cand.reason}</StatusTag>}
                      </div>
                      <div className="mw-bin-item__meta">
                        {cand.clientCompany && (
                          <span>
                            Company: <strong>{cand.clientCompany}</strong> ·
                          </span>
                        )}
                        <span>
                          Archive kiya: <strong>{cand.archivedBy || '—'}</strong>
                        </span>
                        <span>·</span>
                        <span>{formatShortDateTime(cand.archivedAt || '')}</span>
                      </div>
                    </div>
                    <div className="mw-archive-item-btns">
                      <TactileButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          closeModal();
                          openCandidate(cand.id);
                        }}
                      >
                        Details
                      </TactileButton>
                      <TactileButton
                        variant="solid"
                        size="sm"
                        onClick={() => void unarchiveCandidate(cand.id)}
                      >
                        <ArchiveRestore size={14} /> Unarchive
                      </TactileButton>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}
      </Modal>
    </>
  );
}
