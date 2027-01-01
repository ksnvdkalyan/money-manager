import { MON, addDays, diffDays, fmtDay, inPeriod, parts, periodDays } from './dates';
import { round2, sum } from './money';
import type { Period, Transaction, TxType } from './types';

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

/** Cuts both periods to the days elapsed so far, so a part-finished month is compared fairly. */
export const alignPeriods = (a: Period, b: Period, today: string): [Period, Period] => {
  const elapsed = (p: Period) => (inPeriod(today, p) ? diffDays(p.from, today) + 1 : periodDays(p));
  const n = Math.min(elapsed(a), elapsed(b));
  const cut = (p: Period): Period => ({ ...p, to: addDays(p.from, Math.min(n, periodDays(p)) - 1) });
  return [cut(a), cut(b)];
};

export const compare = (txs: Transaction[], a: Period, b: Period, type: TxType) => {
  const ta = within(txs, a);
  const tb = within(txs, b);
  const ca = byCategory(ta, type);
  const cb = new Map(byCategory(tb, type).map((c) => [c.categoryId, c.amount]));
  const rows = ca.map((c) => ({ categoryId: c.categoryId, a: c.amount, b: cb.get(c.categoryId) ?? 0 }));
  for (const [categoryId, amount] of cb) if (!ca.some((c) => c.categoryId === categoryId)) rows.push({ categoryId, a: 0, b: amount });
  rows.sort((x, y) => Math.max(y.a, y.b) - Math.max(x.a, x.b));
  const totalA = totals(ta)[type];
  const totalB = totals(tb)[type];
  return { rows, totalA, totalB, diff: round2(totalA - totalB), pct: totalB ? ((totalA - totalB) / totalB) * 100 : null };
};
