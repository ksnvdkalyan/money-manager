import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { READER, type Pending, type When } from '../lib/sms';
import { storage } from '../store/storage';

type Prefs = { on: boolean; when: When; approve: boolean; senders: string[]; /** Messages before this are left alone. */ since: number };
type Sms = Prefs & {
  last: number | null;
  /** Messages already looked at, with the time each was received. */
  seen: Record<string, number>;
  pending: Pending[];
  /** The version of the message reader used last. */
  reader: number;
  set: (p: Partial<Prefs>) => void;
  drop: (ids: string[]) => void;
  clear: () => void;
};
const empty = () => {
  const d = new Date();
  return { on: false, when: 'open' as When, approve: true, senders: [], since: new Date(d.getFullYear(), d.getMonth(), 1).getTime(), last: null, seen: {}, pending: [], reader: READER };
};

/** Kept apart from the main data: message text must not end up in backups or exports. */
export const useSms = create<Sms>()(
  persist(
    (set) => ({
      ...empty(),
      // A new sender or an earlier start means going back over older messages.
      set: (p) => set(p.senders || p.since !== undefined ? { ...p, last: null } : p),
      drop: (ids) => set((s) => ({ pending: s.pending.filter((p) => !ids.includes(p.id)) })),
      clear: () => set(empty()),
    }),
    {
      name: 'money-manager-messages', version: 2,
      migrate: (old, version) => (version < 2 ? { ...(old as object), reader: 1 } : old) as Sms,
      storage: createJSONStorage(() => storage),
      partialize: ({ on, when, approve, senders, since, last, seen, pending, reader }) => ({ on, when, approve, senders, since, last, seen, pending, reader }),
    },
  ),
);
