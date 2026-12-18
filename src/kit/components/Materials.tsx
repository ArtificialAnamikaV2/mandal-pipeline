import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { Check } from 'lucide-react';

export interface StickyNoteProps {
  tone?: 'yellow' | 'blue' | 'pink' | 'green';
  tiltDeg?: number;
  delayMs?: number;
  onClick?: () => void;
  className?: string;
  children: ReactNode;
}

export interface ManilaFolderProps {
  tabLabel: string;
  header: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  onClick?: () => void;
  index?: number;
}

export interface CorkBoardProps {
  columns: number;
  children: ReactNode;
  className?: string;
}

export interface LegalPadProps {
  brandLabel?: string;
  headerSlot?: ReactNode;
  children: ReactNode;
}

export interface LeatherBlotterProps {
  children: ReactNode;
  className?: string;
}

export interface LetterheadSheetProps {
  badge?: ReactNode;
  brandName?: string;
  brandSub?: string;
  addressLines?: string[];
  children: ReactNode;
}

export interface RubberStampProps {
  variant: 'draft' | 'postmark' | 'approved' | 'declined';
  label: string;
  sublabel?: string;
  code?: string;
}

export interface StageStep {
  id: string;
  label: string;
}

export interface StageStepperProps {
  steps: StageStep[];
  activeIndex: number;
  inactive?: boolean;
  onSelect: (id: string) => void;
}

export interface BusinessCardProps {
  companyCrest?: ReactNode;
  companyName?: string;
  statusBadge?: ReactNode;
  name: string;
  title?: string;
  lines?: ReactNode;
  compact?: boolean;
  children?: ReactNode;
}

function handleActivateKey(
  e: KeyboardEvent<HTMLElement>,
  handler?: () => void,
): void {
  if (!handler) return;
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    handler();
  }
}

/* =========================================================================
   StickyNote
   ========================================================================= */
