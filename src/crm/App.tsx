import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckSquare,
  FileSpreadsheet,
  Flame,
  Inbox,
  Kanban,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Plus,
  RotateCcw,
  Settings,
  Trophy,
  Unlock,
  Users,
} from 'lucide-react';
import {
  AluToolbar,
  AvatarMedallion,
  BrandCoin,
  CommandPalette,
  DeskShell,
  LeatherSidebar,
  PaperCard,
  SkeuoThemeProvider,
  TactileButton,
  ToastContainer,
  diffDaysFromToday,
  useSkeuoTheme,
  type CommandPaletteEntry,
  type MenuItemConfig,
  type NavViewItem,
  type NotificationConfig,
} from '../kit';
import { CompanyDrawer, ContactDrawer, DealDrawer } from './components/DetailDrawers';
import { FormModals } from './components/FormModals';
import { CalendarPage } from './pages/CalendarPage';
import { CompaniesPage } from './pages/CompaniesPage';
import { ContactsPage } from './pages/ContactsPage';
import { DashboardPage } from './pages/DashboardPage';
import { InboxPage } from './pages/InboxPage';
import { KitStudioPage } from './pages/KitStudioPage';
import { PipelinePage } from './pages/PipelinePage';
import { QuotesPage } from './pages/QuotesPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TasksPage } from './pages/TasksPage';
import { CrmProvider, useCrm } from './store/CrmContext';
import type { CrmViewId } from './types';
import './crm.css';
import './styles/pages-a.css';
import './styles/pages-b.css';

const NAV_ITEMS: Array<NavViewItem & { id: CrmViewId }> = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    group: 'Workspace',
    icon: <LayoutDashboard size={16} />,
  },
  {
    id: 'pipeline',
    label: 'Pipeline',
    group: 'Workspace',
    icon: <Kanban size={16} />,
  },
  {
    id: 'inbox',
    label: 'Inbox',
    group: 'Workspace',
    icon: <Inbox size={16} />,
  },
  {
    id: 'tasks',
    label: 'Tasks',
    group: 'Workspace',
    icon: <CheckSquare size={16} />,
  },
  {
    id: 'calendar',
    label: 'Calendar',
    group: 'Workspace',
    icon: <Calendar size={16} />,
  },
  {
    id: 'contacts',
    label: 'Contacts',
    group: 'Business',
    icon: <Users size={16} />,
  },
  {
    id: 'companies',
    label: 'Companies',
    group: 'Business',
    icon: <Building2 size={16} />,
  },
  {
    id: 'quotes',
    label: 'Quotes',
    group: 'Business',
    icon: <FileSpreadsheet size={16} />,
  },
  {
    id: 'reports',
    label: 'Reports',
    group: 'Business',
    icon: <BarChart3 size={16} />,
  },
  {
    id: 'kit-studio',
    label: 'Kit Studio',
    group: 'Desk & Kit',
    icon: <Layers size={16} />,
  },
  {
    id: 'settings',
    label: 'Settings',
    group: 'Desk & Kit',
    icon: <Settings size={16} />,
  },
];

const SEARCH_PROMPTS = [
  'Jump to Alder & Finch, Nora Alvarez, or QT-2025-101...',
  'Search deals, contacts, tasks, or press ⌘K...',
  'Try "New Deal", "Kit Studio", or "Reports"...',
];

function notificationIconFor(iconKey: string): ReactNode {
  switch (iconKey) {
    case 'mail':
      return <Mail size={13} />;
    case 'flame':
      return <Flame size={13} />;
    case 'check':
      return <Check size={13} />;
    case 'trophy':
      return <Trophy size={13} />;
    default:
      return <Bell size={13} />;
  }
}

