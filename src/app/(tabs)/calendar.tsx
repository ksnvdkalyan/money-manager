import { router } from 'expo-router';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DAYS, fmtSmart, monthGrid, monthPeriod, MONTHS, parts, relDay, todayKey } from '../../lib/dates';
import { compact, sum } from '../../lib/money';
import { paymentsBetween, type Payment } from '../../lib/recurrence';
import { groupByDate } from '../../lib/reports';
import { useSettings, useStore } from '../../store';
import { layout, Slide, Swipe } from '../../components/motion';
import { PaymentRow, PaymentSheet } from '../../components/payments';
import { MonthSheet, Sheet, SHEET_GAP } from '../../components/Sheet';
import { useColors } from '../../components/theme';
import { PlanMark, TxRow } from '../../components/tx';
import { AnimatedMoney, Button, Card, Chip, Divider, Empty, Icon, MonthSwitch, Press, s, Section, T, useMoney, useMonth } from '../../components/ui';

/** The wire binding across the top of the calendar. */
function Binding() {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-evenly', position: 'absolute', top: -9, left: 18, right: 18, zIndex: 1 }} pointerEvents="none">
      {Array.from({ length: 11 }, (_, i) => <View key={i} style={{ width: 6, height: 20, borderRadius: 3, backgroundColor: c.dark ? '#6B6B6B' : '#B9B9B3', borderLeftWidth: 2, borderColor: c.dark ? '#A8A8A8' : '#E6E6E1' }} />)}
    </View>
  );
}

