import { useId, useState, type ButtonHTMLAttributes, type MouseEvent } from 'react';
import { useOptionalReducedMotion, useOptionalSkeuoTheme } from '../ThemeProvider';
import { playTactileSound } from '../utils/sound';

export type TactileButtonVariant =
  | 'default'
  | 'solid'
  | 'dark'
  | 'danger'
  | 'brass'
  | 'ghost';

export type TactileButtonSize = 'tiny' | 'sm' | 'md' | 'lg';

export interface TactileButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: TactileButtonVariant;
  size?: TactileButtonSize;
  block?: boolean;
  iconOnly?: boolean;
  pressed?: boolean;
}

export function TactileButton({
  variant = 'default',
  size = 'md',
  block = false,
  iconOnly = false,
  pressed = false,
  type = 'button',
  className = '',
  disabled,
  onClick,
  children,
  ...rest
}: TactileButtonProps) {
  const soundEnabled = useOptionalSkeuoTheme()?.soundEnabled ?? false;

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (!disabled) {
      playTactileSound('click', soundEnabled);
    }
    onClick?.(e);
  };

  const classes = [
    'sk-btn',
    variant !== 'default' ? `sk-btn--${variant}` : '',
    `sk-btn--${size}`,
    block ? 'sk-btn--block' : '',
    iconOnly ? 'sk-btn--icon-only' : '',
    pressed ? 'is-pressed' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled}
      aria-pressed={pressed || undefined}
      onClick={handleClick}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  size?: 'sm' | 'md';
  flat?: boolean;
  active?: boolean;
  'aria-label': string;
}

export function IconButton({
  size = 'md',
  flat = false,
  active = false,
  type = 'button',
  className = '',
  disabled,
  onClick,
  children,
  ...rest
}: IconButtonProps) {
  const soundEnabled = useOptionalSkeuoTheme()?.soundEnabled ?? false;

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (!disabled) {
      playTactileSound('click', soundEnabled);
    }
    onClick?.(e);
  };

  const classes = [
    'sk-icon-btn',
    size === 'sm' ? 'sk-icon-btn--sm' : '',
    flat ? 'sk-icon-btn--flat' : '',
    active ? 'is-active' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled}
      aria-pressed={active || undefined}
      onClick={handleClick}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface BrandCoinProps {
  size?: number;
  letter?: string;
  className?: string;
}

export function BrandCoin({ size = 38, letter = 'F', className = '' }: BrandCoinProps) {
  const gradId = useId();
  const reducedMotion = useOptionalReducedMotion();
  const [sheen, setSheen] = useState<{ x: number; y: number }>({ x: 32, y: 28 });

  const handleMouseMove = (e: MouseEvent<HTMLSpanElement>) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(14, Math.min(86, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(14, Math.min(86, ((e.clientY - rect.top) / rect.height) * 100));
    setSheen({ x, y });
  };

  const handleMouseLeave = () => {
    if (!reducedMotion) {
      setSheen({ x: 32, y: 28 });
    }
  };

  const cx = reducedMotion ? 32 : sheen.x;
  const cy = reducedMotion ? 28 : sheen.y;

  return (
    <span
      className={['sk-coin', className].filter(Boolean).join(' ')}
      style={{ width: size, height: size }}
      aria-hidden="true"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <svg className="sk-coin__svg" viewBox="0 0 40 40">
        <defs>
          <radialGradient id={gradId} cx={`${cx.toFixed(1)}%`} cy={`${cy.toFixed(1)}%`} r="70%">
            <stop offset="0%" stopColor="rgba(255, 250, 224, 0.72)" />
            <stop offset="55%" stopColor="rgba(220, 178, 92, 0.12)" />
            <stop offset="100%" stopColor="rgba(96, 65, 16, 0.35)" />
          </radialGradient>
        </defs>
        <circle cx="20" cy="20" r="19" fill={`url(#${gradId})`} />
        <circle
          className="sk-coin__ring"
          cx="20"
          cy="20"
          r="15.5"
          fill="none"
          stroke="#5c3e10"
          strokeWidth="1.15"
          strokeDasharray="160"
          opacity="0.72"
        />
        <circle
          cx="20"
          cy="20"
          r="13.2"
          fill="none"
          stroke="rgba(255, 245, 212, 0.55)"
          strokeWidth="0.7"
        />
        <text
          className="sk-coin__letter"
          x="20"
          y="26.2"
          textAnchor="middle"
          fontSize="19"
        >
          {letter}
        </text>
      </svg>
    </span>
  );
}
