import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { inPeriod, MONTHS, parts, periodDays } from '../lib/dates';
import { percent, round2, sum } from '../lib/money';
import { groupByDate, totals, within } from '../lib/reports';
import { useSettings, useTx } from '../store';
import { useColors } from '../components/theme';
import { Glyph, Ticket } from '../components/ticket';
import { DayGroup } from '../components/tx';
import { Empty, s, Screen, Segments, useCategory, useMoney } from '../components/ui';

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

  const head = (
    <View style={{ gap: 18, paddingBottom: 2 }}>
      <Ticket color={look.color} label={label} value={percentOnly ? percent(share) : total} sub={cat || percentOnly ? `${percentOnly ? '' : `${percent(share)} `}of ${type === 'income' ? 'your income' : 'your spending'}` : undefined} art={cat ? <Glyph icon={look.icon} color={look.color} /> : 'chart'}
        facts={[['format-list-bulleted', n === 1 ? 'Entry' : 'Entries', String(n)], ['chart-line', 'Average', show(round2(total / Math.max(1, n)))], ['arrow-up', 'Highest', show(Math.max(0, ...list.map((t) => t.amount)))]]} />
      {days.length > 0 && days[0].date.slice(0, 7) !== days[days.length - 1].date.slice(0, 7) && (
        <Segments options={[['day', 'By day'], ['month', 'By month']] as const} value={monthly ? 'month' : 'day'} onChange={(v) => setMonthly(v === 'month')} />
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
