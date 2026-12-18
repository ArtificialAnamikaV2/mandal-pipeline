import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Command, X } from 'lucide-react';
import type { CommandPaletteEntry, ToastItem } from '../types';
import { IconButton, TactileButton } from './Button';
import { SearchWell } from './Controls';
import { AvatarMedallion, CompanyCrest } from './Display';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  width?: number;
  icon?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  width = 520,
  icon,
  footer,
  children,
}: ModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="sk-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="sk-modal"
        style={{ maxWidth: width }}
      >
        <div className="sk-modal__hd">
          <div className="sk-modal__hd-main">
            {icon && (
              <span className="sk-modal__icon" aria-hidden="true">
                {icon}
              </span>
            )}
            <div>
              <h2 id={titleId} className="sk-modal__title">
                {title}
              </h2>
              {subtitle && <p className="sk-modal__sub">{subtitle}</p>}
            </div>
          </div>
          <IconButton
            size="sm"
            flat
            aria-label="Close modal"
            onClick={onClose}
          >
            <X size={16} />
          </IconButton>
        </div>
        <div className="sk-modal__body">{children}</div>
        {footer && <div className="sk-modal__ft">{footer}</div>}
      </div>
    </div>
  );
}

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  width?: number;
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  width = 520,
  header,
  footer,
  children,
}: DrawerProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="sk-backdrop sk-backdrop--drawer"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="sk-drawer"
        style={{ width }}
      >
        <div className="sk-drawer__hd">
          <div style={{ minWidth: 0, flex: '1 1 auto' }}>
            <h2 id={titleId} className="sk-drawer__title">
              {title}
            </h2>
            {subtitle && <p className="sk-drawer__sub">{subtitle}</p>}
            {header}
          </div>
          <IconButton
            size="sm"
            flat
            aria-label="Close drawer"
            onClick={onClose}
          >
            <X size={16} />
          </IconButton>
        </div>
        <div className="sk-drawer__body">{children}</div>
        {footer && <div className="sk-drawer__ft">{footer}</div>}
      </aside>
    </div>
  );
}

export interface PopoverProps {
  open: boolean;
  onClose: () => void;
  anchor?: 'left' | 'right' | 'right up';
  className?: string;
  children: ReactNode;
}

