import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import './tokens.css';
import './styles/base.css';
import type {
  CurrencyCode,
  DeskFinish,
  InkAccent,
  SkeuoThemeContextValue,
} from './types';
import { formatCompactCurrency, formatCurrency } from './utils/format';

const STORAGE_KEYS = {
  desk: 'folio-desk',
  accent: 'folio-accent',
  motion: 'folio-motion',
  sound: 'folio-sound',
  currency: 'folio-currency',
} as const;

const VALID_DESKS: readonly DeskFinish[] = ['linen', 'walnut', 'slate'];
const VALID_ACCENTS: readonly InkAccent[] = [
  'forest',
  'navy',
  'oxblood',
  'plum',
  'tobacco',
];
const VALID_CURRENCIES: readonly CurrencyCode[] = [
  'USD',
  'EUR',
  'GBP',
  'CAD',
  'AUD',
  'PKR',
];

function safeReadStorage(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWriteStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

function prefersReducedMotionDefault(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

const SkeuoThemeContext = createContext<SkeuoThemeContextValue | null>(null);

export interface SkeuoThemeProviderProps {
  children: ReactNode;
  defaultDesk?: DeskFinish;
  defaultAccent?: InkAccent;
  defaultReducedMotion?: boolean;
  defaultSoundEnabled?: boolean;
  defaultCurrency?: CurrencyCode;
}

export function SkeuoThemeProvider({
  children,
  defaultDesk = 'linen',
  defaultAccent = 'forest',
  defaultReducedMotion,
  defaultSoundEnabled = false,
  defaultCurrency = 'USD',
}: SkeuoThemeProviderProps) {
  const [desk, setDeskState] = useState<DeskFinish>(() => {
    const stored = safeReadStorage(STORAGE_KEYS.desk) as DeskFinish | null;
    return stored && VALID_DESKS.includes(stored) ? stored : defaultDesk;
  });

  const [accent, setAccentState] = useState<InkAccent>(() => {
    const stored = safeReadStorage(STORAGE_KEYS.accent) as InkAccent | null;
    return stored && VALID_ACCENTS.includes(stored) ? stored : defaultAccent;
  });

  const [reducedMotion, setReducedMotionState] = useState<boolean>(() => {
    const stored = safeReadStorage(STORAGE_KEYS.motion);
    if (stored === 'reduced') return true;
    if (stored === 'full') return false;
    return defaultReducedMotion ?? prefersReducedMotionDefault();
  });

  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => {
    const stored = safeReadStorage(STORAGE_KEYS.sound);
    if (stored === 'true') return true;
    if (stored === 'false') return false;
    return defaultSoundEnabled;
  });

  const [currency, setCurrencyState] = useState<CurrencyCode>(() => {
    const stored = safeReadStorage(STORAGE_KEYS.currency) as CurrencyCode | null;
    return stored && VALID_CURRENCIES.includes(stored) ? stored : defaultCurrency;
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.dataset.desk = desk;
    root.dataset.accent = accent;
    root.dataset.motion = reducedMotion ? 'reduced' : 'full';
  }, [desk, accent, reducedMotion]);

  const setDesk = useCallback((next: DeskFinish) => {
    setDeskState(next);
    safeWriteStorage(STORAGE_KEYS.desk, next);
  }, []);

  const setAccent = useCallback((next: InkAccent) => {
    setAccentState(next);
    safeWriteStorage(STORAGE_KEYS.accent, next);
  }, []);

  const setReducedMotion = useCallback((next: boolean) => {
    setReducedMotionState(next);
    safeWriteStorage(STORAGE_KEYS.motion, next ? 'reduced' : 'full');
  }, []);

  const setSoundEnabled = useCallback((next: boolean) => {
    setSoundEnabledState(next);
    safeWriteStorage(STORAGE_KEYS.sound, String(next));
  }, []);

  const setCurrency = useCallback((next: CurrencyCode) => {
    setCurrencyState(next);
    safeWriteStorage(STORAGE_KEYS.currency, next);
  }, []);

  const formatMoney = useCallback(
    (value: number, decimals = 0) => formatCurrency(value, currency, decimals),
    [currency],
  );

  const formatCompactMoney = useCallback(
    (value: number) => formatCompactCurrency(value, currency),
    [currency],
  );

  const value = useMemo<SkeuoThemeContextValue>(
    () => ({
      desk,
      accent,
      reducedMotion,
      soundEnabled,
      currency,
      setDesk,
      setAccent,
      setReducedMotion,
      setSoundEnabled,
      setCurrency,
      formatMoney,
      formatCompactMoney,
    }),
    [
      desk,
      accent,
      reducedMotion,
      soundEnabled,
      currency,
      setDesk,
      setAccent,
      setReducedMotion,
      setSoundEnabled,
      setCurrency,
      formatMoney,
      formatCompactMoney,
    ],
  );

  return (
    <SkeuoThemeContext.Provider value={value}>
      {children}
    </SkeuoThemeContext.Provider>
  );
}

export function useOptionalSkeuoTheme(): SkeuoThemeContextValue | null {
  return useContext(SkeuoThemeContext);
}

export function useOptionalReducedMotion(): boolean {
  const ctx = useContext(SkeuoThemeContext);
  if (ctx) {
    return ctx.reducedMotion;
  }
  return prefersReducedMotionDefault();
}

export function useSkeuoTheme(): SkeuoThemeContextValue {
  const ctx = useContext(SkeuoThemeContext);
  if (!ctx) {
    throw new Error('useSkeuoTheme must be used inside a <SkeuoThemeProvider>');
  }
  return ctx;
}
