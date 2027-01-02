import { collect, isDue, READER, senderKey, type Message, type Pending } from '../lib/sms';
import { tracked } from '../lib/reports';
import { useStore } from '../store';
import { addresses, allowed, read } from './native';
import { useSms } from './store';

const DAY = 864e5;
const toTx = ({ type, amount, categoryId, note, date, id }: Pending) => ({ type, amount, categoryId, note, date, msg: id });

/** Adds reviewed entries and takes them off the list. */
export const approve = (list: Pending[]) => {
  const { addTx } = useStore.getState();
  // Each message is added once, even if a button is pressed twice.
  const waiting = new Set(useSms.getState().pending.map((p) => p.id));
  const fresh = list.filter((p) => waiting.has(p.id));
  useSms.getState().drop(fresh.map((p) => p.id));
  fresh.forEach((p) => addTx(toTx(p)));
  return fresh.length;
};

/** Takes in messages and returns how many were added and how many wait for review. */
const take = (messages: Message[], review: boolean) => {
  const s = useSms.getState();
  const { transactions, categories, settings, addTx } = useStore.getState();
  const all = collect(messages, { transactions, categories, currency: settings.currency, seen: s.seen, pending: s.pending, again: s.reader < READER });
  const { seen } = all;
  const found = tracked(all.found, settings);
  const wait = found.filter((p) => review || p.warn);
  const add = found.filter((p) => !wait.includes(p));
  add.forEach((p) => addTx(toTx(p)));
  return { added: add.length, wait, seen };
};

export type Result = { added: number; waiting: number };
let running: Promise<Result | null> | null = null;

/** Checks the chosen senders. Returns null when there was nothing to do: turned off, not due, or not allowed. */
export const syncMessages = (force = false) => {
  running ??= run(force).finally(() => { running = null; });
  return running;
};
const run = async (force: boolean): Promise<Result | null> => {
  const s = useSms.getState();
  const now = Date.now();
  if (!s.on || !s.senders.length || !(force || s.reader < READER || isDue(s.when, s.last, now)) || !(await allowed())) return null;
  // Older messages were handled by earlier checks. The overlap picks up late arrivals and newly chosen senders.
  const from = Math.max(s.since, (s.last ?? s.since) - 45 * DAY);
  const mine = (await addresses(from)).filter((a) => s.senders.includes(senderKey(a)));
  const messages = mine.length ? await read(from, mine, 5000) : [];
  const { added, wait, seen } = take(messages, useSms.getState().approve);
  useSms.setState((x) => ({
    last: now, reader: READER, pending: [...x.pending, ...wait],
    seen: Object.fromEntries(Object.entries({ ...x.seen, ...seen }).filter(([, at]) => at >= from - DAY)),
  }));
  return { added, waiting: wait.length };
};

/** Reads one message pasted by hand. Always reviewed. */
export const fromPaste = (body: string): Pending | null => {
  const { wait } = take([{ address: 'Pasted message', body, at: Date.now() }], true);
  if (!wait.length) return null;
  useSms.setState((x) => ({ pending: [...x.pending, ...wait] }));
  return wait[0];
};

export const summary = ({ added, waiting }: Result) =>
  [added && `${added} added from messages`, waiting && `${waiting} to review`].filter(Boolean).join(', ');
