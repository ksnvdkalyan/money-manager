import { Fragment, useEffect, useState } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { addDays, fmtDay } from '../lib/dates';
import { compact, percent } from '../lib/money';
import type { Bucket } from '../lib/reports';
import type { Period } from '../lib/types';
import { useSettings } from '../store';
import { ms } from './speed';
import { useColors } from './theme';
import { T, useMoney } from './ui';

const ACircle = Animated.createAnimatedComponent(Circle);
const ease = Easing.out(Easing.cubic);

export type Slice = { id: string; share: number; color: string };
const R = 74;
const LEN = 2 * Math.PI * R;
function Arc({ from, share, color, t, gap, light }: { from: number; share: number; color: string; t: SharedValue<number>; gap: number; light?: boolean }) {
  const props = useAnimatedProps(() => {
    // The light stops short of both ends, and sits nearer the outer edge.
    const k = light ? (R + 9) / R : 1;
    const trim = light ? 7 : 0;
    const len = Math.max(light ? 0 : 0.5, ((share * LEN - gap) * k - trim * 2) * t.value);
    return { strokeDasharray: [len, LEN * k - len], strokeDashoffset: -(from * LEN * k + trim) * t.value };
  });
  return <ACircle cx={100} cy={100} r={light ? R + 9 : R} fill="none" stroke={light ? '#FFFFFF' : color} strokeOpacity={light ? 0.38 : 1} strokeWidth={light ? 4 : 34} animatedProps={props} />;
}
/** Donut that sweeps open. Re-mount with a new key to replay. */
export function Donut({ slices, label, value, size = 230 }: { slices: Slice[]; label: string; value: string; size?: number }) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = withTiming(1, { duration: ms(620), easing: ease }); }, [t]);
  let at = 0;
  return (
    <View style={{ width: size, height: size, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }} accessible accessibilityLabel={`${label} ${value}`}>
      <Svg width={size} height={size} viewBox="0 0 200 200" style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        {slices.map((x) => { const from = at; at += x.share; const look = { from, share: x.share, color: x.color, t, gap: slices.length > 1 ? 4 : 0 }; return <Fragment key={x.id}><Arc {...look} />{x.share > 0.045 && <Arc {...look} light />}</Fragment>; })}
      </Svg>
      <T v="sub">{label}</T>
      <T w="b" style={{ fontSize: 24, letterSpacing: -0.5 }}>{value}</T>
    </View>
  );
}

export function Legend({ items }: { items: [label: string, color: string][] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 6 }}>
      {items.map(([label, color]) => (
        <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} /><T v="sub" style={{ fontSize: 13 }}>{label}</T>
        </View>
      ))}
    </View>
  );
}

/** Rounds up to 1, 2, 2.5 or 5 times a power of ten, for tidy axis labels. */
const nice = (n: number) => {
  if (n <= 0) return 100;
  const p = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 2.5, 5, 10].find((k) => k * p >= n)! * p;
};

function Bar({ h, color }: { h: number; color: string }) {
  const v = useSharedValue(0);
  useEffect(() => { v.value = withTiming(h, { duration: ms(420), easing: ease }); }, [h, v]);
  const a = useAnimatedStyle(() => ({ height: v.value }));
  return <Animated.View style={[{ flex: 1, maxWidth: 14, backgroundColor: color, borderRadius: 7 }, a]} />;
}

const H = 170;
/** With `of`, every amount is shown as a share of it. */
export function IncomeExpenseBars({ data, of }: { data: Bucket[]; of?: number }) {
  const c = useColors();
  const money = useMoney();
  const st = useSettings();
  const [sel, setSel] = useState<number | null>(null);
  const show = (n: number) => (of ? percent(n / of) : money(n));
  const top = Math.max(...data.map((b) => Math.max(b.income, b.expense)));
  const max = of ? (nice((top / of) * 100) / 100) * of : nice(top);
  const on = sel !== null ? data[sel] : undefined;
  const every = Math.ceil(data.length / 6);
  return (
    <View style={{ gap: 12 }}>
      <Legend items={[['Income', c.chartIncome], ['Expense', c.chartExpense]]} />
      <T v="sub" style={{ fontSize: 13, minHeight: 18 }}>{on ? `${fmtDay(on.from)}${on.to !== on.from ? ` – ${fmtDay(on.to)}` : ''}: ${show(on.income)} in, ${show(on.expense)} out` : of ? 'Tap a bar for its share' : 'Tap a bar for its amounts'}</T>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: 42, height: H }}>
          {[1, 0.5, 0].map((k) => <T key={k} v="small" style={{ position: 'absolute', top: H * (1 - k) - 8, fontSize: 11 }}>{of ? `${Math.round((max / of) * k * 100)}%` : compact(max * k, st)}</T>)}
        </View>
        <View style={{ flex: 1 }}>
          {[1, 0.5, 0].map((k) => <View key={k} style={{ position: 'absolute', left: 0, right: 0, top: H * (1 - k), height: 1, backgroundColor: c.line }} />)}
          <View style={{ flexDirection: 'row', height: H }}>
            {data.map((b, i) => (
              <Pressable key={b.from} onPress={() => setSel(sel === i ? null : i)} accessibilityRole="button" accessibilityLabel={`${b.label}: income ${show(b.income)}, expense ${show(b.expense)}`}
                style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 2, paddingHorizontal: 2, opacity: sel === null || sel === i ? 1 : 0.45 }}>
                <Bar h={(b.income / max) * H} color={c.chartIncome} /><Bar h={(b.expense / max) * H} color={c.chartExpense} />
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', marginTop: 6 }}>
            {data.map((b, i) => <View key={b.from} style={{ flex: 1, alignItems: 'center' }}>{i % every === 0 && <T v="small" numberOfLines={1} style={{ fontSize: 11, width: 54, textAlign: 'center' }}>{b.label}</T>}</View>)}
          </View>
        </View>
      </View>
    </View>
  );
}

