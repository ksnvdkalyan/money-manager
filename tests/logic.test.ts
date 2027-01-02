import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACCENTS, accentColors, contrast, parseHex } from '../src/lib/color';
import * as D from '../src/lib/dates';
import * as F from '../src/lib/files';
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS as S } from '../src/lib/defaults';
import { compact, evaluate, formatMoney, percent, pressKey } from '../src/lib/money';
import { nextOccurrence, occurrencesBetween, paymentsBetween, planHistory, postDue } from '../src/lib/recurrence';
import { goalStatus } from '../src/lib/goals';
import { alignPeriods, buckets, compare, cumulative, groupByDate, monthStatus } from '../src/lib/reports';
import type { Data, Goal, Plan, Transaction } from '../src/lib/types';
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
  const [a, b] = alignPeriods([jan, dec], '2027-01-03');
  assert.deepEqual([a.to, b.to], ['2027-01-03', '2026-12-03']);
  const r = compare(txs, [a, b], 'expense');
  assert.deepEqual(r.totals, [150, 200]);
  assert.deepEqual(r.rows, [{ categoryId: 'food', values: [100, 200] }, { categoryId: 'taxi', values: [50, 0] }]);
  const three = compare(txs, [a, D.yearPeriod(2020), b], 'expense');
  assert.deepEqual([three.totals, three.average], [[150, 0, 200], 116.67]);
  assert.deepEqual(three.rows[1], { categoryId: 'taxi', values: [50, 0, 0] });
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

test('months: carry over the balance and what is left of a limit, or start from zero', () => {
  const txs = [tx('2026-10-05', 1000, { type: 'income' }), tx('2026-11-10', 300), tx('2026-12-10', 400, { categoryId: 'taxi' }), tx('2026-12-11', 50), tx('2027-01-02', 200), tx('2027-01-01', 500, { type: 'income' })];
  const budgets = { total: 500, byCategory: { food: 100, taxi: 300 } };
  const at = (o: Partial<typeof S>, ym = { y: 2027, m: 0 }) => monthStatus(txs, budgets, { ...S, ...o }, ym);
  const own = at({});
  assert.deepEqual([own.income, own.expense, own.carried, own.available, own.budget(null)!.limit], [500, 200, 0, 300, 500]);
  const on = at({ carryOver: true });
  assert.deepEqual([on.carried, on.available], [250, 550]);
  assert.deepEqual([on.budget(null)!.extra, on.budget(null)!.left], [50, 350]);
  assert.deepEqual([on.budget('food')!.limit, on.budget('food')!.left], [150, -50]);
  assert.deepEqual([on.budget('taxi')!.extra, on.budget('taxi')!.limit], [-100, 200]);
  assert.equal(on.budget('gym'), undefined);
  // Nothing was tracked in September, so October gets nothing extra.
  assert.equal(at({ carryOver: true }, { y: 2026, m: 9 }).budget(null)!.extra, 0);
  const only = at({ carryOver: true, expensesOnly: true });
  assert.deepEqual([only.income, only.expense, only.carried, only.budget(null)!.extra], [0, 200, 0, 50]);
  // A limit that was used up twice over last month leaves nothing for this one.
  const gone = monthStatus([tx('2026-12-10', 1400)], budgets, { ...S, carryOver: true }, { y: 2027, m: 0 }).budget(null)!;
  assert.deepEqual([gone.limit, gone.left, gone.used], [-400, -400, Infinity]);
});

test('planned payments: paid, skipped, missed and what is left', () => {
  const p = plan({ startDate: '2026-09-15', auto: false, endDate: '2027-02-15', handled: ['2026-09-15', '2026-10-15', '2026-11-15'] });
  const txs = [tx('2026-09-16', 59, { planId: 'p1', occurrence: '2026-09-15' }), tx('2026-11-15', 61, { planId: 'p1', occurrence: '2026-11-15' }), tx('2026-11-15', 9)];
  const h = planHistory(p, txs, '2027-01-15');
  assert.deepEqual(h.turns.map((t) => [t.date, t.status]), [['2027-01-15', 'due'], ['2026-12-15', 'overdue'], ['2026-11-15', 'paid'], ['2026-10-15', 'skipped'], ['2026-09-15', 'paid']]);
  assert.deepEqual([h.paid, h.skipped, h.overdue, h.paidSum, h.total, h.next], [2, 1, 1, 120, 6, ['2027-02-15']]);
  assert.equal(planHistory(plan({ handled: [] }), [], '2026-02-01').total, undefined);
  // Moving the start keeps the payments made before it.
  assert.equal(planHistory({ ...p, startDate: '2026-12-20' }, txs, '2027-01-15').paid, 2);
  assert.deepEqual(planHistory(plan({ freq: 'once', startDate: '2027-03-01' }), [], '2027-01-15').next, ['2027-03-01']);
  assert.equal(planHistory(plan({ freq: 'year', startDate: '2026-06-01', handled: ['2026-06-01'] }), [], '2027-01-15').next[0], '2027-06-01');
});

