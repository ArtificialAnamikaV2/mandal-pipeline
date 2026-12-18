import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Building2,
  Copy,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Settings,
  Tag,
  Unlock,
  Users,
  Webhook,
  Wrench,
  X,
} from 'lucide-react';
import {
  CardHeader,
  Field,
  PageHeader,
  PaperCard,
  StatusTag,
  TactileButton,
} from '../../kit';
import { DatabaseCard } from '../components/DatabaseCard';
import { StaffPinCard } from '../components/StaffPinCard';
import { useMandal } from '../store/MandalContext';
import {
  DEFAULT_STAFF_NAMES,
  formatShortDateTime,
} from '../utils';

export function SettingsPage() {
  const {
    state,
    allStaffNames,
    clientSuggestions,
    tradeSuggestions,
    reasonOptions,
    customClients,
    customTrades,
    customReasons,
    autoRefreshMinutes,
    lastRefreshedAt,
    refreshBoard,
    settingsToken,
    unlockSettings,
    lockSettings,
    setAutoRefreshMinutes,
    addListItem,
    removeListItem,
    addStaffName,
    removeStaffMember,
    openModal,
    pushToast,
  } = useMandal();

  const [pwInput, setPwInput] = useState('');
  const [pwError, setPwError] = useState('');
  const [checking, setChecking] = useState(false);

  const [clientDraft, setClientDraft] = useState('');
  const [tradeDraft, setTradeDraft] = useState('');
  const [staffDraft, setStaffDraft] = useState('');
  const [reasonDraft, setReasonDraft] = useState('');

  // Page chhodte hi Settings wapas lock.
  useEffect(() => lockSettings, [lockSettings]);

  const handleUnlock = async (e: FormEvent) => {
    e.preventDefault();
    setChecking(true);
    setPwError('');
    const res = await unlockSettings(pwInput);
    setChecking(false);
    if (!res.ok) setPwError(res.error);
    else setPwInput('');
  };

  if (!settingsToken) {
    return (
      <div>
        <PageHeader
          title="Board Settings"
          inkFromWordIndex={1}
          subtitle="Client companies, trades, staff, auto-refresh aur MySQL settings password se surakshit hain"
        />

        <div className="mw-settings-gate">
          <PaperCard screwed className="crm-lock-card">
            <div className="crm-lock-card__coin">
              <div className="mw-lock-badge">
                <Lock size={26} />
              </div>
            </div>
            <h2 className="crm-lock-card__title" style={{ fontSize: 22 }}>
              Settings Locked
            </h2>
            <p className="crm-lock-card__sub">Wahi password daalo jo delete ke liye hai.</p>

            <form className="crm-form" onSubmit={(e) => void handleUnlock(e)}>
              {pwError && (
                <div className="mw-alert-banner mw-alert-banner--red" role="alert">
                  <AlertTriangle size={15} /> {pwError}
                </div>
              )}
              <Field label="Delete / Settings Password">
                <input
                  id="settings-unlock-pw"
                  type="password"
                  className="sk-input"
                  placeholder="Password daalo..."
                  value={pwInput}
                  onChange={(e) => setPwInput(e.target.value)}
                  autoFocus
                  required
                />
              </Field>
              <TactileButton variant="brass" size="lg" block type="submit" disabled={checking}>
                <Unlock size={16} /> Settings Unlock Karo
              </TactileButton>
            </form>
          </PaperCard>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Board Settings"
        inkFromWordIndex={1}
        subtitle="Yahan se jode gaye Client Companies, Trades, Staff aur Reasons poore board ke dropdowns mein aate hain"
        actions={
          <div className="mw-header-actions">
            <TactileButton
              variant="ghost"
              size="sm"
              onClick={() => openModal({ type: 'password' })}
            >
              <KeyRound size={14} /> Password badlo
            </TactileButton>
            <TactileButton
              variant="solid"
              size="sm"
              onClick={lockSettings}
            >
              <Lock size={14} /> Lock Settings
            </TactileButton>
          </div>
        }
      />

      {/* Auto Refresh Card */}
      <PaperCard style={{ marginBottom: 16 }}>
        <CardHeader
          icon={<RefreshCw size={15} />}
          title="Auto-Refresh Schedule"
          subtitle={
            autoRefreshMinutes > 0
              ? `Badlaav turant live dikhte hain. Iske alawa har ${autoRefreshMinutes} minute me dashboard database se poora refresh hota hai`
              : 'Auto-refresh band hai. Badlaav phir bhi turant live dikhte hain'
          }
          actions={
            <TactileButton
              size="sm"
              variant="ghost"
              onClick={() => void refreshBoard()}
            >
              <RefreshCw size={13} /> Abhi Refresh Karo
            </TactileButton>
          }
        />
        <div className="mw-refresh-row">
          <div className="mw-refresh-controls">
            {[
              { label: '15 min (Default)', mins: 15 },
              { label: '5 min', mins: 5 },
              { label: '30 min', mins: 30 },
              { label: 'Band (Off)', mins: 0 },
            ].map((opt) => (
              <TactileButton
                key={opt.mins}
                size="sm"
                variant={autoRefreshMinutes === opt.mins ? 'solid' : 'ghost'}
                onClick={() => void setAutoRefreshMinutes(opt.mins)}
              >
                {opt.label}
              </TactileButton>
            ))}
          </div>
          <span className="sk-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
            Last refresh: {formatShortDateTime(lastRefreshedAt)}
          </span>
        </div>
      </PaperCard>

      <StaffPinCard />
      <DatabaseCard />

      {/* 4 Dropdown Managers Grid */}
      <div className="mw-settings-grid">
        {/* 1. Client Companies */}
        <PaperCard>
          <CardHeader
            icon={<Building2 size={15} />}
            title="Client Companies"
            subtitle="Interview & Working handover suggestions"
          />
          <form
            className="mw-settings-add-row"
            onSubmit={(e) => {
              e.preventDefault();
              void addListItem('clients', clientDraft).then((ok) => ok && setClientDraft(''));
            }}
          >
            <input
              className="sk-input"
              placeholder="Nayi client company likho..."
              value={clientDraft}
              onChange={(e) => setClientDraft(e.target.value)}
            />
            <TactileButton
              variant="solid"
              size="sm"
              type="submit"
              disabled={!clientDraft.trim()}
            >
              <Plus size={14} /> Add
            </TactileButton>
          </form>
          <div className="mw-tag-pool">
            {clientSuggestions.map((co) => {
              const isCustom = customClients.some(
                (c) => c.toLowerCase() === co.toLowerCase(),
              );
              return (
                <span key={co} className="mw-pool-item">
                  <span>{co}</span>
                  {isCustom && (
                    <button
                      type="button"
                      className="mw-pool-remove"
                      aria-label={`Remove client ${co}`}
                      onClick={() => void removeListItem('clients', co)}
                    >
                      <X size={12} />
                    </button>
                  )}
                </span>
              );
            })}
          </div>
        </PaperCard>

        {/* 2. Trades / Kaam */}
        <PaperCard>
          <CardHeader
            icon={<Wrench size={15} />}
            title="Trades / Kaam"
            subtitle="New Candidate & Edit form trade suggestions"
          />
          <form
            className="mw-settings-add-row"
            onSubmit={(e) => {
              e.preventDefault();
              void addListItem('trades', tradeDraft).then((ok) => ok && setTradeDraft(''));
            }}
          >
            <input
              className="sk-input"
              placeholder="Naya trade likho (jaise: Crane Operator)..."
              value={tradeDraft}
              onChange={(e) => setTradeDraft(e.target.value)}
            />
            <TactileButton
              variant="solid"
              size="sm"
              type="submit"
              disabled={!tradeDraft.trim()}
            >
              <Plus size={14} /> Add
            </TactileButton>
          </form>
          <div className="mw-tag-pool">
            {tradeSuggestions.map((tr) => {
              const isCustom = customTrades.some(
                (t) => t.toLowerCase() === tr.toLowerCase(),
              );
              return (
                <span key={tr} className="mw-pool-item">
                  <span>{tr}</span>
                  {isCustom && (
                    <button
                      type="button"
                      className="mw-pool-remove"
                      aria-label={`Remove trade ${tr}`}
                      onClick={() => void removeListItem('trades', tr)}
                    >
                      <X size={12} />
                    </button>
                  )}
                </span>
              );
            })}
          </div>
        </PaperCard>

        {/* 3. Shared Staff Names */}
        <PaperCard>
          <CardHeader
            icon={<Users size={15} />}
            title="Staff Name List"
            subtitle="Recruiter, Owner, Handover aur Delete dropdowns"
          />
          <form
            className="mw-settings-add-row"
            onSubmit={(e) => {
              e.preventDefault();
              void addStaffName(staffDraft).then((added) => added && setStaffDraft(''));
            }}
          >
            <input
              className="sk-input"
              placeholder="Naya staff naam likho..."
              value={staffDraft}
              onChange={(e) => setStaffDraft(e.target.value)}
            />
            <TactileButton
              variant="solid"
              size="sm"
              type="submit"
              disabled={!staffDraft.trim()}
            >
              <Plus size={14} /> Add
            </TactileButton>
          </form>
          <div className="mw-tag-pool">
            {allStaffNames.map((st) => {
              const isDefault = DEFAULT_STAFF_NAMES.some(
                (d) => d.toLowerCase() === st.toLowerCase(),
              );
              const isInStaffStore = state.settings.staff.some(
                (s) => s.name.toLowerCase() === st.toLowerCase(),
              );
              return (
                <span key={st} className="mw-pool-item">
                  <span>{st}</span>
                  {isDefault && <StatusTag tone="green">Default</StatusTag>}
                  {!isDefault && isInStaffStore && (
                    <button
                      type="button"
                      className="mw-pool-remove"
                      aria-label={`Remove staff ${st}`}
                      onClick={() => void removeStaffMember(st)}
                    >
                      <X size={12} />
                    </button>
                  )}
                </span>
              );
            })}
          </div>
        </PaperCard>

        {/* 4. Reject / Leaving Reasons */}
        <PaperCard>
          <CardHeader
            icon={<Tag size={15} />}
            title="Reject / Leaving Reasons"
            subtitle="Rejected handover aur Drawer dropdown options"
          />
          <form
            className="mw-settings-add-row"
            onSubmit={(e) => {
              e.preventDefault();
              void addListItem('reasons', reasonDraft).then((ok) => ok && setReasonDraft(''));
            }}
          >
            <input
              className="sk-input"
              placeholder="Naya reason likho..."
              value={reasonDraft}
              onChange={(e) => setReasonDraft(e.target.value)}
            />
            <TactileButton
              variant="solid"
              size="sm"
              type="submit"
              disabled={!reasonDraft.trim()}
            >
              <Plus size={14} /> Add
            </TactileButton>
          </form>
          <div className="mw-tag-pool">
            {reasonOptions.map((rs) => {
              const isCustom = customReasons.some(
                (r) => r.toLowerCase() === rs.toLowerCase(),
              );
              return (
                <span key={rs} className="mw-pool-item">
                  <span>{rs}</span>
                  {isCustom && (
                    <button
                      type="button"
                      className="mw-pool-remove"
                      aria-label={`Remove reason ${rs}`}
                      onClick={() => void removeListItem('reasons', rs)}
                    >
                      <X size={12} />
                    </button>
                  )}
                </span>
              );
            })}
          </div>
        </PaperCard>
      </div>

      <div style={{ marginTop: 12, fontSize: 12, color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
        <Settings size={13} />
        <span>
          Default items ya cards par use ho rahe items surakshit rehte hain; naye jode gaye custom items ko yahan se X dabakar hata sakte ho.
        </span>
      </div>

      {/* Webhook / API Endpoint Card */}
      <PaperCard style={{ marginTop: 16 }}>
        <CardHeader
          icon={<Webhook size={15} />}
          title="New Contact POST API Endpoint"
          subtitle="Koi bhi app, WhatsApp bot ya form is endpoint par POST request bhejkar seedha New Contact add kar sakta hai"
          actions={
            <TactileButton
              size="sm"
              variant="ghost"
              onClick={() => {
                const origin =
                  typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
                const cmd = `curl -X POST "${origin}/api/contacts" -H "Content-Type: application/json" -d '{"name":"Raju Patel","number":"9876543210","kisneBheja":"Artificial Anant","kiskoHandoverKiya":"Artificial Anant"}'`;
                // http:// par browser clipboard nahi deta, tab neeche likha URL haath se copy karna hoga.
                if (!navigator.clipboard) {
                  pushToast('Copy nahi hua', 'Neeche diya URL aur JSON haath se copy karo.', 'amber');
                  return;
                }
                navigator.clipboard.writeText(cmd).then(
                  () => pushToast('cURL copy ho gaya', `${origin}/api/contacts`, 'green'),
                  () => pushToast('Copy nahi hua', 'Browser ne copy rok diya.', 'amber'),
                );
              }}
            >
              <Copy size={13} /> Copy cURL
            </TactileButton>
          }
        />
        <div className="mw-api-doc">
          <div className="mw-api-url sk-mono">
            <strong>POST</strong> {typeof window !== 'undefined' ? window.location.origin : ''}/api/contacts
            <span style={{ color: 'var(--muted)', marginLeft: 8 }}>(alias: /api/new-contact)</span>
          </div>
          <pre className="mw-api-json sk-mono">{`{
  "name": "Raju Patel",
  "number": "9876543210",
  "kisneBheja": "Artificial Anant",
  "kiskoHandoverKiya": "Artificial Anant",
  "trade": "Welder"
}`}</pre>
        </div>
      </PaperCard>
    </div>
  );
}
