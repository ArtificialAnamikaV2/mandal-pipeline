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
import { ApiFailure, SIGNED_OUT_EVENT, api, failureText } from '../api';
import { CandidateDrawer } from '../components/CandidateDrawer';
import { PipelineModals } from '../components/PipelineModals';
import { SetupGate } from '../components/SetupGate';
import { MandalProvider, useMandal } from '../store/MandalContext';
import type { Candidate } from '../types';
import { localDateOf } from '../utils';
import { StaffCard } from './StaffCard';
import { StaffHistory } from './StaffHistory';
import { StaffLogin } from './StaffLogin';
import { buildStaffEvents, sameName, sectionsFor } from './staffData';

function StaffWorkspace({ me, onLogout }: { me: string; onLogout: () => void }) {
  const { loaded, loadError, syncStatus, switchActiveUser, toasts, dismissToast } = useMandal();

  // Forms me yahi naam dikhta hai. Save karte waqt server login wala naam hi lagata hai.
  useEffect(() => switchActiveUser(me), [me, switchActiveUser]);

  return (
    <div className="st-page">
      {!loaded ? (
        <div className="mw-loading" role="status">
          {loadError || 'Data aa raha hai…'}
        </div>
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
            <button type="button" className="st-top__me" onClick={onLogout} title="Logout">
              <AvatarMedallion name={me} size={32} />
              <span>
                <strong>{me}</strong>
                <small>Logout</small>
              </span>
            </button>
          </header>
          {(loadError || syncStatus === 'offline') && (
            <div className="mw-alert-banner mw-alert-banner--red mw-offline-bar" role="alert">
              <AlertTriangle size={16} />
              <span>{loadError || 'Live connection nahi hai. Dobara jud raha hai…'}</span>
            </div>
          )}
          <StaffDesk me={me} />
        </>
      )}
      <CandidateDrawer />
      <PipelineModals />
      <ToastContainer items={toasts} onDismiss={dismissToast} />
    </div>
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

/** PIN login ke baad hi data mangwata hai. */
function StaffSession({ recheck }: { recheck: () => void }) {
  // undefined = abhi pata nahi, null = login chahiye
  const [me, setMe] = useState<string | null | undefined>(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    let timer = 0;
    const check = () =>
      api<{ name: string }>('GET', '/api/staff/me')
        .then((res) => setMe(res.name))
        .catch((err: unknown) => {
          if (err instanceof ApiFailure && err.code === 'staff_login') return;
          setError(failureText(err));
          timer = window.setTimeout(check, 3000);
        });
    const onSignedOut = () => setMe(null);
    window.addEventListener(SIGNED_OUT_EVENT, onSignedOut);
    void check();
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(SIGNED_OUT_EVENT, onSignedOut);
    };
  }, []);

  const logout = async () => {
    try {
      await api('POST', '/api/staff/logout');
      setMe(null);
    } catch (err) {
      window.alert(`Logout nahi hua: ${failureText(err)}`);
    }
  };

  if (me === undefined) {
    return (
      <div className="mw-loading" role="status">
        {error || 'Khul raha hai…'}
      </div>
    );
  }
  if (me === null) return <StaffLogin onLogin={setMe} />;
  return (
    <MandalProvider key={me} onServerLost={recheck} staffMode>
      <StaffWorkspace me={me} onLogout={() => void logout()} />
    </MandalProvider>
  );
}

export function StaffApp() {
  useEffect(() => {
    document.title = 'Mandal Staff';
  }, []);
  return (
    <SkeuoThemeProvider>
      <SetupGate staffMode>{(recheck) => <StaffSession recheck={recheck} />}</SetupGate>
    </SkeuoThemeProvider>
  );
}