export function StickyNote({
  tone = 'yellow',
  tiltDeg = 0,
  delayMs = 0,
  onClick,
  className = '',
  children,
}: StickyNoteProps) {
  const style = {
    '--sticky-tilt': `${tiltDeg}deg`,
    '--sticky-delay': `${delayMs}ms`,
  } as CSSProperties;

  return (
    <div
      className={[
        'sk-sticky',
        `sk-sticky--${tone}`,
        onClick ? 'sk-sticky--interactive' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={style}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => handleActivateKey(e, onClick) : undefined}
    >
      {children}
    </div>
  );
}

/* =========================================================================
   ManilaFolder
   ========================================================================= */
export function ManilaFolder({
  tabLabel,
  header,
  children,
  footer,
  onClick,
  index = 0,
}: ManilaFolderProps) {
  const style = {
    '--manila-delay': `${Math.max(0, index) * 45}ms`,
  } as CSSProperties;

  return (
    <div
      className={[
        'sk-manila',
        onClick ? 'sk-manila--interactive' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={style}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => handleActivateKey(e, onClick) : undefined}
    >
      <div className="sk-manila-tab">{tabLabel}</div>
      <div className="sk-manila-peek" aria-hidden="true" />
      <div className="sk-manila-body">
        <div className="sk-manila-header">{header}</div>
        <div>{children}</div>
        {footer ? <div className="sk-manila-footer">{footer}</div> : null}
      </div>
    </div>
  );
}

/* =========================================================================
   CorkBoard
   ========================================================================= */
export function CorkBoard({
  columns,
  children,
  className = '',
}: CorkBoardProps) {
  const style = {
    '--cork-cols': Math.max(1, columns),
  } as CSSProperties;

  return (
    <div className={['sk-cork', className].filter(Boolean).join(' ')}>
      <span className="sk-cork-bracket sk-cork-bracket--tl" aria-hidden="true" />
      <span className="sk-cork-bracket sk-cork-bracket--tr" aria-hidden="true" />
      <span className="sk-cork-bracket sk-cork-bracket--bl" aria-hidden="true" />
      <span className="sk-cork-bracket sk-cork-bracket--br" aria-hidden="true" />
      <div className="sk-cork-surface" style={style}>
        {children}
      </div>
    </div>
  );
}

/* =========================================================================
   LegalPad
   ========================================================================= */
export function LegalPad({
  brandLabel = 'FOLIO · LEGAL PAD',
  headerSlot,
  children,
}: LegalPadProps) {
  return (
    <section className="sk-legal" aria-label={brandLabel}>
      <div className="sk-legal-head">
        <span className="sk-legal-rivet sk-legal-rivet--left" aria-hidden="true" />
        <span className="sk-legal-brand">{brandLabel}</span>
        {headerSlot ? <div>{headerSlot}</div> : null}
        <span className="sk-legal-rivet sk-legal-rivet--right" aria-hidden="true" />
      </div>
      <div className="sk-legal-perf" aria-hidden="true" />
      <div className="sk-legal-sheet">{children}</div>
    </section>
  );
}

/* =========================================================================
   LeatherBlotter
   ========================================================================= */
export function LeatherBlotter({
  children,
  className = '',
}: LeatherBlotterProps) {
  return (
    <div className={['sk-blotter', className].filter(Boolean).join(' ')}>
      <span className="sk-blotter-corner sk-blotter-corner--tl" aria-hidden="true" />
      <span className="sk-blotter-corner sk-blotter-corner--tr" aria-hidden="true" />
      <span className="sk-blotter-corner sk-blotter-corner--bl" aria-hidden="true" />
      <span className="sk-blotter-corner sk-blotter-corner--br" aria-hidden="true" />
      <div className="sk-blotter-sheet">{children}</div>
    </div>
  );
}

/* =========================================================================
   LetterheadSheet
   ========================================================================= */
export function LetterheadSheet({
  badge,
  brandName,
  brandSub,
  addressLines,
  children,
}: LetterheadSheetProps) {
  const showHeader = Boolean(
    brandName || brandSub || (addressLines && addressLines.length > 0) || badge,
  );

  return (
    <div className="sk-letterhead-stack">
      <article className="sk-letterhead">
        {showHeader ? (
          <header className="sk-letterhead-head">
            <div>
              {brandName ? (
                <h2 className="sk-letterhead-brand">{brandName}</h2>
              ) : null}
              {brandSub ? (
                <div className="sk-letterhead-sub">{brandSub}</div>
              ) : null}
              {addressLines && addressLines.length > 0 ? (
                <div className="sk-letterhead-addr">
                  {addressLines.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>
              ) : null}
            </div>
            {badge ? <div>{badge}</div> : null}
          </header>
        ) : null}
        <div>{children}</div>
      </article>
    </div>
  );
}

/* =========================================================================
   RubberStamp
   ========================================================================= */
export function RubberStamp({
  variant,
  label,
  sublabel,
  code,
}: RubberStampProps) {
  return (
    <div
      className={`sk-stamp sk-stamp--${variant}`}
      role="status"
      aria-label={`${label}${sublabel ? ` ${sublabel}` : ''}`}
    >
      <span className="sk-stamp-label">{label}</span>
      {sublabel ? <span className="sk-stamp-sub">{sublabel}</span> : null}
      {code ? <span className="sk-stamp-code">{code}</span> : null}
    </div>
  );
}

/* =========================================================================
   StageStepper
   ========================================================================= */
export function StageStepper({
  steps,
  activeIndex,
  inactive = false,
  onSelect,
}: StageStepperProps) {
  const safeMaxIdx = Math.max(1, steps.length - 1);
  const clampedIdx = Math.max(0, Math.min(steps.length - 1, activeIndex));
  const fillPct =
    inactive || steps.length <= 1 ? 0 : (clampedIdx / safeMaxIdx) * 100;

  return (
    <nav className="sk-stepper" aria-label="Pipeline stage progression">
      <div className="sk-stepper-track" aria-hidden="true">
        <div className="sk-stepper-fill" style={{ width: `${fillPct}%` }} />
      </div>
      {steps.map((step, idx) => {
        const isDone = !inactive && idx < clampedIdx;
        const isActive = !inactive && idx === clampedIdx;
        const stateClass = inactive
          ? 'sk-stepper-step--inactive'
          : isActive
            ? 'sk-stepper-step--active'
            : isDone
              ? 'sk-stepper-step--done'
              : '';

        return (
          <button
            key={step.id}
            type="button"
            className={['sk-stepper-step', stateClass].filter(Boolean).join(' ')}
            aria-current={isActive ? 'step' : undefined}
            onClick={() => onSelect(step.id)}
          >
            <span className="sk-stepper-stud" aria-hidden="true">
              {isDone ? (
                <Check size={12} strokeWidth={2.8} />
              ) : (
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: isActive ? '#3b280a' : 'rgba(58, 48, 38, 0.35)',
                  }}
                />
              )}
            </span>
            <span className="sk-stepper-lbl">{step.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

/* =========================================================================
   BusinessCard
   ========================================================================= */
export function BusinessCard({
  companyCrest,
  companyName,
  statusBadge,
  name,
  title,
  lines,
  compact = false,
  children,
}: BusinessCardProps) {
  const hasTop = Boolean(companyCrest || companyName || statusBadge);

  return (
    <div
      className={['sk-bizcard', compact ? 'sk-bizcard--compact' : '']
        .filter(Boolean)
        .join(' ')}
    >
      {hasTop ? (
        <div className="sk-bizcard-top">
          <div className="sk-bizcard-company">
            {companyCrest}
            {companyName ? <span>{companyName}</span> : null}
          </div>
          {statusBadge}
        </div>
      ) : null}
      <h3 className="sk-bizcard-name">{name}</h3>
      {title ? <div className="sk-bizcard-title">{title}</div> : null}
      {lines ? <div className="sk-bizcard-lines">{lines}</div> : null}
      {children ? <div className="sk-bizcard-body">{children}</div> : null}
    </div>
  );
}
