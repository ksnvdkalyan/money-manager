import type { Period } from './types';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MON = MONTHS.map((m) => m.slice(0, 3));
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const pad = (n: number, w = 2) => String(n).padStart(w, '0');
export const makeKey = (y: number, m: number, d: number) => `${pad(y, 4)}-${pad(m + 1)}-${pad(d)}`;
export const toKey = (d: Date) => makeKey(d.getFullYear(), d.getMonth(), d.getDate());
export const todayKey = () => toKey(new Date());
export const parts = (k: string) => ({ y: +k.slice(0, 4), m: +k.slice(5, 7) - 1, d: +k.slice(8, 10) });

// Day arithmetic runs in UTC so daylight-saving changes can never add or drop a day.
const utc = (k: string) => {
  const { y, m, d } = parts(k);
  return Date.UTC(y, m, d);
};
const fromUtc = (t: number) => {
  const d = new Date(t);
  return makeKey(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};
export const addDays = (k: string, n: number) => fromUtc(utc(k) + n * 864e5);
export const diffDays = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 864e5);
export const weekday = (k: string) => new Date(utc(k)).getUTCDay();
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
/** Adds months, clamping to the last day when the target month is shorter. */
export const addMonths = (k: string, n: number) => {
  const { y, m, d } = parts(k);
  const t = y * 12 + m + n;
  const ny = Math.floor(t / 12);
  const nm = t - ny * 12;
  return makeKey(ny, nm, Math.min(d, daysInMonth(ny, nm)));
};
export const isValidKey = (k: unknown): k is string => {
  if (typeof k !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(k)) return false;
  const { y, m, d } = parts(k);
  return y >= 1900 && m >= 0 && m < 12 && d >= 1 && d <= daysInMonth(y, m);
};

export const fmtDay = (k: string) => `${parts(k).d} ${MON[parts(k).m]}`;
export const fmtFull = (k: string) => `${fmtDay(k)} ${parts(k).y}`;
export const fmtSmart = (k: string, today = todayKey()) => (parts(k).y === parts(today).y ? fmtDay(k) : fmtFull(k));
export const relDay = (k: string, today = todayKey()) => {
  const n = diffDays(today, k);
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : DAYS[weekday(k)];
};

/* ---- Periods ---- */
export type YM = { y: number; m: number };
export const shiftYM = ({ y, m }: YM, n: number): YM => {
  const t = y * 12 + m + n;
  return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 };
};
export const monthPeriod = ({ y, m }: YM, startDay = 1): Period => {
  const from = makeKey(y, m, startDay);
  return { from, to: addDays(addMonths(from, 1), -1), label: `${MON[m]} ${y}` };
};
/** The budget month a day belongs to, given the day months start on. */
export const ymOf = (k: string, startDay = 1): YM => {
  const { y, m, d } = parts(k);
  return d >= startDay ? { y, m } : shiftYM({ y, m }, -1);
};
export const weekPeriod = (k: string, weekStart = 0): Period => {
  const from = addDays(k, -((weekday(k) - weekStart + 7) % 7));
  const to = addDays(from, 6);
  return { from, to, label: `${fmtDay(from)} – ${fmtDay(to)}` };
};
export const yearPeriod = (y: number, startDay = 1): Period => {
  const from = makeKey(y, 0, startDay);
  return { from, to: addDays(addMonths(from, 12), -1), label: String(y) };
};
export const customPeriod = (a: string, b: string): Period => {
  const [from, to] = a <= b ? [a, b] : [b, a];
  const sameYear = parts(from).y === parts(to).y;
  return { from, to, label: `${sameYear ? fmtDay(from) : fmtFull(from)} – ${fmtFull(to)}` };
};
export const periodDays = (p: Period) => diffDays(p.from, p.to) + 1;
export const inPeriod = (k: string, p: Period) => k >= p.from && k <= p.to;

/** Six-row-max grid of day keys covering a calendar month. */
export const monthGrid = ({ y, m }: YM, weekStart = 0) => {
  const first = makeKey(y, m, 1);
  const lead = (weekday(first) - weekStart + 7) % 7;
  const start = addDays(first, -lead);
  const rows = Math.ceil((lead + daysInMonth(y, m)) / 7);
  return Array.from({ length: rows * 7 }, (_, i) => addDays(start, i));
};