export type Series = { period: Period; name: string; color: string; days: number[] };
/** Running totals of several periods on one axis, day 1 against day 1. Drag across to read a day. */
export function CompareLines({ sets, of }: { sets: Series[]; of?: number }) {
  const c = useColors();
  const money = useMoney();
  const st = useSettings();
  const [w, setW] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const n = Math.max(...sets.map((x) => x.days.length));
  const show = (v: number) => (of ? percent(v / of) : money(v));
  const max = of ?? nice(Math.max(...sets.map((x) => x.days.at(-1) ?? 0)));
  const pad = 6;
  const x = (i: number) => (n === 1 ? w / 2 : pad + (i / (n - 1)) * (w - pad * 2));
  const y = (v: number) => H - (v / max) * (H - pad);
  const line = (d: number[]) => d.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const read = (px: number) => setAt(Math.max(0, Math.min(n - 1, Math.round(((px - pad) / Math.max(1, w - pad * 2)) * (n - 1)))));
  const pan = usePanGesture({ runOnJS: true, activeOffsetX: [-6, 6], failOffsetY: [-14, 14], onUpdate: (e) => read(e.x), onFinalize: () => setAt(null) });
  // The first period is drawn last, so it stays on top.
  const drawn = sets.map((set, k) => ({ ...set, k })).reverse();
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 }}>
        {sets.map((set, k) => {
          const v = at === null ? undefined : set.days[at];
          return (
            <View key={k} style={{ width: '50%', flexDirection: 'row', alignItems: 'center', gap: 7, paddingRight: 8 }}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: set.color }} />
              <T v="sub" numberOfLines={1} style={{ fontSize: 13, flex: 1 }}>{at === null ? set.name : v === undefined ? '–' : <>{fmtDay(addDays(set.period.from, at))} <T w="s" style={{ fontSize: 13 }}>{show(v)}</T></>}</T>
            </View>
          );
        })}
      </View>
      <T v="sub" style={{ fontSize: 13 }}>{at === null ? 'Running total by day. Drag across to read a day.' : `Day ${at + 1}`}</T>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: 42, height: H }}>{[1, 0.5, 0].map((k) => <T key={k} v="small" style={{ position: 'absolute', top: y(max * k) - 8, fontSize: 11 }}>{of ? `${k * 100}%` : compact(max * k, st)}</T>)}</View>
        <GestureDetector gesture={pan}>
          <View style={{ flex: 1, height: H + 6 }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={sets.map((z) => `${z.name} reached ${show(z.days.at(-1) ?? 0)}`).join(', ')}>
            {w > 0 && (
              <Svg width={w} height={H + 6}>
                {[1, 0.5, 0].map((k) => <Line key={k} x1={0} x2={w} y1={y(max * k)} y2={y(max * k)} stroke={c.line} strokeWidth={1} />)}
                {at !== null && <Line x1={x(at)} x2={x(at)} y1={0} y2={H} stroke={c.sub} strokeWidth={1} />}
                {drawn.map((z) => <Path key={z.k} d={line(z.days)} stroke={z.color} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />)}
                {drawn.map((z) => { const k = at ?? z.days.length - 1; return z.days[k] === undefined ? null : <Circle key={z.k} cx={x(k)} cy={y(z.days[k])} r={5} fill={z.color} stroke={c.card} strokeWidth={2} />; })}
              </Svg>
            )}
          </View>
        </GestureDetector>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginLeft: 42, marginTop: -4 }}><T v="small" style={{ fontSize: 11 }}>Day 1</T>{n > 1 && <T v="small" style={{ fontSize: 11 }}>Day {n}</T>}</View>
    </View>
  );
}

/** One thin bar per period. With `rows`, each bar also gets its name and value. */
export function CompareBars({ values, colors, max, rows, nameWidth = 62 }: { values: number[]; colors: string[]; max: number; rows?: { name: string; value: string }[]; nameWidth?: number }) {
  const bar = (v: number, k: number) => <View style={{ height: 9, width: `${max ? Math.max(v ? 1 : 0, (v / max) * 100) : 0}%`, backgroundColor: colors[k], borderRadius: 5 }} />;
  if (!rows) return <View style={{ gap: 2 }}>{values.map((v, k) => <View key={k}>{bar(v, k)}</View>)}</View>;
  return (
    <View style={{ gap: 5 }}>
      {values.map((v, k) => (
        <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T v="sub" numberOfLines={1} style={{ fontSize: 12, width: nameWidth }}>{rows[k].name}</T>
          <View style={{ flex: 1 }}>{bar(v, k)}</View>
          <T w="m" style={{ fontSize: 13, minWidth: 64, textAlign: 'right' }}>{rows[k].value}</T>
        </View>
      ))}
    </View>
  );
}
