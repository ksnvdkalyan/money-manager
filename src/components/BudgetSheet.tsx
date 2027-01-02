import { useEffect, useState } from 'react';
import { useSettings, useStore } from '../store';
import { AmountSheet } from './Sheet';
import { useCategory } from './ui';

/** Sets or removes one budget. An empty id is the limit for all expenses. */
export function BudgetSheet({ id, onClose, onRemoved }: { id: string | null; onClose: () => void; onRemoved?: () => void }) {
  const { budgets, setBudget } = useStore();
  const { carryOver } = useSettings();
  // Keeps its title while it slides away.
  const [last, setLast] = useState(id ?? '');
  useEffect(() => { if (id !== null) setLast(id); }, [id]);
  const cat = useCategory()(last);
  return (
    <AmountSheet open={id !== null} onClose={onClose} title={last ? `${cat?.name ?? 'Category'} budget` : 'Monthly limit'}
      note={carryOver ? 'For one month. What is left over or overspent moves into the next one.' : 'Starts again at the beginning of every month.'}
      initial={last ? budgets.byCategory[last] : budgets.total} onSave={(n) => setBudget(last || null, n)} onClear={() => { setBudget(last || null, null); onRemoved?.(); }} clearLabel="Remove budget" />
  );
}
