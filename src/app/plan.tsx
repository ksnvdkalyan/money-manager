import { router } from 'expo-router';
import { Fragment, useMemo, useState } from 'react';
import { View } from 'react-native';
import { fmtFull, fmtSmart, monthPeriod, todayKey, ymOf } from '../lib/dates';
import { round2, sum } from '../lib/money';
import { describeFreq, nextOccurrence, paymentsBetween } from '../lib/recurrence';
import { byCategory, totals, within } from '../lib/reports';
import type { Goal, Plan as P } from '../lib/types';
import { useSettings, useStore } from '../store';
import { AmountSheet, PickSheet, Sheet, SHEET_GAP } from '../components/Sheet';
import { toast } from '../components/feedback';
import { useColors } from '../components/theme';
import { PlanMark } from '../components/tx';
import { Button, Card, Divider, Press, Row, Screen, Section, T, Tile, useCategory, useMoney } from '../components/ui';

function Meter({ value, color }: { value: number; color: string }) {
  const c = useColors();
  return <View style={{ height: 6, borderRadius: 3, backgroundColor: c.raised, overflow: 'hidden' }}><View style={{ height: 6, borderRadius: 3, width: `${Math.max(0, Math.min(100, value * 100))}%`, backgroundColor: color }} /></View>;
}

