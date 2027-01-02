import { router } from 'expo-router';
import { Fragment, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { customPeriod, monthPeriod, periodDays, shiftYM, todayKey, weekPeriod, yearPeriod, ymOf, addDays } from '../../lib/dates';
import { compact, percent, symbolOf, withSymbol } from '../../lib/money';
import { shareImage } from '../../lib/platform';
import { buckets, byCategory, totals, within } from '../../lib/reports';
import { attempt, sharePercentages, shareTransactions } from '../../lib/share';
import type { Period, TxType } from '../../lib/types';
import { useSettings, useStore, useTx } from '../../store';
import { Donut, IncomeExpenseBars } from '../../components/charts';
import { Compare } from '../../components/Compare';
import { Slide } from '../../components/motion';
import { RangeSheet } from '../../components/RangeSheet';
import { PickSheet } from '../../components/Sheet';
import { useColors } from '../../components/theme';
import { Ticket } from '../../components/ticket';
import { Card, Chip, Divider, Empty, IconButton, Press, s, Segments, T, Tile, useCategory, useMoney } from '../../components/ui';

type Kind = 'month' | 'week' | 'year' | 'all' | 'custom';
type View_ = TxType | 'balance' | 'compare';
const TABS: [View_, string][] = [['expense', 'Expense'], ['income', 'Income'], ['balance', 'Balance'], ['compare', 'Compare']];

export default function Reports() {
  const c = useColors();
  const { top } = useSafeAreaInsets();
  const st = useSettings();
  const txs = useTx();
  const setSettings = useStore((x) => x.setSettings);
  const [chosen, setTab] = useState<View_>('expense');
  const tabs = TABS.filter(([k]) => !st.expensesOnly || k === 'expense' || k === 'compare');
  const tab = tabs.some(([k]) => k === chosen) ? chosen : 'expense';
  const [{ kind, off, dir }, set] = useState<{ kind: Kind; off: number; dir: number }>({ kind: 'month', off: 0, dir: 0 });
  const [range, setRange] = useState<Period>(() => customPeriod(addDays(todayKey(), -29), todayKey()));
  const [sheet, setSheet] = useState<'share' | 'range' | null>(null);
  const shot = useRef<ComponentRef<typeof View>>(null);
  const today = todayKey();

  const period = useMemo<Period>(() => {
    if (kind === 'month') return monthPeriod(shiftYM(ymOf(today, st.monthStart), off), st.monthStart);
    if (kind === 'week') return weekPeriod(addDays(today, off * 7), st.weekStart);
    if (kind === 'year') return yearPeriod(ymOf(today, st.monthStart).y + off, st.monthStart);
    if (kind === 'custom') return range;
    const dates = txs.map((t) => t.date);
    const from = dates.reduce((a, b) => (b < a ? b : a), today);
    return { from, to: dates.reduce((a, b) => (b > a ? b : a), today), label: 'All time' };
  }, [kind, off, range, txs, today, st.monthStart, st.weekStart]);

  const chips: [string, Kind, number][] = [['This month', 'month', 0], ['Last month', 'month', -1], ['This week', 'week', 0], ['Last week', 'week', -1], ['This year', 'year', 0], ['Last year', 'year', -1], ['All time', 'all', 0], ['Custom', 'custom', 0]];
  const steps = kind === 'month' || kind === 'week' || kind === 'year';
  const fileText = `${st.percentOnly ? 'Percentages only' : 'Transactions'}, ${tab === 'compare' ? 'all time' : period.label}`;
  const move = (n: number) => set((x) => ({ ...x, off: x.off + n, dir: n }));

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingTop: top + 10 }}>
        <View style={[s.wide, { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 20, paddingRight: 16, height: 54 }]}>
          <T style={{ flex: 1, fontSize: 32, letterSpacing: -0.8 }} w="b" accessibilityRole="header">Reports</T>
          <View style={{ flexDirection: 'row', padding: 4, borderRadius: 22, backgroundColor: c.card }} accessibilityRole="radiogroup">
            {([[false, symbolOf(st.currency), 'Show amounts'], [true, '%', 'Show percentages only']] as const).map(([v, text, label]) => {
              const on = st.percentOnly === v;
              return (
                <Press key={label} scale={0.92} hitSlop={{ top: 8, bottom: 8 }} accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={() => setSettings({ percentOnly: v })} style={{ minWidth: 42, height: 36, paddingHorizontal: 8, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accent : 'transparent' }}>
                  <T w="b" maxFontSizeMultiplier={1.1} color={on ? c.onAccent : c.sub} style={{ fontSize: text.length > 2 ? 12 : 15 }}>{text}</T>
                </Press>
              );
            })}
          </View>
          <View style={[s.round, { backgroundColor: c.card }]}><IconButton icon="export-variant" label="Share report" size={22} onPress={() => setSheet('share')} /></View>
        </View>
        <View style={[s.wide, { paddingHorizontal: 16, paddingTop: 8 }]}><Segments tabs options={tabs} value={tab} onChange={setTab} /></View>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 36 }}>
        {tab !== 'compare' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, gap: 8, flexGrow: 1, justifyContent: 'flex-start' }}>
            {chips.map(([label, k, o]) => <Chip key={label} label={label} on={kind === k && (off === o || k === 'all' || k === 'custom')} onPress={() => { if (k === 'custom') setSheet('range'); else set({ kind: k, off: o, dir: 0 }); }} />)}
          </ScrollView>
        )}
        {/* collapsable={false} keeps this as a real native view, so it can be captured as an image. */}
        <View ref={shot} collapsable={false} style={[s.wide, { backgroundColor: c.bg, padding: 16, paddingTop: 10, gap: 14 }]}>
          {tab === 'compare' ? <Compare /> : (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 44 }}>
                {steps && <IconButton icon="chevron-left" label="Earlier" onPress={() => move(-1)} />}
                <T v="title" style={{ minWidth: 150, textAlign: 'center' }}>{period.label}</T>
                {steps && <IconButton icon="chevron-right" label="Later" onPress={() => move(1)} />}
              </View>
              <Slide id={`${tab}${period.from}${period.to}`} dir={dir} style={{ gap: 18 }}>
                {tab === 'balance' ? <Balance period={period} /> : <Breakdown type={tab} period={period} />}
              </Slide>
            </>
          )}
        </View>
      </ScrollView>
      <PickSheet open={sheet === 'share'} onClose={() => setSheet(null)} title="Share report"
        options={[
          { value: 'image', label: 'Image', sub: st.percentOnly ? 'A picture of this report, percentages only' : 'A picture of this report', icon: 'image-outline' },
          { value: 'pdf', label: 'PDF', sub: fileText, icon: 'file-pdf-box' },
          { value: 'csv', label: 'CSV', sub: fileText, icon: 'file-delimited-outline' },
        ] as const as any}
        onPick={(v: 'image' | 'pdf' | 'csv') => {
          // iOS cannot open its share sheet until this one has finished closing.
          setTimeout(() => {
            if (v === 'image') void attempt(() => shareImage(`report-${period.from}.png`, shot.current!));
            else if (st.percentOnly) void sharePercentages(v, tab === 'compare' ? null : period);
            else void shareTransactions(v, tab === 'compare' ? null : period);
          }, Platform.OS === 'web' ? 0 : 450);
        }} />
      <RangeSheet open={sheet === 'range'} onClose={() => setSheet(null)} value={range} onPick={(p) => { setRange(p); set({ kind: 'custom', off: 0, dir: 0 }); }} />
    </View>
  );
}

