import type { ReactNode } from 'react';

export type DeskFinish = 'linen' | 'walnut' | 'slate';
export type InkAccent = 'forest' | 'navy' | 'oxblood' | 'plum' | 'tobacco';
export type Tone =
  | 'default'
  | 'accent'
  | 'green'
  | 'red'
  | 'amber'
  | 'navy'
  | 'blue'
  | 'plum'
  | 'brass'
  | 'slate';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'PKR';

export interface SkeuoThemeState {
  desk: DeskFinish;
  accent: InkAccent;
  reducedMotion: boolean;
  soundEnabled: boolean;
  currency: CurrencyCode;
}

export interface SkeuoThemeContextValue extends SkeuoThemeState {
  setDesk: (desk: DeskFinish) => void;
  setAccent: (accent: InkAccent) => void;
  setReducedMotion: (reduced: boolean) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setCurrency: (currency: CurrencyCode) => void;
  formatMoney: (value: number, decimals?: number) => string;
  formatCompactMoney: (value: number) => string;
}

export interface ToastItem {
  id: string;
  title: string;
  body?: string;
  icon?: ReactNode;
  tone?: 'default' | 'red';
  leaving?: boolean;
  action?: { label: string; fn: () => void };
}

export interface CommandPaletteEntry {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon?: ReactNode;
  personName?: string;
  crestName?: string;
  onSelect: () => void;
}

export interface LedgerColumn<T> {
  key: string;
  label: string;
  sortable?: boolean;
  align?: 'left' | 'right';
  width?: string | number;
  render: (row: T, index: number) => ReactNode;
}

export interface NavViewItem {
  id: string;
  label: string;
  group: string;
  icon: ReactNode;
}

export interface MenuItemConfig {
  id: string;
  label: string;
  sub?: string;
  kbd?: string;
  icon?: ReactNode;
  tone?: 'default' | 'danger';
  separatorBefore?: boolean;
  onClick: () => void;
}

export interface NotificationConfig {
  id: string;
  title: string;
  body: string;
  at: number;
  read: boolean;
  icon: ReactNode;
  onClick: () => void;
}
