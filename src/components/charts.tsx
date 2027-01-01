import { useEffect, useState } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { addDays, fmtDay } from '../lib/dates';
import { compact } from '../lib/money';
import type { Bucket } from '../lib/reports';
import type { Period } from '../lib/types';
import { useSettings } from '../store';
import { useColors } from './theme';
import { T, useMoney } from './ui';

const ACircle = Animated.createAnimatedComponent(Circle);
const ease = Easing.out(Easing.cubic);

export type Slice = { id: string; share: number; color: string };
const R = 74;
const LEN = 2 * Math.PI * R;
function Arc({ from, share, color, t, gap }: { from: number; share: number; color: string; t: SharedValue<number>; gap: number }) {
  const props = useAnimatedProps(() => {
    const len = Math.max(0.5, (share * LEN - gap) * t.value);
    return { strokeDasharray: [len, LEN - len], strokeDashoffset: -from * LEN * t.value };
  });
  return <ACircle cx={100} cy={100} r={R} fill="none" stroke={color} strokeWidth={34} animatedProps={props} />;
}
/** Donut that sweeps open. Re-mount with a new key to replay. */
export function Donut({ slices, label, value, size = 230 }: { slices: Slice[]; label: string; value: string; size?: number }) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = withTiming(1, { duration: 620, easing: ease }); }, [t]);
  let at = 0;
  return (
    <View style={{ width: size, height: size, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }} accessible accessibilityLabel={`${label} ${value}`}>
      <Svg width={size} height={size} viewBox="0 0 200 200" style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        {slices.map((x) => { const from = at; at += x.share; return <Arc key={x.id} from={from} share={x.share} color={x.color} t={t} gap={slices.length > 1 ? 2 : 0} />; })}
      </Svg>
      <T v="sub">{label}</T>
      <T w="b" style={{ fontSize: 21 }}>{value}</T>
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
  useEffect(() => { v.value = withTiming(h, { duration: 420, easing: ease }); }, [h, v]);
  const a = useAnimatedStyle(() => ({ height: v.value }));
  return <Animated.View style={[{ flex: 1, maxWidth: 14, backgroundColor: color, borderTopLeftRadius: 4, borderTopRightRadius: 4 }, a]} />;
}

const H = 170;
export function IncomeExpenseBars({ data }: { data: Bucket[] }) {
  const c = useColors();
  const money = useMoney();
  const st = useSettings();
  const [sel, setSel] = useState<number | null>(null);
  const max = nice(Math.max(...data.map((b) => Math.max(b.income, b.expense))));
  const on = sel !== null ? data[sel] : undefined;
  const every = Math.ceil(data.length / 6);
  return (
    <View style={{ gap: 12 }}>
      <Legend items={[['Income', c.chartIncome], ['Expense', c.chartExpense]]} />
      <T v="sub" style={{ fontSize: 13, minHeight: 18 }}>{on ? `${fmtDay(on.from)}${on.to !== on.from ? ` – ${fmtDay(on.to)}` : ''}: ${money(on.income)} in, ${money(on.expense)} out` : 'Tap a bar for its amounts'}</T>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: 42, height: H }}>
          {[1, 0.5, 0].map((k) => <T key={k} v="small" style={{ position: 'absolute', top: H * (1 - k) - 8, fontSize: 11 }}>{compact(max * k, st)}</T>)}
        </View>
        <View style={{ flex: 1 }}>
          {[1, 0.5, 0].map((k) => <View key={k} style={{ position: 'absolute', left: 0, right: 0, top: H * (1 - k), height: 1, backgroundColor: c.line }} />)}
          <View style={{ flexDirection: 'row', height: H }}>
            {data.map((b, i) => (
              <Pressable key={b.from} onPress={() => setSel(sel === i ? null : i)} accessibilityRole="button" accessibilityLabel={`${b.label}: income ${money(b.income)}, expense ${money(b.expense)}`}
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

/** Running totals of two periods on one axis, day 1 against day 1. Drag across to read a day. */
export function CompareLines({ a, b, pa, pb }: { a: number[]; b: number[]; pa: Period; pb: Period }) {
  const c = useColors();
  const money = useMoney();
  const st = useSettings();
  const [w, setW] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const n = Math.max(a.length, b.length);
  const max = nice(Math.max(a.at(-1) ?? 0, b.at(-1) ?? 0));
  const pad = 6;
  const x = (i: number) => (n === 1 ? w / 2 : pad + (i / (n - 1)) * (w - pad * 2));
  const y = (v: number) => H - (v / max) * (H - pad) ;
  const line = (d: number[]) => d.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const show = (px: number) => setAt(Math.max(0, Math.min(n - 1, Math.round(((px - pad) / Math.max(1, w - pad * 2)) * (n - 1)))));
  const pan = usePanGesture({ runOnJS: true, activeOffsetX: [-6, 6], failOffsetY: [-14, 14], onUpdate: (e) => show(e.x), onFinalize: () => setAt(null) });
  const i = at;
  const sets = [[b, pb, c.seriesB], [a, pa, c.seriesA]] as const;
  return (
    <View style={{ gap: 12 }}>
      <Legend items={[[pa.label, c.seriesA], [pb.label, c.seriesB]]} />
      <T v="sub" style={{ fontSize: 13, minHeight: 36, lineHeight: 18 }}>
        {i === null ? 'Running total by day. Drag across to read a day.' : [[a, pa], [b, pb]].map(([d, p]) => { const v = (d as number[])[i]; return v === undefined ? null : `${fmtDay(addDays((p as Period).from, i))}: ${money(v)}`; }).filter(Boolean).join('\n')}
      </T>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: 42, height: H }}>{[1, 0.5, 0].map((k) => <T key={k} v="small" style={{ position: 'absolute', top: y(max * k) - 8, fontSize: 11 }}>{compact(max * k, st)}</T>)}</View>
        <GestureDetector gesture={pan}>
          <View style={{ flex: 1, height: H + 6 }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={`${pa.label} reached ${money(a.at(-1) ?? 0)}, ${pb.label} reached ${money(b.at(-1) ?? 0)}`}>
            {w > 0 && (
              <Svg width={w} height={H + 6}>
                {[1, 0.5, 0].map((k) => <Line key={k} x1={0} x2={w} y1={y(max * k)} y2={y(max * k)} stroke={c.line} strokeWidth={1} />)}
                {i !== null && <Line x1={x(i)} x2={x(i)} y1={0} y2={H} stroke={c.sub} strokeWidth={1} />}
                {sets.map(([d, , col]) => <Path key={col} d={line(d)} stroke={col} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />)}
                {sets.map(([d, , col]) => { const k = i === null ? d.length - 1 : i; return d[k] === undefined ? null : <Circle key={col} cx={x(k)} cy={y(d[k])} r={5} fill={col} stroke={c.card} strokeWidth={2} />; })}
              </Svg>
            )}
          </View>
        </GestureDetector>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginLeft: 42, marginTop: -4 }}><T v="small" style={{ fontSize: 11 }}>Day 1</T>{n > 1 && <T v="small" style={{ fontSize: 11 }}>Day {n}</T>}</View>
    </View>
  );
}

export function PairBar({ a, b, max }: { a: number; b: number; max: number }) {
  const c = useColors();
  const bar = (v: number, col: string) => <View style={{ height: 7, width: `${max ? Math.max(v ? 1 : 0, (v / max) * 100) : 0}%`, backgroundColor: col, borderTopRightRadius: 4, borderBottomRightRadius: 4 }} />;
  return <View style={{ gap: 2 }}>{bar(a, c.seriesA)}{bar(b, c.seriesB)}</View>;
}
