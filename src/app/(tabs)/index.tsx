import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { monthPeriod } from '../../lib/dates';
import { groupByDate, totals, within } from '../../lib/reports';
import { useSms } from '../../sms/store';
import { useSettings, useStore } from '../../store';
import { Slide, Swipe } from '../../components/motion';
import { MonthSheet } from '../../components/Sheet';
import { useColors } from '../../components/theme';
import { DayGroup } from '../../components/tx';
import { AnimatedMoney, Card, Empty, Icon, IconButton, MonthSwitch, Press, Row, s, T, useMonth } from '../../components/ui';

export default function Home() {
  const c = useColors();
  const { top } = useSafeAreaInsets();
  const { monthStart, hideBalance } = useSettings();
  const setSettings = useStore((x) => x.setSettings);
  const txs = useStore((x) => x.transactions);
  const waiting = useSms((x) => x.pending.length);
  const limit = useStore((x) => x.budgets.total);
  const { ym, dir, step, go, isNow } = useMonth(monthStart);
  const [pick, setPick] = useState(false);

  const { groups, sum } = useMemo(() => {
    const list = within(txs, monthPeriod(ym, monthStart));
    return { groups: groupByDate(list), sum: totals(list) };
  }, [txs, ym, monthStart]);

  const used = limit ? sum.expense / limit : 0;
  const head = (
    <View style={{ gap: 20, paddingBottom: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <T v="sub" w="m">{isNow ? 'Spent this month' : 'Spent in this month'}</T>
          <AnimatedMoney v="hero" value={sum.expense} hidden={hideBalance} style={{ fontSize: 42 }} />
        </View>
        <IconButton icon={hideBalance ? 'eye-off-outline' : 'eye-outline'} label={hideBalance ? 'Show amounts' : 'Hide amounts'} color={c.sub} onPress={() => setSettings({ hideBalance: !hideBalance })} />
      </View>
      <Card style={{ flexDirection: 'row', paddingVertical: 16 }}>
        {([['Income', sum.income, c.income], ['Balance', sum.balance, sum.balance < 0 ? c.expense : c.text]] as const).map(([label, value, color], i) => (
          <View key={label} style={{ flex: 1, paddingHorizontal: 20, gap: 3, borderLeftWidth: i, borderColor: c.line }}>
            <T v="label">{label}</T>
            <AnimatedMoney w="s" value={value} hidden={hideBalance} color={color} style={{ fontSize: 18 }} />
          </View>
        ))}
      </Card>
      {waiting > 0 && <Card><Row icon="message-text-outline" title={`${waiting} ${waiting === 1 ? 'transaction' : 'transactions'} to review`} sub="Found in your messages" onPress={() => router.push('/message-review')} /></Card>}
      {!!limit && (
        <Press onPress={() => router.push('/plan')} scale={0.985} style={{ gap: 8, paddingHorizontal: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="sub">Monthly limit</T>
            <T v="sub" w="m" color={used > 1 ? c.expense : c.text}>{used > 1 ? 'Over the limit' : `${Math.round((1 - used) * 100)}% left`}</T>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: c.raised, overflow: 'hidden' }}>
            <View style={{ height: 6, borderRadius: 3, width: `${Math.min(100, used * 100)}%`, backgroundColor: used > 1 ? c.chartExpense : c.accent }} />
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
            ListEmptyComponent={<Empty icon="receipt-text-outline" title={isNow ? 'Nothing recorded yet' : 'Nothing recorded in this month'} text="Tap + to add an expense or income." />}
            contentContainerStyle={[s.wide, { padding: 16, paddingBottom: 110, gap: 20 }]} initialNumToRender={8}
          />
        </Slide>
      </Swipe>
      <View style={[s.wide, { position: 'absolute', bottom: 0, height: 0 }]} pointerEvents="box-none">
        <Press scale={0.92} accessibilityLabel="Add expense" onPress={() => router.push('/add')} style={{ position: 'absolute', right: 18, bottom: 18, width: 64, height: 64, borderRadius: 20, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 14px rgba(0,0,0,0.25)' }}>
          <Icon name="plus" size={32} color={c.onAccent} />
        </Press>
      </View>
      <MonthSheet open={pick} onClose={() => setPick(false)} value={ym} onPick={go} />
    </View>
  );
}
