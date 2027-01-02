import { router } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, monthPeriod, parts, todayKey, yearPeriod, ymOf, shiftYM } from '../lib/dates';
import { totals, tracked } from '../lib/reports';
import type { Period } from '../lib/types';
import { useSettings, useStore, useTx } from '../store';
import { PickSheet } from '../components/Sheet';
import { font, useColors } from '../components/theme';
import { TxRow } from '../components/tx';
import { Chip, Empty, IconButton, s, T, useMoney } from '../components/ui';

type When = 'all' | 'month' | 'last' | '90' | 'year';
const AMOUNTS: [string, number, number][] = [['Any amount', 0, Infinity], ['Up to 500', 0, 500], ['500 to 2,000', 500, 2000], ['2,000 to 10,000', 2000, 10000], ['Over 10,000', 10000, Infinity]];
const WHENS: Record<When, string> = { all: 'All time', month: 'This month', last: 'Last month', '90': 'Last 90 days', year: 'This year' };

export default function Search() {
  const c = useColors();
  const money = useMoney();
  const { top, bottom } = useSafeAreaInsets();
  const { monthStart, expensesOnly } = useSettings();
  const txs = useTx();
  const every = useStore((x) => x.categories);
  const cats = useMemo(() => tracked(every, { expensesOnly }), [every, expensesOnly]);
  const [text, setText] = useState('');
  const query = useDeferredValue(text.trim().toLowerCase());
  const [cat, setCat] = useState<string | null>(null);
  const [amt, setAmt] = useState(0);
  const [when, setWhen] = useState<When>('all');
  const [sheet, setSheet] = useState<'cat' | 'amt' | 'when' | null>(null);

  const active = !!query || !!cat || amt > 0 || when !== 'all';
  const found = useMemo(() => {
    if (!active) return [];
    const today = todayKey();
    const now = ymOf(today, monthStart);
    const p: Pick<Period, 'from' | 'to'> | null = { all: null, month: monthPeriod(now, monthStart), last: monthPeriod(shiftYM(now, -1), monthStart), '90': { from: addDays(today, -89), to: today }, year: yearPeriod(parts(today).y, 1) }[when];
    const names = new Map(cats.map((x) => [x.id, x.name.toLowerCase()]));
    const num = query.replace(/[,\s₹$€£]/g, '');
    const numeric = /^\d+(\.\d*)?$/.test(num);
    const [, lo, hi] = AMOUNTS[amt];
    return txs
      .filter((t) => (!cat || t.categoryId === cat) && t.amount >= lo && t.amount <= hi && (!p || (t.date >= p.from && t.date <= p.to)) &&
        (!query || t.note.toLowerCase().includes(query) || names.get(t.categoryId)?.includes(query) || (numeric && String(t.amount).startsWith(num))))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }, [active, query, cat, amt, when, txs, cats, monthStart]);
  const sum = totals(found);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ backgroundColor: c.card, paddingTop: top + 8, paddingBottom: 12 }}>
        <View style={[s.wide, { gap: 12 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 12, borderRadius: 24, backgroundColor: c.raised, paddingHorizontal: 4 }}>
            <IconButton icon="arrow-left" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
            <TextInput autoFocus value={text} onChangeText={setText} placeholder="Note, category or amount" accessibilityLabel="Search" placeholderTextColor={c.sub} returnKeyType="search" style={{ flex: 1, minHeight: 48, fontSize: 16, fontFamily: font.r, color: c.text }} />
            {!!text && <IconButton icon="close" label="Clear" color={c.sub} onPress={() => setText('')} />}
          </View>
          <View style={[s.wrap, { paddingHorizontal: 14 }]}>
            <Chip icon="menu-down" on={!!cat} label={cats.find((x) => x.id === cat)?.name ?? 'Category'} onPress={() => setSheet('cat')} />
            <Chip icon="menu-down" on={amt > 0} label={amt ? AMOUNTS[amt][0] : 'Amount'} onPress={() => setSheet('amt')} />
            <Chip icon="menu-down" on={when !== 'all'} label={WHENS[when]} onPress={() => setSheet('when')} />
          </View>
        </View>
      </View>
      <FlatList
        data={found} keyExtractor={(t) => t.id} renderItem={({ item }) => <TxRow t={item} showDate />} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        contentContainerStyle={[s.wide, { paddingBottom: bottom + 24 }]}
        ListHeaderComponent={found.length ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14 }}>
            <T v="sub">{found.length} {found.length === 1 ? 'transaction' : 'transactions'}</T>
            <T v="sub" w="s">{money(sum.balance)}</T>
          </View>) : undefined}
        ListEmptyComponent={active ? <Empty icon="magnify-close" title="No matches" text="Try fewer letters, or clear a filter." /> : <Empty icon="magnify" title="Find any transaction" text="Type a word from a note, a category or an amount." />}
      />
      <PickSheet<string | null> open={sheet === 'cat'} onClose={() => setSheet(null)} title="Category" value={cat} onPick={setCat} options={[{ value: null, label: 'All categories' }, ...cats.map((x) => ({ value: x.id, label: x.name, icon: x.icon, sub: x.type === 'income' ? 'Income' : undefined }))]} />
      <PickSheet open={sheet === 'amt'} onClose={() => setSheet(null)} title="Amount" value={amt} onPick={setAmt} options={AMOUNTS.map(([label], value) => ({ value, label }))} />
      <PickSheet open={sheet === 'when'} onClose={() => setSheet(null)} title="Time" value={when} onPick={setWhen} options={(Object.keys(WHENS) as When[]).sort((a, b) => Number(a === '90') - Number(b === '90')).map((value) => ({ value, label: WHENS[value] }))} />
    </View>
  );
}
