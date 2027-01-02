import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useMemo, useState } from 'react';
import { View } from 'react-native';
import { fmtFull, fmtSmart, todayKey } from '../lib/dates';
import { round2 } from '../lib/money';
import { describeFreq, nextOccurrence, paymentsBetween, planHistory, type Payment as Pay, type Turn } from '../lib/recurrence';
import { useStore } from '../store';
import { toast } from '../components/feedback';
import { PaymentSheet } from '../components/payments';
import { Blocks, Facts, Hero, Pill, useSoft } from '../components/progress';
import { Sheet } from '../components/Sheet';
import { useColors } from '../components/theme';
import { PlanMark } from '../components/tx';
import { Button, Card, Divider, Empty, Icon, IconButton, Press, Screen, Section, T, useCategory, useMoney } from '../components/ui';

/** One planned payment: how much is paid, what was skipped or missed, and what comes next. */
export default function Payment() {
  const c = useColors();
  const money = useMoney();
  const { id } = useLocalSearchParams<{ id: string }>();
  const p = useStore((x) => x.plans.find((y) => y.id === id));
  const txs = useStore((x) => x.transactions);
  const paySkipped = useStore((x) => x.paySkipped);
  const cat = useCategory()(p?.categoryId ?? '');
  const soft = useSoft(cat?.color ?? c.accent);
  const today = todayKey();
  const h = useMemo(() => p && planHistory(p, txs, today), [p, txs, today]);
  const [payment, setPayment] = useState<Pay | null>(null);
  const [skipped, setSkipped] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  if (!p || !h) return <Screen title="Planned payment"><Empty icon="calendar-remove-outline" title="This plan was deleted" text="Payments already recorded stay in your history." /></Screen>;

  const income = p.type === 'income';
  const paidWord = income ? 'received' : 'paid';
  const next = nextOccurrence(p);
  const settled = h.paid + h.skipped;
  const open = (date: string, tx?: Turn['tx']) => {
    const found = paymentsBetween([p], tx ? [tx] : [], tx?.date ?? date, tx?.date ?? date, today).find((x) => (tx ? x.txId === tx.id : x.status !== 'paid'));
    if (found) setPayment(found);
  };
  const look = { paid: ['check-circle', c.income], skipped: ['minus-circle-outline', c.sub], overdue: ['alert-circle', c.danger], due: ['circle-outline', c.accentText], upcoming: ['circle-outline', c.sub] } as const;
  const line = (date: string, status: keyof typeof look, tx?: Turn['tx']) => (
    <Press scale={0.985} onPress={() => (status === 'skipped' ? setSkipped(date) : open(date, tx))} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, minHeight: 54 }}>
      <Icon name={look[status][0]} color={look[status][1]} />
      <View style={{ flex: 1 }}>
        <T>{fmtSmart(date)}</T>
        {tx && tx.date !== date && <T v="sub" style={{ fontSize: 13 }}>{income ? 'Received' : 'Paid'} on {fmtSmart(tx.date)}</T>}
      </View>
      <T w="m" color={status === 'paid' ? undefined : status === 'overdue' ? c.danger : c.sub}>{status === 'paid' ? money(tx!.amount) : { skipped: 'Skipped', overdue: 'Overdue', due: 'Due today', upcoming: money(p.amount) }[status]}</T>
    </Press>
  );
  const turns = all ? h.turns : h.turns.slice(0, 12);
  return (
    <Screen title="Planned payment" right={<IconButton icon="pencil-outline" label="Edit the plan" onPress={() => router.push({ pathname: '/plan-edit', params: { id: p.id } })} />}>
      <Hero color={cat?.color ?? c.accent}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ flex: 1, gap: 3 }}>
            <T v="title" numberOfLines={2} style={{ fontSize: 20 }}>{p.note || cat?.name || 'Payment'}</T>
            <T v="hero" numberOfLines={1} adjustsFontSizeToFit>{money(p.amount)}</T>
            <T v="sub" color={soft.sub}>{describeFreq(p)}{next ? ` · ${next < today ? 'was due' : 'next'} ${fmtSmart(next)}` : ''}</T>
          </View>
          <PlanMark note={p.note} categoryId={p.categoryId} image={p.image} size={76} />
        </View>
        {h.total !== undefined ? (
          <>
            <Blocks value={settled / h.total} count={Math.max(1, Math.min(12, h.total))} color={soft.strong} track={soft.raised} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T w="s">{h.paid} of {h.total} {paidWord}</T><T v="sub" color={soft.sub}>{settled < h.total ? `${money(round2((h.total - settled) * p.amount))} to go` : 'All done'}</T></View>
          </>
        ) : (
          <>
            <View style={{ flexDirection: 'row', gap: 6 }} accessible accessibilityLabel={`Last ${Math.min(12, h.turns.length)} payments`}>
              {[...h.turns.slice(0, 12)].reverse().map((t) => (
                <View key={t.date} style={{ flex: 1, maxWidth: 40, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: t.status === 'paid' ? soft.strong : soft.raised }}>
                  {t.status !== 'paid' && <Icon name={t.status === 'skipped' ? 'minus' : t.status === 'overdue' ? 'exclamation' : 'circle-small'} size={18} color={t.status === 'overdue' ? c.danger : c.text} />}
                </View>
              ))}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T w="s">{h.paid} {paidWord}</T><T v="sub" color={soft.sub}>{money(h.paidSum)} so far</T></View>
          </>
        )}
      </Hero>

      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row' }}>{h.overdue ? <Pill icon="alert-circle" label={`${h.overdue} overdue`} tone="bad" /> : !next ? <Pill icon="check-circle" label="Finished" tone="good" /> : <Pill icon="check" label="Up to date" tone="good" />}</View>
        <Facts rows={[
          [income ? 'Received so far' : 'Paid so far', money(h.paidSum)],
          ['Skipped', h.skipped ? String(h.skipped) : 'None', h.skipped ? c.danger : undefined],
          ['Recorded', p.auto ? 'Automatically, on the day' : 'When you mark it'],
          !!p.endDate && ['Ends', fmtFull(p.endDate)],
        ]} />
      </View>

      {h.next.length > 0 && <Section title="Coming up"><Card>{h.next.map((d, i) => <Fragment key={d}>{i > 0 && <Divider inset={54} />}{line(d, 'upcoming')}</Fragment>)}</Card></Section>}
      {turns.length > 0 && (
        <Section title="So far">
          <Card>{turns.map((t, i) => <Fragment key={t.date}>{i > 0 && <Divider inset={54} />}{line(t.date, t.status, t.tx)}</Fragment>)}</Card>
          {h.turns.length > turns.length && <Button kind="plain" title={`Show all ${h.turns.length}`} onPress={() => setAll(true)} />}
        </Section>
      )}
      <PaymentSheet payment={payment} onClose={() => setPayment(null)} />
      <Sheet open={!!skipped} onClose={() => setSkipped(null)} title="Skipped payment">
        <T v="sub" style={{ fontSize: 15, lineHeight: 22 }}>Nothing is recorded for this day. If you did {income ? 'receive' : 'pay'} it, you can add it now.</T>
        <Button title={income ? 'Mark received' : 'Mark paid'} onPress={() => { paySkipped(p.id, skipped!); setSkipped(null); toast('Recorded'); }} />
      </Sheet>
    </Screen>
  );
}