export default function Plan() {
  const c = useColors();
  const money = useMoney();
  const find = useCategory();
  const { monthStart } = useSettings();
  const { transactions, plans, goals, budgets, categories, setBudget, addToGoal } = useStore();
  const [budget, setB] = useState<{ id: string | null } | null>(null);
  const [pick, setPick] = useState(false);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [move, setMove] = useState<{ g: Goal; sign: 1 | -1 } | null>(null);
  const today = todayKey();
  const ym = ymOf(today, monthStart);
  const month = monthPeriod(ym, monthStart);

  const { now, inc, exp, spentBy, active } = useMemo(() => {
    const list = within(transactions, month);
    const open = paymentsBetween(plans, [], '1900-01-01', month.to, today);
    return {
      now: totals(list), spentBy: new Map(byCategory(list, 'expense').map((x) => [x.categoryId, x.amount])),
      inc: sum(open.filter((p) => p.type === 'income').map((p) => p.amount)), exp: sum(open.filter((p) => p.type === 'expense').map((p) => p.amount)),
      active: plans.map((p) => ({ p, next: nextOccurrence(p) })).sort((a, b) => (a.next ?? '9').localeCompare(b.next ?? '9')),
    };
  }, [transactions, plans, month.from, month.to, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const end = round2(now.balance + inc - exp);

  const budgetRow = (id: string | null, limit: number) => {
    const spent = id ? (spentBy.get(id) ?? 0) : now.expense;
    const left = round2(limit - spent);
    const cat = id ? find(id) : undefined;
    return (
      <Press key={id ?? 'total'} scale={0.985} onPress={() => setB({ id })} style={{ flexDirection: 'row', gap: 14, paddingHorizontal: 14, paddingVertical: 13, alignItems: 'center' }}>
        <Tile cat={cat ?? { icon: 'chart-pie', color: c.accentText }} size={44} />
        <View style={{ flex: 1, gap: 7 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}><T w="s" style={{ flex: 1 }}>{cat?.name ?? 'All expenses'}</T><T v="sub" w="m" color={left < 0 ? c.expense : c.text}>{left < 0 ? `${money(-left)} over` : `${money(left)} left`}</T></View>
          <Meter value={spent / limit} color={left < 0 ? c.chartExpense : (cat?.color ?? c.accent)} />
          <T v="sub" style={{ fontSize: 13 }}>{money(spent)} of {money(limit)}</T>
        </View>
      </Press>
    );
  };
  const planRow = ({ p, next }: { p: P; next?: string }) => (
    <Press key={p.id} scale={0.985} onPress={() => router.push({ pathname: '/plan-edit', params: { id: p.id } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 11, minHeight: 68, opacity: next ? 1 : 0.5 }}>
      <PlanMark note={p.note} categoryId={p.categoryId} image={p.image} size={44} />
      <View style={{ flex: 1, gap: 2 }}>
        <T w="s" numberOfLines={1}>{p.note || find(p.categoryId)?.name}</T>
        <T v="sub" color={next && next < today ? c.danger : undefined}>{next ? `${describeFreq(p)} · ${next < today ? 'overdue since ' : ''}${fmtSmart(next)}` : 'Finished'}</T>
      </View>
      <T w="s" color={p.type === 'income' ? c.income : c.expense}>{money(p.type === 'income' ? p.amount : -p.amount, 'always')}</T>
    </Press>
  );
  const budgeted = Object.entries(budgets.byCategory);

  return (
    <Screen title="Plan">
      <Card style={{ padding: 20, gap: 16 }}>
        <View style={{ gap: 2 }}>
          <T v="sub" w="m">Expected at the end of {month.label}</T>
          <T v="hero" numberOfLines={1} adjustsFontSizeToFit color={end < 0 ? c.expense : undefined}>{money(end)}</T>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          {([['So far', money(now.balance)], ['Still to come in', money(inc, 'always')], ['Still to pay', money(-exp)]] as const).map(([l, v]) => <View key={l} style={{ flexGrow: 1, gap: 2 }}><T v="small">{l}</T><T w="s" style={{ fontSize: 15 }}>{v}</T></View>)}
        </View>
        <T v="small">Counts this month’s transactions and planned payments.</T>
      </Card>

      <Section title="Goals">
        <Card>
          {goals.map((g, i) => (
            <Fragment key={g.id}>
              {i > 0 && <Divider inset={72} />}
              <Press scale={0.985} onPress={() => setGoal(g)} style={{ flexDirection: 'row', gap: 14, paddingHorizontal: 14, paddingVertical: 13, alignItems: 'center' }}>
                <Tile cat={g} size={44} />
                <View style={{ flex: 1, gap: 7 }}>
                  <View style={{ flexDirection: 'row', gap: 10 }}><T w="s" numberOfLines={1} style={{ flex: 1 }}>{g.name}</T><T v="sub" w="m" color={c.text}>{Math.floor((g.saved / g.target) * 100)}%</T></View>
                  <Meter value={g.saved / g.target} color={g.color} />
                  <T v="sub" style={{ fontSize: 13 }}>{g.saved >= g.target ? `Reached ${money(g.target)}` : `${money(g.saved)} of ${money(g.target)}${g.deadline ? ` by ${fmtSmart(g.deadline)}` : ''}`}</T>
                </View>
              </Press>
            </Fragment>
          ))}
          {goals.length > 0 && <Divider inset={72} />}
          <Row icon="plus" title="Add a goal" sub={goals.length ? undefined : 'Save for a phone, a trip or an emergency fund'} onPress={() => router.push('/goal')} />
        </Card>
      </Section>

      <Section title="Planned payments">
        <Card>
          {active.map((x, i) => <Fragment key={x.p.id}>{i > 0 && <Divider inset={72} />}{planRow(x)}</Fragment>)}
          {active.length > 0 && <Divider inset={72} />}
          <Row icon="plus" title="Add a planned payment" sub={active.length ? undefined : 'Subscriptions, EMIs, rent, salary'} onPress={() => router.push('/plan-edit')} />
        </Card>
      </Section>

      <Section title="Monthly budgets">
        <Card>
          {budgets.total ? budgetRow(null, budgets.total) : <Row icon="chart-pie" title="Set a monthly limit" sub="For all expenses" onPress={() => setB({ id: null })} />}
          {budgeted.map(([id, limit]) => <Fragment key={id}><Divider inset={72} />{budgetRow(id, limit)}</Fragment>)}
          <Divider inset={60} />
          <Row icon="plus" title="Add a category budget" onPress={() => setPick(true)} />
        </Card>
      </Section>

      <PickSheet open={pick} onClose={() => setPick(false)} title="Budget for which category?" options={categories.filter((x) => x.type === 'expense' && !budgets.byCategory[x.id]).map((x) => ({ value: x.id, label: x.name, icon: x.icon }))} onPick={(id) => setTimeout(() => setB({ id }), SHEET_GAP)} />
      <AmountSheet open={!!budget} onClose={() => setB(null)} title={budget?.id ? `${find(budget.id)?.name} budget` : 'Monthly limit'} note="Resets at the start of every month." initial={budget ? (budget.id ? budgets.byCategory[budget.id] : budgets.total) : null} onSave={(n) => budget && setBudget(budget.id, n)} onClear={() => budget && setBudget(budget.id, null)} clearLabel="Remove budget" />
      <GoalSheet goal={goal} onClose={() => setGoal(null)} onMove={(g, sign) => { setGoal(null); setTimeout(() => setMove({ g, sign }), SHEET_GAP); }} />
      <AmountSheet open={!!move} onClose={() => setMove(null)} title={move?.sign === -1 ? 'Take money out' : 'Add money'} onSave={(n) => { if (move) { addToGoal(move.g.id, n * move.sign); toast(move.sign > 0 ? `Added ${money(n)} to ${move.g.name}` : `Took out ${money(Math.min(n, move.g.saved))}`); } }} />
    </Screen>
  );
}

function GoalSheet({ goal, onClose, onMove }: { goal: Goal | null; onClose: () => void; onMove: (g: Goal, sign: 1 | -1) => void }) {
  const money = useMoney();
  const [g, setG] = useState(goal);
  if (goal && goal !== g) setG(goal);
  if (!g) return null;
  const left = round2(Math.max(0, g.target - g.saved));
  const today = todayKey();
  const months = g.deadline && g.deadline > today ? Math.max(1, (+g.deadline.slice(0, 4) - +today.slice(0, 4)) * 12 + +g.deadline.slice(5, 7) - +today.slice(5, 7)) : 0;
  return (
    <Sheet open={!!goal} onClose={onClose} title={g.name}>
      <View style={{ gap: 8 }}>
        <T v="hero" style={{ fontSize: 30 }}>{money(g.saved)}</T>
        <Meter value={g.saved / g.target} color={g.color} />
        <T v="sub" style={{ lineHeight: 20 }}>{left ? `${money(left)} to go${months ? `. Save about ${money(Math.ceil(left / months))} a month to get there by ${fmtFull(g.deadline!)}.` : g.deadline ? `. The target date was ${fmtFull(g.deadline)}.` : '.'}` : 'Goal reached.'}</T>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button kind="plain" title="Take out" disabled={!g.saved} style={{ flex: 1 }} onPress={() => onMove(g, -1)} />
        <Button title="Add money" style={{ flex: 1 }} onPress={() => onMove(g, 1)} />
      </View>
      <Button kind="plain" title="Edit goal" onPress={() => { onClose(); router.push({ pathname: '/goal', params: { id: g.id } }); }} />
    </Sheet>
  );
}
