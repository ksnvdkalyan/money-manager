import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { diffDays, fmtSmart, relDay, todayKey } from '../lib/dates';
import { describeFreq, type Payment } from '../lib/recurrence';
import { useStore } from '../store';
import { toast } from './feedback';
import { Sheet } from './Sheet';
import { useColors } from './theme';
import { PlanMark } from './tx';
import { Button, Icon, Press, T, useCategory, useMoney } from './ui';

export const whenText = (p: Pick<Payment, 'status' | 'date'>) => {
  const today = todayKey();
  if (p.status === 'paid') return `Paid ${fmtSmart(p.date)}`;
  if (p.status === 'due') return 'Due today';
  const n = diffDays(today, p.date);
  if (n < 0) return `${-n} ${n === -1 ? 'day' : 'days'} overdue, ${fmtSmart(p.date)}`;
  return `${relDay(p.date)}, ${fmtSmart(p.date)}`;
};

export function PaymentRow({ p, onPress }: { p: Payment; onPress: () => void }) {
  const c = useColors();
  const money = useMoney();
  const cat = useCategory()(p.categoryId);
  return (
    <Press scale={0.985} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 11, minHeight: 68 }}>
      <PlanMark note={p.note} categoryId={p.categoryId} image={p.image} size={46} />
      <View style={{ flex: 1, gap: 2 }}>
        <T w="s" numberOfLines={1}>{p.note || cat?.name || 'Payment'}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {p.status === 'paid' && <Icon name="check-circle" size={14} color={c.income} />}
          {p.status === 'overdue' && <Icon name="alert-circle" size={14} color={c.danger} />}
          <T v="sub" color={p.status === 'overdue' ? c.danger : undefined} numberOfLines={1}>{whenText(p)}</T>
        </View>
      </View>
      <T w="s" color={p.type === 'income' ? c.income : undefined}>{money(p.amount)}</T>
    </Press>
  );
}

export function PaymentSheet({ payment, onClose }: { payment: Payment | null; onClose: () => void }) {
  const money = useMoney();
  const path = usePathname();
  // Keeps the last payment on screen while the sheet slides away.
  const [p, setP] = useState(payment);
  useEffect(() => { if (payment) setP(payment); }, [payment]);
  const cat = useCategory()(p?.categoryId ?? '');
  const plan = useStore((s) => s.plans.find((x) => x.id === p?.planId));
  const pay = useStore((s) => s.payOccurrence);
  const skip = useStore((s) => s.skipOccurrence);
  if (!p) return null;
  const go = (run: () => void) => () => { onClose(); run(); };
  return (
    <Sheet open={!!payment} onClose={onClose}>
      <View style={{ alignItems: 'center', gap: 6, paddingBottom: 4 }}>
        <PlanMark note={p.note} categoryId={p.categoryId} image={p.image} size={64} />
        <T v="title" style={{ marginTop: 8, fontSize: 20 }}>{p.note || cat?.name}</T>
        <T v="hero" style={{ fontSize: 32 }}>{money(p.amount)}</T>
        <T v="sub">{[whenText(p), plan && describeFreq(plan)].filter(Boolean).join(' · ')}</T>
      </View>
      {p.status !== 'paid' && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button kind="plain" title="Skip this one" style={{ flex: 1 }} onPress={go(() => { skip(p.planId, p.date); toast('Skipped'); })} />
          <Button title={p.type === 'income' ? 'Mark received' : 'Mark paid'} style={{ flex: 1 }} onPress={go(() => { pay(p.planId, p.date); toast('Recorded'); })} />
        </View>
      )}
      {p.txId && <Button kind="plain" title="Edit this payment" onPress={go(() => router.push({ pathname: '/add', params: { id: p.txId! } }))} />}
      {plan && path !== '/payment' && <Button kind="plain" title="See all its payments" onPress={go(() => router.push({ pathname: '/payment', params: { id: plan.id } }))} />}
    </Sheet>
  );
}
