import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { groupByDate, monthStatus } from '../../lib/reports';
import { useSms } from '../../sms/store';
import { useSettings, useStore } from '../../store';
import { HomeCard } from '../../components/HomeCard';
import { Slide, Swipe } from '../../components/motion';
import { MonthSheet } from '../../components/Sheet';
import { useColors } from '../../components/theme';
import { DayGroup } from '../../components/tx';
import { Card, Empty, Icon, IconButton, MonthSwitch, Press, Row, s, T, useMonth } from '../../components/ui';

export default function Home() {
  const c = useColors();
  const { top } = useSafeAreaInsets();
  const st = useSettings();
  const { monthStart, expensesOnly } = st;
  const txs = useStore((x) => x.transactions);
  const waiting = useSms((x) => x.pending.length);
  const budgets = useStore((x) => x.budgets);
  const { ym, dir, step, go, isNow } = useMonth(monthStart);
  const [pick, setPick] = useState(false);

  const { groups, sum } = useMemo(() => {
    const sum = monthStatus(txs, budgets, st, ym);
    return { groups: groupByDate(sum.list), sum };
  }, [txs, budgets, st, ym]);
  const limit = useMemo(() => sum.budget(null), [sum]);

  const head = (
    <View style={{ gap: 20, paddingBottom: 4 }}>
      <HomeCard ym={ym} isNow={isNow} m={sum} />
      {waiting > 0 && <Card><Row icon="message-text-outline" title={`${waiting} ${waiting === 1 ? 'transaction' : 'transactions'} to review`} sub="Found in your messages" onPress={() => router.push('/message-review')} /></Card>}
      {limit && (
        <Press onPress={() => router.push({ pathname: '/budget', params: {} })} scale={0.985} style={{ gap: 8, paddingHorizontal: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="sub">Monthly limit</T>
            <T v="sub" w="m" color={limit.left < 0 ? c.expense : c.text}>{limit.left < 0 ? 'Over the limit' : `${Math.round((1 - limit.used) * 100)}% left`}</T>
          </View>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: c.raised, overflow: 'hidden' }}>
            <View style={{ height: 10, borderRadius: 5, width: `${Math.min(100, limit.used * 100)}%`, backgroundColor: limit.left < 0 ? c.chartExpense : c.accent }} />
          </View>
        </Press>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, paddingTop: top + 8 }}>
      <View style={[s.wide, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 }]}>
        <MonthSwitch ym={ym} onStep={step} onPress={() => setPick(true)} long />
        <IconButton icon="magnify" label="Search" size={27} onPress={() => router.push('/search')} />
      </View>
      <Swipe onStep={step}>
        <Slide id={`${ym.y}-${ym.m}`} dir={dir} style={{ flex: 1 }}>
          <FlatList
            data={groups} keyExtractor={(g) => g.date} renderItem={({ item }) => <DayGroup g={item} />} ListHeaderComponent={head}
            ListEmptyComponent={<Empty icon="receipt-text-outline" title={isNow ? 'Nothing recorded yet' : 'Nothing recorded in this month'} text={expensesOnly ? 'Tap + to add an expense.' : 'Tap + to add an expense or income.'} />}
            contentContainerStyle={[s.wide, { padding: 16, paddingBottom: 110, gap: 20 }]} initialNumToRender={8}
          />
        </Slide>
      </Swipe>
      <View style={[s.wide, { position: 'absolute', bottom: 0, height: 0 }]} pointerEvents="box-none">
        <Press scale={0.92} accessibilityLabel="Add expense" onPress={() => router.push('/add')} style={{ position: 'absolute', right: 18, bottom: 18, width: 64, height: 64, borderRadius: 24, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 14px rgba(0,0,0,0.25)' }}>
          <Icon name="plus" size={32} color={c.onAccent} />
        </Press>
      </View>
      <MonthSheet open={pick} onClose={() => setPick(false)} value={ym} onPick={go} />
    </View>
  );
}
