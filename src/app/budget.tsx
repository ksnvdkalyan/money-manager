import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useMemo, useState } from 'react';
import { View } from 'react-native';
import { diffDays, MONTHS, shiftYM, todayKey, ymOf } from '../lib/dates';
import { monthStatus } from '../lib/reports';
import { useSettings, useStore } from '../store';
import { BudgetSheet } from '../components/BudgetSheet';
import { Blocks, done, Facts, Meter, Pill } from '../components/progress';
import { INK, useColors } from '../components/theme';
import { Glyph, Ticket } from '../components/ticket';
import { Button, Card, Divider, Empty, Icon, IconButton, Row, Screen, Section, T, useCategory, useMoney } from '../components/ui';

/** One budget, or the monthly limit when no category is given: this month, and how earlier months went. */
export default function Budget() {
  const c = useColors();
  const money = useMoney();
  const st = useSettings();
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  const { transactions, budgets } = useStore();
  const cat = useCategory()(id);
  const color = cat?.color ?? c.accent;
  const [edit, setEdit] = useState<string | null>(null);
  const today = todayKey();
  const { now, past } = useMemo(() => {
    const ym = ymOf(today, st.monthStart);
    const at = (n: number) => { const y = shiftYM(ym, -n); return { ym: y, ...monthStatus(transactions, budgets, st, y) }; };
    return { now: at(0), past: [1, 2, 3, 4, 5, 6].map(at).filter((m) => m.list.length) };
  }, [transactions, budgets, st, today]);
  const b = now.budget(id || null);
  const title = id ? `${cat?.name ?? 'Category'} budget` : 'Monthly limit';
  const sheet = <BudgetSheet id={edit} onClose={() => setEdit(null)} onRemoved={() => router.back()} />;
  if (!b) return <Screen title={title}><Empty icon="chart-donut" title="No budget set" text="Choose an amount to start tracking it."><Button title="Set an amount" onPress={() => setEdit(id)} style={{ marginTop: 12 }} /></Empty>{sheet}</Screen>;
  const over = b.left < 0;
  const days = diffDays(today, now.period.to) + 1;
  const months = past.map((m) => ({ ...m, b: m.budget(id || null)! }));
  const kept = months.filter((m) => m.b.left >= 0).length;
  return (
    <Screen title={title} right={<IconButton icon="pencil-outline" label="Change this budget" onPress={() => setEdit(id)} />}>
      <Ticket color={color} label={`${over ? 'Over in' : 'Left in'} ${now.period.label}`} value={Math.abs(b.left)} sub={b.limit > 0 ? `of ${money(b.limit)}` : undefined} art={cat ? <Glyph icon={cat.icon} color={cat.color} /> : 'budgets'}
        facts={[['cart-outline', 'Spent', b.spent], ['percent-outline', 'Used', b.used === Infinity ? 'All' : done(b.used)], ['calendar', 'Days left', String(days)]]}>
        <Blocks value={b.used} color={over ? INK.bad : color} />
      </Ticket>
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row' }}>{over ? <Pill icon="alert-circle" label="Over budget" tone="bad" /> : <Pill icon="check" label="Within budget" tone="good" />}</View>
        <Facts rows={[
          b.extra !== 0 && [b.extra > 0 ? 'Carried over from last month' : 'Overspent last month', money(b.extra, 'always'), b.extra > 0 ? c.income : c.expense],
          !over && ['You can spend each day', money(Math.floor(b.left / days))],
          months.length > 0 && ['Kept to it', `${kept} of the last ${months.length} ${months.length === 1 ? 'month' : 'months'}`],
        ]} />
      </View>
      {now.list.some((t) => t.type === 'expense' && (!id || t.categoryId === id)) && (
        <Card><Row icon="format-list-bulleted" title="See this month’s transactions" onPress={() => router.push({ pathname: '/transactions', params: { ...(id && { cat: id }), from: now.period.from, to: now.period.to, label: now.period.label } })} /></Card>
      )}
      {months.length > 0 && (
        <Section title="Earlier months">
          <Card>
            {months.map((m, i) => (
              <Fragment key={m.period.from}>
                {i > 0 && <Divider inset={54} />}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 13 }}>
                  <Icon name={m.b.left < 0 ? 'alert-circle-outline' : 'check-circle'} color={m.b.left < 0 ? c.danger : c.income} />
                  <View style={{ flex: 1, gap: 7 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}><T w="m">{MONTHS[m.ym.m]}</T><T v="sub" color={m.b.left < 0 ? c.danger : undefined}>{money(m.b.spent)}{m.b.left < 0 ? `, ${money(-m.b.left)} over` : ''}</T></View>
                    <Meter height={10} value={m.b.used} color={m.b.left < 0 ? c.chartExpense : color} />
                  </View>
                </View>
              </Fragment>
            ))}
          </Card>
          <T v="sub" style={{ fontSize: 13, paddingHorizontal: 4, lineHeight: 18 }}>Measured against the amount you have set now.</T>
        </Section>
      )}
      {sheet}
    </Screen>
  );
}
