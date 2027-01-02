import { Fragment, useMemo, useState } from 'react';
import { View } from 'react-native';
import { addDays, customPeriod, fmtDay, monthPeriod, periodDays, shiftYM, todayKey, weekPeriod, yearPeriod, ymOf } from '../lib/dates';
import { alignPeriods, compare, cumulative } from '../lib/reports';
import { percent } from '../lib/money';
import type { Period, TxType } from '../lib/types';
import { useSettings, useTx } from '../store';
import { CompareBars, CompareLines } from './charts';
import { RangeSheet } from './RangeSheet';
import { INK, useColors } from './theme';
import { Ticket } from './ticket';
import { AnimatedMoney, Card, Chip, Divider, Empty, Icon, IconButton, Press, s, Section, T, Tile, Toggle, useCategory, useMoney } from './ui';

type Unit = 'week' | 'month' | 'year' | 'custom';
const UNITS: [Unit, string][] = [['week', 'Weeks'], ['month', 'Months'], ['year', 'Years'], ['custom', 'Custom']];
/** One period on the list. It keeps its color when others are added or removed. */
type Pick = { color: number; off: number; range: Period };

export function Compare() {
  const c = useColors();
  const money = useMoney();
  const find = useCategory();
  const st = useSettings();
  const txs = useTx();
  const today = todayKey();
  const first = (): Pick[] => [
    { color: 0, off: 0, range: customPeriod(addDays(today, -29), today) },
    { color: 1, off: -1, range: customPeriod(addDays(today, -59), addDays(today, -30)) },
  ];
  const [unit, setUnit] = useState<Unit>('month');
  const [picks, setPicks] = useState<Pick[]>(first);
  const [chosen, setType] = useState<TxType>('expense');
  const type = st.expensesOnly ? 'expense' : chosen;
  const [fair, setFair] = useState(true);
  const [edit, setEdit] = useState<number | null>(null);

  const at = (o: number): Period =>
    unit === 'week' ? weekPeriod(addDays(today, o * 7), st.weekStart) : unit === 'month' ? monthPeriod(shiftYM(ymOf(today, st.monthStart), o), st.monthStart) : yearPeriod(ymOf(today, st.monthStart).y + o, st.monthStart);
  const full = picks.map((p) => (unit === 'custom' ? p.range : at(p.off)));
  const unfinished = full.some((p) => today >= p.from && today < p.to);
  const used = unfinished && fair ? alignPeriods(full, today) : full;
  const colors = picks.map((p) => c.series[p.color]);

  const key = used.map((p) => p.from + p.to).join();
  const r = useMemo(() => ({ ...compare(txs, used, type), days: used.map((p) => cumulative(txs, p, type)) }), [txs, key, type]); // eslint-disable-line react-hooks/exhaustive-deps
  const max = Math.max(0, ...r.rows.flatMap((x) => x.values));
  const many = picks.length > 2;
  // With amounts hidden, the largest total stands for 100%.
  const of = st.percentOnly ? Math.max(...r.totals) : undefined;
  const show = (n: number, sign?: 'always') => (of !== undefined ? percent(of ? n / of : 0, sign) : money(n, sign));

  const change = (i: number, p: Partial<Pick>) => setPicks((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)));
  /** Adds the period just before the earliest one. */
  const add = () => setPicks((l) => {
    const old = l.reduce((a, b) => (b.range.from < a.range.from ? b : a)).range;
    const to = addDays(old.from, -1);
    return [...l, { color: c.series.findIndex((_, k) => !l.some((x) => x.color === k)), off: Math.min(...l.map((x) => x.off)) - 1, range: customPeriod(addDays(to, 1 - periodDays(old)), to) }];
  });

  const verb = type === 'expense' ? 'spent' : 'earned';
  const diff = r.totals[0] - r.totals[1];
  const pct = r.totals[1] ? Math.abs(diff / r.totals[1]) * 100 : null;
  const gap = pct !== null ? `${pct < 1 ? '<1' : Math.round(pct)}%` : null;
  const good = type === 'expense' ? diff < 0 : diff > 0;
  const low = r.totals.indexOf(Math.min(...r.totals));
  const high = r.totals.indexOf(Math.max(...r.totals));
  const dates = unit === 'week' || unit === 'custom';
  /** Names for tight places; the list at the top has them in full. */
  const names = full.map((p) => (dates ? `${fmtDay(p.from)} – ${fmtDay(p.to)}` : unit === 'month' ? p.label.replace(/ (\d\d)(\d\d)$/, ' ’$2') : p.label));

  return (
    <View style={{ gap: 18 }}>
      <View style={[s.wrap, { paddingTop: 4 }]}>{UNITS.map(([u, label]) => <Chip key={u} label={label} on={unit === u} onPress={() => { setUnit(u); setPicks(first()); }} />)}</View>
      <Card>
        {full.map((p, i) => (
          <Fragment key={picks[i].color}>
            {i > 0 && <Divider inset={42} />}
            <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 62, paddingLeft: 18, paddingRight: 6 }}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: colors[i], marginRight: 14 }} />
              <View style={{ flex: 1, paddingVertical: 8 }}>
                <T v="sub" style={{ fontSize: 13 }}>{p.label}</T>
                {of !== undefined ? <T w="b" style={{ fontSize: 18 }}>{show(r.totals[i])}</T> : <AnimatedMoney w="b" value={r.totals[i]} style={{ fontSize: 18 }} />}
              </View>
              {unit === 'custom' ? (
                <Press onPress={() => setEdit(i)} accessibilityLabel={`Change ${p.label}`} style={{ paddingHorizontal: 12, minHeight: 44, justifyContent: 'center' }}><T v="sub" w="m" color={c.accentText}>Change</T></Press>
              ) : (
                <>
                  <IconButton icon="chevron-left" label={`Earlier than ${p.label}`} size={24} onPress={() => change(i, { off: picks[i].off - 1 })} />
                  <IconButton icon="chevron-right" label={`Later than ${p.label}`} size={24} onPress={() => change(i, { off: picks[i].off + 1 })} />
                </>
              )}
              {many && <IconButton icon="close" label={`Remove ${p.label}`} size={20} color={c.sub} onPress={() => setPicks((l) => l.filter((_, k) => k !== i))} />}
            </View>
          </Fragment>
        ))}
        {picks.length < c.series.length && (
          <>
            <Divider inset={42} />
            <Press onPress={add} accessibilityLabel={`Add another ${unit === 'custom' ? 'range' : unit}`} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingLeft: 12 }}>
              <Icon name="plus" size={22} color={c.accentText} />
              <T w="m" color={c.accentText} style={{ marginLeft: 8 }}>Add another {unit === 'custom' ? 'range' : unit}</T>
            </Press>
          </>
        )}
      </Card>
      {of !== undefined && of > 0 && <T v="sub" style={{ fontSize: 13, paddingHorizontal: 4, marginTop: -8 }}>The {many ? 'largest' : 'larger'} total counts as 100%.</T>}
      {!st.expensesOnly && <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['expense', 'income'] as const).map((k) => <Chip key={k} label={k === 'expense' ? 'Expense' : 'Income'} on={type === k} onPress={() => setType(k)} />)}
      </View>}
      {unfinished && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 4 }}>
          <View style={{ flex: 1 }}><T>Same number of days</T><T v="sub" style={{ fontSize: 13 }}>{fair ? `Comparing the first ${periodDays(used[0]) === 1 ? 'day' : `${periodDays(used[0])} days`} of each` : 'Comparing full periods, including days still to come'}</T></View>
          <Toggle label="Compare the same number of days" value={fair} onChange={setFair} />
        </View>
      )}
      {!r.rows.length ? <Empty icon="compare" title="Nothing to compare yet" text={`${many ? 'None of these periods has' : 'Neither period has'} any ${type}.`} /> : (
        <>
          <Ticket art="chart" label={low === high ? 'No difference' : many ? 'The average of them' : `${names[0]} against ${names[1]}`}
            value={low === high ? 'The same' : many ? show(r.average) : `${of !== undefined ? (gap ?? '') : money(Math.abs(diff))}`}
            sub={low === high ? `You ${verb} the same in ${many ? 'all of them' : 'both'}.` : many ? `You ${verb} the most in ${names[high]} and the least in ${names[low]}.` : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                <Icon name={diff < 0 ? 'trending-down' : 'trending-up'} size={18} color={good ? INK.good : INK.bad} />
                <T v="sub" w="s" color={good ? INK.good : INK.bad} style={{ fontSize: 13 }}>{diff > 0 ? 'More' : 'Less'} {verb}{gap && of === undefined ? `, ${gap}` : ''}</T>
              </View>
            )}
            facts={low === high ? undefined : [['arrow-up', 'Most', show(r.totals[high])], ['arrow-down', 'Least', show(r.totals[low])]]} />
          <Card style={{ padding: 18 }}><CompareLines sets={used.map((period, i) => ({ period, name: dates ? names[i] : period.label, color: colors[i], days: r.days[i] }))} of={of || undefined} /></Card>
          <Section title="By category">
            <Card>
              {r.rows.map((x, i) => {
                const cat = find(x.categoryId);
                const d = x.values[0] - x.values[1];
                return (
                  <Fragment key={x.categoryId}>
                    {i > 0 && <Divider inset={68} />}
                    <View style={{ flexDirection: 'row', gap: 14, paddingHorizontal: 14, paddingVertical: 12, alignItems: many ? 'flex-start' : 'center' }}>
                      <Tile cat={cat} size={40} />
                      <View style={{ flex: 1, gap: 6 }}>
                        <View style={{ flexDirection: 'row', gap: 8 }}><T w="m" numberOfLines={1} style={{ flex: 1 }}>{cat?.name ?? 'Other'}</T>{!many && <T w="s" color={d === 0 ? c.sub : (type === 'expense' ? d < 0 : d > 0) ? c.income : c.expense}>{d === 0 ? 'Same' : show(d, 'always')}</T>}</View>
                        <CompareBars values={x.values} colors={colors} max={max} nameWidth={dates ? 100 : 54} rows={many ? names.map((name, k) => ({ name, value: show(x.values[k]) })) : undefined} />
                        {!many && <T v="sub" style={{ fontSize: 13 }}>{show(x.values[0])} vs {show(x.values[1])}</T>}
                      </View>
                    </View>
                  </Fragment>
                );
              })}
            </Card>
          </Section>
        </>
      )}
      <RangeSheet open={edit !== null} onClose={() => setEdit(null)} title="Change range" value={picks[edit ?? 0]?.range ?? picks[0].range} onPick={(range) => { if (edit !== null) change(edit, { range }); }} />
    </View>
  );
}
