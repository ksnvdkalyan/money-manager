import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACCENTS, accentColors, contrast, parseHex } from '../src/lib/color';
import * as D from '../src/lib/dates';
import * as F from '../src/lib/files';
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS as S } from '../src/lib/defaults';
import { compact, evaluate, formatMoney, pressKey } from '../src/lib/money';
import { nextOccurrence, occurrencesBetween, paymentsBetween, postDue } from '../src/lib/recurrence';
import { alignPeriods, buckets, compare, cumulative, groupByDate } from '../src/lib/reports';
import type { Data, Plan, Transaction } from '../src/lib/types';
import { widgetData, type Palette } from '../src/lib/widgets';

let n = 0;
const id = () => `t${n++}`;
const tx = (date: string, amount: number, o: Partial<Transaction> = {}): Transaction => ({ id: id(), type: 'expense', amount, categoryId: 'food', note: '', date, createdAt: n, ...o });
const plan = (o: Partial<Plan> = {}): Plan => ({ id: 'p1', type: 'expense', amount: 59, categoryId: 'subs', note: 'Google One', startDate: '2026-01-31', freq: 'month', interval: 1, auto: true, handled: [], ...o });

test('dates: clamping, leap years, periods', () => {
  assert.equal(D.addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(D.addMonths('2026-01-15', -2), '2025-11-15');
  assert.equal(D.addDays('2024-02-28', 1), '2024-02-29');
  assert.deepEqual(D.monthPeriod({ y: 2026, m: 11 }, 25), { from: '2026-12-25', to: '2027-01-24', label: 'Dec 2026' });
  assert.deepEqual(D.ymOf('2027-01-01', 25), { y: 2026, m: 11 });
  assert.equal(D.weekPeriod('2027-01-01', 1).from, '2026-12-28');
  assert.equal(D.weekPeriod('2027-01-03', 0).from, '2027-01-03');
  assert.equal(D.isValidKey('2026-02-30'), false);
  const g = D.monthGrid({ y: 2027, m: 0 }, 0);
  assert.equal(g[0], '2026-12-27');
  assert.equal(g.length, 42);
});

test('recurrence: month-end anchoring and range queries', () => {
  assert.deepEqual(occurrencesBetween(plan(), '2026-01-01', '2026-04-30'), ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
  for (const p of [plan(), plan({ freq: 'day', interval: 3 }), plan({ freq: 'week', interval: 2 }), plan({ freq: 'year', startDate: '2024-02-29' })]) {
    const all = occurrencesBetween(p, p.startDate, '2031-12-31');
    assert.deepEqual(occurrencesBetween(p, '2029-01-01', '2029-12-31'), all.filter((k) => k.startsWith('2029')));
  }
  assert.deepEqual(occurrencesBetween(plan({ endDate: '2026-02-28' }), '2026-01-01', '2027-01-01').length, 2);
  assert.deepEqual(occurrencesBetween(plan({ freq: 'once' }), '2026-01-01', '2027-01-01'), ['2026-01-31']);
});

test('recurrence: automatic posting happens once, and never for manual plans', () => {
  const r = postDue([plan(), plan({ id: 'p2', auto: false })], '2026-03-31', id);
  assert.equal(r.transactions.length, 3);
  assert.equal(postDue(r.plans, '2026-03-31', id).transactions.length, 0);
  assert.equal(nextOccurrence(r.plans[0]), '2026-04-30');
  assert.equal(nextOccurrence(r.plans[1]), '2026-01-31');
  assert.equal(nextOccurrence(plan({ freq: 'once', handled: ['2026-01-31'] })), undefined);
  const pays = paymentsBetween(r.plans, r.transactions, '2026-03-01', '2026-04-30', '2026-03-31');
  assert.deepEqual(pays.map((p) => [p.planId, p.status]), [['p1', 'paid'], ['p2', 'due'], ['p1', 'upcoming'], ['p2', 'upcoming']]);
});

test('money: formats, compact values, keypad', () => {
  assert.equal(formatMoney(-1234567.5, S), '−₹12,34,567.50');
  assert.equal(formatMoney(1234567.5, { ...S, numberFormat: 'intl' }), '₹1,234,567.50');
  assert.equal(formatMoney(1234.5, { ...S, numberFormat: 'european', symbolAfter: true, currency: 'EUR' }), '1.234,50\u00a0€');
  assert.equal(formatMoney(2199, S), '₹2,199');
  assert.equal(formatMoney(-0.2, { ...S, decimals: 'never' }), '₹0');
  assert.equal(compact(2199, S), '2.2K');
  assert.equal(compact(109282, S), '1.1L');
  assert.equal(compact(999960, { ...S, numberFormat: 'intl' }), '1M');
  const type = (keys: string[]) => keys.reduce(pressKey, '');
  assert.equal(type(['+', '5', '5', '3']), '553');
  assert.equal(type(['0', '0', '5', '.', '5', '5', '5']), '5.55');
  assert.equal(evaluate(type(['1', '0', '+', '-', '4', '.', '5'])), 5.5);
  assert.equal(evaluate('0.1+0.2'), 0.3);
  assert.equal(evaluate(''), 0);
});

test('reports: grouping, buckets and comparisons', () => {
  const txs = [tx('2027-01-01', 100), tx('2027-01-03', 50, { categoryId: 'taxi' }), tx('2026-12-02', 200), tx('2026-12-30', 999), tx('2027-01-02', 5000, { type: 'income' })];
  assert.deepEqual(groupByDate(txs).map((g) => g.date), ['2027-01-03', '2027-01-02', '2027-01-01', '2026-12-30', '2026-12-02']);
  const jan = D.monthPeriod({ y: 2027, m: 0 });
  const dec = D.monthPeriod({ y: 2026, m: 11 });
  const [a, b] = alignPeriods(jan, dec, '2027-01-03');
  assert.deepEqual([a.to, b.to], ['2027-01-03', '2026-12-03']);
  const r = compare(txs, a, b, 'expense');
  assert.deepEqual([r.totalA, r.totalB, r.diff, r.pct], [150, 200, -50, -25]);
  assert.deepEqual(r.rows, [{ categoryId: 'food', a: 100, b: 200 }, { categoryId: 'taxi', a: 50, b: 0 }]);
  assert.equal(compare(txs, a, D.yearPeriod(2020), 'expense').pct, null);
  assert.equal(cumulative(txs, dec, 'expense').at(-1), 1199);
  for (const p of [D.weekPeriod('2027-01-01'), jan, D.yearPeriod(2026), D.yearPeriod(2026, 15), D.customPeriod('2020-02-29', '2027-01-31')]) {
    const bs = buckets(txs, p);
    assert.equal(bs[0].from, p.from);
    assert.equal(bs.at(-1)!.to, p.to);
    bs.slice(1).forEach((x, i) => assert.equal(x.from, D.addDays(bs[i].to, 1)));
    assert.ok(bs.length <= 25, `${p.label}: ${bs.length}`);
  }
});

test('export and import: CSV and Excel keep every field', () => {
  const txs = [tx('2027-01-01', 2199.5, { categoryId: 'subs', note: 'Hotstar, "yearly" <₹> & more\nline two' }), tx('2026-12-31', 80000, { type: 'income', categoryId: 'salary', note: '' })];
  for (const rows of [F.parseCSV(F.toCSV(txs, DEFAULT_CATEGORIES, S)), F.parseXLSX(F.toXLSX(txs, DEFAULT_CATEGORIES, S))]) {
    const t = F.readTable(rows);
    const { rows: got, skipped } = F.interpret(t, t.order);
    assert.equal(skipped, 0);
    assert.deepEqual(got, [
      { date: '2027-01-01', type: 'expense', category: 'Subscriptions', amount: 2199.5, note: txs[0].note },
      { date: '2026-12-31', type: 'income', category: 'Salary', amount: 80000, note: '' },
    ]);
    assert.equal(F.withoutDuplicates(got, txs, DEFAULT_CATEGORIES).length, 0);
    assert.equal(F.withoutDuplicates([...got, got[0]], txs, DEFAULT_CATEGORIES).length, 1);
  }
});

test('import: other apps’ layouts', () => {
  const read = (csv: string) => { const t = F.readTable(F.parseCSV(csv)); return { ...F.interpret(t, t.order), t }; };
  const signed = read('Date;Title;Amount\n25/12/2026;Tea;-1.250,50\n26/12/2026;Pay;900');
  assert.deepEqual(signed.rows.map((r) => [r.date, r.type, r.amount]), [['2026-12-25', 'expense', 1250.5], ['2026-12-26', 'income', 900]]);
  const bank = read('My Bank\nTransaction Date,Description,Debit,Credit\n"Dec 5, 2026",ATM,"₹1,500.00",\n6 Jan 2027,Salary,,50000\nTotal,,1,2');
  assert.deepEqual(bank.rows.map((r) => [r.date, r.type, r.amount]), [['2026-12-05', 'expense', 1500], ['2027-01-06', 'income', 50000]]);
  assert.equal(bank.skipped, 1);
  assert.equal(read('Date,Amount\n12/31/2026,5').rows[0].date, '2026-12-31');
  assert.equal(read('Date,Amount\n01/02/2026,5').t.ambiguous, true);
  assert.equal(F.parseDate('46388', 'dmy'), '2027-01-01');
  assert.throws(() => read('hello,world\n1,2'), /header/);
});

test('backup: round trip, and damaged files are refused', () => {
  const data: Data = { transactions: [tx('2027-01-01', 5)], categories: DEFAULT_CATEGORIES, plans: [plan()], goals: [], budgets: { total: 100, byCategory: { food: 5 } }, settings: S };
  assert.deepEqual(F.fromBackup(F.toBackup(data)), data);
  assert.throws(() => F.fromBackup('nope'), /not a Money Manager/);
  assert.throws(() => F.fromBackup('{"app":"other"}'), /not a Money Manager/);
  assert.throws(() => F.fromBackup(F.toBackup({ ...data, transactions: [tx('2027-13-01', 5)] })), /damaged/);
  assert.throws(() => F.fromBackup(F.toBackup({ ...data, plans: [plan({ interval: 0 })] })), /damaged/);
});

test('accent: every colour stays readable in both themes', () => {
  assert.equal(parseHex(' 3af '), '#33AAFF');
  assert.equal(parseHex('#12a594'), '#12A594');
  for (const bad of ['', '#12', 'blue', '#12345g', null, 7]) assert.equal(parseHex(bad), null);
  const extremes = ['#000000', '#FFFFFF', '#808080', '#FFFF00', '#0000FF', '#1B1B1B', 'nonsense'];
  for (const [page, card] of [['#000000', '#1B1B1B'], ['#F3F3F0', '#FFFFFF']]) for (const hex of [...ACCENTS.map((a) => a[1]), ...extremes]) {
    const x = accentColors(hex, page, card);
    assert.ok(contrast(x.accent, card) >= 1.5, `${hex} button on ${card}`);
    assert.ok(contrast(x.onAccent, x.accent) >= 4.5, `${hex} label on button: ${contrast(x.onAccent, x.accent)}`);
    assert.ok(contrast(x.accentText, card) >= 4.5 && contrast(x.accentText, page) >= 4.5, `${hex} text on ${card}`);
  }
});

test('accent: a backup with a bad colour restores with the default', () => {
  const data = { transactions: [], categories: DEFAULT_CATEGORIES, plans: [], goals: [], budgets: { total: null, byCategory: {} } };
  const read = (accent: unknown) => F.fromBackup(JSON.stringify({ app: 'money-manager', version: 1, data: { ...data, settings: { ...S, accent } } })).settings.accent;
  assert.equal(read('#FFC422'), '#FFC422');
  assert.equal(read('red;'), S.accent);
  assert.equal(read(undefined), S.accent);
});

test('widgets: month, last 7 days and the next payments', () => {
  const look = { light: {} as Palette, dark: {} as Palette };
  const data: Data = {
    categories: DEFAULT_CATEGORIES, goals: [], settings: { ...S, currency: 'INR' }, budgets: { total: 1000, byCategory: {} },
    transactions: [tx('2027-01-18', 300), tx('2027-01-12', 100), tx('2027-01-11', 50), tx('2026-12-31', 999), tx('2027-01-01', 5000, { type: 'income' })],
    plans: [plan({ id: 'a', note: 'Hotstar', startDate: '2027-01-20' }), plan({ id: 'b', note: 'Gym', startDate: '2027-01-10', auto: false }), plan({ id: 'c', type: 'income', note: 'Salary', startDate: '2027-01-19' })],
  };
  const w = widgetData(data, look, '2027-01-18');
  assert.equal(w.month.title, 'January 2027');
  assert.equal(w.month.spent, '₹450');
  assert.equal(w.month.limit, '₹550 left to spend');
  assert.equal(w.week.total, '₹400');
  assert.deepEqual(w.week.bars.map((b) => b.size > 0), [true, false, false, false, false, false, true]);
  assert.deepEqual(w.upcoming.items.map((x) => `${x.name}: ${x.detail}`), ['Gym: ₹59 · 10 Jan, overdue', 'Hotstar: ₹59 · 20 Jan', 'Gym: ₹59 · 10 Feb', 'Hotstar: ₹59 · 20 Feb', 'Gym: ₹59 · 10 Mar']);
  const hidden = JSON.stringify(widgetData({ ...data, settings: { ...data.settings, hideBalance: true } }, look, '2027-01-18'));
  assert.ok(!/₹|"size":0\.\d/.test(hidden), hidden);
  const fresh = widgetData({ ...data, transactions: [], plans: [], budgets: { total: null, byCategory: {} } }, look, '2027-01-18');
  assert.ok(fresh.week.bars.every((b) => b.size === 0) && fresh.month.limit === '' && !fresh.upcoming.items.length);
});

test('plan icons: follow the payments and survive a backup, unless they are not pictures', () => {
  const image = 'data:image/webp;base64,UklGRg==';
  const p = plan({ image, startDate: '2027-01-20' });
  assert.equal(paymentsBetween([p], [tx('2027-01-02', 59, { planId: 'p1' })], '2027-01-01', '2027-01-31', '2027-01-18').filter((x) => x.image === image).length, 2);
  const back = (x: string) => F.fromBackup(F.toBackup({ transactions: [], categories: DEFAULT_CATEGORIES, plans: [{ ...p, image: x }], goals: [], budgets: { total: null, byCategory: {} }, settings: S })).plans[0].image;
  assert.equal(back(image), image);
  assert.equal(back('https://example.com/track.png'), undefined);
});
