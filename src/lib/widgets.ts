import { DAYS, addDays, addMonths, fmtDay, fmtSmart, monthGrid, monthPeriod, MONTHS, parts, weekday, ymOf } from './dates';
import { compact, formatMoney } from './money';
import { paymentsBetween } from './recurrence';
import { byCategory, groupByDate, monthStatus, tracked, totals, within } from './reports';
import type { Data } from './types';

export type Palette = { bg: string; text: string; sub: string; track: string; accent: string; accentText: string; onAccent: string };
/** Widgets run outside the app, so they get finished text and colours. Empty text stands for "not there". */
export type Look = { light: Palette; dark: Palette };
export type MonthProps = Look & { title: string; spent: string; income: string; balance: string; limit: string; used: number };
export type WeekProps = Look & { title: string; total: string; bars: { key: string; day: string; size: number }[] };
export type UpcomingProps = Look & { title: string; total: string; items: { key: string; name: string; detail: string }[] };
export type ExpenseProps = Look & { title: string; total: string; items: { key: string; name: string; amount: string; share: number; color: string }[] };
/** `spent` is short text for the day's spending, and `due` marks planned payments. `today` is set on iOS; Android works it out itself. */
export type CalendarProps = Look & { title: string; total: string; today?: string; names: string[]; days: { key: string; day: string; out: boolean; spent: string; due: boolean }[] };
export type WidgetData = { month: MonthProps; expense: ExpenseProps; upcoming: UpcomingProps; week: WeekProps; calendar: CalendarProps };

export const WIDGETS = [
  { id: 'MonthWidget', key: 'month', title: 'This month', text: 'What you spent, and how much of your limit is left.' },
  { id: 'ExpenseWidget', key: 'expense', title: 'Expenses', text: 'Where your money went this month, with a button to add more.' },
  { id: 'UpcomingWidget', key: 'upcoming', title: 'Upcoming payments', text: 'Your next subscriptions and bills.' },
  { id: 'WeekWidget', key: 'week', title: 'Last 7 days', text: 'Spending for each day, side by side.' },
  { id: 'CalendarWidget', key: 'calendar', title: 'Calendar', text: 'The month at a glance, with what you spent each day and what is due.' },
] as const;

const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Android only redraws widgets when the app runs, so every label carries its date instead of saying "today". */
export const widgetData = (d: Data, look: Look, today: string): WidgetData => {
  const st = d.settings;
  const money = (n: number) => (st.hideBalance ? '••••••' : formatMoney(n, st));
  const ym = ymOf(today, st.monthStart);
  const txs = tracked(d.transactions, st);
  const m = monthStatus(txs, d.budgets, st, ym);
  const limit = m.budget(null);
  const category = (id: string) => d.categories.find((c) => c.id === id);

  const from = addDays(today, -6);
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const spent = days.map((k) => totals(within(txs, { from: k, to: k, label: '' })).expense);
  const most = Math.max(...spent);
  const week = spent.reduce((a, b) => a + b, 0);

  // Overdue payments come first: they are the oldest.
  const open = paymentsBetween(d.plans, [], addMonths(today, -3), addMonths(today, 2), today).filter((p) => p.type === 'expense');
  const soon = open.filter((p) => p.date <= addDays(today, 30));
  const name = (p: (typeof open)[number]) => p.note || category(p.categoryId)?.name || 'Payment';

  // The calendar shows whole calendar months, like the one in the app.
  const cal = ymOf(today);
  const grid = monthGrid(cal, st.weekStart);
  const calendar = monthPeriod(cal);
  const byDay = new Map(groupByDate(within(txs, { from: grid[0], to: grid[grid.length - 1], label: '' })).map((g) => [g.date, g.expense]));
  const due = new Set(paymentsBetween(d.plans, [], grid[0], grid[grid.length - 1], today).filter((p) => p.type === 'expense').map((p) => p.date));
  return {
    month: {
      ...look, title: `${MONTHS[ym.m]} ${ym.y}`, spent: money(m.expense), income: st.expensesOnly ? '' : money(m.income), balance: st.expensesOnly ? '' : money(m.available),
      limit: !limit ? '' : limit.left < 0 ? `${money(-limit.left)} over the limit` : `${money(limit.left)} left to spend`, used: limit ? Math.min(1, limit.used) : 0,
    },
    expense: {
      ...look, title: `Spent in ${MONTHS[ym.m]}`, total: money(m.expense),
      items: byCategory(m.list, 'expense').slice(0, 6).map((r) => ({ key: r.categoryId, name: short(category(r.categoryId)?.name ?? 'Other', 18), amount: money(r.amount), share: st.hideBalance ? 0 : r.share, color: category(r.categoryId)?.color ?? '#7F9AA6' })),
    },
    calendar: {
      ...look, title: `${MONTHS[cal.m]} ${cal.y}`, total: money(totals(within(txs, calendar)).expense), names: Array.from({ length: 7 }, (_, i) => DAYS[(i + st.weekStart) % 7][0]),
      days: grid.map((k) => ({ key: k, day: String(parts(k).d), out: parts(k).m !== cal.m, spent: byDay.get(k) && !st.hideBalance ? compact(byDay.get(k)!, st) : '', due: due.has(k) })),
    },
    week: { ...look, title: `${fmtDay(from)} to ${fmtDay(today)}`, total: money(week), bars: days.map((k, i) => ({ key: k, day: DAYS[weekday(k)][0], size: most && !st.hideBalance ? spent[i] / most : 0 })) },
    upcoming: {
      ...look, title: 'Upcoming payments', total: soon.length ? `${money(soon.reduce((a, p) => a + p.amount, 0))} by ${fmtDay(addDays(today, 30))}` : '',
      items: open.slice(0, 6).map((p) => ({ key: p.key, name: short(name(p), 22), detail: `${money(p.amount)} · ${fmtSmart(p.date, today)}${p.status === 'overdue' ? ', overdue' : ''}` })),
    },
  };
};
