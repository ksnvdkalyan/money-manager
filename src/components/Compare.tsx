import { Fragment, useMemo, useState } from 'react';
import { View } from 'react-native';
import { addDays, customPeriod, monthPeriod, periodDays, shiftYM, todayKey, weekPeriod, yearPeriod, ymOf } from '../lib/dates';
import { alignPeriods, compare, cumulative } from '../lib/reports';
import type { Period, TxType } from '../lib/types';
import { useSettings, useStore } from '../store';
import { CompareLines, PairBar } from './charts';
import { RangeSheet } from './RangeSheet';
import { useColors } from './theme';
import { AnimatedMoney, Card, Chip, Divider, Empty, Icon, IconButton, Press, s, Section, T, Tile, Toggle, useCategory, useMoney } from './ui';

type Unit = 'week' | 'month' | 'year' | 'custom';
const UNITS: [Unit, string][] = [['week', 'Weeks'], ['month', 'Months'], ['year', 'Years'], ['custom', 'Custom']];

export function Compare() {
  const c = useColors();
  const money = useMoney();
  const find = useCategory();
  const st = useSettings();
  const txs = useStore((x) => x.transactions);
  const today = todayKey();
  const [unit, setUnit] = useState<Unit>('month');
  const [offs, setOffs] = useState<[number, number]>([0, -1]);
  const [type, setType] = useState<TxType>('expense');
  const [fair, setFair] = useState(true);
  const [edit, setEdit] = useState<0 | 1 | null>(null);
  const [ranges, setRanges] = useState<[Period, Period]>(() => [customPeriod(addDays(today, -29), today), customPeriod(addDays(today, -59), addDays(today, -30))]);

  const at = (o: number): Period =>
    unit === 'week' ? weekPeriod(addDays(today, o * 7), st.weekStart) : unit === 'month' ? monthPeriod(shiftYM(ymOf(today, st.monthStart), o), st.monthStart) : yearPeriod(ymOf(today, st.monthStart).y + o, st.monthStart);
  const full: [Period, Period] = unit === 'custom' ? ranges : [at(offs[0]), at(offs[1])];
  const unfinished = full.some((p) => today >= p.from && today < p.to);
  const [a, b] = unfinished && fair ? alignPeriods(full[0], full[1], today) : full;

  const r = useMemo(() => ({ ...compare(txs, a, b, type), la: cumulative(txs, a, type), lb: cumulative(txs, b, type) }), [txs, a.from, a.to, b.from, b.to, type]); // eslint-disable-line react-hooks/exhaustive-deps
  const max = Math.max(0, ...r.rows.map((x) => Math.max(x.a, x.b)));
  const verb = type === 'expense' ? 'spent' : 'earned';
  const good = type === 'expense' ? r.diff < 0 : r.diff > 0;

  return (
    <View style={{ gap: 18 }}>
      <View style={s.wrap}>{UNITS.map(([u, label]) => <Chip key={u} label={label} on={unit === u} onPress={() => { setUnit(u); setOffs([0, -1]); }} />)}</View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {([0, 1] as const).map((i) => (
          <Card key={i} style={{ flex: 1, paddingVertical: 14, gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
              {unit !== 'custom' && <IconButton icon="chevron-left" label="Earlier" size={22} onPress={() => setOffs((o) => (i ? [o[0], o[1] - 1] : [o[0] - 1, o[1]]))} />}
              {unit === 'custom' ? (
                <Press onPress={() => setEdit(i)} style={{ flex: 1, alignItems: 'center', paddingHorizontal: 12 }}>
                  <T w="s" style={{ fontSize: 14, textAlign: 'center' }}>{full[i].label}</T>
                  <T v="small" color={c.accentText}>Change</T>
                </Press>
              ) : <T w="s" style={{ flex: 1, fontSize: 14, textAlign: 'center' }}>{full[i].label}</T>}
              {unit !== 'custom' && <IconButton icon="chevron-right" label="Later" size={22} onPress={() => setOffs((o) => (i ? [o[0], o[1] + 1] : [o[0] + 1, o[1]]))} />}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12 }}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: i ? c.seriesB : c.seriesA }} />
              <AnimatedMoney w="b" value={i ? r.totalB : r.totalA} style={{ fontSize: 20, flexShrink: 1 }} />
            </View>
          </Card>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['expense', 'income'] as const).map((k) => <Chip key={k} label={k === 'expense' ? 'Expense' : 'Income'} on={type === k} onPress={() => setType(k)} />)}
      </View>
      {unfinished && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 4 }}>
          <View style={{ flex: 1 }}><T>Same number of days</T><T v="sub" style={{ fontSize: 13 }}>{fair ? `Comparing the first ${periodDays(a) === 1 ? 'day' : `${periodDays(a)} days`} of each` : 'Comparing full periods, including days still to come'}</T></View>
          <Toggle label="Compare the same number of days" value={fair} onChange={setFair} />
        </View>
      )}
      {!r.rows.length ? <Empty icon="compare" title="Nothing to compare yet" text={`Neither period has any ${type}.`} /> : (
        <>
          <Card style={{ padding: 18, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {r.diff !== 0 && <Icon name={r.diff < 0 ? 'arrow-down' : 'arrow-up'} color={good ? c.income : c.expense} />}
            <T style={{ flex: 1, lineHeight: 23 }}>
              {r.diff === 0 ? `You ${verb} the same in both.` : <>You {verb} <T w="s">{money(Math.abs(r.diff))} {r.diff > 0 ? 'more' : 'less'}</T> in {a.label} than in {b.label}{r.pct !== null ? ` (${Math.abs(r.pct) < 1 ? '<1' : Math.round(Math.abs(r.pct))}%)` : ''}.</>}
            </T>
          </Card>
          <Card style={{ padding: 18 }}><CompareLines a={r.la} b={r.lb} pa={a} pb={b} /></Card>
          <Section title="By category">
            <Card>
              {r.rows.map((x, i) => {
                const cat = find(x.categoryId);
                const d = x.a - x.b;
                return (
                  <Fragment key={x.categoryId}>
                    {i > 0 && <Divider inset={68} />}
                    <View style={{ flexDirection: 'row', gap: 14, paddingHorizontal: 14, paddingVertical: 12, alignItems: 'center' }}>
                      <Tile cat={cat} size={40} />
                      <View style={{ flex: 1, gap: 6 }}>
                        <View style={{ flexDirection: 'row', gap: 8 }}><T w="m" numberOfLines={1} style={{ flex: 1 }}>{cat?.name ?? 'Other'}</T><T w="s" color={d === 0 ? c.sub : (type === 'expense' ? d < 0 : d > 0) ? c.income : c.expense}>{d === 0 ? 'Same' : money(d, 'always')}</T></View>
                        <PairBar a={x.a} b={x.b} max={max} />
                        <T v="sub" style={{ fontSize: 13 }}>{money(x.a)} vs {money(x.b)}</T>
                      </View>
                    </View>
                  </Fragment>
                );
              })}
            </Card>
          </Section>
        </>
      )}
      <RangeSheet open={edit !== null} onClose={() => setEdit(null)} title={edit === 1 ? 'Second range' : 'First range'} value={ranges[edit ?? 0]} onPick={(p) => setRanges((x) => (edit === 1 ? [x[0], p] : [p, x[1]]))} />
    </View>
  );
}
