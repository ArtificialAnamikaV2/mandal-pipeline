import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  Bell,
  Database,
  Download,
  GitBranch,
  LogOut,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  User,
  UserPlus,
  Users,
  Volume2,
} from 'lucide-react';
import {
  AvatarMedallion,
  CardHeader,
  Field,
  MeterBar,
  PageHeader,
  PaperCard,
  StatusTag,
  TactileButton,
  TactileSlider,
  TactileToggle,
  downloadFile,
  playTactileSound,
  toCsv,
  todayIso,
  useSkeuoTheme,
  type CurrencyCode,
  type DeskFinish,
  type InkAccent,
} from '../../kit';
import { useCrm } from '../store/CrmContext';

type SettingsTab =
  | 'profile'
  | 'appearance'
  | 'notifications'
  | 'pipeline'
  | 'team'
  | 'data';

const TAB_ITEMS: Array<{ id: SettingsTab; label: string; icon: typeof User }> = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'pipeline', label: 'Pipeline', icon: GitBranch },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'data', label: 'Data', icon: Database },
];

const DESK_OPTIONS: Array<{
  id: DeskFinish;
  label: string;
  desc: string;
  swatch: string;
}> = [
  {
    id: 'linen',
    label: 'Warm Linen',
    desc: 'Woven daylight desk cloth',
    swatch: 'linear-gradient(135deg, #dad1c0 0%, #c8bda9 100%)',
  },
  {
    id: 'walnut',
    label: 'Walnut Grain',
    desc: 'Oiled study hardwood',
    swatch: 'linear-gradient(135deg, #5d3e2a 0%, #3a2316 100%)',
  },
  {
    id: 'slate',
    label: 'Drafting Slate',
    desc: 'Matte architectural charcoal',
    swatch: 'linear-gradient(135deg, #43494a 0%, #2d3233 100%)',
  },
];

const INK_OPTIONS: Array<{ id: InkAccent; label: string; hex: string }> = [
  { id: 'forest', label: 'Forest', hex: '#2f6b4f' },
  { id: 'navy', label: 'Navy', hex: '#35598f' },
  { id: 'oxblood', label: 'Oxblood', hex: '#8e3a30' },
  { id: 'plum', label: 'Plum', hex: '#6d4a7f' },
  { id: 'tobacco', label: 'Tobacco', hex: '#8a5a2b' },
];

const CURRENCY_OPTIONS: Array<{ code: CurrencyCode; label: string }> = [
  { code: 'USD', label: 'USD ($) — US Dollar' },
  { code: 'EUR', label: 'EUR (€) — Euro' },
  { code: 'GBP', label: 'GBP (£) — British Pound' },
  { code: 'CAD', label: 'CAD (C$) — Canadian Dollar' },
  { code: 'AUD', label: 'AUD (A$) — Australian Dollar' },
  { code: 'PKR', label: 'PKR (Rs) — Pakistani Rupee' },
];

