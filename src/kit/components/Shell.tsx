import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Menu,
  Plus,
  Search,
} from 'lucide-react';
import type {
  MenuItemConfig,
  NavViewItem,
  NotificationConfig,
} from '../types';
import { useOptionalReducedMotion } from '../ThemeProvider';
import { formatRelativeTimestamp } from '../utils/format';
import { BrandCoin, IconButton, TactileButton } from './Button';
import { AvatarMedallion } from './Display';
import { MenuItem, Popover } from './Overlays';

/* =========================================================================
   LeatherSidebar
   ========================================================================= */
export interface LeatherSidebarProps {
  brandName: string;
  brandSub: string;
  brandIcon?: ReactNode;
  navItems: NavViewItem[];
  activeView: string;
  onNavigate: (id: string) => void;
  badges?: Record<string, number>;
  collapsed: boolean;
  onToggleCollapse: () => void;
  railMode: boolean;
  footerPlate?: ReactNode;
}

export function LeatherSidebar({
  brandName,
  brandSub,
  brandIcon,
  navItems,
  activeView,
  onNavigate,
  badges = {},
  collapsed,
  onToggleCollapse,
  railMode,
  footerPlate,
}: LeatherSidebarProps) {
  const navRef = useRef<HTMLElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ top: number; height: number }>({
    top: 0,
    height: 0,
  });

  const groups = useMemo(() => {
    const ordered: Array<{ group: string; items: NavViewItem[] }> = [];
    const byName = new Map<string, NavViewItem[]>();
    for (const item of navItems) {
      let list = byName.get(item.group);
      if (!list) {
        list = [];
        byName.set(item.group, list);
        ordered.push({ group: item.group, items: list });
      }
      list.push(item);
    }
    return ordered;
  }, [navItems]);

  const measureActive = useCallback(() => {
    const activeBtn = itemRefs.current[activeView];
    if (!activeBtn) {
      setIndicator({ top: 0, height: 0 });
      return;
    }
    const top = activeBtn.offsetTop;
    const height = activeBtn.offsetHeight;
    setIndicator((prev) =>
      prev.top === top && prev.height === height ? prev : { top, height },
    );
  }, [activeView]);

  useLayoutEffect(() => {
    measureActive();
  }, [measureActive, railMode, groups]);

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return undefined;
    const navEl = navRef.current;
    if (!navEl) return undefined;
    const ro = new ResizeObserver(() => {
      measureActive();
    });
    ro.observe(navEl);
    return () => ro.disconnect();
  }, [measureActive]);

  const coinLetter = brandName.trim().charAt(0).toUpperCase() || 'F';

  return (
    <aside
      className={['sk-sidebar', railMode ? 'is-rail' : '']
        .filter(Boolean)
        .join(' ')}
      aria-label="Primary navigation"
    >
      <div className="sk-sidebar__brand">
        {brandIcon ?? <BrandCoin size={railMode ? 34 : 38} letter={coinLetter} />}
        {!railMode && (
          <div className="sk-sidebar__brand-text">
            <h2 className="sk-sidebar__brand-name">{brandName}</h2>
            <p className="sk-sidebar__brand-sub">{brandSub}</p>
          </div>
        )}
        <button
          type="button"
          className="sk-sidebar__collapse-btn"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar to rail'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </div>

      <nav ref={navRef} className="sk-sidebar__nav">
        {indicator.height > 0 && (
          <div
            className="sk-sidebar__indicator"
            aria-hidden="true"
            style={{
              height: indicator.height,
              transform: `translateY(${indicator.top}px)`,
            }}
          />
        )}

        {groups.map(({ group, items }) => (
          <div key={group} className="sk-sidebar__group">
            <div className="sk-sidebar__group-label">{group}</div>
            {items.map((item) => {
              const isActive = item.id === activeView;
              const badgeCount = badges[item.id] ?? 0;

              return (
                <button
                  key={item.id}
                  ref={(node) => {
                    itemRefs.current[item.id] = node;
                  }}
                  type="button"
                  title={railMode ? item.label : undefined}
                  aria-label={railMode ? item.label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  className={[
                    'sk-sidebar__item',
                    isActive ? 'is-active' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => onNavigate(item.id)}
                >
                  <span className="sk-sidebar__item-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  {!railMode && (
                    <span className="sk-sidebar__item-label">{item.label}</span>
                  )}
                  {badgeCount > 0 && (
                    <span className="sk-sidebar__badge">
                      {badgeCount > 99 ? '99+' : badgeCount}
                    </span>
                  )}
                  {railMode && (
                    <span className="sk-sidebar__tip" role="tooltip">
                      {item.label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {footerPlate && <div className="sk-sidebar__footer">{footerPlate}</div>}
    </aside>
  );
}

/* =========================================================================
   AluToolbar
   ========================================================================= */
export interface AluToolbarProps {
  searchPrompts: string[];
  onOpenSearch: () => void;
  onOpenMobileNav: () => void;
  quickAddItems: MenuItemConfig[];
  notifications: NotificationConfig[];
  unreadCount: number;
  onMarkAllRead: () => void;
  onClearNotifications: () => void;
  user: { name: string; role: string; email: string };
  userMenuItems: MenuItemConfig[];
}

function formatClockReadout(date: Date): string {
  const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
  const time = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${weekday} · ${time}`;
}

export function AluToolbar({
  searchPrompts,
  onOpenSearch,
  onOpenMobileNav,
  quickAddItems,
  notifications,
  unreadCount,
  onMarkAllRead,
  onClearNotifications,
  user,
  userMenuItems,
}: AluToolbarProps) {
  const reducedMotion = useOptionalReducedMotion();
  const [promptIndex, setPromptIndex] = useState(0);
  const [typedLen, setTypedLen] = useState(0);
  const [clock, setClock] = useState(() => formatClockReadout(new Date()));
  const [quickOpen, setQuickOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);

  const activePrompt =
    searchPrompts.length > 0
      ? searchPrompts[promptIndex % searchPrompts.length]
      : 'Search deals, contacts, or commands...';

  useEffect(() => {
    if (reducedMotion) {
      setTypedLen(activePrompt.length);
      return;
    }
    setTypedLen(0);
  }, [promptIndex, activePrompt, reducedMotion]);

  useEffect(() => {
    if (reducedMotion) {
      return undefined;
    }
    if (typedLen < activePrompt.length) {
      const t = window.setTimeout(() => {
        setTypedLen((prev) => prev + 1);
      }, 42);
      return () => window.clearTimeout(t);
    }
    const hold = window.setTimeout(() => {
      setPromptIndex((prev) =>
        searchPrompts.length > 1 ? (prev + 1) % searchPrompts.length : 0,
      );
    }, 2600);
    return () => window.clearTimeout(hold);
  }, [typedLen, activePrompt, searchPrompts.length, reducedMotion]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(formatClockReadout(new Date()));
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const displayedPrompt = reducedMotion
    ? activePrompt
    : typedLen > 0
      ? activePrompt.slice(0, typedLen)
      : activePrompt.slice(0, 1);

  return (
    <header className="sk-toolbar">
      <div className="sk-toolbar__left">
        <IconButton
          size="md"
          className="sk-toolbar__menu-btn"
          aria-label="Open navigation menu"
          onClick={onOpenMobileNav}
        >
          <Menu size={17} />
        </IconButton>

        <button
          type="button"
          className="sk-toolbar__search-trigger"
          onClick={onOpenSearch}
          aria-label="Open command palette search"
        >
          <span className="sk-toolbar__search-left">
            <Search size={14} aria-hidden="true" />
            <span className="sk-toolbar__prompt">{displayedPrompt}</span>
          </span>
          <kbd className="sk-toolbar__kbd">⌘K</kbd>
        </button>
      </div>

      <div className="sk-toolbar__right">
        <span className="sk-toolbar__clock" aria-label="Current weekday and time">
          {clock}
        </span>

        <span className="sk-toolbar__groove" aria-hidden="true" />

        {/* Quick-Add Brass Button */}
        <div className="sk-toolbar__anchor">
          <button
            type="button"
            className={['sk-toolbar__add-btn', quickOpen ? 'is-open' : '']
              .filter(Boolean)
              .join(' ')}
            aria-label="Quick add record"
            aria-expanded={quickOpen}
            onClick={() => {
              setQuickOpen((v) => !v);
              setNotifOpen(false);
              setUserOpen(false);
            }}
          >
            <Plus size={17} strokeWidth={2.4} />
          </button>

          <Popover
            open={quickOpen}
            onClose={() => setQuickOpen(false)}
            anchor="right"
          >
            {quickAddItems.map((item) => (
              <Fragment key={item.id}>
                {item.separatorBefore && <div className="sk-menu-sep" />}
                <MenuItem
                  icon={item.icon}
                  sub={item.sub}
                  kbd={item.kbd}
                  tone={item.tone}
                  onClick={() => {
                    setQuickOpen(false);
                    item.onClick();
                  }}
                >
                  {item.label}
                </MenuItem>
              </Fragment>
            ))}
          </Popover>
        </div>

        {/* Notification Bell */}
        <div className="sk-toolbar__anchor">
          <IconButton
            size="md"
            active={notifOpen}
            aria-label={
              unreadCount > 0
                ? `Notifications (${unreadCount} unread)`
                : 'Notifications'
            }
            onClick={() => {
              setNotifOpen((v) => !v);
              setQuickOpen(false);
              setUserOpen(false);
            }}
          >
            <Bell size={16} />
            {unreadCount > 0 && (
              <span className="sk-toolbar__bell-dot" aria-hidden="true" />
            )}
          </IconButton>

          <Popover
            open={notifOpen}
            onClose={() => setNotifOpen(false)}
            anchor="right"
            className="sk-toolbar__notif-pop"
          >
            <div className="sk-toolbar__notif-hd">
              <span className="sk-toolbar__notif-title">
                Desk Dispatches {unreadCount > 0 ? `(${unreadCount})` : ''}
              </span>
              <div className="sk-toolbar__notif-actions">
                {unreadCount > 0 && (
                  <TactileButton
                    size="tiny"
                    variant="ghost"
                    onClick={onMarkAllRead}
                  >
                    Mark read
                  </TactileButton>
                )}
                {notifications.length > 0 && (
                  <TactileButton
                    size="tiny"
                    variant="ghost"
                    onClick={onClearNotifications}
                  >
                    Clear
                  </TactileButton>
                )}
              </div>
            </div>

            <div className="sk-toolbar__notif-list">
              {notifications.length === 0 ? (
                <div className="sk-toolbar__notif-empty">
                  All caught up — no new dispatches.
                </div>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    className={[
                      'sk-toolbar__notif-item',
                      !n.read ? 'is-unread' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => {
                      setNotifOpen(false);
                      n.onClick();
                    }}
                  >
                    <span
                      className="sk-toolbar__notif-icon"
                      aria-hidden="true"
                    >
                      {n.icon}
                    </span>
                    <span className="sk-toolbar__notif-body">
                      <span className="sk-toolbar__notif-item-title">
                        {n.title}
                      </span>
                      <div className="sk-toolbar__notif-item-desc">{n.body}</div>
                    </span>
                    <span className="sk-toolbar__notif-time">
                      {formatRelativeTimestamp(n.at)}
                    </span>
                  </button>
                ))
              )}
            </div>
          </Popover>
        </div>

        <span className="sk-toolbar__groove" aria-hidden="true" />

        {/* User Chip */}
        <div className="sk-toolbar__anchor">
          <button
            type="button"
            className="sk-toolbar__user-btn"
            aria-label="User menu"
            aria-expanded={userOpen}
            onClick={() => {
              setUserOpen((v) => !v);
              setQuickOpen(false);
              setNotifOpen(false);
            }}
          >
            <AvatarMedallion name={user.name} size={26} />
            <span className="sk-toolbar__user-meta">
              <span className="sk-toolbar__user-name">{user.name}</span>
              <span className="sk-toolbar__user-role">{user.role}</span>
            </span>
            <ChevronDown size={13} aria-hidden="true" />
          </button>

          <Popover
            open={userOpen}
            onClose={() => setUserOpen(false)}
            anchor="right"
          >
            <div className="sk-toolbar__user-head">
              <div style={{ fontWeight: 700, fontSize: 13 }}>{user.name}</div>
              <div className="sk-toolbar__user-email">{user.email}</div>
            </div>
            {userMenuItems.map((item) => (
              <Fragment key={item.id}>
                {item.separatorBefore && <div className="sk-menu-sep" />}
                <MenuItem
                  icon={item.icon}
                  sub={item.sub}
                  kbd={item.kbd}
                  tone={item.tone}
                  onClick={() => {
                    setUserOpen(false);
                    item.onClick();
                  }}
                >
                  {item.label}
                </MenuItem>
              </Fragment>
            ))}
          </Popover>
        </div>
      </div>
    </header>
  );
}

/* =========================================================================
   DeskShell
   ========================================================================= */
export interface DeskShellProps {
  sidebar: ReactNode;
  toolbar: ReactNode;
  mobileNavOpen: boolean;
  onCloseMobileNav: () => void;
  railMode: boolean;
  children: ReactNode;
}

export function DeskShell({
  sidebar,
  toolbar,
  mobileNavOpen,
  onCloseMobileNav,
  railMode,
  children,
}: DeskShellProps) {
  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMobileNav();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen, onCloseMobileNav]);

  return (
    <div
      className={[
        'sk-shell',
        railMode ? 'is-rail' : '',
        mobileNavOpen ? 'is-mobile-open' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {mobileNavOpen && (
        <div
          className="sk-shell__mobile-backdrop"
          aria-hidden="true"
          onClick={onCloseMobileNav}
        />
      )}
      <div className="sk-shell__side-wrap sk-no-print">{sidebar}</div>
      <div className="sk-shell__main">
        <div className="sk-no-print">{toolbar}</div>
        <main className="sk-shell__content">{children}</main>
      </div>
    </div>
  );
}
