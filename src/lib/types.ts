export type TxType = 'expense' | 'income';
export type Freq = 'once' | 'day' | 'week' | 'month' | 'year';

export type Category = { id: string; name: string; icon: string; color: string; type: TxType };

export type Transaction = {
  id: string;
  type: TxType;
  amount: number;
  categoryId: string;
  note: string;
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  createdAt: number;
  /** Set when this was created by a planned payment. */
  planId?: string;
  /** The scheduled day it settles, which can differ from the day it was paid. */
  occurrence?: string;
  /** The message this was read from, so it is never added twice. */
  msg?: string;
};

export type Plan = {
  id: string;
  type: TxType;
  amount: number;
  categoryId: string;
  note: string;
  startDate: string;
  freq: Freq;
  interval: number;
  endDate?: string;
  /** A picture chosen by the user, as a small data URI. */
  image?: string;
  /** Automatic plans record themselves on the day; others wait to be marked paid. */
  auto: boolean;
  /** Scheduled days already paid or skipped. */
  handled: string[];
};

export type Goal = {
  id: string; name: string; target: number; saved: number; icon: string; color: string; deadline?: string;
  /** The day it was set up, and every amount put in or taken out. Missing on goals made before 1.3. */
  since?: string;
  log?: { date: string; amount: number }[];
};
export type Budgets = { total: number | null; byCategory: Record<string, number> };

export type Settings = {
  theme: 'system' | 'light' | 'dark';
  accent: string;
  currency: string;
  weekStart: 0 | 1 | 6;
  monthStart: number;
  numberFormat: 'intl' | 'indian' | 'european' | 'space';
  decimals: 'auto' | 'always' | 'never';
  symbolAfter: boolean;
  haptics: boolean;
  hideBalance: boolean;
  /** Swiping a transaction edits or deletes it instead of changing the month. */
  swipeActions: boolean;
  autoBackup: boolean;
  /** Reports show shares instead of amounts, on screen and in anything shared. */
  percentOnly: boolean;
  /** Leaves income and balance out everywhere. Income already recorded is kept. */
  expensesOnly: boolean;
  /** What is left, or overspent, moves into the next month. Otherwise every month starts from zero. */
  carryOver: boolean;
  motion: 'smooth' | 'normal' | 'fast' | 'off';
};

export type Data = {
  transactions: Transaction[];
  categories: Category[];
  plans: Plan[];
  goals: Goal[];
  budgets: Budgets;
  settings: Settings;
};

export type Period = { from: string; to: string; label: string };
