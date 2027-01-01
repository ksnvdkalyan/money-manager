import { diffDays, toKey } from './dates';
import { parseAmount } from './files';
import type { Category, Transaction, TxType } from './types';

/** Reads bank and payment messages. Everything here runs on the phone. */
export type Message = { address: string; body: string; at: number };
export type Found = { type: TxType; amount: number; currency?: string; note: string };
export type Pending = {
  id: string; sender: string; body: string; at: number;
  type: TxType; amount: number; categoryId: string; note: string; date: string;
  /** Why this needs a look even when approval is off. */
  warn?: 'duplicate' | 'currency';
  currency?: string;
};

/** Indian banks send as AX-HDFCBK-S, VM-HDFCBK and so on. The middle part is the sender; numbers match with or without a country code. */
export const senderKey = (address: string) => {
  const a = address.trim();
  const header = /^[A-Z]{2}-([A-Z0-9]{3,})(?:-[A-Z])?$/i.exec(a);
  if (header) return header[1].toUpperCase();
  const digits = a.replace(/\D/g, '');
  if (/^[+\d\s()-]+$/.test(a) && digits) return digits.length > 10 ? digits.slice(-10) : digits;
  return a.toUpperCase();
};
export const messageId = (m: Pick<Message, 'address' | 'at'>) => `${senderKey(m.address)}|${m.at}`;

const CODES: [RegExp, string][] = [
  [/^(₹|inr)$/i, 'INR'], [/^(us\$|usd|\$)$/i, 'USD'], [/^(€|eur)$/i, 'EUR'], [/^(£|gbp)$/i, 'GBP'], [/^(aed|dhs?\.?)$/i, 'AED'], [/^(sar|sr)$/i, 'SAR'],
];
const CUR = '₹|INR|Rs\\.?|US\\$|USD|\\$|€|EUR|£|GBP|AED|Dhs?\\.?|SAR|SR|QAR|SGD|AUD|CAD|THB|MYR|LKR|NPR|PKR|BDT|KES|JPY';
const NUM = '\\d[\\d,]*(?:\\.\\d{1,2})?';
const AMOUNT = new RegExp(`(?:(?<![A-Za-z])(${CUR})\\s*(${NUM}))|(?:(?<![\\d.,A-Za-z])(${NUM})\\s?(${CUR})(?![A-Za-z]))|(?:(?:debited|credited|deducted|withdrawn)\\s+(?:by|for|with|of)\\s+(${NUM}))`, 'gi');

