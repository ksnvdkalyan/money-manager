import { router } from 'expo-router';
import { View } from 'react-native';
import { fmtSmart } from '../lib/dates';
import { goalStatus } from '../lib/goals';
import { sum } from '../lib/money';
import type { Goal } from '../lib/types';
import { useStore } from '../store';
import { Blocks, done, Meter, Pill, SoftCard, useSoft } from '../components/progress';
import { useColors } from '../components/theme';
import { Ticket } from '../components/ticket';
import { Badge, Button, Empty, IconButton, Press, Screen, T, useMoney } from '../components/ui';

/** The state of a goal in a word, when there is one to give. */
export function PacePill({ g }: { g: Goal }) {
  const { pace } = goalStatus(g);
  if (pace === 'reached') return <Pill icon="check-circle" label="Reached" tone="good" />;
  if (pace === 'on') return <Pill icon="check" label="On track" tone="good" />;
  if (pace === 'behind') return <Pill icon="clock-alert-outline" label="Behind" tone="bad" />;
  if (pace === 'late') return <Pill icon="calendar-alert" label="Past its date" tone="bad" />;
  return null;
}

function GoalCard({ g }: { g: Goal }) {
  const money = useMoney();
  const x = goalStatus(g);
  const soft = useSoft(g.color);
  return (
    <Press scale={0.985} onPress={() => router.push({ pathname: '/goal-view', params: { id: g.id } })}>
      <SoftCard color={g.color}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Badge icon={g.icon} color={g.color} size={52} />
          <View style={{ flex: 1, gap: 2 }}>
            <T w="b" numberOfLines={1} style={{ fontSize: 17 }}>{g.name}</T>
            <T v="sub" color={soft.sub} numberOfLines={2}>{money(g.saved)} of {money(g.target)}</T>
          </View>
          <T w="b" style={{ fontSize: 26, letterSpacing: -0.8 }}>{done(x.share)}</T>
        </View>
        <Meter value={x.share} color={soft.strong} track={soft.raised} height={14} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <T v="sub" color={soft.sub} style={{ fontSize: 13 }}>{[g.deadline && x.left ? `By ${fmtSmart(g.deadline)}` : x.left ? `${money(x.left)} to go` : 'Done', x.skipped > 0 && `${x.skipped} ${x.skipped === 1 ? 'month' : 'months'} skipped`].filter(Boolean).join(' · ')}</T>
          <PacePill g={g} />
        </View>
      </SoftCard>
    </Press>
  );
}

export default function Goals() {
  const c = useColors();
  const money = useMoney();
  const goals = useStore((x) => x.goals);
  const saved = sum(goals.map((g) => g.saved));
  const target = sum(goals.map((g) => g.target));
  const add = () => router.push('/goal');
  return (
    <Screen title="Goals" right={goals.length ? <IconButton icon="plus" label="Add a goal" onPress={add} /> : undefined}>
      {goals.length > 1 && (
        <Ticket art="goals" label={`Saved across ${goals.length} goals`} value={saved} sub={`of ${money(target)}`} facts={[['percent-outline', 'Saved', done(saved / target)], ['flag-outline', 'To go', Math.max(0, target - saved)]]}>
          <Blocks value={saved / target} color={c.accent} />
        </Ticket>
      )}
      {goals.length ? <View style={{ gap: 12 }}>{goals.map((g) => <GoalCard key={g.id} g={g} />)}</View> : <Empty icon="target" title="No goals yet" text="Save for a phone, a trip or an emergency fund, and see how close you are." />}
      <Button kind={goals.length ? 'plain' : 'primary'} icon="plus" title="Add a goal" onPress={add} />
    </Screen>
  );
}
