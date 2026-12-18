import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRightLeft,
  BarChart3,
  BookOpen,
  Kanban,
  KeyRound,
  Plus,
  Settings,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  AluToolbar,
  CommandPalette,
  DeskShell,
  LeatherSidebar,
  SkeuoThemeProvider,
  ToastContainer,
  type CommandPaletteEntry,
  type MenuItemConfig,
  type NavViewItem,
  type NotificationConfig,
} from '../kit';
import '../crm/crm.css';
import '../crm/styles/pages-a.css';
import mandalLogo from './assets/mandal-logo.png';
import { CandidateDrawer } from './components/CandidateDrawer';
import { LegacyUploadBanner } from './components/LegacyUploadBanner';
import { PipelineModals } from './components/PipelineModals';
import { SetupGate } from './components/SetupGate';
import { ContactRegisterPage } from './pages/ContactRegisterPage';
import { PipelinePage } from './pages/PipelinePage';
import { ReportsTeamPage } from './pages/ReportsTeamPage';
import { SettingsPage } from './pages/SettingsPage';
import { TasksHandoverPage } from './pages/TasksHandoverPage';
import { MandalProvider, useMandal } from './store/MandalContext';
import type { MandalViewId } from './types';
import { STAGE_MAP, computeCandidateAlerts } from './utils';
import './mandal.css';

const NAV_ITEMS: Array<NavViewItem & { id: MandalViewId }> = [
  {
    id: 'pipeline',
    label: 'Pipeline Board',
    group: 'Mandal Desk',
    icon: <Kanban size={16} />,
  },
  {
    id: 'contacts',
    label: 'Contact Register',
    group: 'Mandal Desk',
    icon: <BookOpen size={16} />,
  },
  {
    id: 'tasks',
    label: 'Handover Tasks',
    group: 'Mandal Desk',
    icon: <ArrowRightLeft size={16} />,
  },
  {
    id: 'reports',
    label: 'Dhyan & Reports',
    group: 'Mandal Desk',
    icon: <BarChart3 size={16} />,
  },
  {
    id: 'settings',
    label: 'Settings',
    group: 'Mandal Desk',
    icon: <Settings size={16} />,
  },
];

const SEARCH_PROMPTS = [
  'Candidate naam, phone ya Ravi Technoforge khojo...',
  'Welder, Fitter, Artificial Anant, ya ⌘K dabao...',
  'Try "Recycle bin", "Dhyan & Reports", ya "+ Naya candidate"...',
];

