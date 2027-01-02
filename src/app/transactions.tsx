import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { inPeriod, MONTHS, parts, periodDays } from '../lib/dates';
import { percent, round2, sum } from '../lib/money';
import { groupByDate, totals, within } from '../lib/reports';
import { useSettings, useTx } from '../store';
import { Hero, useSoft } from '../components/progress';
import { useColors } from '../components/theme';
import { DayGroup } from '../components/tx';
import { Chip, Empty, s, Screen, T, Tile, useCategory, useMoney } from '../components/ui';

type Group = ReturnType<typeof groupByDate>[number];
const byMonth = (days: Group[]): Group[] => {
  const map = new Map<string, Group[]>();
  for (const d of days) map.set(d.date.slice(0, 7), [...(map.get(d.date.slice(0, 7)) ?? []), d]);
  return [...map].map(([k, list]) => { const items = list.flatMap((d) => d.items); return { date: `${k}-01`, items, ...totals(items) }; });
};

/** Everything in one category over one period, or all spending when no category is given. */
export default function Transactions() {
  const { cat = '', from, to, label } = useLocalSearchParams<{ cat?: string; from: string; to: string; label: string }>();
  const c = useColors();
  const money = useMoney();
  const { percentOnly } = useSettings();
  const found = useCategory()(cat);
  const look = found ?? { name: cat ? 'Other' : 'All expenses', icon: cat ? 'tag-outline' : 'chart-pie', color: cat ? '#7F9AA6' : c.accent };
  const soft = useSoft(look.color);
  const txs = useTx();
  const type = found?.type ?? 'expense';
  const long = periodDays({ from, to, label }) > 62;
  const [monthly, setMonthly] = useState(long);

  const { list, total, all, days } = useMemo(() => {
    const list = txs.filter((t) => (cat ? t.categoryId === cat : t.type === 'expense') && inPeriod(t.date, { from, to, label }));
    return { list, total: sum(list.map((t) => t.amount)), all: totals(within(txs, { from, to, label }))[type], days: groupByDate(list) };
  }, [txs, cat, from, to, label, type]);
  const groups = monthly ? byMonth(days) : days;
  const n = list.length;
  const show = (v: number) => (percentOnly ? percent(total ? v / total : 0) : money(v));
  const share = all ? total / all : 0;
  const facts: [string, string][] = [[n === 1 ? 'Transaction' : 'Transactions', String(n)], ['Average', show(round2(total / Math.max(1, n)))], ['Highest', show(Math.max(0, ...list.map((t) => t.amount)))]];

  const head = (
    <View style={{ gap: 18, paddingBottom: 2 }}>
      <Hero color={look.color}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="sub" w="m" color={soft.sub}>{label}</T>
            <T v="hero" numberOfLines={1} adjustsFontSizeToFit>{percentOnly ? percent(share) : money(total)}</T>
            {(!!cat || percentOnly) && <T v="sub" color={soft.sub}>{percentOnly ? '' : `${percent(share)} `}of {type === 'income' ? 'your income' : 'your spending'}</T>}
          </View>
          <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: soft.raised, alignItems: 'center', justifyContent: 'center' }}><Tile cat={look} size={52} /></View>
        </View>
        <View style={{ height: 1, backgroundColor: soft.line }} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {facts.map(([l, v]) => <View key={l} style={{ flex: 1, gap: 2 }}><T v="sub" color={soft.sub} style={{ fontSize: 13 }}>{l}</T><T w="b" numberOfLines={1} adjustsFontSizeToFit>{v}</T></View>)}
        </View>
      </Hero>
      {days.length > 0 && days[0].date.slice(0, 7) !== days[days.length - 1].date.slice(0, 7) && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="By day" on={!monthly} onPress={() => setMonthly(false)} /><Chip label="By month" on={monthly} onPress={() => setMonthly(true)} />
        </View>
      )}
    </View>
  );
  return (
    <Screen title={look.name} scroll={false}>
      <FlatList data={groups} keyExtractor={(g) => g.date} initialNumToRender={8} contentContainerStyle={[s.wide, { padding: 16, paddingBottom: 40, gap: 20 }]} ListHeaderComponent={head}
        renderItem={({ item }) => <DayGroup g={item} plain={!!cat} showDate={monthly} of={percentOnly ? total : undefined} {...(monthly && { title: MONTHS[parts(item.date).m], sub: String(parts(item.date).y) })} />}
        ListEmptyComponent={<Empty icon="receipt-text-outline" title="Nothing here now" text="These transactions were moved or deleted." />} />
    </Screen>
  );
}