export default function Calendar() {
  const c = useColors();
  const money = useMoney();
  const { top } = useSafeAreaInsets();
  const settings = useSettings();
  const txs = useStore((x) => x.transactions);
  const plans = useStore((x) => x.plans);
  const { ym, dir, step, go, isNow } = useMonth();
  const [pick, setPick] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [sort, setSort] = useState<'date' | 'amount'>('date');
  const today = todayKey();

  const { grid, days, pays, upcoming, paid, remaining, spent } = useMemo(() => {
    const grid = monthGrid(ym, settings.weekStart);
    const all = paymentsBetween(plans, txs, grid[0], grid[grid.length - 1], today);
    const month = monthPeriod(ym);
    const inMonth = all.filter((p) => p.date >= month.from && p.date <= month.to);
    // Anything missed in earlier months stays visible in the current one until it is dealt with.
    const late = isNow ? paymentsBetween(plans, [], '1900-01-01', month.from, today).filter((p) => p.date < month.from) : [];
    const upcoming = [...late, ...inMonth.filter((p) => p.status !== 'paid')];
    const days = new Map(groupByDate(txs.filter((t) => t.date >= grid[0] && t.date <= grid[grid.length - 1])).map((g) => [g.date, g]));
    const pays = new Map<string, Payment[]>();
    for (const p of all) pays.set(p.date, [...(pays.get(p.date) ?? []), p]);
    return {
      grid, days, pays, upcoming, paid: inMonth.filter((p) => p.status === 'paid'),
      remaining: sum(upcoming.filter((p) => p.type === 'expense').map((p) => p.amount)),
      spent: sum([...days.values()].filter((g) => g.date >= month.from && g.date <= month.to).map((g) => g.expense)),
    };
  }, [ym, settings.weekStart, plans, txs, today, isNow]);

  const sorted = sort === 'date' ? upcoming : [...upcoming].sort((a, b) => b.amount - a.amount);

  return (
    <View style={{ flex: 1, paddingTop: top + 8 }}>
      <Swipe onStep={step}>
        <ScrollView contentContainerStyle={[s.wide, { padding: 14, paddingBottom: 40, gap: 26 }]}>
          <View style={{ flexDirection: 'row', paddingHorizontal: 6 }}>
            <View style={{ flex: 1 }}>
              <T v="sub" w="m">Spent</T>
              <AnimatedMoney v="hero" value={spent} hidden={settings.hideBalance} style={{ fontSize: 28 }} />
            </View>
            <View style={{ flex: 1 }}>
              <T v="sub" w="m">Still to pay</T>
              <AnimatedMoney v="hero" value={remaining} hidden={settings.hideBalance} style={{ fontSize: 28 }} />
            </View>
          </View>

          <View>
            <Binding />
            <Card style={{ paddingTop: 16, paddingBottom: 10, paddingHorizontal: 6 }}>
              <View style={{ alignItems: 'center' }}><MonthSwitch ym={ym} onStep={step} onPress={() => setPick(true)} long /></View>
              <View style={{ flexDirection: 'row', paddingVertical: 6 }}>
                {Array.from({ length: 7 }, (_, i) => <T key={i} v="small" style={{ flex: 1, textAlign: 'center' }}>{DAYS[(i + settings.weekStart) % 7].slice(0, 3)}</T>)}
              </View>
              <Slide id={`${ym.y}-${ym.m}`} dir={dir} style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {grid.map((k) => {
                  const p = parts(k);
                  const out = p.m !== ym.m;
                  const list = pays.get(k) ?? [];
                  const g = days.get(k);
                  const mark = list[0];
                  const isToday = k === today;
                  const label = `${p.d} ${MONTHS[p.m]}${g?.expense ? `, spent ${money(g.expense)}` : ''}${list.length ? `, ${list.length} planned` : ''}`;
                  return (
                    <Press key={k} scale={0.92} onPress={() => setDay(k)} accessibilityLabel={label} style={{ width: '14.285%', height: 78, alignItems: 'center', opacity: out ? 0.35 : 1, paddingTop: 3, paddingBottom: 9 }}>
                      <View style={{ minWidth: 26, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: isToday ? c.accent : 'transparent' }}>
                        <T w={isToday ? 's' : 'm'} maxFontSizeMultiplier={1.1} color={isToday ? c.onAccent : c.text} style={{ fontSize: 14 }}>{p.d}</T>
                      </View>
                      {mark && (
                        <View style={{ marginTop: 1 }}>
                          <PlanMark note={mark.note} categoryId={mark.categoryId} image={mark.image} size={24} />
                          {list.length > 1 || mark.status === 'paid' || mark.status === 'overdue' ? (
                            <View style={{ position: 'absolute', right: -7, bottom: -4, minWidth: 15, height: 15, borderRadius: 8, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' }}>
                              {list.length > 1 ? <T w="b" maxFontSizeMultiplier={1} style={{ fontSize: 10 }}>{list.length}</T> : <Icon name={mark.status === 'paid' ? 'check-circle' : 'alert-circle'} size={14} color={mark.status === 'paid' ? c.income : c.danger} />}
                            </View>
                          ) : null}
                        </View>
                      )}
                      <View style={{ flex: 1 }} />
                      {!!g?.expense && !settings.hideBalance && <T w="m" numberOfLines={1} maxFontSizeMultiplier={1} color={c.expense} style={{ fontSize: 11, lineHeight: 15 }}>{compact(g.expense, settings)}</T>}
                      {!g?.expense && !!g?.income && !settings.hideBalance && <T w="m" numberOfLines={1} maxFontSizeMultiplier={1} color={c.income} style={{ fontSize: 11, lineHeight: 15 }}>+{compact(g.income, settings)}</T>}
                    </Press>
                  );
                })}
              </Slide>
            </Card>
          </View>

          <Section title="Upcoming" right={upcoming.length > 1 ? <Chip label={sort === 'date' ? 'By date' : 'By amount'} icon="swap-vertical" onPress={() => setSort(sort === 'date' ? 'amount' : 'date')} /> : undefined}>
            <Card>
              {sorted.map((p, i) => <Animated.View key={p.key} layout={layout}>{i > 0 && <Divider inset={74} />}<PaymentRow p={p} onPress={() => setPayment(p)} /></Animated.View>)}
              {!sorted.length && <Empty icon="calendar-check" title={`Nothing left to pay in ${MONTHS[ym.m]}`} text="Subscriptions, EMIs and bills you plan will show here and on the calendar." />}
            </Card>
            <Button kind="plain" icon="plus" title="Add a subscription or bill" onPress={() => router.push('/plan-edit')} />
          </Section>

          {paid.length > 0 && (
            <Section title={`Paid in ${MONTHS[ym.m]}`}>
              <Card>{paid.map((p, i) => <Fragment key={p.key}>{i > 0 && <Divider inset={74} />}<PaymentRow p={p} onPress={() => setPayment(p)} /></Fragment>)}</Card>
            </Section>
          )}
        </ScrollView>
      </Swipe>
      <MonthSheet open={pick} onClose={() => setPick(false)} value={ym} onPick={go} />
      <DaySheet day={day} onClose={() => setDay(null)} group={day ? days.get(day) : undefined} pays={(day && pays.get(day)) || []} onPay={(p) => { setDay(null); setTimeout(() => setPayment(p), SHEET_GAP); }} />
      <PaymentSheet payment={payment} onClose={() => setPayment(null)} />
    </View>
  );
}

function DaySheet({ day, onClose, group, pays, onPay }: { day: string | null; onClose: () => void; group?: ReturnType<typeof groupByDate>[number]; pays: Payment[]; onPay: (p: Payment) => void }) {
  const c = useColors();
  const money = useMoney();
  const live = { day, group, open: pays.filter((p) => p.status !== 'paid') };
  const [x, setX] = useState(live);
  useEffect(() => { if (day) setX(live); }, [day, group]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!x.day) return null;
  return (
    <Sheet open={!!day} onClose={onClose} title={`${relDay(x.day)}, ${fmtSmart(x.day)}`}>
      {!!x.group?.expense && <T v="sub">Spent <T v="sub" w="s" color={c.expense}>{money(x.group.expense)}</T></T>}
      <View style={{ marginHorizontal: -14 }}>
        {x.open.map((p) => <PaymentRow key={p.key} p={p} onPress={() => onPay(p)} />)}
        {x.group?.items.map((t) => <TxRow key={t.id} t={t} onOpen={onClose} />)}
      </View>
      {!x.open.length && !x.group && <T v="sub">Nothing on this day.</T>}
      <Button title="Add on this day" icon="plus" onPress={() => { onClose(); router.push({ pathname: '/add', params: { date: x.day! } }); }} />
    </Sheet>
  );
}
