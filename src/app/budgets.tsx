import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { todayKey, ymOf } from '../lib/dates';
import { monthStatus } from '../lib/reports';
import { useSettings, useStore } from '../store';
import { BudgetSheet } from '../components/BudgetSheet';
import { Blocks, done, Meter, SoftCard } from '../components/progress';
import { PickSheet, SHEET_GAP } from '../components/Sheet';
import { INK, tint, useColors } from '../components/theme';
import { Ticket } from '../components/ticket';
import { Badge, Button, Card, Empty, IconButton, Screen, Section, Press, T, useCategory, useMoney } from '../components/ui';

export default function Budgets() {
  const c = useColors();
  const money = useMoney();
  const find = useCategory();
  const st = useSettings();
  const { transactions, budgets, categories } = useStore();
  const [edit, setEdit] = useState<string | null>(null);
  const [pick, setPick] = useState(false);
  const m = useMemo(() => monthStatus(transactions, budgets, st, ymOf(todayKey(), st.monthStart)), [transactions, budgets, st]);
  const all = m.budget(null);
  const ids = Object.keys(budgets.byCategory);
  const open = (id: string) => router.push({ pathname: '/budget', params: { id } });
  return (
    <Screen title="Budgets" right={<IconButton icon="plus" label="Add a category budget" onPress={() => setPick(true)} />}>
      {all ? (
        <Ticket onPress={() => open('')} art="budgets" label={`${all.left < 0 ? 'Over your limit in' : 'Left to spend in'} ${m.period.label}`} value={Math.abs(all.left)} sub={all.limit > 0 ? `of ${money(all.limit)}` : undefined}
          facts={[['cart-outline', 'Spent', all.spent], ['percent-outline', 'Used', all.used === Infinity ? 'All' : done(all.used)]]}>
          <Blocks value={all.used} color={all.left < 0 ? INK.bad : c.accent} />
        </Ticket>
      ) : (
        <Ticket art="budgets" label="Monthly limit" text="Choose the most you want to spend in a month, and see how much is left."><Button title="Set a monthly limit" onPress={() => setEdit('')} /></Ticket>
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
                  <SoftCard color={cat?.color ?? c.accent}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                      <Badge icon={cat?.icon ?? 'tag-outline'} color={cat?.color ?? c.accent} size={52} />
                      <View style={{ flex: 1, gap: 2 }}><T w="b" numberOfLines={1} style={{ fontSize: 17 }}>{cat?.name ?? 'Other'}</T><T v="sub" color={c.text} numberOfLines={1} style={{ opacity: 0.75 }}>{money(b.spent)} {b.limit > 0 ? `of ${money(b.limit)}` : 'spent'}</T></View>
                      <View style={{ alignItems: 'flex-end', gap: 2 }}><T w="b" color={over ? c.expense : undefined} style={{ fontSize: 20, letterSpacing: -0.5 }}>{money(Math.abs(b.left))}</T><T v="sub" color={over ? c.expense : undefined} style={{ fontSize: 13 }}>{over ? 'over' : 'left'}</T></View>
                    </View>
                    <Meter value={b.used} color={over ? c.chartExpense : (cat?.color ?? c.accent)} track={tint(c.text, 0.1)} height={14} />
                    <T v="sub" style={{ fontSize: 13, marginTop: -4 }}>{over ? 'Over budget' : `${done(b.used)} used`}</T>
                  </SoftCard>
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
