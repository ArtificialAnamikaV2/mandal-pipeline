import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Check, Minus, Search, X } from 'lucide-react';
import { useOptionalSkeuoTheme } from '../ThemeProvider';
import { playTactileSound } from '../utils/sound';

export type SegmentedOption<T extends string> =
  | T
  | { key: T; label: string; icon?: ReactNode; count?: number };

export interface SegmentedControlProps<T extends string> {
  items: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  label?: string;
  className?: string;
}

export function SegmentedControl<T extends string>({
  items,
  value,
  onChange,
  size = 'md',
  label,
  className = '',
}: SegmentedControlProps<T>) {
  const soundEnabled = useOptionalSkeuoTheme()?.soundEnabled ?? false;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [thumb, setThumb] = useState<{ left: number; width: number }>({
    left: 0,
    width: 0,
  });

  const normalized = useMemo(
    () =>
      items.map((item) =>
        typeof item === 'string'
          ? { key: item, label: item, icon: undefined, count: undefined }
          : item,
      ),
    [items],
  );

  const measure = useCallback(() => {
    const activeBtn = btnRefs.current[value];
    if (!activeBtn) {
      setThumb({ left: 0, width: 0 });
      return;
    }
    const left = activeBtn.offsetLeft;
    const width = activeBtn.offsetWidth;
    setThumb((prev) =>
      prev.left === left && prev.width === width ? prev : { left, width },
    );
  }, [value]);

  useLayoutEffect(() => {
    measure();
  }, [measure, normalized]);

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return undefined;
    const el = rootRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => {
      measure();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  return (
    <div
      ref={rootRef}
      role="radiogroup"
      aria-label={label}
      className={[
        'sk-seg',
        size === 'sm' ? 'sk-seg--sm' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {thumb.width > 0 && (
        <span
          className="sk-seg__thumb"
          aria-hidden="true"
          style={{
            width: thumb.width,
            transform: `translateX(${thumb.left}px)`,
          }}
        />
      )}
      {normalized.map((opt, idx) => {
        const isActive = opt.key === value;
        const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
          if (normalized.length === 0) return;
          let targetIdx: number | null = null;
          if (e.key === 'ArrowRight') {
            targetIdx = (idx + 1) % normalized.length;
          } else if (e.key === 'ArrowLeft') {
            targetIdx = (idx - 1 + normalized.length) % normalized.length;
          }
          if (targetIdx === null) return;
          e.preventDefault();
          const next = normalized[targetIdx];
          btnRefs.current[next.key]?.focus();
          if (next.key !== value) {
            playTactileSound('tick', soundEnabled);
            onChange(next.key);
          }
        };

        return (
          <button
            key={opt.key}
            ref={(node) => {
              btnRefs.current[opt.key] = node;
            }}
            type="button"
            role="radio"
            aria-checked={isActive}
            className={['sk-seg__btn', isActive ? 'is-active' : '']
              .filter(Boolean)
              .join(' ')}
            onKeyDown={handleKeyDown}
            onClick={() => {
              if (!isActive) {
                playTactileSound('tick', soundEnabled);
                onChange(opt.key);
              }
            }}
          >
            {opt.icon}
            <span>{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span className="sk-seg__count">{opt.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export interface TactileToggleProps {
  on: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}

export function TactileToggle({
  on,
  onChange,
  label,
  disabled = false,
}: TactileToggleProps) {
  const soundEnabled = useOptionalSkeuoTheme()?.soundEnabled ?? false;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      className={['sk-toggle', on ? 'is-on' : ''].filter(Boolean).join(' ')}
      onClick={() => {
        if (disabled) return;
        playTactileSound('tick', soundEnabled);
        onChange(!on);
      }}
    >
      <span className="sk-toggle__track" aria-hidden="true">
        <span className="sk-toggle__knob" />
      </span>
      <span>{label}</span>
    </button>
  );
}

export interface TactileCheckboxProps {
  checked: boolean;
  mixed?: boolean;
  onChange: (next: boolean) => void;
  label: string;
  className?: string;
  hideLabel?: boolean;
}

export function TactileCheckbox({
  checked,
  mixed = false,
  onChange,
  label,
  className = '',
  hideLabel = false,
}: TactileCheckboxProps) {
  const soundEnabled = useOptionalSkeuoTheme()?.soundEnabled ?? false;

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={mixed ? 'mixed' : checked}
      aria-label={hideLabel ? label : undefined}
      className={[
        'sk-check',
        checked ? 'is-checked' : '',
        mixed ? 'is-mixed' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      onClick={(e) => {
        e.stopPropagation();
        playTactileSound('tick', soundEnabled);
        onChange(!checked);
      }}
    >
      <span className="sk-check__box" aria-hidden="true">
        {mixed ? (
          <Minus size={12} strokeWidth={2.8} />
        ) : checked ? (
          <Check size={12} strokeWidth={2.8} />
        ) : null}
      </span>
      {!hideLabel && <span>{label}</span>}
    </button>
  );
}

export interface TactileSliderProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (val: number) => void;
  label: string;
}

export function TactileSlider({
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  label,
}: TactileSliderProps) {
  return (
    <div className="sk-slider-wrap">
      <input
        type="range"
        className="sk-slider"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export interface SearchWellProps {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function SearchWell({
  value,
  onChange,
  placeholder = 'Search...',
  autoFocus = false,
  className = '',
  style,
}: SearchWellProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus();
    }
  }, [autoFocus]);

  return (
    <div
      className={['sk-search', className].filter(Boolean).join(' ')}
      style={style}
    >
      <Search size={15} className="sk-search__icon" aria-hidden="true" />
      <input
        ref={inputRef}
        type="text"
        role="searchbox"
        className="sk-search__input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
      {value.length > 0 && (
        <button
          type="button"
          className="sk-search__clear"
          aria-label="Clear search"
          onClick={() => {
            onChange('');
            inputRef.current?.focus();
          }}
        >
          <X size={12} />
        </button>
      )}
    </div>
  );
}

export interface FieldProps {
  label: string;
  error?: string | null;
  hint?: string;
  asDiv?: boolean;
  children: ReactNode;
}

export function Field({
  label,
  error,
  hint,
  asDiv = false,
  children,
}: FieldProps) {
  const content = (
    <>
      <span className="sk-field__label">{label}</span>
      {children}
      {error ? (
        <span className="sk-field__error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="sk-field__hint">{hint}</span>
      ) : null}
    </>
  );

  if (asDiv) {
    return <div className="sk-field">{content}</div>;
  }
  return <label className="sk-field">{content}</label>;
}

export interface ChipProps {
  active?: boolean;
  count?: number;
  icon?: ReactNode;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
  pressed?: boolean;
}

export function Chip({
  active,
  count,
  icon,
  onClick,
  children,
  className = '',
  pressed,
}: ChipProps) {
  const soundEnabled = useOptionalSkeuoTheme()?.soundEnabled ?? false;
  const isActive = active ?? pressed ?? false;

  return (
    <button
      type="button"
      className={['sk-chip', isActive ? 'is-active' : '', className]
        .filter(Boolean)
        .join(' ')}
      aria-pressed={isActive || undefined}
      onClick={() => {
        playTactileSound('tick', soundEnabled);
        onClick?.();
      }}
    >
      {icon}
      <span>{children}</span>
      {typeof count === 'number' && (
        <span className="sk-chip__count">{count}</span>
      )}
    </button>
  );
}
