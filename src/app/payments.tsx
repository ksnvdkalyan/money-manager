import { router } from 'expo-router';
import { Fragment, useMemo } from 'react';
import { View } from 'react-native';
import { fmtSmart, todayKey, ymOf } from '../lib/dates';
import { round2, sum } from '../lib/money';
import { describeFreq, nextOccurrence, paymentsBetween, planHistory } from '../lib/recurrence';
import { monthStatus } from '../lib/reports';
import { usePlans, useSettings, useStore, useTx } from '../store';
import { Blocks, Hero, useSoft } from '../components/progress';
import { useColors } from '../components/theme';
import { PlanMark } from '../components/tx';
import { Button, Card, Divider, Empty, Icon, IconButton, Press, Screen, Section, T, useCategory, useMoney } from '../components/ui';

export default function Payments() {
  const c = useColors();
  const money = useMoney();
  const find = useCategory();
  const st = useSettings();
  const plans = usePlans();
  const txs = useTx();
  const budgets = useStore((x) => x.budgets);
  const soft = useSoft(c.accent);
  const today = todayKey();
  const x = useMemo(() => {
    const m = monthStatus(txs, budgets, st, ymOf(today, st.monthStart));
    const open = paymentsBetween(plans, [], '1900-01-01', m.period.to, today);
    const pay = open.filter((p) => p.type === 'expense');
    const inc = sum(open.filter((p) => p.type === 'income').map((p) => p.amount));
    const paid = m.list.filter((t) => t.planId && t.type === 'expense');
    const left = sum(pay.map((p) => p.amount));
    const rows = plans.map((p) => { const h = planHistory(p, txs, today); return { p, next: nextOccurrence(p), skipped: h.skipped, paid: h.paid, overdue: h.overdue, total: h.total }; }).sort((a, b) => (a.next ?? '9').localeCompare(b.next ?? '9'));
    return { m, pay, inc, left, paid, rows, end: round2(m.available + inc - left) };
  }, [txs, plans, budgets, st, today]);
  const add = () => router.push('/plan-edit');
  const n = x.pay.length + x.paid.length;
  const row = ({ p, next, paid, skipped, overdue, total }: (typeof x.rows)[number]) => (
    <Press key={p.id} scale={0.985} onPress={() => router.push({ pathname: '/payment', params: { id: p.id } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 12, minHeight: 72 }}>
      <PlanMark note={p.note} categoryId={p.categoryId} image={p.image} size={48} />
      <View style={{ flex: 1, gap: 2 }}>
        <T w="s" numberOfLines={1}>{p.note || find(p.categoryId)?.name || 'Payment'}</T>
        <T v="sub" numberOfLines={1}>{next ? `${describeFreq(p)} · ${next < today ? 'was due' : 'next'} ${fmtSmart(next)}` : 'Finished'}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {overdue > 0 ? <><Icon name="alert-circle" size={14} color={c.danger} /><T v="sub" color={c.danger} style={{ fontSize: 13 }}>{overdue} overdue</T></> : (
            <T v="sub" style={{ fontSize: 13 }}>{[total ? `${paid} of ${total} paid` : paid ? `${paid} paid` : 'Nothing paid yet', skipped > 0 && `${skipped} skipped`].filter(Boolean).join(' · ')}</T>
          )}
        </View>
      </View>
      <T w="s" color={p.type === 'income' ? c.income : undefined}>{money(p.type === 'income' ? p.amount : -p.amount, 'always')}</T>
    </Press>
  );
  const list = (title: string, rows: typeof x.rows) => rows.length > 0 && <Section title={title}><Card>{rows.map((r, i) => <Fragment key={r.p.id}>{i > 0 && <Divider inset={76} />}{row(r)}</Fragment>)}</Card></Section>;
  return (
    <Screen title="Planned payments" right={plans.length ? <IconButton icon="plus" label="Add a planned payment" onPress={add} /> : undefined}>
      {plans.length > 0 && (
        <Hero color={c.accent}>
          <View style={{ gap: 2 }}>
            <T v="sub" w="m" color={soft.sub}>Still to pay in {x.m.period.label}</T>
            <T v="hero" numberOfLines={1} adjustsFontSizeToFit>{money(x.left)}</T>
          </View>
          {n > 0 && (
            <>
              <Blocks value={x.paid.length / n} count={Math.min(12, n)} color={soft.strong} track={soft.raised} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T w="s">{x.paid.length} of {n} paid</T><T v="sub" color={soft.sub}>{money(sum(x.paid.map((t) => t.amount)))} so far</T></View>
            </>
          )}
          {!st.expensesOnly && (
            <>
              <View style={{ height: 1, backgroundColor: soft.line }} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <View style={{ flex: 1, gap: 2 }}><T v="sub" color={soft.sub} style={{ fontSize: 13 }}>Expected at month end</T><T w="b" color={x.end < 0 ? c.danger : undefined}>{money(x.end)}</T></View>
                <View style={{ flex: 1, gap: 2 }}><T v="sub" color={soft.sub} style={{ fontSize: 13 }}>Still to come in</T><T w="b">{money(x.inc)}</T></View>
              </View>
            </>
          )}
        </Hero>
      )}
      {list('Payments', x.rows.filter((r) => r.next && r.p.type === 'expense'))}
      {list('Income', x.rows.filter((r) => r.next && r.p.type === 'income'))}
      {list('Finished', x.rows.filter((r) => !r.next))}
      {!plans.length && <Empty icon="calendar-sync-outline" title="No planned payments yet" text="Add subscriptions, rent, EMIs and bills, and see what is paid, skipped or coming up." />}
      <Button kind={plans.length ? 'plain' : 'primary'} icon="plus" title="Add a planned payment" onPress={add} />
    </Screen>
  );
}
