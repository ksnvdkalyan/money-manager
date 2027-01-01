import { useLocalSearchParams } from 'expo-router';
import { FlatList } from 'react-native';
import { inPeriod } from '../lib/dates';
import { sum } from '../lib/money';
import { useStore } from '../store';
import { TxRow } from '../components/tx';
import { Empty, s, Screen, T, useCategory, useMoney } from '../components/ui';

/** Everything in one category over one period, opened from a report. */
export default function Transactions() {
  const { cat, from, to, label } = useLocalSearchParams<{ cat: string; from: string; to: string; label: string }>();
  const money = useMoney();
  const c = useCategory()(cat);
  const list = useStore((x) => x.transactions).filter((t) => t.categoryId === cat && inPeriod(t.date, { from, to, label })).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  return (
    <Screen title={c?.name ?? 'Transactions'} scroll={false}>
      <FlatList data={list} keyExtractor={(t) => t.id} renderItem={({ item }) => <TxRow t={item} showDate />} contentContainerStyle={[s.wide, { paddingBottom: 40 }]}
        ListHeaderComponent={<T v="sub" style={{ padding: 16 }}>{label}: {money(sum(list.map((t) => t.amount)))} across {list.length} {list.length === 1 ? 'transaction' : 'transactions'}</T>}
        ListEmptyComponent={<Empty icon="receipt-text-outline" title="Nothing here now" text="These transactions were moved or deleted." />} />
    </Screen>
  );
}