function MandalWorkspace() {
  const {
    state,
    loaded,
    loadError,
    syncStatus,
    allStaffNames,
    activeCandidates,
    archivedCandidates,
    allRecordCandidates,
    deletedCandidates,
    view,
    setView,
    openCandidate,
    openModal,
    paletteOpen,
    setPaletteOpen,
    toasts,
    dismissToast,
    switchActiveUser,
    alertStats,
  } = useMandal();

  const [railMode, setRailMode] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [dismissedNotifIds, setDismissedNotifIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen(!paletteOpen);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paletteOpen, setPaletteOpen]);

  const workingCount = useMemo(
    () => allRecordCandidates.filter((c) => c.stage === 'working').length,
    [allRecordCandidates],
  );
  const workingPct = useMemo(
    () =>
      allRecordCandidates.length > 0
        ? Math.min(100, Math.round((workingCount / allRecordCandidates.length) * 100))
        : 0,
    [workingCount, allRecordCandidates.length],
  );

  const badges = useMemo<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    if (alertStats.totalAlerts > 0) {
      map.pipeline = alertStats.totalAlerts;
      map.reports = alertStats.totalAlerts;
    }
    return map;
  }, [alertStats.totalAlerts]);

  const notifications = useMemo<NotificationConfig[]>(() => {
    const list: NotificationConfig[] = [];
    for (const cand of activeCandidates) {
      const alerts = computeCandidateAlerts(cand);
      if (alerts.length === 0) continue;
      const notifId = `al-${cand.id}`;
      if (dismissedNotifIds.has(notifId)) continue;
      list.push({
        id: notifId,
        title: `${cand.name} · ${alerts.map((a) => a.label).join(', ')}`,
        body: `Abhi kiske paas: ${cand.currentOwner}${cand.clientCompany ? ` · ${cand.clientCompany}` : ''}`,
        at: new Date(cand.updatedAt).getTime() || Date.now(),
        read: false,
        icon: <AlertTriangle size={13} />,
        onClick: () => {
          setView('pipeline');
          openCandidate(cand.id);
        },
      });
    }
    return list;
  }, [activeCandidates, dismissedNotifIds, openCandidate, setView]);

  const quickAddItems = useMemo<MenuItemConfig[]>(
    () => [
      {
        id: 'qa-new-cand',
        label: '+ Naya candidate',
        sub: 'New Contact mein add karo',
        icon: <Plus size={15} />,
        onClick: () => openModal({ type: 'newCandidate' }),
      },
      {
        id: 'qa-archive',
        label: `Archive (${archivedCandidates.length})`,
        sub: 'Working & Rejected archived records',
        icon: <Archive size={15} />,
        onClick: () => openModal({ type: 'archiveBin' }),
      },
      {
        id: 'qa-recycle',
        label: `Recycle bin (${deletedCandidates.length})`,
        sub: 'Deleted cards restore karo',
        icon: <Trash2 size={15} />,
        onClick: () => openModal({ type: 'recycleBin' }),
      },
      {
        id: 'qa-pw',
        label: state.settings.hasPassword
          ? 'Password badlo'
          : 'Delete password set karo',
        sub: 'Delete aur Settings ke liye',
        icon: <KeyRound size={15} />,
        separatorBefore: true,
        onClick: () => openModal({ type: 'password' }),
      },
    ],
    [
      archivedCandidates.length,
      deletedCandidates.length,
      openModal,
      state.settings.hasPassword,
    ],
  );

  const userMenuItems = useMemo<MenuItemConfig[]>(
    () => [
      ...allStaffNames.map((name) => ({
        id: `user-${name}`,
        label: name,
        sub: name === state.activeUser.name ? 'Abhi aap' : 'Is naam se kaam karo',
        icon: <UserCheck size={14} />,
        onClick: () => switchActiveUser(name),
      })),
      {
        id: 'um-reports',
        label: 'Dhyan & Reports Kholo',
        icon: <BarChart3 size={14} />,
        separatorBefore: true,
        onClick: () => setView('reports'),
      },
    ],
    [allStaffNames, setView, state.activeUser.name, switchActiveUser],
  );

  const commandItems = useMemo<CommandPaletteEntry[]>(() => {
    const items: CommandPaletteEntry[] = [
      {
        id: 'nav-pipeline',
        group: 'Pages',
        label: 'Pipeline Board',
        hint: '5-Stage Kanban & List',
        icon: <Kanban size={14} />,
        onSelect: () => setView('pipeline'),
      },
      {
        id: 'nav-contacts',
        group: 'Pages',
        label: 'Contact Register',
        hint: 'Date & Live Status Log',
        icon: <BookOpen size={14} />,
        onSelect: () => setView('contacts'),
      },
      {
        id: 'nav-tasks',
        group: 'Pages',
        label: 'Handover Tasks',
        hint: 'Kiske paas kaunsa candidate hai',
        icon: <ArrowRightLeft size={14} />,
        onSelect: () => setView('tasks'),
      },
      {
        id: 'nav-reports',
        group: 'Pages',
        label: 'Dhyan & Reports',
        hint: 'Follow-ups & Companies',
        icon: <BarChart3 size={14} />,
        onSelect: () => setView('reports'),
      },
      {
        id: 'nav-settings',
        group: 'Pages',
        label: 'Settings (Password Locked)',
        hint: 'Clients, Trades, Staff, Auto-Refresh & MySQL',
        icon: <Settings size={14} />,
        onSelect: () => setView('settings'),
      },
      {
        id: 'act-add-cand',
        group: 'Quick Actions',
        label: '+ Naya candidate',
        hint: 'New Contact',
        icon: <Plus size={14} />,
        onSelect: () => openModal({ type: 'newCandidate' }),
      },
      {
        id: 'act-archive',
        group: 'Quick Actions',
        label: `Archive (${archivedCandidates.length})`,
        hint: 'Archived Working & Rejected',
        icon: <Archive size={14} />,
        onSelect: () => openModal({ type: 'archiveBin' }),
      },
      {
        id: 'act-bin',
        group: 'Quick Actions',
        label: `Recycle bin (${deletedCandidates.length})`,
        hint: 'Restore deleted cards',
        icon: <Trash2 size={14} />,
        onSelect: () => openModal({ type: 'recycleBin' }),
      },
      {
        id: 'act-pw',
        group: 'Quick Actions',
        label: state.settings.hasPassword
          ? 'Password badlo'
          : 'Delete password set karo',
        hint: 'Delete & Settings',
        icon: <KeyRound size={14} />,
        onSelect: () => openModal({ type: 'password' }),
      },
    ];

    for (const c of allRecordCandidates) {
      items.push({
        id: `cand-${c.id}`,
        group: 'Candidates',
        label: c.name,
        hint: `${STAGE_MAP[c.stage].label}${c.archived ? ' · Archived' : ''}${c.trade ? ` · ${c.trade}` : ''}${c.phone ? ` · ${c.phone}` : ''} · Abhi: ${c.currentOwner}`,
        personName: c.name,
        onSelect: () => {
          setView(c.archived ? 'contacts' : 'pipeline');
          openCandidate(c.id);
        },
      });
    }

    return items;
  }, [
    allRecordCandidates,
    archivedCandidates.length,
    deletedCandidates.length,
    openCandidate,
    openModal,
    setView,
    state.settings.hasPassword,
  ]);

  const footerPlate = railMode ? (
    <div className="crm-quota-plate__rail" title={`Working: ${workingCount}`}>
      <UserCheck size={13} />
      <span>{workingCount}</span>
    </div>
  ) : (
    <div className="crm-quota-plate">
      <div className="crm-quota-plate__top">
        <span>Kaam Par (Working)</span>
        <span>{workingPct}%</span>
      </div>
      <div className="crm-quota-plate__val">
        {workingCount}{' '}
        <span style={{ fontSize: 11.5, fontWeight: 500, color: '#cfb388' }}>
          / {allRecordCandidates.length} total
        </span>
      </div>
      <div className="crm-quota-plate__bar">
        <div
          className="crm-quota-plate__fill"
          style={{ width: `${workingPct}%` }}
        />
      </div>
    </div>
  );

  return (
    <>
      <DeskShell
        railMode={railMode}
        mobileNavOpen={mobileNavOpen}
        onCloseMobileNav={() => setMobileNavOpen(false)}
        sidebar={
          <LeatherSidebar
            brandName="Mandal WorkForce"
            brandSub="Shapar (Veraval), Rajkot"
            brandIcon={
              <img
                src={mandalLogo}
                alt="Mandal WorkForce Logo"
                className="mw-sidebar-logo"
              />
            }
            navItems={NAV_ITEMS}
            activeView={view}
            onNavigate={(id) => {
              setView(id as MandalViewId);
              setMobileNavOpen(false);
            }}
            badges={badges}
            collapsed={railMode}
            onToggleCollapse={() => setRailMode((v) => !v)}
            railMode={railMode}
            footerPlate={footerPlate}
          />
        }
        toolbar={
          <AluToolbar
            searchPrompts={SEARCH_PROMPTS}
            onOpenSearch={() => setPaletteOpen(true)}
            onOpenMobileNav={() => setMobileNavOpen(true)}
            quickAddItems={quickAddItems}
            notifications={notifications}
            unreadCount={notifications.length}
            onMarkAllRead={() =>
              setDismissedNotifIds(new Set(notifications.map((n) => n.id)))
            }
            onClearNotifications={() =>
              setDismissedNotifIds(new Set(notifications.map((n) => n.id)))
            }
            user={{
              name: state.activeUser.name,
              role: state.activeUser.title,
              email: 'Mandal WorkForce · Rajkot',
            }}
            userMenuItems={userMenuItems}
          />
        }
      >
        {(loadError || syncStatus === 'offline') && (
          <div className="mw-alert-banner mw-alert-banner--red mw-offline-bar" role="alert">
            <AlertTriangle size={16} />
            <span>
              <strong>Live connection nahi hai.</strong>{' '}
              {loadError || 'Dobara jud raha hai. Tab tak data har 10 second me update hoga.'}
            </span>
          </div>
        )}
        <LegacyUploadBanner />

        {!loaded ? (
          <div className="mw-loading" role="status">
            Database se data aa raha hai…
          </div>
        ) : view === 'pipeline' ? (
          <PipelinePage />
        ) : view === 'contacts' ? (
          <ContactRegisterPage />
        ) : view === 'tasks' ? (
          <TasksHandoverPage />
        ) : view === 'settings' ? (
          <SettingsPage />
        ) : (
          <ReportsTeamPage />
        )}

        <footer className="mw-footer" aria-label="Footer copyright">
          <span>
            © {new Date().getFullYear()} <strong>Mandal WorkForce Pvt Ltd</strong>. All Rights Reserved.
          </span>
          <span className="mw-footer__sep" aria-hidden="true">·</span>
          <span>
            Managed by Chief of Staff <strong>Artificial Anamika</strong> (CEO: Artificial Anant)
          </span>
        </footer>
      </DeskShell>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        items={commandItems}
      />

      {/* Modals drawer ke baad: card se khula form drawer ke upar dikhna chahiye. */}
      <CandidateDrawer />
      <PipelineModals />
      <ToastContainer items={toasts} onDismiss={dismissToast} />
    </>
  );
}

export function App() {
  return (
    <SkeuoThemeProvider>
      <SetupGate>
        {(recheck) => (
          <MandalProvider onServerLost={recheck}>
            <MandalWorkspace />
          </MandalProvider>
        )}
      </SetupGate>
    </SkeuoThemeProvider>
  );
}

export default App;