function Breakdown({ type, period }: { type: TxType; period: Period }) {
  const c = useColors();
  const money = useMoney();
  const st = useSettings();
  const find = useCategory();
  const txs = useTx();
  const rows = useMemo(() => byCategory(within(txs, period), type), [txs, period, type]);
  const total = rows.reduce((a, r) => a + r.amount, 0);
  if (!rows.length) return <Empty icon="chart-donut" title={`No ${type} in this period`} text="Choose another period, or add a transaction." />;
  // Slivers are folded together in the ring only. The list below still shows every category.
  const main = rows.filter((r, i) => i < 8 && r.share >= 0.02);
  // Days still to come would pull the average down.
  const today = todayKey();
  const lived = Math.max(1, periodDays({ ...period, to: today >= period.from && today < period.to ? today : period.to }));
  const rest = 1 - main.reduce((a, r) => a + r.share, 0);
  const slices = main.map((r) => ({ id: r.categoryId, share: r.share, color: find(r.categoryId)?.color ?? '#7F9AA6' }));
  if (rest > 0.001) slices.push({ id: 'rest', share: rest, color: c.faint });
  return (
    <>
      <Ticket label={type === 'expense' ? 'Where it went' : 'Where it came from'}
        facts={st.percentOnly ? [['trophy-outline', 'Top category', find(rows[0].categoryId)?.name ?? 'Other'], ['shape-outline', 'Categories', String(rows.length)]]
          : [['sigma', 'Total', total], ['chart-line', 'Daily average', Math.round(total / lived)]]}>
        {st.percentOnly ? <Donut slices={slices} label={find(rows[0].categoryId)?.name ?? 'Other'} value={percent(rows[0].share)} /> : <Donut slices={slices} label={type === 'expense' ? 'Expense' : 'Income'} value={withSymbol(compact(total, st), st)} />}
      </Ticket>
      <Card>
        {rows.map((r, i) => {
          const cat = find(r.categoryId);
          return (
            <Fragment key={r.categoryId}>
              {i > 0 && <Divider inset={74} />}
              <Press scale={0.985} onPress={() => router.push({ pathname: '/transactions', params: { cat: r.categoryId, from: period.from, to: period.to, label: period.label } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 11 }}>
                <Tile cat={cat} size={46} />
                <View style={{ flex: 1, gap: 7 }}>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <T w="m" numberOfLines={1} style={{ flex: 1 }}>{cat?.name ?? 'Other'}</T>
                    {st.percentOnly ? <T w="s">{percent(r.share)}</T> : <><T v="sub">{percent(r.share)}</T><T w="s">{money(r.amount)}</T></>}
                  </View>
                  <View style={{ height: 8, borderRadius: 4, backgroundColor: c.raised }}><View style={{ height: 8, borderRadius: 4, width: `${Math.max(1, r.share * 100)}%`, backgroundColor: cat?.color ?? c.faint }} /></View>
                </View>
              </Press>
            </Fragment>
          );
        })}
      </Card>
    </>
  );
}

function Balance({ period }: { period: Period }) {
  const c = useColors();
  const money = useMoney();
  const st = useSettings();
  const txs = useTx();
  const { data, sum } = useMemo(() => { const list = within(txs, period); return { data: buckets(list, period), sum: totals(list) }; }, [txs, period]);
  const carried = useMemo(() => (st.carryOver ? totals(txs.filter((t) => t.date < period.from)).balance : 0), [txs, period, st.carryOver]);
  if (!sum.income && !sum.expense) return <Empty icon="chart-bar" title="Nothing in this period" text="Choose another period, or add a transaction." />;
  // With amounts hidden, everything is measured against the income.
  const rows: [string, string][] = st.percentOnly
    ? sum.income ? [['Spent', `${percent(sum.expense / sum.income)} of income`], [sum.balance < 0 ? 'Overspent' : 'Left over', `${percent(Math.abs(sum.balance) / sum.income)} of income`]] : [['Income', 'None in this period']]
    : [...(carried ? [['Carried over from before', money(carried)], ['Available', money(sum.balance + carried)]] as [string, string][] : [])];
  return (
    <>
      <Ticket label={sum.balance < 0 ? 'You spent more than you earned' : sum.balance ? 'You earned more than you spent' : 'You spent all you earned'}
        facts={st.percentOnly ? undefined : [['arrow-bottom-left', 'Income', sum.income], ['arrow-top-right', 'Expense', sum.expense], ['wallet-outline', 'Balance', sum.balance]]}>
        <IncomeExpenseBars data={data} of={st.percentOnly ? Math.max(sum.income, sum.expense) : undefined} />
      </Ticket>
      {rows.length > 0 && <Card style={{ paddingHorizontal: 20, paddingVertical: 6 }}>
        {rows.map(([label, v], i) => (
          <View key={label}>{i > 0 && <Divider />}<View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 13 }}><T color={c.sub}>{label}</T><T w="s">{v}</T></View></View>
        ))}
      </Card>}
    </>
  );
}
