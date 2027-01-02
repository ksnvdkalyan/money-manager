import { useMemo } from 'react';
import { View } from 'react-native';
import { diffDays, monthPeriod, MONTHS, periodDays, shiftYM, todayKey, type YM } from '../lib/dates';
import { alignPeriods, totals, within, type monthStatus } from '../lib/reports';
import { useSettings, useTx } from '../store';
import { INK } from './theme';
import { Ticket } from './ticket';
import { Icon, T } from './ui';

/** Everything about the month in one card: spent, income, balance and what was carried over. */
export function HomeCard({ ym, isNow, m }: { ym: YM; isNow: boolean; m: ReturnType<typeof monthStatus> }) {
  const txs = useTx();
  const { monthStart, expensesOnly } = useSettings();
  const today = todayKey();
  const before = MONTHS[shiftYM(ym, -1).m].slice(0, 3);
  // Against the same number of days last month, so a month that has just begun is compared fairly.
  const trend = useMemo(() => {
    const [a, b] = alignPeriods([m.period, monthPeriod(shiftYM(ym, -1), monthStart)], today).map((p) => totals(within(txs, p)).expense);
    return b ? Math.round(((a - b) / b) * 100) : null;
  }, [txs, m, ym, monthStart, today]);
  const days = isNow ? diffDays(m.period.from, today) + 1 : periodDays(m.period);
  const color = trend !== null && trend > 0 ? INK.bad : INK.good;
  return (
    <Ticket eye art="mark" label={isNow ? 'Spent this month' : 'Spent in this month'} value={m.expense}
      sub={(
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 20, marginTop: 2 }}>
          {trend !== null && (
            <>
              <Icon name={trend > 0 ? 'trending-up' : trend < 0 ? 'trending-down' : 'trending-neutral'} size={18} color={color} />
              <T v="sub" w="s" numberOfLines={1} color={color} style={{ fontSize: 13 }}>{trend > 0 ? '+' : trend < 0 ? '−' : ''}{Math.abs(trend)}% <T v="sub" color={INK.sub} style={{ fontSize: 13 }}>vs {before}</T></T>
            </>
          )}
        </View>
      )}
      facts={expensesOnly
        ? [isNow && ['calendar-today', 'Today', m.list.reduce((n, t) => (t.date === today ? n + t.amount : n), 0)], ['chart-line', 'Daily average', m.expense / Math.max(1, days)]]
        : [['arrow-bottom-left', 'Income', m.income], !!m.carried && ['calendar-arrow-right', `From ${before}`, m.carried], ['wallet-outline', m.carried ? 'Available' : 'Balance', m.available]]}
    />
  );
}
