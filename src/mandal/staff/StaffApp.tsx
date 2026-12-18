import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, History, ListTodo, Users } from 'lucide-react';
import {
  AvatarMedallion,
  EmptyState,
  KpiCard,
  PaperCard,
  SearchWell,
  SegmentedControl,
  SkeuoThemeProvider,
  TactileButton,
  ToastContainer,
  playTactileSound,
  todayIso,
  useSkeuoTheme,
} from '../../kit';
import '../../crm/crm.css';
import '../../crm/styles/pages-a.css';
import '../mandal.css';
import './staff.css';
import mandalLogo from '../assets/mandal-logo.png';
import { CandidateDrawer } from '../components/CandidateDrawer';
import { PipelineModals } from '../components/PipelineModals';
import { SetupGate } from '../components/SetupGate';
import { MandalProvider, useMandal } from '../store/MandalContext';
import type { Candidate } from '../types';
import { localDateOf } from '../utils';
import { StaffCard } from './StaffCard';
import { StaffHistory } from './StaffHistory';
import { buildStaffEvents, sameName, sectionsFor } from './staffData';

const ME_KEY = 'mandal_staff_me';

function readMe(): string {
  try {
    return window.localStorage.getItem(ME_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

function StaffWorkspace() {
  const { loaded, loadError, syncStatus, switchActiveUser, toasts, dismissToast } = useMandal();
  const [me, setMe] = useState(readMe);

  useEffect(() => {
    document.title = 'Mandal Staff';
  }, []);

  // Handover aur edit isi naam se save hote hain.
  useEffect(() => {
    if (me) switchActiveUser(me);
  }, [me, switchActiveUser]);

  const choose = (name: string) => {
    setMe(name);
    try {
      if (name) window.localStorage.setItem(ME_KEY, name);
      else window.localStorage.removeItem(ME_KEY);
    } catch {
      // Storage band ho to naam sirf is tab me rahega.
    }
  };

  return (
    <div className="st-page">
      {!loaded ? (
        <div className="mw-loading" role="status">
          {loadError || 'Data aa raha hai…'}
        </div>
      ) : !me ? (
        <PickName onPick={choose} />
      ) : (
        <>
          <header className="st-top">
            <img src={mandalLogo} alt="" className="st-top__logo" />
            <div className="st-top__title">
              <strong>Mandal Staff</strong>
              <span className={`mw-sync-note${syncStatus === 'live' ? '' : ' is-down'}`}>
                {syncStatus === 'live' ? '● Live' : syncStatus === 'connecting' ? 'Jud raha hai…' : 'Live nahi'}
              </span>
            </div>
            <button type="button" className="st-top__me" onClick={() => choose('')} title="Naam badlo">
              <AvatarMedallion name={me} size={32} />
              <span>
                <strong>{me}</strong>
                <small>Naam badlo</small>
              </span>
            </button>
          </header>
          {(loadError || syncStatus === 'offline') && (
            <div className="mw-alert-banner mw-alert-banner--red mw-offline-bar" role="alert">
              <AlertTriangle size={16} />
              <span>{loadError || 'Live connection nahi hai. Dobara jud raha hai…'}</span>
            </div>
          )}
          <StaffDesk key={me} me={me} />
        </>
      )}
      <CandidateDrawer />
      <PipelineModals />
      <ToastContainer items={toasts} onDismiss={dismissToast} />
    </div>
  );
}

function PickName({ onPick }: { onPick: (name: string) => void }) {
  const { allStaffNames, activeCandidates } = useMandal();
  const [query, setQuery] = useState('');
  const shown = allStaffNames.filter((n) => n.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <main className="crm-lock-screen mw-setup">
      <PaperCard className="crm-lock-card mw-setup-card">
        <img src={mandalLogo} alt="Mandal WorkForce" className="mw-setup-logo" />
        <h1 className="crm-lock-card__title">Aap kaun ho?</h1>
        <p className="crm-lock-card__sub">
          Apna naam chuno. Is phone ya computer par agli baar seedha aapka kaam khulega.
        </p>
        {allStaffNames.length > 8 && (
          <SearchWell value={query} onChange={setQuery} placeholder="Naam khojo..." />
        )}
        <div className="st-names">
          {shown.map((name) => {
            const count = activeCandidates.filter(
              (c) => c.stage !== 'rejected' && sameName(c.currentOwner, name),
            ).length;
            return (
              <button key={name} type="button" className="st-name" onClick={() => onPick(name)}>
                <AvatarMedallion name={name} size={34} />
                <strong>{name}</strong>
                {count > 0 && <small>{count} card</small>}
              </button>
            );
          })}
        </div>
        <p className="crm-lock-card__sub st-names__help">
          Naam list me nahi hai? Office se main pipeline ki Settings me add karwao.
        </p>
      </PaperCard>
    </main>
  );
}

function StaffDesk({ me }: { me: string }) {
  const { state, activeCandidates, lastRefreshedAt, pushToast } = useMandal();
  const { soundEnabled } = useSkeuoTheme();
  const [tab, setTab] = useState<'work' | 'history'>('work');
  const [query, setQuery] = useState('');
  const [today, setToday] = useState(todayIso);

  // Raat bhar khula reh jaye to bhi subah "aaj" sahi ho.
  useEffect(() => {
    const id = window.setInterval(() => setToday(todayIso()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const sections = useMemo(() => {
    void lastRefreshedAt;
    return sectionsFor(activeCandidates, me, today);
  }, [activeCandidates, me, today, lastRefreshedAt]);

  const doneToday = useMemo(
    () =>
      buildStaffEvents(state.candidates, [], me).filter(
        (e) => e.kind !== 'received' && localDateOf(e.at) === today,
      ).length,
    [me, state.candidates, today],
  );

  // Koi naya card mere paas aaye to turant batao.
  const ownedRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    const mine = activeCandidates.filter((c) => sameName(c.currentOwner, me));
    const before = ownedRef.current;
    ownedRef.current = new Set(mine.map((c) => c.id));
    if (!before) return;
    const arrived = mine.filter(
      (c) => !before.has(c.id) && c.history[0] && !sameName(c.history[0].by, me),
    );
    for (const c of arrived) pushToast(`Naya kaam: ${c.name}`, `${c.history[0].by} ne aapko diya`, 'green');
    if (arrived.length) playTactileSound('chime', soundEnabled);
  }, [activeCandidates, me, pushToast, soundEnabled]);

  const q = query.trim().toLowerCase();
  const match = (c: Candidate) =>
    !q || [c.name, c.phone, c.trade, c.clientCompany].some((v) => v.toLowerCase().includes(q));
  const groups = [
    { id: 'urgent', title: 'Aaj zaroori', list: sections.urgent.filter(match) },
    { id: 'fresh', title: 'Aaj mile', list: sections.fresh.filter(match) },
    { id: 'rest', title: 'Baaki mere paas', list: sections.rest.filter(match) },
    { id: 'working', title: 'Kaam par lage', list: sections.working.filter(match) },
  ].filter((g) => g.list.length > 0);
  const pending = sections.urgent.length + sections.fresh.length + sections.rest.length;

  return (
    <main>
      <div className="st-kpis">
        <KpiCard label="Karna hai" value={pending} icon={<ListTodo size={15} />} />
        <KpiCard label="Aaj zaroori" value={sections.urgent.length} icon={<AlertTriangle size={15} />} />
        <KpiCard label="Aaj aage badhaye" value={doneToday} icon={<CheckCircle2 size={15} />} />
      </div>

      <div className="st-filters">
        <SegmentedControl<'work' | 'history'>
          label="Dashboard"
          value={tab}
          onChange={setTab}
          items={[
            { key: 'work', label: 'Mera kaam', icon: <ListTodo size={14} /> },
            { key: 'history', label: 'History', icon: <History size={14} /> },
          ]}
        />
        {tab === 'work' && pending + sections.working.length > 4 && (
          <SearchWell value={query} onChange={setQuery} placeholder="Naam, phone, company..." />
        )}
      </div>

      {tab === 'history' ? (
        <StaffHistory me={me} />
      ) : groups.length === 0 ? (
        <PaperCard>
          <EmptyState
            icon={<Users size={20} />}
            title={q ? 'Koi card nahi mila' : 'Abhi aapke paas koi kaam nahi'}
            body={
              q ? 'Doosra naam ya number likh kar dekho.' : 'Jaise hi koi aapko candidate handover karega, card yahan apne aap aa jayega.'
            }
            action={
              q ? (
                <TactileButton size="sm" onClick={() => setQuery('')}>
                  Search hatao
                </TactileButton>
              ) : undefined
            }
          />
        </PaperCard>
      ) : (
        groups.map((g) => (
          <section key={g.id}>
            <h2 className={`st-section-title${g.id === 'urgent' ? ' is-urgent' : ''}`}>
              {g.title} <span>{g.list.length}</span>
            </h2>
            <div className="mw-task-grid">
              {g.list.map((c) => (
                <StaffCard key={c.id} candidate={c} today={today} />
              ))}
            </div>
          </section>
        ))
      )}
    </main>
  );
}

export function StaffApp() {
  return (
    <SkeuoThemeProvider>
      <SetupGate staffMode>
        {(recheck) => (
          <MandalProvider onServerLost={recheck} staffMode>
            <StaffWorkspace />
          </MandalProvider>
        )}
      </SetupGate>
    </SkeuoThemeProvider>
  );
}
