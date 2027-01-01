import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { customPeriod, fmtFull, periodDays } from '../lib/dates';
import type { Period } from '../lib/types';
import { DateSheet, Sheet } from './Sheet';
import { useColors } from './theme';
import { Button, Press, T } from './ui';

export function RangeSheet({ open, onClose, value, onPick, title = 'Custom range' }: { open: boolean; onClose: () => void; value: Period; onPick: (p: Period) => void; title?: string }) {
  const c = useColors();
  const [from, setFrom] = useState(value.from);
  const [to, setTo] = useState(value.to);
  const [edit, setEdit] = useState<'from' | 'to' | null>(null);
  useEffect(() => { if (open) { setFrom(value.from); setTo(value.to); } }, [open, value.from, value.to]);
  const n = periodDays(customPeriod(from, to));
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {([['From', from, 'from'], ['To', to, 'to']] as const).map(([label, v, k]) => (
          <Press key={k} onPress={() => setEdit(k)} accessibilityLabel={`${label} ${fmtFull(v)}`} style={{ flex: 1, backgroundColor: c.raised, borderRadius: 16, padding: 15, gap: 3 }}>
            <T v="label">{label}</T><T w="s">{fmtFull(v)}</T>
          </Press>
        ))}
      </View>
      <Button title={`Show ${n} ${n === 1 ? 'day' : 'days'}`} onPress={() => { onClose(); onPick(customPeriod(from, to)); }} />
      {/* Nested so it stacks above this sheet on iOS. */}
      <DateSheet open={edit !== null} onClose={() => setEdit(null)} title={edit === 'to' ? 'To' : 'From'} value={edit === 'to' ? to : from} onPick={(k) => (edit === 'to' ? setTo(k) : setFrom(k))} />
    </Sheet>
  );
}
