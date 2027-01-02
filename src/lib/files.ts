import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { parseHex } from './color';
import { isIcon } from './icon-data';
import { fmtFull, isValidKey, makeKey, MON, todayKey } from './dates';
import { formatMoney, percent, round2 } from './money';
import { byCategory, totals } from './reports';
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from './defaults';
import type { Category, Data, Goal, Plan, Settings, Transaction, TxType } from './types';

/* ---- Export ---- */
const HEADER = ['Date', 'Type', 'Category', 'Amount', 'Currency', 'Note'];
const toRows = (txs: Transaction[], cats: Category[], s: Settings): (string | number)[][] => {
  const names = new Map(cats.map((c) => [c.id, c.name]));
  return [...txs]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    .map((t) => [t.date, t.type === 'income' ? 'Income' : 'Expense', names.get(t.categoryId) ?? 'Other', t.amount, s.currency, t.note]);
};

export const toCSV = (txs: Transaction[], cats: Category[], s: Settings) => {
  const cell = (v: string | number) => (/[",\r\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  // The byte-order mark makes Excel read the file as UTF-8.
  return '\ufeff' + [HEADER, ...toRows(txs, cats, s)].map((r) => r.map(cell).join(',')).join('\r\n');
};

const esc = (v: unknown) =>
  String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

export const toXLSX = (txs: Transaction[], cats: Category[], s: Settings): Uint8Array => {
  const cell = (v: string | number, c: number, r: number) => {
    const ref = `${String.fromCharCode(65 + c)}${r + 1}`;
    return typeof v === 'number' ? `<c r="${ref}"><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  };
  const rows = [HEADER, ...toRows(txs, cats, s)].map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(v, c, i)).join('')}</row>`).join('');
  const x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const ns = 'http://schemas.openxmlformats.org';
  return zipSync({
    '[Content_Types].xml': strToU8(`${x}<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`),
    '_rels/.rels': strToU8(`${x}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    'xl/workbook.xml': strToU8(`${x}<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets><sheet name="Transactions" sheetId="1" r:id="rId1"/></sheets></workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`${x}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`),
    'xl/worksheets/sheet1.xml': strToU8(`${x}<worksheet xmlns="${ns}/spreadsheetml/2006/main"><cols><col min="1" max="3" width="14" customWidth="1"/><col min="4" max="5" width="12" customWidth="1"/><col min="6" max="6" width="36" customWidth="1"/></cols><sheetData>${rows}</sheetData></worksheet>`),
  });
};

export const toHTML = (txs: Transaction[], cats: Category[], s: Settings, title: string) => {
  const t = totals(txs);
  const m = (n: number) => esc(formatMoney(n, s));
  const rows = toRows(txs, cats, s)
    .map(([d, type, cat, amt, , note]) => `<tr><td>${fmtFull(String(d))}</td><td>${esc(cat)}</td><td>${esc(note)}</td><td class="n">${type === 'Income' ? '+' : '−'}${m(Number(amt))}</td></tr>`)
    .join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
@page{margin:18mm 14mm}body{font:12px -apple-system,Roboto,"Segoe UI",sans-serif;color:#1b1b1b}h1{font-size:20px;margin:0 0 4px}
.sum{display:flex;gap:28px;margin:14px 0 18px}.sum span{display:block;color:#666;font-size:11px}.sum b{font-size:15px}
table{width:100%;border-collapse:collapse}thead{display:table-header-group}tr{page-break-inside:avoid}
th{text-align:left;color:#666;font-weight:600;font-size:11px;border-bottom:1px solid #999}td,th{padding:6px 8px 6px 0}td{border-bottom:1px solid #e5e5e5;vertical-align:top}.n{text-align:right;white-space:nowrap}
</style></head><body><h1>${esc(title)}</h1><div class="sum">${s.expensesOnly ? '' : `<div><span>Income</span><b>${m(t.income)}</b></div>`}<div><span>Expense</span><b>${m(t.expense)}</b></div>${s.expensesOnly ? '' : `<div><span>Balance</span><b>${m(t.balance)}</b></div>`}</div>
<table><thead><tr><th>Date</th><th>Category</th><th>Note</th><th class="n">Amount</th></tr></thead><tbody>${rows || '<tr><td colspan="4">No transactions in this period</td></tr>'}</tbody></table></body></html>`;
};

/* ---- Shares only, with no amounts in the file ---- */
const shares = (txs: Transaction[], cats: Category[]) => {
  const names = new Map(cats.map((c) => [c.id, c.name]));
  return (['expense', 'income'] as const).flatMap((type) => byCategory(txs, type).map((r) => ({ type: type === 'income' ? 'Income' : 'Expense', name: names.get(r.categoryId) ?? 'Other', share: r.share })));
};
export const toShareCSV = (txs: Transaction[], cats: Category[]) =>
  '\ufeff' + [['Type', 'Category', 'Share'], ...shares(txs, cats).map((r) => [r.type, r.name, percent(r.share)])].map((r) => r.map((v) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(',')).join('\r\n');
export const toShareHTML = (txs: Transaction[], cats: Category[], title: string) => {
  const rows = shares(txs, cats);
  const table = (type: string) => {
    const mine = rows.filter((r) => r.type === type);
    return mine.length ? `<h2>${type}</h2><table>${mine.map((r) => `<tr><td>${esc(r.name)}</td><td class="b"><i style="width:${(r.share * 100).toFixed(1)}%"></i></td><td class="n">${esc(percent(r.share))}</td></tr>`).join('')}</table>` : '';
  };
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
@page{margin:18mm 14mm}body{font:13px -apple-system,Roboto,"Segoe UI",sans-serif;color:#1b1b1b}h1{font-size:20px;margin:0}h2{font-size:14px;margin:22px 0 4px}
table{width:100%;border-collapse:collapse}td{padding:8px 10px 8px 0;border-bottom:1px solid #e5e5e5}.b{width:50%}.b i{display:block;height:7px;border-radius:4px;background:#2F6FED;-webkit-print-color-adjust:exact;print-color-adjust:exact}.n{text-align:right;white-space:nowrap;padding-right:0}
</style></head><body><h1>${esc(title)}</h1>${table('Expense')}${table('Income')}${rows.length ? '' : '<p>No transactions in this period</p>'}</body></html>`;
};

/* ---- Reading tables ---- */
export const parseCSV = (text: string): string[][] => {
  text = text.replace(/^\ufeff/, '');
  const first = text.split(/\r?\n/, 1)[0];
  const delim = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === delim) {
      row.push(cell);
      cell = '';
    } else if (c === '\n') {
      row.push(cell.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) rows.push([...row, cell.replace(/\r$/, '')]);
  return rows.filter((r) => r.some((c) => c.trim()));
};

const unesc = (s: string) =>
  s.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) =>
    e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" } as Record<string, string>)[e.toLowerCase()],
  );
const textOf = (xml: string) => unesc([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''));

/** Reads the first worksheet of an .xlsx file. */
export const parseXLSX = (bytes: Uint8Array): string[][] => {
  const zip = unzipSync(bytes, { filter: (f) => /sharedStrings|worksheets\/sheet/.test(f.name) });
  const name = Object.keys(zip).filter((n) => /worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => a.length - b.length || a.localeCompare(b))[0];
  if (!name) throw new Error('This Excel file has no readable sheet.');
  const shared = zip['xl/sharedStrings.xml'] ? [...strFromU8(zip['xl/sharedStrings.xml']).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1])) : [];
  return [...strFromU8(zip[name]).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((r) => {
    const out: string[] = [];
    for (const [, attrs, body = ''] of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const letters = /r="([A-Z]+)/.exec(attrs)?.[1];
      const col = letters ? [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1 : out.length;
      const type = /t="(\w+)"/.exec(attrs)?.[1];
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? '';
      while (out.length < col) out.push('');
      out[col] = type === 's' ? (shared[+v] ?? '') : type === 'inlineStr' ? textOf(body) : unesc(v);
    }
    return out;
  }).filter((r) => r.some((c) => c.trim()));
};

/* ---- Understanding someone else's columns ---- */
export type DateOrder = 'dmy' | 'mdy';
export const parseDate = (raw: string, order: DateOrder): string | null => {
  const s = raw.trim();
  const key = (y: number, m: number, d: number) => {
    const k = makeKey(y < 100 ? 2000 + y : y, m - 1, d);
    return isValidKey(k) ? k : null;
  };
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s);
  if (m) return key(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/.exec(s);
  if (m) return order === 'dmy' ? key(+m[3], +m[2], +m[1]) : key(+m[3], +m[1], +m[2]);
  const mon = (t: string) => MON.findIndex((x) => x.toLowerCase() === t.slice(0, 3).toLowerCase()) + 1;
  m = /^(?:[A-Za-z]+,\s*)?(\d{1,2})[\s-]+([A-Za-z]{3,9})\.?,?[\s-]+(\d{4}|\d{2})\b/.exec(s);
  if (m) return key(+m[3], mon(m[2]), +m[1]);
  m = /^(?:[A-Za-z]+,\s*)?([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(s);
  if (m) return key(+m[3], mon(m[1]), +m[2]);
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    // Excel stores dates as days since 30 Dec 1899.
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5);
    return key(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  return null;
};

export const parseAmount = (raw: string): number | null => {
  let s = raw.trim().replace(/[−–]/g, '-');
  const neg = /^\(.*\)$/.test(s) || s.includes('-');
  s = s.replace(/[^\d.,]/g, '').replace(/^[.,]+(?=\d{3})/, '');
  if (!/\d/.test(s)) return null;
  const comma = s.lastIndexOf(',');
  const dot = s.lastIndexOf('.');
  // A lone comma followed by one or two digits is a decimal comma; otherwise commas group thousands.
  if (comma > dot && (dot >= 0 || /^\d+,\d{1,2}$/.test(s))) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  if ((s.match(/\./g) ?? []).length > 1) s = s.replace(/\./g, '');
  const n = round2(Number(s));
  return Number.isFinite(n) ? (neg ? -n : n) : null;
};

const COLS = {
  date: /^(date|time|day|datetime|transaction date|period|created)/i,
  type: /^(type|transaction type|income\/expense|kind)/i,
  category: /^(category|categories|category name)$/i,
  amount: /^(amount|sum|value|price|total|inr|usd|eur)/i,
  note: /^(note|notes|memo|description|comment|title|details|content)/i,
  expense: /^(expense|expenses|debit|withdrawal|spent|outflow)/i,
  income: /^(income|credit|deposit|received|inflow)/i,
};
type Cols = Partial<Record<keyof typeof COLS, number>>;
export type ParsedRow = { date: string; type: TxType; category: string; amount: number; note: string };
export type Table = { rows: string[][]; cols: Cols; order: DateOrder; ambiguous: boolean };

export const readTable = (rows: string[][]): Table => {
  const score = (r: string[]) => Object.values(COLS).filter((re) => r.some((c) => re.test((c ?? '').trim()))).length;
  const at = rows.slice(0, 15).findIndex((r) => r.some((c) => COLS.date.test((c ?? '').trim())) && score(r) >= 2);
  if (at < 0) throw new Error('No header row with a date and an amount was found in this file.');
  const head = Array.from(rows[at], (c) => (c ?? '').trim());
  const cols: Cols = {};
  for (const k of Object.keys(COLS) as (keyof Cols)[]) {
    const i = head.findIndex((h, j) => COLS[k].test(h) && !Object.values(cols).includes(j));
    if (i >= 0) cols[k] = i;
  }
  if (cols.amount === undefined && cols.expense === undefined && cols.income === undefined) throw new Error('No amount column was found in this file.');
  const body = rows.slice(at + 1);
  const pairs = body.map((r) => /^(\d{1,2})[-/.](\d{1,2})[-/.]/.exec((r[cols.date!] ?? '').trim())).filter((m) => !!m);
  const dmy = pairs.some((m) => +m[1] > 12);
  const mdy = pairs.some((m) => +m[2] > 12);
  return { rows: body, cols, order: mdy && !dmy ? 'mdy' : 'dmy', ambiguous: pairs.length > 0 && dmy === mdy };
};

export const interpret = ({ rows, cols }: Table, order: DateOrder) => {
  const out: ParsedRow[] = [];
  let skipped = 0;
  const get = (r: string[], k: keyof Cols) => (cols[k] === undefined ? '' : (r[cols[k]!] ?? '').trim());
  // With no type column, a file that uses minus signs means positives are income.
  const signed = cols.type === undefined && rows.some((r) => (parseAmount(get(r, 'amount')) ?? 0) < 0);
  for (const r of rows) {
    const date = parseDate(get(r, 'date'), order);
    let amount = cols.amount === undefined ? null : parseAmount(get(r, 'amount'));
    let type: TxType = 'expense';
    if (amount !== null) {
      const t = get(r, 'type');
      if (t) type = /inc|credit|deposit|\+/i.test(t) ? 'income' : 'expense';
      else if (signed) type = amount > 0 ? 'income' : 'expense';
    } else {
      const inc = parseAmount(get(r, 'income'));
      amount = inc ? inc : parseAmount(get(r, 'expense'));
      type = inc ? 'income' : 'expense';
    }
    if (/transfer/i.test(get(r, 'type')) || !date || !amount) {
      skipped++;
      continue;
    }
    out.push({ date, type, category: get(r, 'category') || 'Other', amount: Math.abs(amount), note: get(r, 'note') });
  }
  return { rows: out, skipped };
};

/** Drops rows already in the app, counting repeats so two identical coffees on one day both survive. */
export const withoutDuplicates = (rows: ParsedRow[], txs: Transaction[], cats: Category[]) => {
  const names = new Map(cats.map((c) => [c.id, c.name.toLowerCase()]));
  const key = (d: string, t: string, a: number, c: string, n: string) => [d, t, a, c, n].join('\u0001');
  const seen = new Map<string, number>();
  for (const t of txs) {
    const k = key(t.date, t.type, t.amount, names.get(t.categoryId) ?? 'other', t.note);
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  return rows.filter((r) => {
    const k = key(r.date, r.type, r.amount, r.category.toLowerCase(), r.note);
    const n = seen.get(k) ?? 0;
    if (n) seen.set(k, n - 1);
    return !n;
  });
};

/* ---- Backups ---- */
export const toBackup = (d: Data) =>
  JSON.stringify({
    app: 'money-manager', version: 1, createdAt: new Date().toISOString(),
    data: { transactions: d.transactions, categories: d.categories, plans: d.plans, goals: d.goals, budgets: d.budgets, settings: d.settings },
  });

/** Checks every record, so a damaged or foreign file can never replace good data. */
export const fromBackup = (text: string): Data => {
  let j: any;
  try {
    j = JSON.parse(text);
  } catch {
    throw new Error('This file is not a Money Manager backup.');
  }
  if (j?.app !== 'money-manager' || !j.data) throw new Error('This file is not a Money Manager backup.');
  if (j.version > 1) throw new Error('This backup was made by a newer version of the app. Update the app first.');
  const d = j.data;
  const bad = () => new Error('This backup is damaged and was not restored.');
  const list = (x: unknown): any[] => {
    if (!Array.isArray(x)) throw bad();
    return x;
  };
  const str = (x: unknown) => typeof x === 'string';
  const money = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0;
  const base = (t: any) => str(t?.id) && (t.type === 'income' || t.type === 'expense') && money(t.amount) && str(t.categoryId) && str(t.note);
  const categories = list(d.categories);
  if (!categories.every((c) => str(c?.id) && str(c.name) && str(c.icon) && str(c.color) && (c.type === 'income' || c.type === 'expense'))) throw bad();
  if (!list(d.transactions).every((t) => base(t) && isValidKey(t.date))) throw bad();
  if (!list(d.plans).every((p) => base(p) && isValidKey(p.startDate) && ['once', 'day', 'week', 'month', 'year'].includes(p.freq) && p.interval >= 1 && Array.isArray(p.handled))) throw bad();
  if (!list(d.goals).every((g) => str(g?.id) && str(g.name) && money(g.target) && money(g.saved))) throw bad();
  return {
    transactions: d.transactions,
    goals: d.goals.map(({ since, log, ...g }: Goal) => ({
      ...g, ...(isValidKey(since) && { since }),
      ...(Array.isArray(log) && { log: log.filter((x) => isValidKey(x?.date) && Number.isFinite(x.amount)) }),
    })),
    plans: d.plans.map((p: Plan) => (p.image === undefined || isIcon(p.image) ? p : { ...p, image: undefined })),
    categories: categories.length ? categories : DEFAULT_CATEGORIES,
    budgets: { total: money(d.budgets?.total) ? d.budgets.total : null, byCategory: d.budgets?.byCategory ?? {} },
    settings: { ...DEFAULT_SETTINGS, ...d.settings, accent: parseHex(d.settings?.accent) ?? DEFAULT_SETTINGS.accent, motion: ['smooth', 'normal', 'fast', 'off'].includes(d.settings?.motion) ? d.settings.motion : 'normal' },
  };
};

export const stamp = () => {
  const d = new Date();
  return `${todayKey()}_${String(d.getHours()).padStart(2, '0')}-${String(d.getMinutes()).padStart(2, '0')}`;
};
