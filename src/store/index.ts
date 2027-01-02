import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { todayKey } from '../lib/dates';
import { COLORS, DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from '../lib/defaults';
import { withoutDuplicates, type ParsedRow } from '../lib/files';
import { round2 } from '../lib/money';
import { postDue } from '../lib/recurrence';
import { tracked } from '../lib/reports';
import type { Category, Data, Goal, Plan, Settings, Transaction, TxType } from '../lib/types';
import { storage } from './storage';

let seq = 0;
export const newId = () => `${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 7)}`;
export const fallbackCategory = (type: TxType) => (type === 'income' ? 'other-in' : 'other');

const empty = (): Data => ({
  transactions: [], categories: DEFAULT_CATEGORIES, plans: [], goals: [],
  budgets: { total: null, byCategory: {} }, settings: DEFAULT_SETTINGS,
});

type TxInput = Omit<Transaction, 'id' | 'createdAt'>;
type PlanInput = Omit<Plan, 'id' | 'handled'>;

type Store = Data & {
  lastBackup: number | null;
  addTx: (t: TxInput) => void;
  updateTx: (id: string, t: Partial<TxInput>) => void;
  deleteTx: (id: string) => void;
  restoreTx: (t: Transaction) => void;
  saveCategory: (c: Omit<Category, 'id'> & { id?: string }) => void;
  deleteCategory: (id: string) => void;
  reorderCategories: (type: TxType, ids: string[]) => void;
  /** With recordFirst, the first payment is entered now even if the plan is not automatic. */
  addPlan: (p: PlanInput, recordFirst?: boolean) => void;
  updatePlan: (id: string, p: Partial<PlanInput>) => void;
  deletePlan: (id: string) => void;
  payOccurrence: (planId: string, date: string) => void;
  skipOccurrence: (planId: string, date: string) => void;
  /** Records a payment that was skipped earlier. */
  paySkipped: (planId: string, date: string) => void;
  saveGoal: (g: Omit<Goal, 'id'> & { id?: string }) => void;
  deleteGoal: (id: string) => void;
  addToGoal: (id: string, amount: number) => void;
  setBudget: (categoryId: string | null, amount: number | null) => void;
  setSettings: (s: Partial<Settings>) => void;
  setLastBackup: (t: number | null) => void;
  runDue: () => void;
  importRows: (rows: ParsedRow[]) => number;
  replaceAll: (d: Data) => void;
  reset: (what: 'transactions' | 'all') => void;
};

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...empty(),
      lastBackup: null,

      addTx: (t) => set((s) => ({ transactions: [...s.transactions, { ...t, id: newId(), createdAt: Date.now() }] })),
      updateTx: (id, t) => set((s) => ({ transactions: s.transactions.map((x) => (x.id === id ? { ...x, ...t } : x)) })),
      deleteTx: (id) => set((s) => ({ transactions: s.transactions.filter((x) => x.id !== id) })),
      restoreTx: (t) => set((s) => ({ transactions: [...s.transactions, t] })),

      saveCategory: (c) =>
        set((s) => ({
          categories: c.id ? s.categories.map((x) => (x.id === c.id ? { ...x, ...c, id: x.id } : x)) : [...s.categories, { ...c, id: newId() }],
        })),
      deleteCategory: (id) =>
        set((s) => {
          const cat = s.categories.find((c) => c.id === id);
          const to = cat && fallbackCategory(cat.type);
          if (!to || id === to) return s;
          const move = <T extends { categoryId: string }>(x: T) => (x.categoryId === id ? { ...x, categoryId: to } : x);
          const { [id]: _, ...byCategory } = s.budgets.byCategory;
          return {
            categories: s.categories.filter((c) => c.id !== id), transactions: s.transactions.map(move),
            plans: s.plans.map(move), budgets: { ...s.budgets, byCategory },
          };
        }),
      reorderCategories: (type, ids) =>
        set((s) => {
          const mine = ids.map((id) => s.categories.find((c) => c.id === id)).filter((c) => !!c);
          return { categories: [...s.categories.filter((c) => c.type !== type), ...mine] };
        }),

      addPlan: (p, recordFirst) => {
        const plan: Plan = { ...p, id: newId(), handled: [] };
        set((s) => ({ plans: [...s.plans, plan] }));
        if (recordFirst && p.startDate <= todayKey()) get().payOccurrence(plan.id, p.startDate);
        get().runDue();
      },
      updatePlan: (id, p) => {
        set((s) => ({ plans: s.plans.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
        get().runDue();
      },
      deletePlan: (id) => set((s) => ({ plans: s.plans.filter((p) => p.id !== id) })),
      payOccurrence: (planId, date) =>
        set((s) => {
          const p = s.plans.find((x) => x.id === planId);
          if (!p || p.handled.includes(date)) return s;
          const today = todayKey();
          const t: Transaction = {
            id: newId(), createdAt: Date.now(), type: p.type, amount: p.amount, categoryId: p.categoryId, note: p.note,
            date: date > today ? today : date, planId, occurrence: date,
          };
          return { transactions: [...s.transactions, t], plans: s.plans.map((x) => (x.id === planId ? { ...x, handled: [...x.handled, date] } : x)) };
        }),
      skipOccurrence: (planId, date) =>
        set((s) => ({ plans: s.plans.map((x) => (x.id === planId && !x.handled.includes(date) ? { ...x, handled: [...x.handled, date] } : x)) })),

      paySkipped: (planId, date) => {
        set((s) => ({ plans: s.plans.map((x) => (x.id === planId ? { ...x, handled: x.handled.filter((k) => k !== date) } : x)) }));
        get().payOccurrence(planId, date);
      },

      saveGoal: (g) => set((s) => ({ goals: g.id ? s.goals.map((x) => (x.id === g.id ? { ...x, ...g, id: x.id } : x)) : [...s.goals, { ...g, id: newId(), since: todayKey() }] })),
      deleteGoal: (id) => set((s) => ({ goals: s.goals.filter((g) => g.id !== id) })),
      addToGoal: (id, amount) =>
        set((s) => ({
          goals: s.goals.map((g) => {
            if (g.id !== id) return g;
            const saved = Math.max(0, round2(g.saved + amount));
            return saved === g.saved ? g : { ...g, saved, log: [...(g.log ?? []), { date: todayKey(), amount: round2(saved - g.saved) }] };
          }),
        })),

      setBudget: (categoryId, amount) =>
        set((s) => {
          if (!categoryId) return { budgets: { ...s.budgets, total: amount } };
          const { [categoryId]: _, ...rest } = s.budgets.byCategory;
          return { budgets: { ...s.budgets, byCategory: amount ? { ...rest, [categoryId]: amount } : rest } };
        }),
      setSettings: (x) => set((s) => ({ settings: { ...s.settings, ...x } })),
      setLastBackup: (lastBackup) => set({ lastBackup }),
      runDue: () => {
        const r = postDue(get().plans, todayKey(), newId);
        if (r.transactions.length) set((s) => ({ transactions: [...s.transactions, ...r.transactions], plans: r.plans }));
      },

      importRows: (rows) => {
        const s = get();
        const fresh = withoutDuplicates(rows, s.transactions, s.categories);
        const categories = [...s.categories];
        const idOf = (name: string, type: TxType) => {
          const found = categories.find((c) => c.type === type && c.name.toLowerCase() === name.toLowerCase());
          if (found) return found.id;
          const c: Category = { id: newId(), name, type, icon: 'tag-outline', color: COLORS[categories.length % COLORS.length] };
          categories.push(c);
          return c.id;
        };
        const now = Date.now();
        const added = fresh.map((r, i): Transaction => ({ id: newId(), type: r.type, amount: r.amount, categoryId: idOf(r.category, r.type), note: r.note, date: r.date, createdAt: now - i }));
        set({ categories, transactions: [...s.transactions, ...added] });
        return added.length;
      },
      replaceAll: (d) => {
        set(d);
        get().runDue();
      },
      reset: (what) => set((s) => (what === 'all' ? { ...empty(), settings: { ...DEFAULT_SETTINGS, theme: s.settings.theme, accent: s.settings.accent } } : { transactions: [] })),
    }),
    {
      name: 'money-manager',
      version: 1,
      storage: createJSONStorage(() => storage),
      partialize: ({ transactions, categories, plans, goals, budgets, settings, lastBackup }) => ({ transactions, categories, plans, goals, budgets, settings, lastBackup }),
      merge: (saved, current) => {
        const s = saved as Partial<Store> | undefined;
        return { ...current, ...s, settings: { ...current.settings, ...s?.settings } };
      },
    },
  ),
);

export const useSettings = () => useStore((s) => s.settings);
/** What the screens show: everything, or only expenses. */
export const useTx = () => {
  const list = useStore((s) => s.transactions);
  const { expensesOnly } = useSettings();
  return useMemo(() => tracked(list, { expensesOnly }), [list, expensesOnly]);
};
export const usePlans = () => {
  const list = useStore((s) => s.plans);
  const { expensesOnly } = useSettings();
  return useMemo(() => tracked(list, { expensesOnly }), [list, expensesOnly]);
};