function CrmWorkspace() {
  const {
    user,
    team,
    deals,
    contacts,
    companies,
    quotes,
    tasks,
    threads,
    notifications,
    signedOut,
    view,
    introKey,
    paletteOpen,
    toasts,
    go,
    openModal,
    openDeal,
    openContact,
    openCompany,
    setPaletteOpen,
    openPalette,
    markAllRead,
    readNote,
    clearNotes,
    dismissToast,
    signOut,
    signIn,
    resetDemo,
  } = useCrm();

  const { formatCompactMoney } = useSkeuoTheme();

  const [railMode, setRailMode] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Global Cmd+K / Ctrl+K shortcut for CommandPalette
  useEffect(() => {
    if (signedOut) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen(!paletteOpen);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [signedOut, paletteOpen, setPaletteOpen]);

  const unreadInboxCount = useMemo(
    () => threads.filter((th) => th.unread).length,
    [threads],
  );

  const overdueTaskCount = useMemo(
    () => tasks.filter((t) => !t.done && diffDaysFromToday(t.due) < 0).length,
    [tasks],
  );

  const badges = useMemo<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    if (unreadInboxCount > 0) map.inbox = unreadInboxCount;
    if (overdueTaskCount > 0) map.tasks = overdueTaskCount;
    return map;
  }, [unreadInboxCount, overdueTaskCount]);

  // Q4 Quota Brass Plaque metrics
  const quotaSummary = useMemo(() => {
    const totalQuota = team.reduce((s, m) => s + m.quota, 0);
    const totalWon = team.reduce((s, m) => s + m.won, 0);
    const pct = totalQuota > 0 ? Math.min(100, Math.round((totalWon / totalQuota) * 100)) : 0;
    return { totalQuota, totalWon, pct };
  }, [team]);

  const quickAddItems = useMemo<MenuItemConfig[]>(
    () => [
      {
        id: 'add-deal',
        label: 'New Deal',
        sub: 'Pin opportunity to pipeline',
        icon: <Briefcase size={15} />,
        onClick: () => openModal('deal'),
      },
      {
        id: 'add-contact',
        label: 'New Contact',
        sub: 'Add executive to Rolodex',
        icon: <Users size={15} />,
        onClick: () => openModal('contact'),
      },
      {
        id: 'add-company',
        label: 'New Company',
        sub: 'File account manila folder',
        icon: <Building2 size={15} />,
        onClick: () => openModal('company'),
      },
      {
        id: 'add-task',
        label: 'New Task',
        sub: 'Jot item on legal pad',
        icon: <CheckSquare size={15} />,
        onClick: () => openModal('task'),
      },
      {
        id: 'add-event',
        label: 'Schedule Event',
        sub: 'Mark desk blotter slot',
        icon: <Calendar size={15} />,
        onClick: () => openModal('event'),
      },
      {
        id: 'add-quote',
        label: 'Draft Quotation',
        sub: 'Prepare letterhead quote',
        icon: <FileSpreadsheet size={15} />,
        separatorBefore: true,
        onClick: () => openModal('quote'),
      },
    ],
    [openModal],
  );

  const userMenuItems = useMemo<MenuItemConfig[]>(
    () => [
      {
        id: 'um-profile',
        label: 'Profile & Desk Settings',
        icon: <Settings size={14} />,
        onClick: () => go('settings'),
      },
      {
        id: 'um-kit',
        label: 'Open Kit Studio',
        icon: <Layers size={14} />,
        onClick: () => go('kit-studio'),
      },
      {
        id: 'um-reset',
        label: 'Restore Demo Data',
        icon: <RotateCcw size={14} />,
        separatorBefore: true,
        onClick: resetDemo,
      },
      {
        id: 'um-signout',
        label: 'Lock Desk & Sign Out',
        icon: <LogOut size={14} />,
        tone: 'danger',
        onClick: signOut,
      },
    ],
    [go, resetDemo, signOut],
  );

  const mappedNotifications = useMemo<NotificationConfig[]>(
    () =>
      notifications.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        at: n.at,
        read: n.read,
        icon: notificationIconFor(n.icon),
        onClick: () => {
          readNote(n.id);
          if (n.targetView) {
            go(n.targetView);
          }
        },
      })),
    [notifications, readNote, go],
  );

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const commandItems = useMemo<CommandPaletteEntry[]>(() => {
    const items: CommandPaletteEntry[] = [];

    for (const nav of NAV_ITEMS) {
      items.push({
        id: `nav-${nav.id}`,
        group: 'Pages',
        label: nav.label,
        hint: nav.group,
        icon: nav.icon,
        onSelect: () => go(nav.id),
      });
    }

    items.push(
      {
        id: 'act-new-deal',
        group: 'Quick Actions',
        label: 'Create New Deal',
        hint: 'Pipeline',
        icon: <Plus size={14} />,
        onSelect: () => openModal('deal'),
      },
      {
        id: 'act-new-task',
        group: 'Quick Actions',
        label: 'Add Legal-Pad Task',
        hint: 'Tasks',
        icon: <Plus size={14} />,
        onSelect: () => openModal('task'),
      },
      {
        id: 'act-new-quote',
        group: 'Quick Actions',
        label: 'Draft New Quotation',
        hint: 'Quotes',
        icon: <Plus size={14} />,
        onSelect: () => openModal('quote'),
      },
    );

    for (const d of deals) {
      items.push({
        id: `deal-${d.id}`,
        group: 'Deals',
        label: d.name,
        hint: `${d.company} · ${formatCompactMoney(d.value)}`,
        crestName: d.company,
        onSelect: () => {
          go('pipeline');
          openDeal(d.id);
        },
      });
    }

    for (const c of contacts) {
      items.push({
        id: `contact-${c.id}`,
        group: 'Contacts',
        label: c.name,
        hint: `${c.title} · ${c.company}`,
        personName: c.name,
        onSelect: () => {
          go('contacts');
          openContact(c.id);
        },
      });
    }

    for (const co of companies) {
      items.push({
        id: `company-${co.id}`,
        group: 'Companies',
        label: co.name,
        hint: `${co.industry} · ${co.tier}`,
        crestName: co.name,
        onSelect: () => {
          go('companies');
          openCompany(co.id);
        },
      });
    }

    for (const q of quotes) {
      items.push({
        id: `quote-${q.id}`,
        group: 'Quotations',
        label: `${q.number} · ${q.company}`,
        hint: q.status,
        icon: <FileSpreadsheet size={14} />,
        onSelect: () => go('quotes', { quoteId: q.id }),
      });
    }

    return items;
  }, [
    deals,
    contacts,
    companies,
    quotes,
    go,
    openModal,
    openDeal,
    openContact,
    openCompany,
    formatCompactMoney,
  ]);

  if (signedOut) {
    return (
      <div className="crm-lock-screen">
        <PaperCard screwed className="crm-lock-card">
          <div className="crm-lock-card__coin">
            <BrandCoin size={62} letter="F" />
          </div>
          <h1 className="crm-lock-card__title">Folio Desk Locked</h1>
          <p className="crm-lock-card__sub">
            Your workspace ledger and quotations are safely stored on this desk.
          </p>
          <div className="crm-lock-card__user">
            <AvatarMedallion name={user.name} size={40} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{user.name}</div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                {user.role} · {user.team}
              </div>
            </div>
            <Lock size={16} color="var(--muted)" style={{ marginLeft: 'auto' }} />
          </div>
          <TactileButton variant="brass" size="lg" block onClick={signIn}>
            <Unlock size={16} /> Unlock Folio Desk
          </TactileButton>
        </PaperCard>
        <ToastContainer items={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  const footerPlate = railMode ? (
    <div className="crm-quota-plate__rail" title={`Q4 Quota: ${quotaSummary.pct}%`}>
      <Trophy size={13} />
      <span>{quotaSummary.pct}%</span>
    </div>
  ) : (
    <div className="crm-quota-plate">
      <div className="crm-quota-plate__top">
        <span>Q4 Team Quota</span>
        <span>{quotaSummary.pct}%</span>
      </div>
      <div className="crm-quota-plate__val">
        {formatCompactMoney(quotaSummary.totalWon)}{' '}
        <span style={{ fontSize: 11.5, fontWeight: 500, color: '#cfb388' }}>
          / {formatCompactMoney(quotaSummary.totalQuota)}
        </span>
      </div>
      <div className="crm-quota-plate__bar">
        <div
          className="crm-quota-plate__fill"
          style={{ width: `${quotaSummary.pct}%` }}
        />
      </div>
    </div>
  );

  const renderActivePage = () => {
    switch (view) {
      case 'dashboard':
        return <DashboardPage key={`dash-${introKey}`} />;
      case 'pipeline':
        return <PipelinePage />;
      case 'inbox':
        return <InboxPage />;
      case 'contacts':
        return <ContactsPage />;
      case 'companies':
        return <CompaniesPage />;
      case 'tasks':
        return <TasksPage />;
      case 'calendar':
        return <CalendarPage />;
      case 'quotes':
        return <QuotesPage />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
      case 'kit-studio':
        return <KitStudioPage />;
    }
  };

  return (
    <>
      <DeskShell
        railMode={railMode}
        mobileNavOpen={mobileNavOpen}
        onCloseMobileNav={() => setMobileNavOpen(false)}
        sidebar={
          <LeatherSidebar
            brandName="Folio"
            brandSub="Enterprise CRM"
            navItems={NAV_ITEMS}
            activeView={view}
            onNavigate={(id) => {
              go(id as CrmViewId);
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
            onOpenSearch={openPalette}
            onOpenMobileNav={() => setMobileNavOpen(true)}
            quickAddItems={quickAddItems}
            notifications={mappedNotifications}
            unreadCount={unreadNotifCount}
            onMarkAllRead={markAllRead}
            onClearNotifications={clearNotes}
            user={user}
            userMenuItems={userMenuItems}
          />
        }
      >
        {renderActivePage()}
      </DeskShell>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        items={commandItems}
      />

      <FormModals />
      <DealDrawer />
      <ContactDrawer />
      <CompanyDrawer />
      <ToastContainer items={toasts} onDismiss={dismissToast} />
    </>
  );
}

export function App() {
  return (
    <SkeuoThemeProvider>
      <CrmProvider>
        <CrmWorkspace />
      </CrmProvider>
    </SkeuoThemeProvider>
  );
}

export default App;
