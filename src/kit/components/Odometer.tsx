import { useEffect, useState } from 'react';
import { useOptionalReducedMotion } from '../ThemeProvider';

export interface OdometerProps {
  text: string;
  delayMs?: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export function Odometer({
  text,
  delayMs = 0,
  size = 'md',
  className = '',
}: OdometerProps) {
  const reducedMotion = useOptionalReducedMotion();
  const [settled, setSettled] = useState<boolean>(reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      setSettled(true);
      return;
    }
    const timer = window.setTimeout(
      () => {
        setSettled(true);
      },
      Math.max(20, delayMs),
    );
    return () => window.clearTimeout(timer);
  }, [delayMs, reducedMotion]);

  const chars = Array.from(text);

  return (
    <span
      className={[
        'sk-odo',
        `sk-odo--${size}`,
        reducedMotion ? 'sk-odo--instant' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      role="status"
      aria-label={text}
    >
      {chars.map((ch, idx) => {
        if (ch >= '0' && ch <= '9') {
          const digit = Number(ch);
          const targetDigit = reducedMotion || settled ? digit : 0;
          return (
            <span
              key={`d-${idx}`}
              className="sk-odo-drum"
              aria-hidden="true"
            >
              <span
                className="sk-odo-strip"
                style={{
                  transform: `translateY(-${targetDigit * 10}%)`,
                }}
              >
                {DIGITS.map((n) => (
                  <span key={n} className="sk-odo-cell">
                    {n}
                  </span>
                ))}
              </span>
            </span>
          );
        }

        return (
          <span
            key={`s-${idx}`}
            className="sk-odo-sep"
            aria-hidden="true"
          >
            {ch === ' ' ? '\u00A0' : ch}
          </span>
        );
      })}
    </span>
  );
}
