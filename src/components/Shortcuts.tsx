import { router } from 'expo-router';
import { useMemo } from 'react';
import { Image, View } from 'react-native';
import { todayKey, ymOf } from '../lib/dates';
import { paymentsBetween } from '../lib/recurrence';
import { monthStatus } from '../lib/reports';
import { usePlans, useStore } from '../store';
import { done } from './progress';
import { INK, useColors } from './theme';
import { ART } from './ticket';
import { Press, T } from './ui';

/** The same shapes without white, which would be lost on a white tile. */
const LIGHT = { categories: require('../../assets/art/categories-light.png'), goals: require('../../assets/art/goals-light.png'), budgets: require('../../assets/art/budgets-light.png'), payments: require('../../assets/art/payments-light.png') };

/** The four places you plan from, each with where it stands now. */
export function Shortcuts() {
  const c = useColors();
  const { transactions, budgets, categories, goals, settings: st } = useStore();
  const plans = usePlans();
  const items = useMemo(() => {
    const today = todayKey();
    const m = monthStatus(transactions, budgets, st, ymOf(today, st.monthStart));
    const all = m.budget(null);
    const target = goals.reduce((n, g) => n + g.target, 0);
    const due = paymentsBetween(plans, [], '1900-01-01', m.period.to, today).filter((p) => p.type === 'expense').length;
    const count = categories.filter((x) => !st.expensesOnly || x.type === 'expense').length;
    const set = Object.keys(budgets.byCategory).length;
    return [
      ['Categories', `${count} in all`, 'categories', '/categories'],
      ['Goals', goals.length ? `${done(goals.reduce((n, g) => n + g.saved, 0) / target)} saved` : 'Start one', 'goals', '/goals'],
      ['Budgets', all ? (all.left < 0 ? 'Over limit' : `${done(1 - all.used)} left`) : set ? `${set} set` : 'Set a limit', 'budgets', '/budgets'],
      ['Payments', due ? `${due} to pay` : plans.length ? 'All paid' : 'Add one', 'payments', '/payments'],
    ] as const satisfies readonly (readonly [string, string, keyof typeof LIGHT, string])[];
  }, [transactions, budgets, categories, goals, plans, st]);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {items.map(([label, now, art, to]) => (
        <Press key={label} onPress={() => router.push(to)} accessibilityLabel={label === 'Payments' ? 'Planned payments' : label} accessibilityValue={{ text: now }} style={{ flexBasis: '45%', flexGrow: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 84, paddingLeft: 16, paddingRight: 12, paddingVertical: 12, borderRadius: 28, backgroundColor: c.dark ? INK.panel : c.card, borderWidth: c.dark ? 1 : 0, borderColor: '#26262D' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T w="b" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} color={c.text} maxFontSizeMultiplier={1.15} style={{ fontSize: 16, letterSpacing: -0.3 }}>{label}</T>
              <T v="sub" numberOfLines={1} color={c.sub} maxFontSizeMultiplier={1.15} style={{ fontSize: 13 }}>{now}</T>
            </View>
            <Image source={(c.dark ? ART : LIGHT)[art]} style={{ width: 44, height: 44 }} accessibilityIgnoresInvertColors />
          </View>
        </Press>
      ))}
    </View>
  );
}