test('goals: progress, skipped months and pace', () => {
  const g: Goal = { id: 'g', name: 'Camera', target: 1000, saved: 400, icon: 'camera', color: '#000000', deadline: '2027-04-10', since: '2026-09-28', log: [{ date: '2026-10-02', amount: 250 }, { date: '2026-12-20', amount: 200 }, { date: '2026-12-21', amount: -50 }] };
  const x = goalStatus(g, '2027-01-15');
  assert.deepEqual(x.months.map((m) => [m.m, m.status, m.amount]), [[0, 'open', 0], [11, 'saved', 150], [10, 'skipped', 0], [9, 'saved', 250]]);
  assert.deepEqual([x.skipped, x.left, x.monthly, x.pace], [1, 600, 200, 'behind']);
  assert.equal(goalStatus({ ...g, saved: 700 }, '2027-01-15').pace, 'on');
  assert.equal(goalStatus(g, '2027-05-01').pace, 'late');
  const full = goalStatus({ ...g, saved: 1000 }, '2027-03-15');
  assert.deepEqual([full.pace, full.months[0].m, full.monthly], ['reached', 11, 0]);
  const old = goalStatus({ ...g, since: undefined, log: undefined }, '2027-01-15');
  assert.deepEqual([old.months, old.pace, old.skipped], [[], null, 0]);
});

test('percentages: nothing shared shows an amount', () => {
  assert.deepEqual([percent(0.1234), percent(0.0004), percent(0), percent(-0.5, 'always'), percent(0.5, 'always')], ['12.3%', '<0.1%', '0.0%', '−50.0%', '+50.0%']);
  const txs = [tx('2027-01-01', 7531), tx('2027-01-02', 2469, { categoryId: 'taxi', note: 'Airport' })];
  const csv = F.toShareCSV(txs, DEFAULT_CATEGORIES);
  assert.ok(csv.includes('Expense,Food,75.3%') && csv.includes('Expense,Taxi,24.7%'), csv);
  for (const out of [csv, F.toShareHTML(txs, DEFAULT_CATEGORIES, 'Report')]) assert.ok(!/7531|2469|₹|Airport/.test(out));
  assert.ok(!/Income|Balance/.test(F.toHTML(txs, DEFAULT_CATEGORIES, { ...S, expensesOnly: true }, 'x')));
});

test('backup: goal history and new settings survive, and old backups still open', () => {
  const g: Goal = { id: 'g', name: 'Trip', target: 10, saved: 5, icon: 'car', color: '#123456', since: '2026-12-01', log: [{ date: '2026-12-02', amount: 5 }] };
  const data: Data = { transactions: [], categories: DEFAULT_CATEGORIES, plans: [], goals: [g], budgets: { total: null, byCategory: {} }, settings: { ...S, motion: 'fast', carryOver: true } };
  assert.deepEqual(F.fromBackup(F.toBackup(data)), data);
  const old = JSON.parse(F.toBackup(data));
  delete old.data.goals[0].since; delete old.data.goals[0].log;
  for (const k of ['motion', 'carryOver', 'expensesOnly', 'percentOnly']) delete old.data.settings[k];
  assert.deepEqual(F.fromBackup(JSON.stringify(old)).settings, S);
  old.data.settings.motion = 'warp'; old.data.goals[0].log = [{ date: 'x', amount: 1 }, { date: '2026-12-02', amount: 5 }];
  assert.equal(F.fromBackup(JSON.stringify(old)).settings.motion, 'normal');
  assert.equal(F.fromBackup(JSON.stringify(old)).goals[0].log!.length, 1);
});

test('widgets: expenses by category and the month calendar', () => {
  const look = { light: {} as Palette, dark: {} as Palette };
  const data: Data = {
    categories: DEFAULT_CATEGORIES, goals: [], settings: S, budgets: { total: null, byCategory: {} },
    transactions: [tx('2027-01-18', 2300), tx('2027-01-18', 700, { categoryId: 'taxi' }), tx('2026-12-31', 999), tx('2027-01-01', 5000, { type: 'income' })],
    plans: [plan({ id: 'a', startDate: '2027-01-20' }), plan({ id: 'c', type: 'income', startDate: '2027-01-19' })],
  };
  const w = widgetData(data, look, '2027-01-18');
  assert.deepEqual([w.expense.title, w.expense.total, w.expense.items.map((x) => `${x.name} ${x.amount}`)], ['Spent in January', '₹3,000', ['Food ₹2,300', 'Taxi ₹700']]);
  assert.equal(w.calendar.days.length % 7, 0);
  const day = (k: string) => w.calendar.days.find((d) => d.key === k)!;
  assert.deepEqual([day('2027-01-18').spent, day('2027-01-20').due, day('2027-01-19').due, day('2026-12-31').out, day('2027-01-01').spent], ['3K', true, false, true, '']);
  const only = widgetData({ ...data, settings: { ...S, expensesOnly: true } }, look, '2027-01-18');
  assert.deepEqual([only.month.income, only.month.balance, only.month.spent], ['', '', '₹3,000']);
  const hidden = widgetData({ ...data, settings: { ...S, hideBalance: true } }, look, '2027-01-18');
  assert.ok(!/₹|3K/.test(JSON.stringify([hidden.expense, hidden.calendar])) && hidden.expense.items.every((x) => x.share === 0));
});
