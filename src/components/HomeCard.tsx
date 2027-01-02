import { useEffect, useMemo } from 'react';
import { Image, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { diffDays, monthPeriod, MONTHS, periodDays, shiftYM, todayKey, type YM } from '../lib/dates';
import { mix } from '../lib/color';
import { alignPeriods, totals, within, type monthStatus } from '../lib/reports';
import { useSettings, useStore, useTx } from '../store';
import { moves } from './speed';
import { useColors } from './theme';
import { AnimatedMoney, Icon, T, useMoney } from './ui';

// The card is dark in both themes, so its colors are its own.
const INK = { panel: '#17171B', text: '#FFFFFF', sub: '#A6A6AE', good: '#C6F24E', bad: '#FF9C8F' };

/** The "m" from the app's icon, which rises out of the card's lower edge when a month opens. */
function Mark() {
  const still = useReducedMotion() || !moves();
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => { v.value = still ? 1 : withSpring(1, { damping: 11, stiffness: 90 }); }, [still, v]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - v.value) * 80 }, { rotate: `${(1 - v.value) * 14}deg` }] }));
  return (
    <Animated.View style={[{ position: 'absolute', right: 14, bottom: -36, width: 146, height: 146 }, a]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={require('../../assets/mark.png')} style={{ width: 146, height: 146 }} accessibilityIgnoresInvertColors />
    </Animated.View>
  );
}

/** Everything about the month in one card: spent, income, balance and what was carried over. */
export function HomeCard({ ym, isNow, m }: { ym: YM; isNow: boolean; m: ReturnType<typeof monthStatus> }) {
  const c = useColors();
  const money = useMoney();
  const txs = useTx();
  const { monthStart, hideBalance, expensesOnly } = useSettings();
  const setSettings = useStore((x) => x.setSettings);
  const today = todayKey();
  const before = MONTHS[shiftYM(ym, -1).m];

  // Against the same number of days last month, so a month that has just begun is compared fairly.
  const trend = useMemo(() => {
    const [a, b] = alignPeriods([m.period, monthPeriod(shiftYM(ym, -1), monthStart)], today).map((p) => totals(within(txs, p)).expense);
    return b ? Math.round(((a - b) / b) * 100) : null;
  }, [txs, m, ym, monthStart, today]);
  const days = isNow ? diffDays(m.period.from, today) + 1 : periodDays(m.period);

  const facts: [string, string, number][] = expensesOnly
    ? [...(isNow ? [['calendar-today', 'Today', m.list.reduce((n, t) => (t.date === today ? n + t.amount : n), 0)] as [string, string, number]] : []), ['chart-line', 'Daily average', m.expense / Math.max(1, days)]]
    : [['arrow-bottom-left', 'Income', m.income], ...(m.carried ? [['calendar-arrow-right', `From ${before.slice(0, 3)}`, m.carried] as [string, string, number]] : []), ['wallet-outline', m.carried ? 'Available' : 'Balance', m.available]];
  /** Steps the text down for long amounts, so they are never cut. */
  const fit = (n: number, sizes: [number, number][], small: number) => { const len = money(n).length; return sizes.find(([most]) => len <= most)?.[1] ?? small; };
  const notch = (side: 'left' | 'right') => <View style={{ position: 'absolute', [side]: -11, top: '50%', marginTop: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: c.bg }} />;

  return (
    <View>
      <View style={{ borderRadius: 32, backgroundColor: INK.panel, zIndex: 1, overflow: 'hidden' }}>
        <Mark />
        <View style={{ paddingLeft: 20, paddingRight: 160, paddingVertical: 20 }}>
          <View>
            <Pressable onPress={() => setSettings({ hideBalance: !hideBalance })} accessibilityRole="button" accessibilityLabel={hideBalance ? 'Show amounts' : 'Hide amounts'} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8 }}>
              <T v="sub" w="m" color={INK.text}>{isNow ? 'Spent this month' : 'Spent in this month'}</T>
              <Icon name={hideBalance ? 'eye-off-outline' : 'eye-outline'} size={18} color={INK.sub} />
            </Pressable>
            <AnimatedMoney v="hero" value={m.expense} hidden={hideBalance} color={INK.text} style={{ fontSize: fit(m.expense, [[7, 46], [9, 38], [11, 32]], 27), lineHeight: 56, letterSpacing: -1.2, marginTop: 8 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 20, marginTop: 2 }}>
              {trend !== null && (
                <>
                  <Icon name={trend > 0 ? 'trending-up' : trend < 0 ? 'trending-down' : 'trending-neutral'} size={18} color={trend > 0 ? INK.bad : INK.good} />
                  <T v="sub" w="s" numberOfLines={1} color={trend > 0 ? INK.bad : INK.good} style={{ fontSize: 13 }}>{trend > 0 ? '+' : trend < 0 ? '−' : ''}{Math.abs(trend)}% <T v="sub" color={INK.sub} style={{ fontSize: 13 }}>vs {before.slice(0, 3)}</T></T>
                </>
              )}
            </View>
          </View>
        </View>
        {notch('left')}{notch('right')}
      </View>
      {/* The strip tucks in behind the panel's rounded corners. */}
      <View style={{ flexDirection: 'row', marginTop: -34, paddingTop: 34 + 13, paddingBottom: 13, paddingHorizontal: 6, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, backgroundColor: c.accent }}>
        {facts.map(([icon, label, value], i) => (
          <View key={label} style={{ flex: 1, paddingHorizontal: 13, gap: 1, borderLeftWidth: i ? 1 : 0, borderColor: mix(c.accent, c.onAccent, 0.3) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon name={icon} size={14} color={c.onAccent} /><T v="small" w="m" numberOfLines={1} color={c.onAccent} style={{ flexShrink: 1 }}>{label}</T></View>
            <AnimatedMoney w="b" value={value} hidden={hideBalance} color={c.onAccent} style={{ fontSize: facts.length > 2 ? fit(value, [[9, 17], [11, 14.5]], 12) : 17, lineHeight: 22 }} />
          </View>
        ))}
      </View>
    </View>
  );
}