export function SettingsPage() {
  const {
    user,
    team,
    stages,
    deals,
    contacts,
    prefs,
    saveUser,
    inviteMember,
    updateStageProb,
    setPrefs,
    pushToast,
    replayIntro,
    resetDemo,
    exportAllJson,
    signOut,
  } = useCrm();

  const {
    desk,
    accent,
    reducedMotion,
    soundEnabled,
    currency,
    setDesk,
    setAccent,
    setReducedMotion,
    setSoundEnabled,
    setCurrency,
    formatCompactMoney,
  } = useSkeuoTheme();

  const [tab, setTab] = useState<SettingsTab>('profile');

  // Vertical sliding-pill indicator measurement
  const tabNavRef = useRef<HTMLDivElement | null>(null);
  const tabBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ top: number; height: number }>({
    top: 0,
    height: 0,
  });

  const measurePill = useCallback(() => {
    const active = tabBtnRefs.current[tab];
    if (!active) return;
    setPill({ top: active.offsetTop, height: active.offsetHeight });
  }, [tab]);

  useLayoutEffect(() => {
    measurePill();
  }, [measurePill]);

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return undefined;
    const el = tabNavRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(measurePill);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measurePill]);

  // Profile state
  const [name, setName] = useState(user.name);
  const [role, setRole] = useState(user.role);
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone);
  const [userTeam, setUserTeam] = useState(user.team);
  const [location, setLocation] = useState(user.location);
  const [timezone, setTimezone] = useState(user.timezone);

  useEffect(() => {
    setName(user.name);
    setRole(user.role);
    setEmail(user.email);
    setPhone(user.phone);
    setUserTeam(user.team);
    setLocation(user.location);
    setTimezone(user.timezone);
  }, [user]);

  // Invite team member form
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('Account Executive');
  const [inviteQuota, setInviteQuota] = useState('160000');

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    saveUser({
      name: name.trim(),
      role: role.trim(),
      email: email.trim(),
      phone: phone.trim(),
      team: userTeam.trim(),
      location: location.trim(),
      timezone: timezone.trim(),
    });
  };

  const handleInvite = (e: FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim()) return;
    inviteMember({
      name: inviteName.trim(),
      role: inviteRole.trim(),
      quota: Number(inviteQuota) || 160000,
    });
    setInviteName('');
  };

  const handleExportDealsCsv = () => {
    const filename = `folio-deals-${todayIso()}.csv`;
    downloadFile(
      filename,
      toCsv(deals as unknown as Record<string, unknown>[]),
      'text/csv;charset=utf-8',
    );
    pushToast({ title: 'Deals CSV exported', body: filename });
  };

  const handleExportContactsCsv = () => {
    const filename = `folio-contacts-${todayIso()}.csv`;
    downloadFile(
      filename,
      toCsv(contacts as unknown as Record<string, unknown>[]),
      'text/csv;charset=utf-8',
    );
    pushToast({ title: 'Contacts CSV exported', body: filename });
  };

  return (
    <div>
      <PageHeader
        title="Desk & Preferences"
        inkFromWordIndex={2}
        subtitle="Tune your desk finish, ink accent, stage probabilities, team quotas, and backups"
      />

      <div className="set-layout">
        {/* 6-Tab Vertical Sliding-Pill Selector */}
        <nav
          ref={tabNavRef}
          className="set-tabs"
          aria-label="Settings sections"
        >
          {pill.height > 0 && (
            <span
              className="set-tabs__pill"
              aria-hidden="true"
              style={{
                height: pill.height,
                transform: `translateY(${pill.top}px)`,
              }}
            />
          )}

          {TAB_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = tab === item.id;
            return (
              <button
                key={item.id}
                ref={(node) => {
                  tabBtnRefs.current[item.id] = node;
                }}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                className={['set-tab-btn', isActive ? 'is-active' : '']
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => {
                  playTactileSound('tick', soundEnabled);
                  setTab(item.id);
                }}
              >
                <Icon size={15} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Tab Panel */}
        <div>
          {tab === 'profile' && (
            <PaperCard>
              <CardHeader
                icon={<User size={16} />}
                title="Executive Profile & Signature"
                subtitle="Displayed on quotations, deal ownership, and dispatches"
              />
              <form className="crm-form" onSubmit={handleSaveProfile}>
                <div className="crm-form-grid">
                  <Field label="Full Name">
                    <input
                      className="sk-input"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </Field>
                  <Field label="Role / Title">
                    <input
                      className="sk-input"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                    />
                  </Field>
                  <Field label="Email">
                    <input
                      className="sk-input"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </Field>
                  <Field label="Direct Phone">
                    <input
                      className="sk-input"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </Field>
                  <Field label="Territory / Team">
                    <input
                      className="sk-input"
                      value={userTeam}
                      onChange={(e) => setUserTeam(e.target.value)}
                    />
                  </Field>
                  <Field label="Office Location">
                    <input
                      className="sk-input"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                    />
                  </Field>
                  <div className="crm-form-span2">
                    <Field label="Timezone">
                      <input
                        className="sk-input"
                        value={timezone}
                        onChange={(e) => setTimezone(e.target.value)}
                      />
                    </Field>
                  </div>
                </div>

                <div className="set-sig-preview">
                  <div
                    className="sk-mono"
                    style={{
                      fontSize: 10,
                      textTransform: 'uppercase',
                      letterSpacing: '0.08em',
                      color: 'var(--muted)',
                      marginBottom: 4,
                    }}
                  >
                    Live Letterhead Signature Preview
                  </div>
                  <div className="set-sig-preview__hand">
                    {name || 'Signature'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                    {role} · {userTeam}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <TactileButton type="submit" variant="solid">
                    <Save size={14} /> Save profile
                  </TactileButton>
                </div>
              </form>
            </PaperCard>
          )}

          {tab === 'appearance' && (
            <PaperCard>
              <CardHeader
                icon={<Palette size={16} />}
                title="Desk Surface & Tactile Feedback"
                subtitle="Personalize your physical workspace material, ink, sound, and currency"
              />

              <div className="crm-form">
                <Field label="Desk Finish" asDiv>
                  <div className="set-swatch-grid">
                    {DESK_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={[
                          'set-desk-swatch',
                          desk === opt.id ? 'is-active' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => {
                          playTactileSound('click', soundEnabled);
                          setDesk(opt.id);
                        }}
                      >
                        <span
                          className="set-desk-swatch__sample"
                          style={{ background: opt.swatch }}
                        />
                        <strong style={{ fontSize: 13 }}>{opt.label}</strong>
                        <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                          {opt.desc}
                        </span>
                      </button>
                    ))}
                  </div>
                </Field>

                <Field label="Ink Accent" asDiv>
                  <div className="set-ink-row">
                    {INK_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={[
                          'set-ink-pill',
                          accent === opt.id ? 'is-active' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => {
                          playTactileSound('tick', soundEnabled);
                          setAccent(opt.id);
                        }}
                      >
                        <span
                          className="set-ink-dot"
                          style={{ background: opt.hex }}
                        />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </Field>

                <div className="crm-form-grid">
                  <Field label="Display Currency">
                    <select
                      className="sk-select"
                      aria-label="Currency"
                      value={currency}
                      onChange={(e) =>
                        setCurrency(e.target.value as CurrencyCode)
                      }
                    >
                      {CURRENCY_OPTIONS.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Dashboard Entrance" asDiv>
                    <TactileButton onClick={replayIntro}>
                      <Sparkles size={14} /> Replay intro animations
                    </TactileButton>
                  </Field>
                </div>

                <div className="set-toggle-list">
                  <div className="set-toggle-row">
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                        Reduced Motion
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        Disable spring physics and animated counters
                      </div>
                    </div>
                    <TactileToggle
                      on={reducedMotion}
                      onChange={setReducedMotion}
                      label={reducedMotion ? 'Reduced' : 'Full'}
                    />
                  </div>

                  <div className="set-toggle-row">
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                        Desk Sounds (Web Audio)
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        Mechanical click, rubber stamp, paper rustle &amp; chime cues
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <TactileButton
                        size="sm"
                        onClick={() => playTactileSound('stamp', true)}
                      >
                        <Volume2 size={13} /> Test
                      </TactileButton>
                      <TactileToggle
                        on={soundEnabled}
                        onChange={(next) => {
                          setSoundEnabled(next);
                          if (next) playTactileSound('chime', true);
                        }}
                        label={soundEnabled ? 'On' : 'Off'}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </PaperCard>
          )}

          {tab === 'notifications' && (
            <PaperCard>
              <CardHeader
                icon={<Bell size={16} />}
                title="Dispatch & Alert Rules"
                subtitle="Choose which CRM events trigger desk dispatches"
                actions={
                  <TactileButton
                    size="sm"
                    onClick={() =>
                      pushToast({
                        title: 'Sample desk dispatch',
                        body: 'Alder & Finch Global Routing Suite moved to Closed won.',
                      })
                    }
                  >
                    Send test toast
                  </TactileButton>
                }
              />

              <div className="set-toggle-list">
                <div className="set-toggle-row">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                      Deal Won &amp; Milestone Alerts
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      Post a dispatch when deals close or quotes are accepted
                    </div>
                  </div>
                  <TactileToggle
                    on={prefs.notifyDeals}
                    onChange={(v) => setPrefs({ notifyDeals: v })}
                    label={prefs.notifyDeals ? 'Enabled' : 'Muted'}
                  />
                </div>

                <div className="set-toggle-row">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                      Direct Mentions &amp; Replies
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      Alert when a prospect replies in Desk Mail
                    </div>
                  </div>
                  <TactileToggle
                    on={prefs.notifyMentions}
                    onChange={(v) => setPrefs({ notifyMentions: v })}
                    label={prefs.notifyMentions ? 'Enabled' : 'Muted'}
                  />
                </div>

                <div className="set-toggle-row">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                      Due &amp; Overdue Task Reminders
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      Highlight overdue follow-ups on the sidebar badge
                    </div>
                  </div>
                  <TactileToggle
                    on={prefs.notifyTasks}
                    onChange={(v) => setPrefs({ notifyTasks: v })}
                    label={prefs.notifyTasks ? 'Enabled' : 'Muted'}
                  />
                </div>

                <div className="set-toggle-row">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                      Morning Briefing Digest
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      Daily summary of closing deals and calls due
                    </div>
                  </div>
                  <TactileToggle
                    on={prefs.dailyDigest}
                    onChange={(v) => setPrefs({ dailyDigest: v })}
                    label={prefs.dailyDigest ? 'Enabled' : 'Off'}
                  />
                </div>

                <div className="set-toggle-row">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                      Weekly Executive Forecast Rollup
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      Monday morning pipeline &amp; quota pacing report
                    </div>
                  </div>
                  <TactileToggle
                    on={prefs.weeklyReport}
                    onChange={(v) => setPrefs({ weeklyReport: v })}
                    label={prefs.weeklyReport ? 'Enabled' : 'Off'}
                  />
                </div>
              </div>
            </PaperCard>
          )}

          {tab === 'pipeline' && (
            <PaperCard>
              <CardHeader
                icon={<GitBranch size={16} />}
                title="Pipeline Stages & Rotting Threshold"
                subtitle="Configure win probabilities used for weighted forecast calculations"
              />

              <div className="crm-form">
                <Field label="Stage Win Probabilities" asDiv>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {stages.map((st) => {
                      const locked = st.id === 'won' || st.id === 'lost';
                      return (
                        <div key={st.id} className="set-stage-row">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <StatusTag tone={st.tone}>{st.label}</StatusTag>
                          </div>
                          <TactileSlider
                            label={`${st.label} probability`}
                            min={0}
                            max={100}
                            value={st.prob}
                            onChange={(val) => {
                              if (!locked) updateStageProb(st.id, val);
                            }}
                          />
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <input
                              type="number"
                              className="sk-input"
                              style={{ height: 30, textAlign: 'right' }}
                              min={0}
                              max={100}
                              disabled={locked}
                              aria-label={`${st.label} probability input`}
                              value={st.prob}
                              onChange={(e) =>
                                updateStageProb(st.id, Number(e.target.value))
                              }
                            />
                            <span className="sk-mono" style={{ fontSize: 12 }}>%</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Field>

                <Field
                  label={`Deal Rotting Threshold (${prefs.rottingDays} days)`}
                  asDiv
                  hint="Open deals older than this threshold show an aging flame indicator on the Corkboard."
                >
                  <TactileSlider
                    label="Deal rotting days"
                    min={3}
                    max={45}
                    value={prefs.rottingDays}
                    onChange={(v) => setPrefs({ rottingDays: v })}
                  />
                </Field>

                <div className="crm-form-grid">
                  <Field label="Week Starts On">
                    <select
                      className="sk-select"
                      value={prefs.weekStart}
                      onChange={(e) =>
                        setPrefs({
                          weekStart: e.target.value as 'Monday' | 'Sunday',
                        })
                      }
                    >
                      <option value="Monday">Monday</option>
                      <option value="Sunday">Sunday</option>
                    </select>
                  </Field>

                  <Field label="Fiscal Year Start">
                    <select
                      className="sk-select"
                      value={prefs.fiscalStart}
                      onChange={(e) => setPrefs({ fiscalStart: e.target.value })}
                    >
                      <option value="January">January</option>
                      <option value="April">April</option>
                      <option value="July">July</option>
                      <option value="October">October</option>
                    </select>
                  </Field>
                </div>

                <div className="set-toggle-row">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                      Auto-Assign Inbound Leads
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      Round-robin new inbound contacts across active AEs
                    </div>
                  </div>
                  <TactileToggle
                    on={prefs.autoAssign}
                    onChange={(v) => setPrefs({ autoAssign: v })}
                    label={prefs.autoAssign ? 'Enabled' : 'Manual'}
                  />
                </div>
              </div>
            </PaperCard>
          )}

          {tab === 'team' && (
            <PaperCard>
              <CardHeader
                icon={<Users size={16} />}
                title="Revenue Team & Quotas"
                subtitle={`${team.length} active seats · Invite representatives to your Folio workspace`}
              />

              <div className="crm-form">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {team.map((member, idx) => {
                    const pct =
                      member.quota > 0
                        ? Math.round((member.won / member.quota) * 100)
                        : 0;
                    return (
                      <div key={member.id} className="rep-leader-row">
                        <div className="rep-leader-row__top">
                          <div className="rep-leader-row__who">
                            <AvatarMedallion name={member.name} size={32} />
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                                {member.name}
                              </div>
                              <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                                {member.role} · {member.calls} calls · {member.meetings} meetings
                              </div>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <div className="sk-mono" style={{ fontWeight: 700 }}>
                              {formatCompactMoney(member.won)} /{' '}
                              {formatCompactMoney(member.quota)}
                            </div>
                            <div className="sk-mono" style={{ fontSize: 11, color: 'var(--accent)' }}>
                              {pct}% attained
                            </div>
                          </div>
                        </div>
                        <MeterBar
                          value={Math.min(100, pct)}
                          tone={pct >= 80 ? 'green' : 'amber'}
                          size="sm"
                          index={idx}
                          label={`${member.name} quota`}
                        />
                      </div>
                    );
                  })}
                </div>

                <form
                  onSubmit={handleInvite}
                  style={{
                    paddingTop: 14,
                    borderTop: '1px dashed var(--hair)',
                  }}
                >
                  <div
                    className="sk-serif"
                    style={{ fontWeight: 700, fontSize: 15, marginBottom: 10 }}
                  >
                    Invite Team Member
                  </div>
                  <div className="crm-form-grid">
                    <Field label="Full Name">
                      <input
                        className="sk-input"
                        value={inviteName}
                        onChange={(e) => setInviteName(e.target.value)}
                        placeholder="e.g. Nadia Kapoor"
                      />
                    </Field>
                    <Field label="Role">
                      <input
                        className="sk-input"
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value)}
                      />
                    </Field>
                    <Field label="Quarterly Quota">
                      <input
                        className="sk-input"
                        type="number"
                        min={25000}
                        step={5000}
                        value={inviteQuota}
                        onChange={(e) => setInviteQuota(e.target.value)}
                      />
                    </Field>
                    <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                      <TactileButton type="submit" variant="solid" block>
                        <UserPlus size={14} /> Send invite
                      </TactileButton>
                    </div>
                  </div>
                </form>
              </div>
            </PaperCard>
          )}

          {tab === 'data' && (
            <PaperCard>
              <CardHeader
                icon={<Database size={16} />}
                title="Data Export, Reset & Session"
                subtitle="All workspace edits persist automatically in localStorage"
              />

              <div className="set-toggle-list">
                <div className="set-toggle-row">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                      Full Workspace Backup (JSON)
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      Download deals, contacts, companies, tasks, events, threads, and quotes
                    </div>
                  </div>
                  <TactileButton onClick={exportAllJson}>
                    <Download size={14} /> Export JSON
                  </TactileButton>
                </div>

                <div className="set-toggle-row">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                      Spreadsheet Exports (CSV)
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      Export deals ledger or contact rolodex for external analysis
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <TactileButton size="sm" onClick={handleExportDealsCsv}>
                      Deals CSV
                    </TactileButton>
                    <TactileButton size="sm" onClick={handleExportContactsCsv}>
                      Contacts CSV
                    </TactileButton>
                  </div>
                </div>

                <div className="set-toggle-row">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                      Restore Demo Workspace
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      Reset all records back to the curated Folio sample dataset
                    </div>
                  </div>
                  <TactileButton variant="brass" onClick={resetDemo}>
                    <RotateCcw size={14} /> Restore demo data
                  </TactileButton>
                </div>

                <div className="set-toggle-row">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                      Lock &amp; Sign Out
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      Lock the desk behind the Folio medallion lock screen
                    </div>
                  </div>
                  <TactileButton variant="danger" onClick={signOut}>
                    <LogOut size={14} /> Sign out
                  </TactileButton>
                </div>
              </div>
            </PaperCard>
          )}
        </div>
      </div>
    </div>
  );
}
