import { DAYS, addDays, addMonths, fmtDay, fmtSmart, monthPeriod, MONTHS, weekday, ymOf } from './dates';
import { formatMoney } from './money';
import { paymentsBetween } from './recurrence';
import { totals, within } from './reports';
import type { Data } from './types';

export type Palette = { bg: string; text: string; sub: string; track: string; accent: string; accentText: string };
/** Widgets run outside the app, so they get finished text and colours. Empty text stands for "not there". */
export type Look = { light: Palette; dark: Palette };
export type MonthProps = Look & { title: string; spent: string; income: string; balance: string; limit: string; used: number };
export type WeekProps = Look & { title: string; total: string; bars: { key: string; day: string; size: number }[] };
export type UpcomingProps = Look & { title: string; total: string; items: { key: string; name: string; detail: string }[] };
export type WidgetData = { month: MonthProps; week: WeekProps; upcoming: UpcomingProps };

export const WIDGETS = [
  { id: 'MonthWidget', key: 'month', title: 'This month', text: 'What you spent, and how much of your limit is left.' },
  { id: 'WeekWidget', key: 'week', title: 'Last 7 days', text: 'Spending for each day, side by side.' },
  { id: 'UpcomingWidget', key: 'upcoming', title: 'Upcoming payments', text: 'The next three subscriptions and bills.' },
] as const;

const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Android only redraws widgets when the app runs, so every label carries its date instead of saying "today". */
export const widgetData = (d: Data, look: Look, today: string): WidgetData => {
  const st = d.settings;
  const money = (n: number) => (st.hideBalance ? '••••••' : formatMoney(n, st));
  const ym = ymOf(today, st.monthStart);
  const m = totals(within(d.transactions, monthPeriod(ym, st.monthStart)));
  const limit = d.budgets.total;
  const left = limit ? limit - m.expense : 0;

  const from = addDays(today, -6);
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const spent = days.map((k) => totals(within(d.transactions, { from: k, to: k, label: '' })).expense);
  const most = Math.max(...spent);
  const week = spent.reduce((a, b) => a + b, 0);

  // Overdue payments come first: they are the oldest.
  const open = paymentsBetween(d.plans, [], addMonths(today, -3), addMonths(today, 2), today).filter((p) => p.type === 'expense');
  const soon = open.filter((p) => p.date <= addDays(today, 30));
  const name = (p: (typeof open)[number]) => p.note || d.categories.find((c) => c.id === p.categoryId)?.name || 'Payment';
  return {
    month: {
      ...look, title: `${MONTHS[ym.m]} ${ym.y}`, spent: money(m.expense), income: money(m.income), balance: money(m.balance),
      limit: !limit ? '' : left < 0 ? `${money(-left)} over the limit` : `${money(left)} left to spend`, used: limit ? Math.min(1, m.expense / limit) : 0,
    },
    week: { ...look, title: `${fmtDay(from)} to ${fmtDay(today)}`, total: money(week), bars: days.map((k, i) => ({ key: k, day: DAYS[weekday(k)][0], size: most && !st.hideBalance ? spent[i] / most : 0 })) },
    upcoming: {
      ...look, title: 'Upcoming payments', total: soon.length ? `${money(soon.reduce((a, p) => a + p.amount, 0))} by ${fmtDay(addDays(today, 30))}` : '',
      items: open.slice(0, 3).map((p) => ({ key: p.key, name: short(name(p), 22), detail: `${money(p.amount)} · ${fmtSmart(p.date, today)}${p.status === 'overdue' ? ', overdue' : ''}` })),
    },
  };
};
