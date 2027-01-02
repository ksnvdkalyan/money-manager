import { MON, addDays, diffDays, fmtDay, inPeriod, monthPeriod, parts, periodDays, shiftYM, type YM } from './dates';
import { round2, sum } from './money';
import type { Budgets, Period, Settings, Transaction, TxType } from './types';

export const totals = (txs: Transaction[]) => {
  const income = sum(txs.filter((t) => t.type === 'income').map((t) => t.amount));
  const expense = sum(txs.filter((t) => t.type === 'expense').map((t) => t.amount));
  return { income, expense, balance: round2(income - expense) };
};

export const within = (txs: Transaction[], p: Period) => txs.filter((t) => inPeriod(t.date, p));

export const groupByDate = (txs: Transaction[]) => {
  const map = new Map<string, Transaction[]>();
  for (const t of txs) {
    const list = map.get(t.date);
    if (list) list.push(t);
    else map.set(t.date, [t]);
  }
  return [...map]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, items]) => ({ date, items: items.sort((a, b) => b.createdAt - a.createdAt), ...totals(items) }));
};

export const byCategory = (txs: Transaction[], type: TxType) => {
  const map = new Map<string, number>();
  let total = 0;
  for (const t of txs) if (t.type === type) {
    map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amount);
    total += t.amount;
  }
  return [...map]
    .map(([categoryId, amount]) => ({ categoryId, amount: round2(amount), share: total ? amount / total : 0 }))
    .sort((a, b) => b.amount - a.amount);
};

export type Bucket = { label: string; from: string; to: string; income: number; expense: number };
/** Splits a period into days, weeks, months or years, whichever gives a readable number of bars. */
export const buckets = (txs: Transaction[], p: Period): Bucket[] => {
  const days = periodDays(p);
  const out: Bucket[] = [];
  let from = p.from;
  while (from <= p.to) {
    const { y, m } = parts(from);
    let to: string;
    let label: string;
    if (days <= 7) [to, label] = [from, fmtDay(from)];
    else if (days <= 62) {
      to = addDays(from, 6);
      label = fmtDay(from);
    } else if (days <= 750) {
      const { d } = parts(p.from);
      const next = `${m === 11 ? y + 1 : y}-${String(((m + 1) % 12) + 1).padStart(2, '0')}-${String(Math.min(d, 28)).padStart(2, '0')}`;
      [to, label] = [addDays(next, -1), days > 366 ? `${MON[m]} ${String(y).slice(2)}` : MON[m]];
    } else [to, label] = [`${y}-12-31`, String(y)];
    if (to > p.to) to = p.to;
    const t = totals(within(txs, { from, to, label }));
    out.push({ label, from, to, income: t.income, expense: t.expense });
    from = addDays(to, 1);
  }
  return out;
};

/** Running total for each day of the period. */
export const cumulative = (txs: Transaction[], p: Period, type: TxType) => {
  const out = new Array<number>(periodDays(p)).fill(0);
  for (const t of txs) if (t.type === type && inPeriod(t.date, p)) out[diffDays(p.from, t.date)] += t.amount;
  for (let i = 1; i < out.length; i++) out[i] += out[i - 1];
  return out.map(round2);
};

/** Cuts every period to the days elapsed so far, so a part-finished month is compared fairly. */
export const alignPeriods = (list: Period[], today: string): Period[] => {
  const n = Math.min(...list.map((p) => (inPeriod(today, p) ? diffDays(p.from, today) + 1 : periodDays(p))));
  return list.map((p) => ({ ...p, to: addDays(p.from, Math.min(n, periodDays(p)) - 1) }));
};

/** Totals and categories for any number of periods, with values in the order the periods were given. */
export const compare = (txs: Transaction[], periods: Period[], type: TxType) => {
  const lists = periods.map((p) => within(txs, p));
  const rows = new Map<string, number[]>();
  lists.forEach((l, i) => {
    for (const x of byCategory(l, type)) {
      if (!rows.has(x.categoryId)) rows.set(x.categoryId, periods.map(() => 0));
      rows.get(x.categoryId)![i] = x.amount;
    }
  });
  const sums = lists.map((l) => totals(l)[type]);
  return {
    rows: [...rows].map(([categoryId, values]) => ({ categoryId, values })).sort((x, y) => Math.max(...y.values) - Math.max(...x.values)),
    totals: sums, average: round2(sum(sums) / Math.max(1, sums.length)),
  };
};

/** Leaves out income when only expenses are tracked. Works for transactions, planned payments and categories. */
export const tracked = <T extends { type: TxType }>(list: T[], st: Pick<Settings, 'expensesOnly'>) => (st.expensesOnly ? list.filter((x) => x.type === 'expense') : list);

/** A month's totals and limits, including what the month before hands over when that is turned on. */
export const monthStatus = (all: Transaction[], budgets: Budgets, st: Pick<Settings, 'monthStart' | 'carryOver' | 'expensesOnly'>, ym: YM) => {
  const txs = tracked(all, st);
  const period = monthPeriod(ym, st.monthStart);
  const list = within(txs, period);
  const sum_ = totals(list);
  const carried = st.carryOver && !st.expensesOnly ? totals(txs.filter((t) => t.date < period.from)).balance : 0;
  const last = within(txs, monthPeriod(shiftYM(ym, -1), st.monthStart));
  const spentIn = (from: Transaction[], id: string | null) => sum(from.filter((t) => t.type === 'expense' && (!id || t.categoryId === id)).map((t) => t.amount));
  /** One budget, or the limit for everything when id is null. Undefined when none is set. */
  const budget = (id: string | null) => {
    const base = id ? budgets.byCategory[id] : budgets.total;
    if (!base) return undefined;
    // A month with no entries at all was not tracked, so it has nothing to hand over.
    const extra = st.carryOver && last.length ? round2(base - spentIn(last, id)) : 0;
    const limit = round2(base + extra);
    const spent = spentIn(list, id);
    return { base, extra, limit, spent, left: round2(limit - spent), used: limit > 0 ? spent / limit : spent > 0 || extra < 0 ? Infinity : 0 };
  };
  return { period, list, ...sum_, carried, available: round2(sum_.balance + carried), budget };
};
