import { addDays, addMonths, diffDays, todayKey } from './dates';
import { round2 } from './money';
import type { Plan, Transaction } from './types';

type Sched = Pick<Plan, 'startDate' | 'freq' | 'interval' | 'endDate'>;

/** The nth scheduled day. Always counted from the start, so the 31st returns after a short month. */
export const occurrenceAt = (p: Sched, n: number) => {
  const step = n * Math.max(1, p.interval);
  switch (p.freq) {
    case 'once': return p.startDate;
    case 'day': return addDays(p.startDate, step);
    case 'week': return addDays(p.startDate, step * 7);
    case 'month': return addMonths(p.startDate, step);
    case 'year': return addMonths(p.startDate, step * 12);
  }
};

const MAX_UNIT = { once: 1, day: 1, week: 7, month: 31, year: 366 };

export const occurrencesBetween = (p: Sched, from: string, to: string): string[] => {
  const end = p.endDate && p.endDate < to ? p.endDate : to;
  if (p.startDate > end) return [];
  if (p.freq === 'once') return p.startDate >= from ? [p.startDate] : [];
  // Skip ahead using the longest possible unit, which can only undershoot.
  let n = Math.max(0, Math.floor(diffDays(p.startDate, from) / (MAX_UNIT[p.freq] * Math.max(1, p.interval))));
  const out: string[] = [];
  for (;;) {
    const k = occurrenceAt(p, n++);
    if (k > end) return out;
    if (k >= from) out.push(k);
  }
};

export const openOccurrences = (p: Plan, from: string, to: string) => {
  const done = new Set(p.handled);
  return occurrencesBetween(p, from, to).filter((k) => !done.has(k));
};

/** The next unpaid day, which may be overdue. Undefined once the plan has finished. */
export const nextOccurrence = (p: Plan): string | undefined => {
  const done = new Set(p.handled);
  for (let n = 0; n <= done.size; n++) {
    const k = occurrenceAt(p, n);
    if (p.endDate && k > p.endDate) return undefined;
    if (!done.has(k)) return k;
    if (p.freq === 'once') return undefined;
  }
  return undefined;
};

/** Records every automatic payment due up to today. */
export const postDue = (plans: Plan[], today: string, newId: () => string, now = Date.now()) => {
  const transactions: Transaction[] = [];
  const next = plans.map((p) => {
    if (!p.auto) return p;
    const due = openOccurrences(p, p.startDate, today);
    if (!due.length) return p;
    due.forEach((date, i) =>
      transactions.push({
        id: newId(), type: p.type, amount: p.amount, categoryId: p.categoryId, note: p.note,
        date, createdAt: now + i, planId: p.id, occurrence: date,
      }),
    );
    return { ...p, handled: [...p.handled, ...due] };
  });
  return { transactions, plans: transactions.length ? next : plans };
};

const UNIT = { day: 'day', week: 'week', month: 'month', year: 'year', once: '' };
export const describeFreq = (p: Pick<Plan, 'freq' | 'interval'>) =>
  p.freq === 'once' ? 'One time' : p.interval > 1 ? `Every ${p.interval} ${UNIT[p.freq]}s` : `Every ${UNIT[p.freq]}`;

export type PayStatus = 'paid' | 'overdue' | 'due' | 'upcoming';
export type Payment = {
  key: string; planId: string; date: string; status: PayStatus; amount: number;
  type: Plan['type']; categoryId: string; note: string; image?: string; txId?: string;
};

/** Past and future payments of every plan in a range: what was paid, and what is still to come. */
export const paymentsBetween = (plans: Plan[], txs: Transaction[], from: string, to: string, today = todayKey()): Payment[] => {
  const images = new Map(plans.map((p) => [p.id, p.image]));
  const out: Payment[] = txs
    .filter((t) => t.planId && t.date >= from && t.date <= to)
    .map((t) => ({
      key: t.id, planId: t.planId!, date: t.date, status: 'paid', amount: t.amount,
      type: t.type, categoryId: t.categoryId, note: t.note, image: images.get(t.planId!), txId: t.id,
    }));
  for (const p of plans)
    for (const date of openOccurrences(p, from, to))
      out.push({
        key: p.id + date, planId: p.id, date, status: date < today ? 'overdue' : date === today ? 'due' : 'upcoming',
        amount: p.amount, type: p.type, categoryId: p.categoryId, note: p.note, image: p.image,
      });
  return out.sort((a, b) => a.date.localeCompare(b.date));
};

export type Turn = { date: string; status: 'paid' | 'skipped' | 'overdue' | 'due'; tx?: Transaction };
/** How a plan has gone so far: every scheduled day up to today, newest first, and what comes next. */
export const planHistory = (p: Plan, txs: Transaction[], today = todayKey()) => {
  const paid = new Map(txs.filter((t) => t.planId === p.id).map((t) => [t.occurrence ?? t.date, t]));
  const done = new Set(p.handled);
  // A plan whose start was moved still has the days settled before that.
  const days = new Set([...done, ...paid.keys(), ...occurrencesBetween(p, p.startDate, today)]);
  const turns: Turn[] = [...days].sort((a, b) => b.localeCompare(a)).map((date) => {
    const tx = paid.get(date);
    return { date, tx, status: tx ? 'paid' : done.has(date) ? 'skipped' : date < today ? 'overdue' : 'due' };
  });
  const count = (s: Turn['status']) => turns.filter((t) => t.status === s).length;
  const ends = p.freq === 'once' ? p.startDate : p.endDate;
  return {
    turns, paid: count('paid'), skipped: count('skipped'), overdue: count('overdue'),
    paidSum: round2(turns.reduce((a, t) => a + (t.tx?.amount ?? 0), 0)),
    next: openOccurrences(p, addDays(today, 1), ends && ends > today ? ends : addMonths(today, 12 * 6)).slice(0, 3),
    /** Number of payments from first to last. Undefined for plans with no end. */
    total: ends ? new Set([...days, ...occurrencesBetween(p, p.startDate, ends)]).size : undefined,
  };
};
