import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { todayKey, ymOf } from '../lib/dates';
import { monthStatus } from '../lib/reports';
import { useSettings, useStore } from '../store';
import { BudgetSheet } from '../components/BudgetSheet';
import { Blocks, done, Hero, Meter, Pill, useSoft } from '../components/progress';
import { PickSheet, SHEET_GAP } from '../components/Sheet';
import { useColors } from '../components/theme';
import { Button, Card, Empty, IconButton, Press, Screen, Section, T, Tile, useCategory, useMoney } from '../components/ui';

export default function Budgets() {
  const c = useColors();
  const money = useMoney();
  const find = useCategory();
  const st = useSettings();
  const { transactions, budgets, categories } = useStore();
  const [edit, setEdit] = useState<string | null>(null);
  const [pick, setPick] = useState(false);
  const soft = useSoft(c.accent);
  const m = useMemo(() => monthStatus(transactions, budgets, st, ymOf(todayKey(), st.monthStart)), [transactions, budgets, st]);
  const all = m.budget(null);
  const ids = Object.keys(budgets.byCategory);
  const open = (id: string) => router.push({ pathname: '/budget', params: { id } });
  return (
    <Screen title="Budgets" right={<IconButton icon="plus" label="Add a category budget" onPress={() => setPick(true)} />}>
      {all ? (
        <Press scale={0.985} onPress={() => open('')}>
          <Hero color={c.accent}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="sub" w="m" color={soft.sub}>{all.left < 0 ? 'Over your limit in' : 'Left to spend in'} {m.period.label}</T>
                <T v="hero" numberOfLines={1} adjustsFontSizeToFit>{money(Math.abs(all.left))}</T>
              </View>
              {all.left < 0 && <Pill icon="alert-circle" label="Over" tone="bad" />}
            </View>
            <Blocks value={all.used} color={all.left < 0 ? c.chartExpense : soft.strong} track={soft.raised} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T w="s">{money(all.spent)} spent</T><T v="sub" color={soft.sub}>of {money(all.limit)}</T></View>
          </Hero>
        </Press>
      ) : (
        <Card style={{ padding: 18, gap: 14 }}>
          <View style={{ gap: 4 }}><T w="s">Monthly limit</T><T v="sub" style={{ lineHeight: 20 }}>Choose the most you want to spend in a month, and see how much is left.</T></View>
          <Button title="Set a monthly limit" onPress={() => setEdit('')} />
        </Card>
      )}
      <Section title="By category">
        {ids.length > 0 && (
          <View style={{ gap: 12 }}>
            {ids.map((id) => {
              const b = m.budget(id)!;
              const cat = find(id);
              const over = b.left < 0;
              return (
                <Press key={id} scale={0.985} onPress={() => open(id)}>
                  <Card style={{ padding: 16, gap: 14 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                      <Tile cat={cat} size={50} />
                      <View style={{ flex: 1, gap: 2 }}><T w="s" numberOfLines={1}>{cat?.name ?? 'Other'}</T><T v="sub" numberOfLines={1}>{money(b.spent)} of {money(b.limit)}</T></View>
                      <View style={{ alignItems: 'flex-end', gap: 2 }}><T w="b" color={over ? c.expense : undefined} style={{ fontSize: 17 }}>{money(Math.abs(b.left))}</T><T v="sub" color={over ? c.expense : undefined} style={{ fontSize: 13 }}>{over ? 'over' : 'left'}</T></View>
                    </View>
                    <Meter value={b.used} color={over ? c.chartExpense : (cat?.color ?? c.accent)} height={8} />
                    <T v="sub" style={{ fontSize: 13, marginTop: -4 }}>{over ? 'Over budget' : `${done(b.used)} used`}</T>
                  </Card>
                </Press>
              );
            })}
          </View>
        )}
        {!ids.length && <Card><Empty icon="chart-donut" title="No category budgets yet" text="Set one for food, shopping or anything you want to keep an eye on." /></Card>}
        <Button kind="plain" icon="plus" title="Add a category budget" onPress={() => setPick(true)} />
      </Section>
      <PickSheet open={pick} onClose={() => setPick(false)} title="Budget for which category?" options={categories.filter((x) => x.type === 'expense' && !budgets.byCategory[x.id]).map((x) => ({ value: x.id, label: x.name, icon: x.icon }))} onPick={(id) => setTimeout(() => setEdit(id), SHEET_GAP)} />
      <BudgetSheet id={edit} onClose={() => setEdit(null)} />
    </Screen>
  );
}
