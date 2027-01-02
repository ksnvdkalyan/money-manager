import { router } from 'expo-router';
import { View } from 'react-native';
import { fmtSmart } from '../lib/dates';
import { goalStatus } from '../lib/goals';
import { sum } from '../lib/money';
import type { Goal } from '../lib/types';
import { useStore } from '../store';
import { Blocks, done, Hero, Meter, Pill, useSoft } from '../components/progress';
import { useColors } from '../components/theme';
import { Button, Card, Empty, IconButton, Press, Screen, T, Tile, useMoney } from '../components/ui';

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
  return (
    <Press scale={0.985} onPress={() => router.push({ pathname: '/goal-view', params: { id: g.id } })}>
      <Card style={{ padding: 16, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Tile cat={g} size={50} />
          <View style={{ flex: 1, gap: 2 }}>
            <T w="s" numberOfLines={1}>{g.name}</T>
            <T v="sub" numberOfLines={1}>{money(g.saved)} of {money(g.target)}</T>
          </View>
          <T w="b" style={{ fontSize: 20 }}>{done(x.share)}</T>
        </View>
        <Meter value={x.share} color={g.color} height={8} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <T v="sub" style={{ fontSize: 13 }}>{[g.deadline && x.left ? `By ${fmtSmart(g.deadline)}` : x.left ? `${money(x.left)} to go` : 'Done', x.skipped > 0 && `${x.skipped} ${x.skipped === 1 ? 'month' : 'months'} skipped`].filter(Boolean).join(' · ')}</T>
          <PacePill g={g} />
        </View>
      </Card>
    </Press>
  );
}

export default function Goals() {
  const c = useColors();
  const money = useMoney();
  const goals = useStore((x) => x.goals);
  const soft = useSoft(c.accent);
  const saved = sum(goals.map((g) => g.saved));
  const target = sum(goals.map((g) => g.target));
  const add = () => router.push('/goal');
  return (
    <Screen title="Goals" right={goals.length ? <IconButton icon="plus" label="Add a goal" onPress={add} /> : undefined}>
      {goals.length > 1 && (
        <Hero color={c.accent}>
          <View style={{ gap: 2 }}>
            <T v="sub" w="m" color={soft.sub}>Saved across {goals.length} goals</T>
            <T v="hero" numberOfLines={1} adjustsFontSizeToFit>{money(saved)}</T>
          </View>
          <Blocks value={saved / target} color={soft.strong} track={soft.raised} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T w="s">{done(saved / target)} saved</T><T v="sub" color={soft.sub}>of {money(target)}</T></View>
        </Hero>
      )}
      {goals.length ? <View style={{ gap: 12 }}>{goals.map((g) => <GoalCard key={g.id} g={g} />)}</View> : <Empty icon="target" title="No goals yet" text="Save for a phone, a trip or an emergency fund, and see how close you are." />}
      <Button kind={goals.length ? 'plain' : 'primary'} icon="plus" title="Add a goal" onPress={add} />
    </Screen>
  );
}