const IGNORE = [
  // One-time passwords
  /\b(?:is|use|enter)\b[^.]{0,25}\b(?:otp|one[- ]time password|verification code|security code)\b/i,
  /\b(?:otp|one[- ]time password|verification code|security code)\b[^.]{0,60}\bis\b/i,
  // Nothing has moved yet, or it did not work
  /\b(?:will|shall|to) be (?:auto[- ]?)?(?:debited|deducted|charged|credited|processed|paid)\b/i,
  /\b(?:declined|unsuccessful|not (?:been )?(?:processed|completed|successful)|could ?n[o']t be|cannot be|insufficient (?:funds|balance))\b/i,
  /\b(?:has|have|is|was|been) failed\b|\bfailed\b(?![^.]*\brefund(?:ed)?\b[^.]*\bcredited\b)/i,
  /\brequest(?:ed|ing|s)?\b[^.]{0,40}\b(?:money|payment|rs|inr|₹|from you)|\bcollect request\b|\bapprove (?:the|this)\b/i,
  // Bills and reminders
  /\b(?:due (?:on|date|by|for)|is due|overdue|min(?:imum)?\.? (?:amt|amount)|total (?:amt|amount)? ?due|bill (?:is |has been )?generated|statement (?:is |for )|reminder)\b/i,
  // Paying off a card moves money between the person's own accounts
  /\bpayment\b[^.]*\breceived\b[^.]*\bcredit card\b|\bcredit card\b[^.]*\bpayment\b[^.]*\breceived\b/i,
  // Offers
  /\b(?:pre-?approved|eligible|apply now|click here to (?:get|win|avail)|offer (?:valid|ends)|win (?:up ?to|rs|₹|inr)|up ?to (?:rs|₹|inr)|flat (?:rs|₹|inr)|t&c|use code|coupon)\b/i,
];
const OUT = /\b(?:debited|debit|spent|paid|sent|withdrawn|withdrawal|purchase|charged|deducted|transferred|txn|transaction)\b/i;
const IN = /\b(?:credited|received|deposited|deposit|refund(?:ed)?|reversed|reversal)\b/i;

/** Gulf and other banks list a transfer line by line, without a word such as "debited". */
const MOVED = /^\W*(?:(outgoing|outward|internal|local|international|instant|quick|bill|sadad|online)|(incoming|inward))\b[^\n:]{0,40}\b(?:transfer|payment|remittance)\b/i;
const LABEL = /^\s*amount\s*:?/im;

const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)';
const STOP = `(?=\\s+(?:on|ref|refno|upi|via|using|dated|from|avl|avbl|bal|txn|not|if|for|at|by|is|has|was|thru|through|in|and|to|credited|debited|towards)\\b|\\s*[.;,(]|\\s*\\n|\\s+-|\\s*$)`;
const NAME = '([A-Za-z0-9][\\w@&\'*/ -]*?(?:\\.[\\w@-]+)*)';
const notName = new RegExp(`^(?:a/?c|ac|acct|account|your?|the|this|my|our|me|you|rs|inr|date|ref|upi|vpa|any|self|linked|mobile|dispute|block|know|report|call|customer care|(?:\\w+ )?(?:credit|debit) card|(?:\\w+ )*bank(?: (?:a/?c|acct|account|card|credit|debit).*)?|[x*\\d][x*\\d /:-]*|\\d{1,2}[- /]?${MONTH}.*)(?:\\b.*)?$`, 'i');

const clean = (raw: string) => {
  let s = raw.replace(/^(?:vpa|upi|mr|mrs|ms|m\/s)[ /.-]+/i, '').trim();
  // swiggy.rzp@icici and 98xxxxxx@ybl are payment addresses: keep the readable part before the @.
  if (s.includes('@')) s = s.split('@')[0].split(/[.\d_-]/).find((p) => p.length > 2) ?? s.split('@')[0];
  s = s.replace(/[*_/]+/g, ' ').replace(/\s+/g, ' ').replace(/\s+(?:pvt|private|ltd|limited|llp|inc)\b.*$/i, '').trim().slice(0, 40);
  return s === s.toUpperCase() || s === s.toLowerCase() ? s.toLowerCase().replace(/(^|[\s&-])\p{L}/gu, (x) => x.toUpperCase()).replace(/\b(?:atm|sbi|hdfc|icici|irctc|kfc|pvr|emi|bses|lic)\b/gi, (x) => x.toUpperCase()) : s;
};

/** "To: SAFE A. DEPO***" on a line of its own. */
const labelled = (body: string, type: TxType) => {
  for (const label of type === 'income' ? ['from', 'sender', 'by'] : ['to', 'at', 'merchant', 'beneficiary', 'biller', 'payee']) {
    const name = new RegExp(`^\\s*${label}(?: name)?\\s*:\\s*(.+)$`, 'im').exec(body)?.[1].trim();
    if (name && /[A-Za-z]{2}/.test(name) && !notName.test(name)) return clean(name);
  }
  return '';
};

const who = (body: string, type: TxType) => {
  const line = labelled(body, type);
  if (line) return line;
  const credited = /;\s*([A-Za-z][\w .&'*-]{1,40}?)\s+credited/i.exec(body);
  if (type === 'expense' && credited) return clean(credited[1]);
  const info = /\b(?:info|upi)[:/ -]+(?:upi|p2[am]|imps|neft)?\/?\d*\/([A-Za-z][\w &'@-]+)/i.exec(body);
  const words = type === 'income' ? ['from', 'by', 'towards', 'for'] : ['at', 'to', 'towards', 'on', 'for'];
  for (const word of words) {
    for (const m of body.matchAll(new RegExp(`\\b${word}\\s+(?:vpa\\s+|merchant\\s+)?${NAME}${STOP}`, 'gi'))) {
      const name = m[1].trim();
      if (name.length > 1 && /[A-Za-z]{2}/.test(name) && !notName.test(name)) return clean(name);
    }
  }
  if (info) return clean(info[1]);
  // Some banks put the shop on a line of its own after the date.
  const lines = body.split('\n').map((l) => l.trim());
  const after = lines[lines.findIndex((l) => /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/.test(l)) + 1];
  if (lines.length > 2 && after && /^[A-Za-z][\w .&'*-]{1,40}$/.test(after) && !notName.test(after) && !/^(?:avl|bal|not)\b/i.test(after)) return clean(after);
  return /\b(?:atm|cash withdrawal)\b/i.test(body) ? 'Cash withdrawal' : '';
};

/** The transaction a message describes, or null when it is not about money that has moved. */
export const parseMessage = (body: string): Found | null => {
  const text = body.replace(/[\u00a0\u202f]/g, ' ').replace(/\b(dr|mr|mrs|ms|st)\.\s/gi, '$1 ');
  if (IGNORE.some((re) => re.test(text))) return null;
  const out = text.search(OUT);
  const inn = text.search(IN);
  const moved = out < 0 && inn < 0 && LABEL.test(text) ? MOVED.exec(text) : null;
  if (out < 0 && inn < 0 && !moved) return null;
  const type: TxType = moved ? (moved[2] ? 'income' : 'expense') : inn >= 0 && (out < 0 || inn < out || /\b(?:refund(?:ed)?|reversed|reversal)\b/i.test(text)) ? 'income' : 'expense';
  for (const m of text.matchAll(AMOUNT)) {
    const before = text.slice(Math.max(0, m.index - 28), m.index);
    if (/\b(?:bal|balance|lmt|limit|outstanding|avl|avbl|available)\b[^\d]*$/i.test(before)) continue;
    const amount = parseAmount(m[2] ?? m[3] ?? m[5]);
    if (!amount || amount <= 0) continue;
    const sign = (m[1] ?? m[4])?.trim();
    // "Rs" is shared by several countries, so it means the person's own currency.
    const currency = !sign || /^rs/i.test(sign) ? undefined : (CODES.find(([re]) => re.test(sign))?.[1] ?? sign.toUpperCase());
    return { type, amount, currency, note: who(text, type) };
  }
  return null;
};

/** Raised when the reader learns new wordings, so messages it passed over before get a second look. */
export const READER = 2;
const learned = (body: string) => !OUT.test(body) && !IN.test(body) && !!parseMessage(body);

const KEYWORDS: [RegExp, string][] = [
  [/swiggy|zomato|domino|pizza|kfc|mcdonald|burger|restaurant|eatclub|blinkit|zepto|bigbasket|instamart|grocer|bakery|hunger ?sta|jahez|talabat|keeta|mrsool|to ?you|panda|lulu|tamimi|othaim|danube|carrefour/i, 'food'],
  [/starbucks|coffee|cafe|chaayos|chai/i, 'coffee'], [/\b(?:uber|bolt|careem|jeeny|kaiian|ola|rapido|metro|fastag|petrol|fuel|hpcl|bpcl|indian ?oil|parking)\b/i, 'taxi'],
  [/netflix|spotify|hotstar|prime video|youtube|zee5|sonyliv|icloud|google one|chatgpt|openai|claude/i, 'subs'],
  [/amazon|\bnoon\b|shein|temu|jarir|flipkart|myntra|ajio|meesho|nykaa|decathlon|ikea|dmart|reliance (?:digital|trends)/i, 'shopping'],
  [/airtel|\bjio\b|\bvi\b|vodafone|bsnl|electric|bescom|tneb|water board|broadband|\bgas\b|recharge|\b(?:stc|mobily|zain)\b/i, 'utilities'],
  [/pharm|apollo|hospital|clinic|medplus|1mg|netmeds|diagnos/i, 'health'], [/irctc|makemytrip|goibibo|indigo|air india|redbus|oyo|airbnb|yatra/i, 'travel'],
  [/bookmyshow|pvr|inox|steam|playstation/i, 'fun'], [/cult\.?fit|gym|fitness/i, 'gym'], [/school|college|university|udemy|coursera/i, 'education'],
  [/\brent\b/i, 'rent'], [/\b(?:emi|loan|bajaj fin)/i, 'emi'],
];
/** The category used last for the same name wins, so correcting one entry teaches the next. */
export const guessCategory = (f: Found, body: string, txs: Transaction[], cats: Category[]) => {
  const has = (id: string) => cats.some((c) => c.id === id && c.type === f.type);
  const name = f.note.toLowerCase();
  if (name) for (let i = txs.length - 1; i >= 0; i--) if (txs[i].type === f.type && txs[i].note.toLowerCase() === name && has(txs[i].categoryId)) return txs[i].categoryId;
  const id = f.type === 'income'
    ? /\bsalary\b/i.test(body) ? 'salary' : /\b(?:refund|revers|cashback)/i.test(body) ? 'refund' : /\binterest\b/i.test(body) ? 'interest' : ''
    : (KEYWORDS.find(([re]) => re.test(f.note))?.[1] ?? '');
  return has(id) ? id : f.type === 'income' ? 'other-in' : 'other';
};

type Known = { type: TxType; amount: number; date: string; msg?: string };
const sentAt = (id: string) => Number(id.slice(id.lastIndexOf('|') + 1));
/** The same payment entered by hand or by a plan, or reported by both the bank and a payment app. */
const sameAs = (p: Pending, k: Known) => {
  if (k.type !== p.type || k.amount !== p.amount) return false;
  if (!k.msg) return Math.abs(diffDays(k.date, p.date)) <= 1;
  return k.msg.slice(0, k.msg.lastIndexOf('|')) !== p.sender && Math.abs(sentAt(k.msg) - p.at) <= 10 * 60e3;
};

export type Context = { transactions: Transaction[]; categories: Category[]; currency: string; seen: Record<string, number>; pending: Pending[]; /** Look again at messages an older reader passed over. */ again?: boolean };
/** Turns messages into entries to review, oldest first. Messages already handled are left out. */
export const collect = (messages: Message[], x: Context) => {
  const done = new Set([...x.pending.map((p) => p.id), ...x.transactions.flatMap((t) => (t.msg ? [t.msg] : []))]);
  const known: Known[] = [...x.transactions, ...x.pending.map((p) => ({ ...p, msg: p.id }))];
  const found: Pending[] = [];
  const seen: Record<string, number> = {};
  for (const m of [...messages].sort((a, b) => a.at - b.at)) {
    const id = messageId(m);
    if (done.has(id) || (id in x.seen && !(x.again && learned(m.body)))) continue;
    done.add(id);
    seen[id] = m.at;
    const f = parseMessage(m.body);
    if (!f) continue;
    const p: Pending = {
      id, sender: senderKey(m.address), body: m.body, at: m.at, type: f.type, amount: f.amount, note: f.note,
      date: toKey(new Date(m.at)), categoryId: guessCategory(f, m.body, x.transactions, x.categories),
    };
    if (f.currency && f.currency !== x.currency) Object.assign(p, { warn: 'currency', currency: f.currency });
    else if (known.some((k) => sameAs(p, k))) p.warn = 'duplicate';
    known.push({ ...p, msg: id });
    found.push(p);
  }
  return { found, seen };
};

export type Sender = { key: string; count: number; payments: number; last: Message };
/** Senders in the inbox, those with payments first. */
export const listSenders = (messages: Message[]): Sender[] => {
  const by = new Map<string, Sender>();
  for (const m of messages) {
    const key = senderKey(m.address);
    const s = by.get(key) ?? { key, count: 0, payments: 0, last: m };
    s.count++;
    if (parseMessage(m.body)) s.payments++;
    if (m.at > s.last.at) s.last = m;
    by.set(key, s);
  }
  return [...by.values()].sort((a, b) => Number(b.payments > 0) - Number(a.payments > 0) || b.payments - a.payments || b.last.at - a.last.at);
};

export type When = 'open' | 'daily' | 'weekly';
export const isDue = (when: When, last: number | null, now: number) =>
  when === 'open' || last === null || diffDays(toKey(new Date(last)), toKey(new Date(now))) >= (when === 'daily' ? 1 : 7);