export function Popover({
  open,
  onClose,
  anchor = 'right',
  className = '',
  children,
}: PopoverProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return undefined;

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (ref.current && target && !ref.current.contains(target)) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const isUp = anchor.includes('up');
  const isLeft = anchor.startsWith('left');

  return (
    <div
      ref={ref}
      role="menu"
      className={[
        'sk-popover',
        isLeft ? 'sk-popover--left' : 'sk-popover--right',
        isUp ? 'sk-popover--up' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>
  );
}

export interface MenuItemProps {
  icon?: ReactNode;
  sub?: string;
  kbd?: string;
  tone?: 'default' | 'danger';
  onClick: () => void;
  children: ReactNode;
}

export function MenuItem({
  icon,
  sub,
  kbd,
  tone = 'default',
  onClick,
  children,
}: MenuItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      className={[
        'sk-menuitem',
        tone === 'danger' ? 'sk-menuitem--danger' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onClick={onClick}
    >
      {icon && (
        <span className="sk-menuitem__icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="sk-menuitem__text">
        <span className="sk-menuitem__label">{children}</span>
        {sub && <span className="sk-menuitem__sub">{sub}</span>}
      </span>
      {kbd && <kbd className="sk-menuitem__kbd">{kbd}</kbd>}
    </button>
  );
}

export interface ToastContainerProps {
  items: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ items, onDismiss }: ToastContainerProps) {
  if (items.length === 0) return null;

  return (
    <div className="sk-toast-stack" aria-live="polite">
      {items.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={[
            'sk-toast',
            toast.tone === 'red' ? 'sk-toast--red' : '',
            toast.leaving ? 'is-leaving' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {toast.icon && (
            <span className="sk-toast__icon" aria-hidden="true">
              {toast.icon}
            </span>
          )}
          <div className="sk-toast__content">
            <div className="sk-toast__title">{toast.title}</div>
            {toast.body && <div className="sk-toast__body">{toast.body}</div>}
          </div>
          <div className="sk-toast__actions">
            {toast.action && (
              <TactileButton
                size="tiny"
                variant="brass"
                onClick={() => {
                  toast.action?.fn();
                  onDismiss(toast.id);
                }}
              >
                {toast.action.label}
              </TactileButton>
            )}
            <IconButton
              size="sm"
              flat
              aria-label="Dismiss notification"
              onClick={() => onDismiss(toast.id)}
            >
              <X size={14} />
            </IconButton>
          </div>
        </div>
      ))}
    </div>
  );
}

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  items: CommandPaletteEntry[];
  emptyText?: string;
}

export function CommandPalette({
  open,
  onClose,
  items,
  emptyText = 'No matching commands or records.',
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const optionRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const keyboardNavRef = useRef(false);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const hay = `${item.label} ${item.group} ${item.hint ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, query]);

  const grouped = useMemo(() => {
    const groups: Array<{ group: string; entries: Array<{ item: CommandPaletteEntry; flatIndex: number }> }> = [];
    const map = new Map<string, Array<{ item: CommandPaletteEntry; flatIndex: number }>>();
    filtered.forEach((item, idx) => {
      let bucket = map.get(item.group);
      if (!bucket) {
        bucket = [];
        map.set(item.group, bucket);
        groups.push({ group: item.group, entries: bucket });
      }
      bucket.push({ item, flatIndex: idx });
    });
    return groups;
  }, [filtered]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (filtered.length === 0) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        keyboardNavRef.current = true;
        setActiveIndex((prev) => (prev + 1) % filtered.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        keyboardNavRef.current = true;
        setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = filtered[activeIndex] ?? filtered[0];
        if (chosen) {
          chosen.onSelect();
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filtered, activeIndex, onClose]);

  useEffect(() => {
    if (!open || !keyboardNavRef.current) return;
    keyboardNavRef.current = false;
    const el = optionRefs.current[activeIndex];
    el?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex, open]);

  if (!open) return null;

  return (
    <div
      className="sk-backdrop sk-backdrop--cmdk"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
        className="sk-cmdk"
      >
        <div className="sk-cmdk__search-row">
          <div style={{ flex: '1 1 auto' }}>
            <SearchWell
              value={query}
              onChange={setQuery}
              placeholder="Jump to a page, deal, contact, or action..."
              autoFocus
            />
          </div>
          <IconButton
            size="sm"
            flat
            aria-label="Close command palette"
            onClick={onClose}
          >
            <X size={15} />
          </IconButton>
        </div>

        <div className="sk-cmdk__list" role="listbox">
          {filtered.length === 0 ? (
            <div style={{ padding: '26px 14px', textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>
              {emptyText}
            </div>
          ) : (
            grouped.map(({ group, entries }) => (
              <div key={group} className="sk-cmdk__group">
                <div className="sk-cmdk__group-label">{group}</div>
                {entries.map(({ item, flatIndex }) => {
                  const isActive = flatIndex === activeIndex;
                  return (
                    <button
                      key={item.id}
                      ref={(node) => {
                        optionRefs.current[flatIndex] = node;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      className={['sk-cmdk__item', isActive ? 'is-active' : '']
                        .filter(Boolean)
                        .join(' ')}
                      onMouseEnter={() => setActiveIndex(flatIndex)}
                      onClick={() => {
                        item.onSelect();
                        onClose();
                      }}
                    >
                      <span className="sk-cmdk__item-icon" aria-hidden="true">
                        {item.personName ? (
                          <AvatarMedallion name={item.personName} size={22} plain />
                        ) : item.crestName ? (
                          <CompanyCrest name={item.crestName} size={22} />
                        ) : (
                          item.icon ?? <Command size={14} />
                        )}
                      </span>
                      <span className="sk-cmdk__item-label">{item.label}</span>
                      {item.hint && (
                        <span className="sk-cmdk__item-hint">{item.hint}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="sk-cmdk__foot">
          <span>↑↓ Navigate · ↵ Open · Esc Close</span>
          <span className="sk-mono">{filtered.length} items</span>
        </div>
      </div>
    </div>
  );
}
