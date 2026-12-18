import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { useOptionalReducedMotion } from '../ThemeProvider';
import type { Tone } from '../types';
import { hashToneColor, initials } from '../utils/format';

export interface PaperCardProps {
  screwed?: boolean;
  delayMs?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

export function PaperCard({
  screwed = false,
  delayMs,
  className = '',
  style,
  children,
}: PaperCardProps) {
  const mergedStyle: CSSProperties = {
    ...style,
    ...(typeof delayMs === 'number' && delayMs > 0
      ? { animationDelay: `${delayMs}ms` }
      : {}),
  };

  return (
    <div
      className={[
        'sk-card',
        screwed ? 'sk-card--screwed' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={mergedStyle}
    >
      {screwed && (
        <>
          <span className="sk-screw sk-screw--tl" aria-hidden="true" />
          <span className="sk-screw sk-screw--tr" aria-hidden="true" />
          <span className="sk-screw sk-screw--bl" aria-hidden="true" />
          <span className="sk-screw sk-screw--br" aria-hidden="true" />
        </>
      )}
      {children}
    </div>
  );
}

export interface CardHeaderProps {
  icon?: ReactNode;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  index?: number;
}

export function CardHeader({
  icon,
  title,
  subtitle,
  actions,
  index,
}: CardHeaderProps) {
  return (
    <div className="sk-card-hd" data-index={index}>
      <div className="sk-card-hd__main">
        {icon && (
          <span className="sk-card-hd__icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <div>
          <h3 className="sk-card-hd__title">{title}</h3>
          {subtitle && <p className="sk-card-hd__sub">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="sk-card-hd__actions">{actions}</div>}
    </div>
  );
}

export interface PageHeaderProps {
  title: string;
  subtitle?: ReactNode;
  inkFromWordIndex?: number;
  actions?: ReactNode;
}

export function PageHeader({
  title,
  subtitle,
  inkFromWordIndex,
  actions,
}: PageHeaderProps) {
  const renderTitle = () => {
    if (
      typeof inkFromWordIndex !== 'number' ||
      inkFromWordIndex < 0
    ) {
      return title;
    }
    const words = title.trim().split(/\s+/);
    if (inkFromWordIndex >= words.length) {
      return title;
    }
    const lead = words.slice(0, inkFromWordIndex).join(' ');
    const ink = words.slice(inkFromWordIndex).join(' ');
    return (
      <>
        {lead ? `${lead} ` : ''}
        <span className="sk-page-hd__ink">{ink}</span>
      </>
    );
  };

  return (
    <header className="sk-page-hd">
      <div>
        <h1 className="sk-page-hd__title">{renderTitle()}</h1>
        {subtitle && <div className="sk-page-hd__sub">{subtitle}</div>}
      </div>
      {actions && <div className="sk-page-hd__actions">{actions}</div>}
    </header>
  );
}

export interface CountUpProps {
  value: number;
  format?: (n: number) => string;
  duration?: number;
  delay?: number;
  className?: string;
}

export function CountUp({
  value,
  format = (n) => Math.round(n).toLocaleString('en-US'),
  duration = 620,
  delay = 0,
  className = '',
}: CountUpProps) {
  const reducedMotion = useOptionalReducedMotion();
  const [display, setDisplay] = useState<number>(() =>
    reducedMotion ? value : 0,
  );
  const currentRef = useRef<number>(reducedMotion ? value : 0);

  useEffect(() => {
    if (reducedMotion || duration <= 0) {
      currentRef.current = value;
      setDisplay(value);
      return undefined;
    }

    const from = currentRef.current;
    if (from === value) {
      setDisplay(value);
      return undefined;
    }

    let rafId = 0;
    let timerId: ReturnType<typeof setTimeout> | undefined;

    const startAnim = () => {
      const startTime = performance.now();
      const tick = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const next = from + (value - from) * eased;
        currentRef.current = next;
        setDisplay(next);
        if (t < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          currentRef.current = value;
          setDisplay(value);
        }
      };
      rafId = requestAnimationFrame(tick);
    };

    if (delay > 0) {
      timerId = setTimeout(startAnim, delay);
    } else {
      startAnim();
    }

    return () => {
      if (timerId !== undefined) clearTimeout(timerId);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [value, duration, delay, reducedMotion]);

  const shown = reducedMotion ? value : display;

  return (
    <span className={['sk-num', className].filter(Boolean).join(' ')}>
      {format(shown)}
    </span>
  );
}

export interface DeltaBadgeProps {
  value: number;
  suffix?: string;
}

export function DeltaBadge({ value, suffix = '%' }: DeltaBadgeProps) {
  const rounded = Math.round(value * 10) / 10;
  const cls =
    rounded > 0
      ? 'sk-delta--up'
      : rounded < 0
        ? 'sk-delta--down'
        : 'sk-delta--flat';
  const sign = rounded > 0 ? '+' : '';

  return (
    <span className={['sk-delta', cls].join(' ')}>
      {rounded > 0 ? (
        <ArrowUpRight size={12} aria-hidden="true" />
      ) : rounded < 0 ? (
        <ArrowDownRight size={12} aria-hidden="true" />
      ) : (
        <Minus size={11} aria-hidden="true" />
      )}
      <span>
        {sign}
        {rounded}
        {suffix}
      </span>
    </span>
  );
}

export interface KpiCardProps {
  icon?: ReactNode;
  label: string;
  value: number;
  format?: (n: number) => string;
  delta?: number;
  note?: string;
  delayMs?: number;
  sparkline?: ReactNode;
  children?: ReactNode;
}

export function KpiCard({
  icon,
  label,
  value,
  format,
  delta,
  note,
  delayMs = 0,
  sparkline,
  children,
}: KpiCardProps) {
  return (
    <PaperCard className="sk-kpi" delayMs={delayMs}>
      <div className="sk-kpi__top">
        <span className="sk-kpi__label">
          {icon && (
            <span className="sk-kpi__icon" aria-hidden="true">
              {icon}
            </span>
          )}
          <span>{label}</span>
        </span>
      </div>
      <div className="sk-kpi__mid">
        <CountUp
          value={value}
          format={format}
          delay={delayMs}
          className="sk-kpi__val"
        />
        {sparkline}
      </div>
      {(typeof delta === 'number' || note) && (
        <div className="sk-kpi__foot">
          {typeof delta === 'number' ? <DeltaBadge value={delta} /> : <span />}
          {note && <span className="sk-kpi__note">{note}</span>}
        </div>
      )}
      {children}
    </PaperCard>
  );
}

export interface StatusTagProps {
  tone?: Tone;
  size?: 'md' | 'lg';
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export function StatusTag({
  tone = 'default',
  size = 'md',
  children,
  className = '',
  style,
}: StatusTagProps) {
  return (
    <span
      className={[
        'sk-tag',
        `sk-tone-${tone}`,
        size === 'lg' ? 'sk-tag--lg' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={style}
    >
      {children}
    </span>
  );
}

export interface LampIndicatorProps {
  tone?: Tone;
  live?: boolean;
  className?: string;
}

export function LampIndicator({
  tone = 'green',
  live = false,
  className = '',
}: LampIndicatorProps) {
  return (
    <span
      className={[
        'sk-lamp',
        `sk-tone-${tone}`,
        live ? 'sk-lamp--live' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      aria-hidden="true"
    />
  );
}

export interface MeterBarProps {
  value: number;
  tone?: Tone;
  size?: 'sm' | 'md';
  index?: number;
  label: string;
}

export function MeterBar({
  value,
  tone = 'accent',
  size = 'md',
  index,
  label,
}: MeterBarProps) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      className={[
        'sk-meter',
        size === 'sm' ? 'sk-meter--sm' : '',
        `sk-tone-${tone}`,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        className="sk-meter__fill"
        style={{
          width: `${clamped}%`,
          transitionDelay: typeof index === 'number' ? `${index * 45}ms` : undefined,
        }}
      />
    </div>
  );
}

export interface ProgressRingProps {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  trackColor?: string;
  children?: ReactNode;
}

export function ProgressRing({
  value,
  size = 68,
  stroke = 6,
  color = 'var(--accent)',
  trackColor = 'rgba(58, 45, 32, 0.14)',
  children,
}: ProgressRingProps) {
  const pct = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  const radius = Math.max(1, (size - stroke) / 2);
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - pct / 100);

  return (
    <div
      className="sk-ring"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
    >
      <svg
        className="sk-ring__svg"
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 520ms var(--ease)' }}
        />
      </svg>
      {children && <div className="sk-ring__center">{children}</div>}
    </div>
  );
}

export interface AvatarMedallionProps {
  name: string;
  size?: number;
  plain?: boolean;
  className?: string;
}

export function AvatarMedallion({
  name,
  size = 32,
  plain = false,
  className = '',
}: AvatarMedallionProps) {
  const bg = hashToneColor(name);
  const fontSize = Math.max(10, Math.round(size * 0.36));

  return (
    <span
      className={['sk-avatar', plain ? 'sk-avatar--plain' : '', className]
        .filter(Boolean)
        .join(' ')}
      style={{
        width: size,
        height: size,
        fontSize,
        background: `linear-gradient(155deg, color-mix(in srgb, ${bg} 82%, #ffffff 18%) 0%, ${bg} 100%)`,
      }}
      title={name}
      aria-label={name}
    >
      {initials(name)}
    </span>
  );
}

export interface CompanyCrestProps {
  name: string;
  size?: number;
  className?: string;
}

export function CompanyCrest({
  name,
  size = 32,
  className = '',
}: CompanyCrestProps) {
  const bg = hashToneColor(`co:${name}`);
  const fontSize = Math.max(10, Math.round(size * 0.38));

  return (
    <span
      className={['sk-crest', className].filter(Boolean).join(' ')}
      style={{
        width: size,
        height: size,
        fontSize,
        background: `linear-gradient(160deg, color-mix(in srgb, ${bg} 78%, #ffffff 22%) 0%, ${bg} 100%)`,
      }}
      title={name}
      aria-label={name}
    >
      {initials(name)}
    </span>
  );
}

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, body, action }: EmptyStateProps) {
  return (
    <div className="sk-empty">
      {icon && (
        <div className="sk-empty__icon" aria-hidden="true">
          {icon}
        </div>
      )}
      <h4 className="sk-empty__title">{title}</h4>
      {body && <p className="sk-empty__body">{body}</p>}
      {action && <div className="sk-empty__action">{action}</div>}
    </div>
  );
}
